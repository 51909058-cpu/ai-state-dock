#define MyAppName "ai-state-dock/ai桌宠2.5D"
#ifndef MyAppVersion
  #error Use desktop/build_installer.ps1 to supply the packaged EXE version.
#endif
#define MyAppPublisher "AI State Dock contributors"
#define MyAppExeName "栖光实时陪伴.exe"
#define MyAppId "{{B3D4A9C2-6F1A-4C2B-9C3E-7A1F2D3E4B5C}"

[Setup]
AppId={#MyAppId}
AppName={#MyAppName}
#if MyAppVersion == "0.9.0.0"
AppVersion=v0.9
#else
AppVersion={#MyAppVersion}
#endif
VersionInfoVersion={#MyAppVersion}
VersionInfoProductVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={localappdata}\Programs\AI State Dock
DefaultGroupName=ai桌宠2.5D
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\output
OutputBaseFilename=Qiguang-Setup-x64
SetupIconFile=StatusDock.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
LicenseFile=license-notice.txt
InfoBeforeFile=..\THIRD_PARTY.md
CloseApplications=yes
RestartApplications=no
SetupLogging=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "附加任务："; Flags: unchecked

[Files]
Source: "..\output\installer\app\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\ai桌宠2.5D"; Filename: "{app}\{#MyAppExeName}"
Name: "{autoprograms}\启动状态台（浏览器投送）"; Filename: "{app}\启动状态台.cmd"
Name: "{autodesktop}\ai桌宠2.5D"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "启动ai桌宠2.5D"; Flags: nowait postinstall skipifsilent
Filename: "{app}\启动状态台.cmd"; Description: "启动本机状态台（浏览器投送）"; Flags: nowait postinstall skipifsilent unchecked

[UninstallDelete]
; User preferences, account credentials and logs stay in %LOCALAPPDATA%\ai-state-dock.
