[CmdletBinding()]
param(
    [string] $Port = 'COM3',
    [int] $Baud = 460800
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$python = if ($env:AI_STATE_DOCK_PYTHON) { $env:AI_STATE_DOCK_PYTHON } else { 'python' }
$images = @(
    @{ Offset = '0x2000';  File = 'bootloader.bin' },
    @{ Offset = '0x8000';  File = 'partition-table.bin' },
    @{ Offset = '0x10000'; File = 'hwayeh_p4_smoke.bin' }
)
$arguments = @(
    '-m', 'esptool', '--chip', 'esp32p4', '--port', $Port, '--baud', "$Baud",
    'write_flash', '--flash_mode', 'dio', '--flash_size', '16MB', '--flash_freq', '80m'
)
foreach ($image in $images) {
    $path = Join-Path $here $image.File
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing image: $path" }
    $arguments += $image.Offset
    $arguments += $path
}
Write-Output "Flashing USB-studio rev1 image to $Port ..."
& $python @arguments
if ($LASTEXITCODE -ne 0) { throw "esptool failed with exit code $LASTEXITCODE." }
