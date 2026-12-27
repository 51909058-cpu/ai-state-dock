[CmdletBinding(PositionalBinding = $false)]
param(
    [ValidatePattern('^COM[1-9][0-9]*$')]
    [string] $Port,
    [ValidateRange(1, 2147483647)]
    [int] $Baud = 460800,
    [switch] $CheckOnly
)

$ErrorActionPreference = 'Stop'
if (-not $CheckOnly -and -not $Port) {
    throw 'Specify -Port COMx to flash, or use -CheckOnly to verify the images offline.'
}
$images = @(
    @{ Offset = '0x2000';  File = 'bootloader.bin' },
    @{ Offset = '0x8000';  File = 'partition-table.bin' },
    @{ Offset = '0x10000'; File = 'hwayeh_p4_smoke.bin' }
)
$manifest = Join-Path $PSScriptRoot 'SHA256SUMS.txt'
$expected = @{}
foreach ($line in Get-Content -LiteralPath $manifest -Encoding UTF8) {
    if ($line -notmatch '^([0-9a-f]{64})[ \t]+\*?([^ \t]+)[ \t]*$') {
        throw 'Malformed SHA256SUMS.txt entry.'
    }
    $file = $Matches[2]
    if ($images.File -cnotcontains $file -or $expected.ContainsKey($file)) {
        throw 'Unexpected or duplicate image in SHA256SUMS.txt.'
    }
    $expected[$file] = $Matches[1]
}
foreach ($image in $images) {
    $file = $image.File
    if (-not $expected.ContainsKey($file)) { throw "Missing SHA-256 entry for $file." }
    $path = Join-Path $PSScriptRoot $file
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing image: $file" }
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $expected[$file]) {
        throw "SHA-256 mismatch for $file. Obtain a fresh copy of the release."
    }
    Write-Output "SHA-256 OK: $file"
}
if ($CheckOnly) { return }

$python = if ($env:AI_STATE_DOCK_PYTHON) { $env:AI_STATE_DOCK_PYTHON } else { 'python' }
$arguments = @(
    '-m', 'esptool', '--chip', 'esp32p4', '--port', $Port, '--baud', "$Baud",
    'write_flash', '--flash_mode', 'dio', '--flash_size', '16MB', '--flash_freq', '80m'
)
foreach ($image in $images) {
    $arguments += $image.Offset
    $arguments += Join-Path $PSScriptRoot $image.File
}
Write-Output "Flashing USB-studio rev1 image to $Port ..."
& $python @arguments
if ($LASTEXITCODE -ne 0) { throw "esptool failed with exit code $LASTEXITCODE." }
