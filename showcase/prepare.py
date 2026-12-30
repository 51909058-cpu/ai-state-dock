"""Adapt only a temporary copy of the room. Fail if source markers have moved."""
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
HOMES = json.loads((HERE / 'homes.json').read_text(encoding='utf-8'))


def write_script(source: Path, destination: Path):
    """Share the same ten rooms between the landing page and the offline app."""
    identifiers = [home['id'] for home in HOMES]
    if len(identifiers) != len(set(identifiers)) or not all(
            re.fullmatch('[a-z0-9-]+', key) for key in identifiers):
        raise ValueError('Invalid or duplicate home ID')
    # Keep scripts self-contained, including under file:// and connect-src none.
    data = json.dumps(HOMES, ensure_ascii=False).replace('<', r'\u003c')
    script = source.read_text(encoding='utf-8')
    marker = '/* homes.json */[]'
    if script.count(marker) != 1:
        raise ValueError(f'Missing home data marker in {source.name}')
    destination.write_text(script.replace(marker, data), encoding='utf-8', newline='\n')


def prepare(room: Path):
    def patch(filename, *changes):
        target = room / filename
        text = target.read_text(encoding='utf-8-sig')
        for old, new in changes:
            if text.count(old) != 1:
                raise ValueError(f'Unexpected source in {filename}. Review the demo hook: {old[:60]}')
            text = text.replace(old, new)
        target.write_text(text, encoding='utf-8', newline='\n')

    write_script(HERE / 'showcase.js', room / 'showcase.js')
    patch('build_preview.py',
          ('"manjing.js", "studio.js",', '"manjing.js", "showcase.js", "studio.js",'),
          ('sources.append("const BAY_SEAT = " + (ASSETS / "bay-seat.json").read_text(encoding="utf-8") + ";")',
           'sources.append("const BAY_SEAT = null;")  # unused experimental seat'),
          ('encoding="utf-8")\ndraft.replace(output)', 'encoding="utf-8", newline="\\n")\ndraft.replace(output)'))
    patch('guide.py', ('draft.write_text(page,encoding="utf-8")',
                       'draft.write_text(page,encoding="utf-8",newline="\\n")'))
    patch('studio.js',
          ("const directFeed=location.protocol==='file:'&&new URLSearchParams(location.search).get('live')==='1';",
           """// Only the opt-in, local development build can connect. A Pages path stays offline.
const publicStudio=document.documentElement.hasAttribute('data-public');
const localDock=!publicStudio&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)
  &&['http:','https:'].includes(location.protocol)&&['/studio','/studio/preview'].includes(location.pathname);
const directFeed=!publicStudio&&location.protocol==='file:'&&new URLSearchParams(location.search).get('live')==='1';"""),
          ("const socketsAvailable=directFeed||location.protocol==='http:' || location.protocol==='https:';",
           "const socketsAvailable=directFeed||localDock;"),
          ("const offlineStudio=location.protocol==='file:'&&!directFeed;", "const offlineStudio=!socketsAvailable;"),
          ("  await manJing.mount();", "  await manJing.mount();\n  if(publicStudio)mountShowcase();"),
          ("  errorNote.hidden=false;\n  errorNote.textContent=err.message;",
           """  const splash=document.querySelector('#arriving');
  if(splash)splash.textContent='房间未能载入，请检查文件是否下载完整，并用新版 Edge 或 Chrome 重新打开。';
  errorNote.hidden=false;
  errorNote.textContent=err.message;"""))
    patch('life.js',
          (" if(location.protocol==='file:'){", " if(!publicStudio&&location.protocol==='file:'){"),
          (" set('life-mode',realtimeTrial?", " set('life-mode',publicStudio?'模拟状态 · 未连接账号':realtimeTrial?"))
    patch('apartments.js', ('const prefKey=location.protocol',
                            "const prefKey=document.documentElement.hasAttribute('data-public')?'qiguang.public.v1':location.protocol"))
    # Even if the demo and the real studio are served on the same origin,
    # they must never share memories, photo/clip databases or preferences.
    for filename, keys in {
        'life-ledger.js': ['qiguang.life.v1'],
        'resident-life.js': ['qiguang.life.v1'],
        'life-photo.js': ['qiguang.photo-book'],
        'arrival-voice.js': ['qiguang.arrival-clips', 'qiguang.hello.v1'],
        'studio.js': ['qiguang-theme', 'studio.furnitureGlow.v1'],
        'i18n.js': ['qiguang-lang'],
        'dialogue.js': ['companion-studio.dialogue.v1'],
        'living-plus.js': ['studio.cranes.v1'],
    }.items():
        patch(filename, *((f"'{k}'", f"'qiguang.public.{k.removeprefix('qiguang.')}'") for k in keys))
    patch('manjing.js', *((f"{op}('qiguang.manjing.v1'", f"{op}('qiguang.public.manjing.v1'")
                          for op in ('getItem', 'setItem')))
    style = (HERE / 'showcase.css').read_text(encoding='utf-8')
    css = room / 'manjing.css'
    css.write_text(css.read_text(encoding='utf-8') + '\n' + style, encoding='utf-8', newline='\n')
    patch('studio.html',
          ('<html lang="zh-CN"', '<html lang="zh-CN" data-public'),
          ('<title>栖光 · AI 陪伴工作室</title>', '<title>ai-state-dock/ai桌宠2.5D v0.9 · AI 陪伴工作室</title>'),
          ('<body>', '<body><section id="arriving" role="status"><b>ai-state-dock/ai桌宠2.5D v0.9</b><span>正在布置房间，首次载入约 51 MB。</span><small>本地模拟 · 无需登录 / Simulated · No login</small><noscript>请使用开启了 JavaScript 的浏览器。</noscript></section>'),
          ('<meta charset="utf-8">', '''<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; img-src data: blob:; media-src data: blob:">'''),
          ('形象和性格参考 ZipZipPipe、CrossPet 与社区设定。',
           '形象和性格参考 ZipZipPipe、CrossPet 与社区设定。角色与衍生画面依 <a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans">CC BY-NC-SA 4.0</a> 分享，限非商业使用，请保留原作者署名、说明改动并以相同许可分享改编。非官方同人作品。'),
          ('<a href="https://github.com/lokicorvus/', '<a target="_blank" rel="noopener noreferrer" href="https://github.com/lokicorvus/'))

    # Avoid machine-specific EOL and incidental trailing whitespace discrepancies
    # in the checked-in scripts shared with the portable source tree.
    for filename in ('dialogue.js', 'living-plus.js', 'studio-layouts.js', 'window-motion.js', 'window-reels.js'):
        source = room / filename
        normalized = '\n'.join(row.rstrip() for row in source.read_text(encoding='utf-8').splitlines()).rstrip() + '\n'
        source.write_text(normalized, encoding='utf-8', newline='\n')
