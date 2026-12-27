[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $Pythonw,
    [string] $CodexThread,
    [switch] $AtBoot,
    [switch] $AllowLan,
    [int] $InterfaceIndex,
    [string] $DiagnosticLog
)

$ErrorActionPreference = 'Stop'
if ($DiagnosticLog) {
    Start-Transcript -LiteralPath $DiagnosticLog | Out-Null
}
$taskName = 'AI State Dock'
$ruleName = 'AIStateDock-Local-8765'
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($identity)
if (($AtBoot -or $AllowLan) -and -not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Windows administrator approval is required for an at-boot task or a firewall rule.'
}

$pythonPath = (Resolve-Path -LiteralPath $Pythonw).Path
if ([IO.Path]::GetFileName($pythonPath) -ine 'pythonw.exe') {
    throw 'Use pythonw.exe to run without a console window.'
}
$serverPath = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'server.py')).Path
$logPath = Join-Path $env:LOCALAPPDATA 'ai-state-dock\server.log'
$listenAddress = if ($AllowLan) { '0.0.0.0' } else { '127.0.0.1' }
$taskArgs = '-B "{0}" --host {2} --port 8765 --log-file "{1}"' -f $serverPath, $logPath, $listenAddress
if (-not $CodexThread) {
    $existingTask = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
    if ($existingTask -and $existingTask.Actions[0].Arguments -match '--codex-thread ([0-9a-f-]{36})(\s|$)') {
        $CodexThread = $Matches[1]
    }
}
if ($CodexThread) {
    $taskArgs += ' --codex-thread ' + ([guid]::Parse($CodexThread)).ToString()
}

if ($AllowLan) {
    if (-not $InterfaceIndex) {
        throw 'Use -InterfaceIndex with the Windows network adapter on the board LAN.'
    }
    $profile = Get-NetConnectionProfile -InterfaceIndex $InterfaceIndex
    if ($profile.NetworkCategory -ne 'Private') {
        throw 'The selected adapter must use the Windows Private network profile.'
    }
    $firewall = @{
        Name = $ruleName
        DisplayName = 'AI State Dock (LAN TCP 8765)'
        Direction = 'Inbound'
        Action = 'Allow'
        Protocol = 'TCP'
        LocalPort = 8765
        RemoteAddress = 'LocalSubnet'
        Profile = 'Private'
        InterfaceAlias = $profile.InterfaceAlias
        EdgeTraversalPolicy = 'Block'
        Enabled = 'True'
    }
    if (Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue) {
        Set-NetFirewallRule @firewall
    } else {
        New-NetFirewallRule @firewall | Out-Null
    }
    Write-Output ('Firewall ready on {0} for TCP 8765 and LocalSubnet.' -f $profile.InterfaceAlias)
}

$trigger = @(New-ScheduledTaskTrigger -AtLogOn -User $identity.Name)
$logonType = 'Interactive'
if ($AtBoot) {
    $trigger += New-ScheduledTaskTrigger -AtStartup
    $logonType = 'S4U'
}
$action = New-ScheduledTaskAction -Execute $pythonPath -Argument $taskArgs -WorkingDirectory $PSScriptRoot
$taskPrincipal = New-ScheduledTaskPrincipal -UserId $identity.Name -LogonType $logonType -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) `
    -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger `
    -Principal $taskPrincipal -Settings $settings -Description 'AI State Dock WebSocket server on TCP 8765' -Force | Out-Null
Write-Output ('Task ready with {0} logon. Log file: {1}' -f $logonType, $logPath)
