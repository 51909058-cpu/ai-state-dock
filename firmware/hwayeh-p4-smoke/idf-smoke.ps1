[CmdletBinding()]
param(
    [Parameter(Mandatory, Position = 0)]
    [ValidateSet('ports', 'probe', 'backup', 'build', 'configure', 'flash', 'monitor')]
    [string]$Action,

    [ValidatePattern('^COM[1-9][0-9]*$')]
    [string]$Port,

    [ValidateSet('rev1', 'rev3')]
    [string]$Revision,

    [switch]$PeripheralTest,
    [switch]$Studio,

    [string]$IdfRoot = $env:IDF_PATH,
    [string]$ToolsRoot = $env:IDF_TOOLS_PATH
)

$ErrorActionPreference = 'Stop'
if ($Studio -and $PeripheralTest) { throw 'Select either the studio display or the peripheral test profile.' }
$ports = [System.IO.Ports.SerialPort]::GetPortNames()
if ($Action -eq 'ports') {
    if ($ports.Count -eq 0) { Write-Output 'No serial ports detected.' }
    $ports | Sort-Object
    return
}
if ($Action -in 'probe', 'backup', 'flash', 'monitor' -and $Port -notin $ports) {
    throw 'Specify a connected serial port with -Port COMx. Run the ports action to list ports.'
}
if ($Action -in 'build', 'configure', 'flash', 'monitor' -and -not $Revision) {
    throw 'Specify -Revision rev1 or -Revision rev3. Read the board revision using probe.'
}

$exportScript = Join-Path $IdfRoot 'export.ps1'
if (-not (Test-Path -LiteralPath $exportScript -PathType Leaf)) {
    throw "ESP-IDF 5.5.3 export script not found at $exportScript."
}

if ($ToolsRoot) { $env:IDF_TOOLS_PATH = $ToolsRoot }
& $exportScript
if (-not $env:IDF_PYTHON_ENV_PATH) { throw 'ESP-IDF Python environment is unavailable.' }
$idfPython = Join-Path $env:IDF_PYTHON_ENV_PATH 'Scripts\python.exe'
$idfScript = Join-Path $IdfRoot 'tools\idf.py'

Push-Location -LiteralPath $PSScriptRoot
try {
    if ($Action -eq 'probe') {
        & $idfPython -m esptool --chip esp32p4 --port $Port flash_id
    } elseif ($Action -eq 'backup') {
        $backupFolder = Join-Path $PSScriptRoot 'backups'
        New-Item -ItemType Directory -Force -Path $backupFolder | Out-Null
        $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
        $image = Join-Path $backupFolder ("factory-$Port-$stamp.bin")
        & $idfPython -m esptool --chip esp32p4 --port $Port --baud 460800 read_flash 0 ALL $image
    } else {
        $env:SDKCONFIG_DEFAULTS = 'sdkconfig.defaults'
        if ($Revision -eq 'rev1') { $env:SDKCONFIG_DEFAULTS += ';sdkconfig.rev1.defaults' }
        $profile = $Revision
        if ($PeripheralTest) {
            $profile += '-peripheral'
            $env:SDKCONFIG_DEFAULTS += ';sdkconfig.peripheral.defaults'
        }
        if ($Studio) {
            $profile += '-studio'
            $env:SDKCONFIG_DEFAULTS += ';sdkconfig.studio.defaults'
        }
        $idfArguments = @('-B', "build-$profile", '-D', "SDKCONFIG=sdkconfig.$profile")
        if ($Port) { $idfArguments += @('-p', $Port) }
        $idfAction = if ($Action -eq 'configure') { 'menuconfig' } else { $Action }
        & $idfPython $idfScript @idfArguments $idfAction
    }
    if ($LASTEXITCODE -ne 0) { throw "ESP-IDF action '$Action' exited with code $LASTEXITCODE." }
} finally {
    Pop-Location
}
