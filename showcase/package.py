"""Build a static demo and a checksummed offline ZIP. Never publishes anything."""
from __future__ import annotations

from prepare import HOMES, prepare, write_script

import argparse
import hashlib
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
ROOM = REPO / 'output/companion-studio/room'
MEDIA = ['quota.jpg', 'rice.jpg', 'mail.jpg', 'waiting.jpg', 'stars.jpg', 'tour.mp4',
         'prototype.jpg', 'prototype.mp4']
PAGE = 'AI-2.5D-工作间.html'
GUIDE = '住客性格与房间图鉴.html'


def checksum(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def stage(directory: Path, slug: str = ''):
    if slug and (slug.split('/')[-1] in ('.', '..') or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9][A-Za-z0-9_.-]*', slug)):
        raise ValueError('Expected owner/repository')
    if not (ROOM / 'manjing.js').is_file() or not (ROOM / 'sofa-depth.js').is_file():
        raise FileNotFoundError('Place showcase/ under an AI State Dock root with the Manjing and sofa-depth sources.')
    website = directory / 'pages'
    (website / 'media').mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix='qiguang-build-') as tmp:
        source = Path(tmp) / 'room'
        shutil.copytree(ROOM, source, ignore=shutil.ignore_patterns(PAGE, '__pycache__', '*.build', 'hello', 'voice_profiles.json'))
        prepare(source)
        subprocess.run([sys.executable, '-B', str(source / 'build_preview.py'), '--no-local-voices'], check=True, stdout=subprocess.DEVNULL)
        app = (source / PAGE).read_bytes()
        guide = (source.parent / GUIDE).read_bytes()
    if not (b'data-public' in app[:250] and b"connect-src 'none'" in app[:600]):
        raise ValueError('Expected a standalone public build')
    if (b'data:audio/' in app or b'data:audio/' in guide or
            b'const STUDIO_ORIGINAL = {};' not in app or
            b'const STUDIO_GREETINGS = STUDIO_ORIGINAL;' not in app):
        raise ValueError('The public demo must not bundle recordings')
    # Preserve the existing copyright notice even in the standalone download.
    mit = (REPO / 'LICENSE').read_text(encoding='utf-8').encode('utf-8')
    if b'-->' in mit or b'MIT License' not in mit:
        raise ValueError('Check original license notice')
    notice = b'\n<!-- AI State Dock: existing MIT-licensed code only.\n' + mit + b'\n-->\n'
    app += notice
    guide += notice
    (website / 'studio.html').write_bytes(app)
    (website / 'guide.html').write_bytes(guide)
    index = (HERE / 'site/index.html').read_text(encoding='utf-8')
    shutil.copyfile(HERE / 'site/site.css', website / 'site.css')
    write_script(HERE / 'site/site.js', website / 'site.js')
    (website / 'index.html').write_text(index.replace('{{repo}}', slug or '51909058-cpu/ai-state-dock'),
                                         encoding='utf-8', newline='\n')
    (website / '.nojekyll').write_bytes(b'')
    for file in MEDIA + [f"home-{home['id']}.jpg" for home in HOMES]:
        shutil.copyfile(HERE / 'media' / file, website / 'media' / file)
    files = {
        'Qiguang.html': app, 'guide.html': guide,
        'AI-State-Dock-MIT.txt': mit,
        'START.txt': (HERE / 'docs/start.txt').read_text(encoding='utf-8').encode('utf-8'),
        'credits.txt': (HERE / 'docs/credits.txt').read_text(encoding='utf-8').encode('utf-8'),
        'CROSSPET-LICENSE.md': (ROOM / 'assets/CROSSPET-LICENSE.md').read_text(encoding='utf-8').encode('utf-8'),
        'ZysinESP-LICENSE.txt': (ROOM / 'assets/apartments/ZysinESP-LICENSE.txt').read_text(encoding='utf-8').encode('utf-8'),
    }
    for name in ('credits.txt', 'AI-State-Dock-MIT.txt', 'CROSSPET-LICENSE.md', 'ZysinESP-LICENSE.txt'):
        (website / name).write_bytes(files[name])
    files['SHA256SUMS.txt'] = ''.join(f'{checksum(data)}  {n}\n' for n, data in files.items()).encode('utf-8')
    target = directory / 'Qiguang-Offline.zip'
    draft = target.with_suffix('.build')
    with ZipFile(draft, 'w') as package:
        for name, data in files.items():
            # Keep ZIP timestamps, filenames and iteration order stable.
            entry = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            package.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=6)
    with ZipFile(draft) as archive:
        if archive.testzip() or list(files) != archive.namelist():
            raise ValueError('Invalid archive')
        if any(archive.read(k) != v for k, v in files.items()):
            raise ValueError('Content mismatch')
    draft.replace(target)
    digest = checksum(target.read_bytes())
    (directory / 'SHA256SUMS.txt').write_text(f'{digest}  {target.name}\n', encoding='ascii', newline='\n')
    print(f'{target.name}  {target.stat().st_size:,} bytes\nSHA256  {digest}')
    print(f'HTML    {len(app):,} bytes  {checksum(app)}')
    print(f'Preview {website / "index.html"}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=HERE / 'dist')
    parser.add_argument('--repo', default='', help='Optional public owner/repository for the GitHub link')
    args = parser.parse_args()
    stage(args.out.resolve(), args.repo)
