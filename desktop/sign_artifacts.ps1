[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string[]] $Path,
    [string] $Thumbprint = $env:AI_STATE_DOCK_CERT_THUMBPRINT,
    [string] $TimestampUrl = $(if ($env:AI_STATE_DOCK_TIMESTAMP_URL) { $env:AI_STATE_DOCK_TIMESTAMP_URL } else { 'http://timestamp.digicert.com' })
)

$ErrorActionPreference = 'Stop'
if (-not $Thumbprint) {
    Write-Output 'Code signing skipped: set AI_STATE_DOCK_CERT_THUMBPRINT to a code-signing certificate thumbprint.'
    exit 0
}
$signtool = (Get-Command signtool.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if (-not $signtool) {
    $roots = @("${env:ProgramFiles(x86)}\Windows Kits\10\bin", "$env:ProgramFiles\Windows Kits\10\bin")
    $signtool = Get-ChildItem -Path $roots -Filter signtool.exe -Recurse -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -match '\\x64\\' } | Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $signtool) { throw 'signtool.exe was not found. Install the Windows SDK or add signtool to PATH.' }
foreach ($file in $Path) {
    if (-not (Test-Path -LiteralPath $file)) { throw "Missing signing target: $file" }
    & $signtool sign /sha1 $Thumbprint /fd SHA256 /tr $TimestampUrl /td SHA256 $file
    if ($LASTEXITCODE -ne 0) { throw "signtool failed for $file ($LASTEXITCODE)." }
    & $signtool verify /pa $file
    if ($LASTEXITCODE -ne 0) { throw "signtool verify failed for $file ($LASTEXITCODE)." }
    Write-Output "Signed $file"
}
