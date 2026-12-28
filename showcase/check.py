"""Check the downloadable public build."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from package import REPO, HERE, ROOM, PAGE, GUIDE, stage

def check():
    if not shutil.which('node'):
        raise SystemExit('Install Node.js and npm ci first.')
    if not Path(os.environ.get('CHROMIUM', '')).is_file():
        raise SystemExit('Set CHROMIUM to the path of Chrome, Edge or Chromium.')
    subprocess.run(['node', '-e', 'require("playwright-core")'], cwd=REPO, check=True)
    subprocess.run([sys.executable, '-B', str(ROOM.parent / 'tests/invalid_anchors.py')], check=True)
    with TemporaryDirectory(prefix='qg-check-') as tmp:
        root = Path(tmp)
        stage(root)
        (root / 'evidence/atelier').mkdir(parents=True)
        room = root / 'room'
        room.mkdir()
        with ZipFile(root / 'Qiguang-Offline.zip') as z:
            (room / PAGE).write_bytes(z.read('Qiguang.html'))
            (root / GUIDE).write_bytes(z.read('guide.html'))

        def run(key):
            print(f'\n>> {key}', flush=True)
            command = ['node', str(HERE / 'tests' / (key + '.cjs')), str(room / PAGE)]
            if key == 'portable-check':
                command.append(str(root / GUIDE))
            subprocess.run(command, cwd=room, timeout=240, check=True)
        for name in ['portable-check', 'guide-check', 'public-smoke']:
            run(name)
        subprocess.run(['node', str(HERE / 'tests/landing.cjs'), str(root / 'pages')],
                       cwd=REPO, timeout=120, check=True)
    print('PASS public build, ZIP, guide, simulated scenes, subpath, touch and layout.')


if __name__ == '__main__':
    check()
