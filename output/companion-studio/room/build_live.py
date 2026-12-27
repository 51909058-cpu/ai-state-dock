"""Build the Windows companion using the project's existing SDK and WebView2 redistributables."""
from pathlib import Path
import os
import shutil
import subprocess
import sys

room = Path(__file__).resolve().parent
root = room.parent
sdk = root.parent / 'windows'
out = root / '栖光实时陪伴.exe'
csc = Path(os.environ['WINDIR']) / 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
libs = ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll']
for name in libs + ['WebView2Loader.dll', 'WebView2-LICENSE.txt']:
    shutil.copyfile(sdk / name, root / name)
subprocess.run([str(csc), '/nologo', '/codepage:65001', '/optimize+', '/target:winexe',
                '/platform:x64', '/win32icon:../../../desktop/StatusDock.ico', '/out:' + str(out),
                *['/reference:' + str(root / lib) for lib in libs], '/reference:System.Net.Http.dll',
                '/reference:System.Web.Extensions.dll', '/reference:System.Management.dll',
                'RunningClients.cs', 'LiveCompanion.cs'], cwd=room, check=True)
if '--check' in sys.argv:
    opts = subprocess.STARTUPINFO()
    opts.dwFlags |= subprocess.STARTF_USESHOWWINDOW
    opts.wShowWindow = subprocess.SW_HIDE
    status = subprocess.run([str(out), '--check'], startupinfo=opts, timeout=70)
    print((root / 'evidence/live-check.json').read_text(encoding='utf-8-sig'))
    status.check_returncode()
