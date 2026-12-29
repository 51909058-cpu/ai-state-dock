[CmdletBinding()]
param([string] $SdkDirectory)

$ErrorActionPreference = 'Stop'
$version = '1.0.4370.26'
if (-not $SdkDirectory) {
    $SdkDirectory = Join-Path ([IO.Path]::GetTempPath()) "ai-state-dock-webview2-$version"
}
$managed = Join-Path $SdkDirectory 'lib\net462'
if (-not (Test-Path -LiteralPath (Join-Path $managed 'Microsoft.Web.WebView2.WinForms.dll'))) {
    $null = New-Item -ItemType Directory -Path $SdkDirectory -Force
    $archive = Join-Path $SdkDirectory 'webview2.zip'
    $url = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg"
    Invoke-WebRequest -Uri $url -OutFile $archive -UseBasicParsing
    Expand-Archive -LiteralPath $archive -DestinationPath $SdkDirectory -Force
}

$project = Split-Path -Parent $PSScriptRoot
$outputDir = Join-Path $project 'output\windows'
$null = New-Item -ItemType Directory -Path $outputDir -Force
$framework = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$exe = Join-Path $outputDir 'AIStateDock.exe'
$core = Join-Path $managed 'Microsoft.Web.WebView2.Core.dll'
$forms = Join-Path $managed 'Microsoft.Web.WebView2.WinForms.dll'
$icon = Join-Path $PSScriptRoot 'StatusDock.ico'
$source = Join-Path $PSScriptRoot 'StatusDock.cs'
$studio = Join-Path $PSScriptRoot 'StudioTray.cs'

$compileArgs = @(
    '/nologo', '/target:winexe', '/platform:x64', '/optimize+', '/codepage:65001',
    "/out:$exe", "/win32icon:$icon", "/reference:$core", "/reference:$forms",
    '/reference:System.Net.Http.dll', '/reference:System.Web.Extensions.dll', $source, $studio,
    (Join-Path $PSScriptRoot 'CodexWindows.cs'), (Join-Path $PSScriptRoot 'WaitingWindow.cs')
)
& $compiler @compileArgs
if ($LASTEXITCODE -ne 0) { throw "Desktop compilation failed ($LASTEXITCODE)." }

Copy-Item -LiteralPath $core, $forms, (Join-Path $SdkDirectory 'runtimes\win-x64\native\WebView2Loader.dll') `
    -Destination $outputDir -Force
Copy-Item -LiteralPath (Join-Path $SdkDirectory 'LICENSE.txt') -Destination (Join-Path $outputDir 'WebView2-LICENSE.txt') -Force
Write-Output $exe
