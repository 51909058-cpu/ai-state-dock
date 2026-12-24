param(
    [string] $DshHome = $(if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $env:USERPROFILE '.dsh' }),
    [ValidatePattern('^[A-Za-z0-9_-]+$')]
    [string] $Profile = 'desktop'
)

$ErrorActionPreference = 'Stop'
$profileDir = Join-Path $DshHome "profiles\$Profile"
$patch = Join-Path $profileDir 'cordis.patch.yml'
if (-not (Test-Path -LiteralPath $profileDir -PathType Container)) {
    throw "DeepSeek Harness profile does not exist: $profileDir"
}
$plugin = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'dsh-status.mjs')).Path.Replace('\', '/')
$pathInYaml = "'" + $plugin.Replace("'", "''") + "'"
$entry = @"
- insert:
    - id: ai-state-dock-status
      name: $pathInYaml
"@
if (Test-Path -LiteralPath $patch) {
    $existing = [IO.File]::ReadAllText($patch)
    if ($existing -match '(?m)^\s*-\s+id:\s+ai-state-dock-status\s*$') {
        if (-not $existing.Contains("name: $pathInYaml")) {
            throw 'The profile already has a Dock plugin at a different path.'
        }
        Write-Output 'DeepSeek Harness status plugin is already enabled.'
        return
    }
    if ($existing -match '(?m)^\s*(?:\.\.\.|---)\s*$' -or
        ($existing -match '(?m)^\s*[^#\s]' -and $existing -notmatch '(?m)^-\s')) {
        throw 'The profile patch uses an unexpected structure. Add the Dock plugin as a top-level insert.'
    }
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
    Copy-Item -LiteralPath $patch -Destination "$patch.ai-state-dock-$stamp.bak"
}
[IO.File]::AppendAllText($patch, "`n$entry`n", [Text.UTF8Encoding]::new($false))
Write-Output 'DeepSeek Harness status plugin enabled. Reopen the selected profile to load it.'
