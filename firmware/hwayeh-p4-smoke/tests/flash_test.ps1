# Offline only. Both paths invoke a PowerShell recorder, never Python or a COM port.
$ErrorActionPreference = 'Stop'
$firmware = Split-Path -Parent $PSScriptRoot
$prebuilt = Join-Path $firmware 'prebuilt/usb-studio-rev1'
$temp = Join-Path ([IO.Path]::GetTempPath()) ("qiguang flash " + [guid]::NewGuid().ToString('N'))
$files = @('bootloader.bin', 'partition-table.bin', 'hwayeh_p4_smoke.bin')
$calls = [Collections.Generic.List[object]]::new()
$previous = @{}
foreach ($name in 'PATH', 'AI_STATE_DOCK_PYTHON', 'IDF_PYTHON_ENV_PATH', 'SDKCONFIG_DEFAULTS') {
    $previous[$name] = [Environment]::GetEnvironmentVariable($name)
}
$previousExit = $global:LASTEXITCODE

function Invoke-QiguangFlashRecorder {
    $calls.Add([string[]]$args)
    $global:LASTEXITCODE = 0
}
function Assert-QiguangFlashBlocked([scriptblock]$Run, [string]$Message) {
    $before = $calls.Count
    $failure = $null
    try { & $Run | Out-Null } catch { $failure = $_.Exception.Message }
    if (-not $failure -or $failure -notmatch $Message -or $calls.Count -ne $before) {
        throw "Expected rejection before calling the tool ($Message). Got: $failure"
    }
}

New-Item -ItemType Directory -Path $temp | Out-Null
try {
    $env:PATH = $temp
    $env:AI_STATE_DOCK_PYTHON = 'Invoke-QiguangFlashRecorder'
    foreach ($name in $files + @('flash.ps1', 'SHA256SUMS.txt')) {
        Copy-Item -LiteralPath (Join-Path $prebuilt $name) -Destination $temp
    }
    $flash = Join-Path $temp 'flash.ps1'
    $sums = Join-Path $temp 'SHA256SUMS.txt'
    $result = & $flash -CheckOnly
    if ($calls.Count -or @($result -match 'SHA-256 OK').Count -ne 3) { throw 'CheckOnly failed.' }
    Assert-QiguangFlashBlocked { & $flash } 'Specify -Port'
    Assert-QiguangFlashBlocked { & $flash -Port COM0 } 'Port'
    foreach ($file in $files) {
        $copy = Join-Path $temp $file
        [IO.File]::AppendAllText($copy, 'broken')
        Assert-QiguangFlashBlocked { & $flash -Port COM999 } 'SHA-256 mismatch'
        Assert-QiguangFlashBlocked { & $flash -CheckOnly } 'SHA-256 mismatch'
        Copy-Item -LiteralPath (Join-Path $prebuilt $file) -Destination $copy -Force
    }
    $original = Get-Content -LiteralPath $sums
    Set-Content -LiteralPath $sums -Value $original[0..1] -Encoding ASCII
    Assert-QiguangFlashBlocked { & $flash -Port COM999 } 'Missing SHA-256 entry'
    Set-Content -LiteralPath $sums -Value ($original + $original[0]) -Encoding ASCII
    Assert-QiguangFlashBlocked { & $flash -Port COM999 } 'duplicate'
    Set-Content -LiteralPath $sums -Value $original -Encoding ASCII
    & $flash -Port COM999 | Out-Null
    $expected = @('-m', 'esptool', '--chip', 'esp32p4', '--port', 'COM999', '--baud', '460800',
                  'write_flash', '--flash_mode', 'dio', '--flash_size', '16MB', '--flash_freq', '80m')
    $offsets = '0x2000', '0x8000', '0x10000'
    for ($i = 0; $i -lt 3; $i++) { $expected += $offsets[$i], (Join-Path $temp $files[$i]) }
    if ($calls.Count -ne 1 -or ($calls[0] -join '|') -ne ($expected -join '|')) {
        throw 'Unexpected prebuilt flash arguments.'
    }

    # Isolate the IDF wrapper's two hardware/tool dependencies in the scratch copy.
    $source = Get-Content -LiteralPath (Join-Path $firmware 'idf-smoke.ps1') -Raw
    $ports = '[System.IO.Ports.SerialPort]::GetPortNames()'
    $python = 'Join-Path $env:IDF_PYTHON_ENV_PATH ''Scripts\python.exe'''
    if (-not $source.Contains($ports) -or -not $source.Contains($python)) {
        throw 'Update the IDF test doubles before running this test.'
    }
    $stub = $source.Replace($ports, "@('COM999')").Replace($python, "'Invoke-QiguangFlashRecorder'")
    $idf = Join-Path $temp 'idf-smoke.ps1'
    Set-Content -LiteralPath $idf -Value $stub -Encoding UTF8
    Set-Content -LiteralPath (Join-Path $temp 'export.ps1') -Value '$env:IDF_PYTHON_ENV_PATH = $PSScriptRoot'
    Assert-QiguangFlashBlocked { & $idf flash -Studio -Port COM999 -IdfRoot $temp } 'Revision'
    Assert-QiguangFlashBlocked { & $idf flash -Studio -Revision rev1 -IdfRoot $temp } 'Port'
    foreach ($rev in 'rev1', 'rev3') {
        & $idf flash -Studio -Revision $rev -Port COM999 -IdfRoot $temp -ToolsRoot ''
        $profile = "$rev-studio"
        $expected = @((Join-Path $temp 'tools\idf.py'), '-B', "build-$profile", '-D',
                      "SDKCONFIG=sdkconfig.$profile", '-p', 'COM999', 'flash')
        if (($calls[-1] -join '|') -ne ($expected -join '|') -or
            ($env:SDKCONFIG_DEFAULTS.Contains('sdkconfig.rev1.defaults') -ne ($rev -eq 'rev1')) -or
            -not $env:SDKCONFIG_DEFAULTS.Contains('sdkconfig.studio.defaults')) {
            throw "Unexpected IDF flash arguments for $profile."
        }
    }
    Write-Output 'PASS offline checks, invalid port, corruption, manifest, offsets and IDF studio profiles'
} finally {
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name]) }
    $global:LASTEXITCODE = $previousExit
    foreach ($name in $files + @('flash.ps1', 'SHA256SUMS.txt', 'idf-smoke.ps1', 'export.ps1')) {
        $copy = Join-Path $temp $name
        if (Test-Path -LiteralPath $copy -PathType Leaf) { Remove-Item -LiteralPath $copy }
    }
    [IO.Directory]::Delete($temp, $false)
}
