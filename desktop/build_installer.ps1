[CmdletBinding()]
param(
    [string] $Iscc,
    [switch] $SkipPack
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not $Iscc) {
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6\ISCC.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'),
        (Join-Path $env:ProgramFiles 'Inno Setup 6\ISCC.exe')
    )
    $Iscc = $candidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
}
if (-not $Iscc -or -not (Test-Path -LiteralPath $Iscc)) {
    throw 'Inno Setup 6 (ISCC.exe) was not found. Install it or pass -Iscc.'
}
$python = if ($env:AI_STATE_DOCK_PYTHON) { $env:AI_STATE_DOCK_PYTHON } else { 'python' }
$archive = Join-Path $root 'output\栖光工作室-Windows-x64.zip'
if (-not $SkipPack) {
    Push-Location $root
    try {
        & $python -B pack_windows.py
        if ($LASTEXITCODE -ne 0) { throw "pack_windows.py failed ($LASTEXITCODE)." }
    } finally { Pop-Location }
}
if (-not (Test-Path -LiteralPath $archive)) { throw "Missing package: $archive" }
$installerRoot = Join-Path $root 'output\installer'
$app = Join-Path $installerRoot 'app'
if (Test-Path -LiteralPath $app) { Remove-Item -LiteralPath $app -Recurse -Force }
New-Item -ItemType Directory -Path $app -Force | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($archive, $app, [Text.Encoding]::UTF8)
& $Iscc /Qp (Join-Path $PSScriptRoot 'installer.iss')
if ($LASTEXITCODE -ne 0) { throw "ISCC failed ($LASTEXITCODE)." }
$setup = Join-Path $root 'output\栖光工作室-Setup-x64.exe'
if ($env:AI_STATE_DOCK_CERT_THUMBPRINT) {
    & (Join-Path $PSScriptRoot 'sign_artifacts.ps1') -Path $setup
    if ($LASTEXITCODE -ne 0) { throw "Signing the installer failed ($LASTEXITCODE)." }
}
$digest = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant()
# Keep the Chinese file name intact: ASCII encoding would replace it with '?'.
[IO.File]::WriteAllText("$setup.sha256", "$digest  栖光工作室-Setup-x64.exe`n", [Text.UTF8Encoding]::new($false))
Write-Output $setup
