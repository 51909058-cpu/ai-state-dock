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
$archive = Join-Path $root 'output\Qiguang-Windows-x64.zip'
if (-not $SkipPack) {
    Push-Location $root
    try {
        & $python -B pack_windows.py
        if ($LASTEXITCODE -ne 0) { throw "pack_windows.py failed ($LASTEXITCODE)." }
    } finally { Pop-Location }
}
if (-not (Test-Path -LiteralPath $archive)) { throw "Missing package: $archive" }
$checksum = [IO.File]::ReadAllText("$archive.sha256")
if ($checksum -cne "$((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant())  $([IO.Path]::GetFileName($archive))`n") {
    throw 'ZIP checksum or archive filename does not match.'
}
$installerRoot = Join-Path $root 'output\installer'
$app = Join-Path $installerRoot 'app'
if (Test-Path -LiteralPath $app) { Remove-Item -LiteralPath $app -Recurse -Force }
New-Item -ItemType Directory -Path $app -Force | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($archive, $app, [Text.Encoding]::UTF8)
$launchers = @(Get-ChildItem -LiteralPath $app -File -Filter '*.exe')
if ($launchers.Count -ne 1) { throw 'Expected one companion executable in the package root.' }
$version = $launchers[0].VersionInfo.FileVersion
if ($version -notmatch '^\d+\.\d+\.\d+\.\d+$' -or ($env:QIGUANG_VERSION -and $version -ne $env:QIGUANG_VERSION)) {
    throw "Rebuild the ZIP for QIGUANG_VERSION. Found version: $version"
}
if (-not (Test-Path -LiteralPath (Join-Path $app 'python\python.exe'))) {
    throw 'A full portable package with the bundled runtime is required for the installer.'
}
if ($env:AI_STATE_DOCK_CERT_THUMBPRINT) {
    $signature = Get-AuthenticodeSignature -LiteralPath $launchers[0].FullName
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Thumbprint -ne $env:AI_STATE_DOCK_CERT_THUMBPRINT) {
        throw 'Rebuild the portable ZIP with the configured signing certificate.'
    }
}
& $Iscc /Qp "/DMyAppVersion=$version" (Join-Path $PSScriptRoot 'installer.iss')
if ($LASTEXITCODE -ne 0) { throw "ISCC failed ($LASTEXITCODE)." }
$setup = Join-Path $root 'output\Qiguang-Setup-x64.exe'
if ((Get-Item -LiteralPath $setup).VersionInfo.FileVersion.Trim() -ne $version) {
    throw 'Installer and packaged executable version mismatch.'
}
if ($env:AI_STATE_DOCK_CERT_THUMBPRINT) {
    & (Join-Path $PSScriptRoot 'sign_artifacts.ps1') -Path $setup
    if ($LASTEXITCODE -ne 0) { throw "Signing the installer failed ($LASTEXITCODE)." }
}
$digest = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText("$setup.sha256", "$digest  $([IO.Path]::GetFileName($setup))`n", [Text.Encoding]::ASCII)
Write-Output $setup
