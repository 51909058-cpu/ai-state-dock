"""Offline builds. Only lab/ hooks are injected into the separate test copy."""
from pathlib import Path
import subprocess,sys,shutil,webbrowser

root=Path(__file__).resolve().parent
room=root/'output/companion-studio/room'
lab=root/'lab'
subprocess.run([sys.executable,'-B','build_preview.py'],cwd=room,check=True)
studio=room/'AI-2.5D-工作间.html'
# Keep server.py's historic path without changing the service.
legacy=root/'output/room-25d'/studio.name
legacy.parent.mkdir(exist_ok=True)
shutil.copyfile(studio,legacy)
html=studio.read_text(encoding='utf-8')
# Test and P4 demo pages have no greeting player. Keep local audio out of both.
start=html.index('const STUDIO_GREETINGS = ')
html=html[:start]+'const STUDIO_GREETINGS = STUDIO_ORIGINAL;'+html[html.index('\n',start):]
def inject(a,b):
    global html
    if html.count(a)!=1:raise RuntimeError('Missing or ambiguous lab insertion point: '+a)
    html=html.replace(a,b)
def read(f):return (lab/f).read_text(encoding='utf-8-sig')
inject('<title>ai-state-dock/ai桌宠2.5D v0.9</title>',"""<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>ai桌宠2.5D · 彩蛋试映室</title>""")
if '--panel' in sys.argv:
    inject('<title>ai桌宠2.5D · 彩蛋试映室</title>','<title>ai桌宠2.5D · P4 互动预演</title>')
    inject('</body>',read('p4.html')+'</body>')
    inject('<script>\nconst ROOM_ANCHORS','<script>\n'+read('sandbox.js').split('let labOffset')[0]+'\nconst ROOM_ANCHORS')
    inject("const offlineStudio=location.protocol==='file:'&&!directFeed;",'const offlineStudio=true;')
    inject('const directFeed=location.protocol', 'const directFeed=false&&location.protocol')
    inject("const socketsAvailable=directFeed||location.protocol==='http:' || location.protocol==='https:';",'const socketsAvailable=false;')
    inject("canvas.dataset.ready='true';","canvas.dataset.ready='true';mountPanelPreview();")
    inject('  captureDisplay(now,states);','  window.previewPanel?.(states);')
    inject('</script>',read('p4.js')+'\n</script>')
    panel=room.parent/'P4-互动预演.html'
    panel.write_text(html,encoding='utf-8')
    print(panel)
    sys.exit(0)
inject('</style>',read('lab.css')+'</style>')
inject('<h1>ai桌宠2.5D</h1><small>ai-state-dock · v0.9</small>','<h1>ai桌宠2.5D · 彩蛋试映室</h1><small>AI STATE DOCK　/　PLAYROOM</small>')
inject('<div class="nav">','<div class="nav"><span class="offline">本地模拟 · 不连接账号</span>')
inject('<aside class="controls" aria-label="工位设置">',read('panel.html')+'<aside class="controls" aria-label="工位设置">')
inject('<p id="room-name"',read('caption.html')+'<p id="room-name"')
inject('<script>\nconst ROOM_ANCHORS','<script>\n'+read('sandbox.js')+'\nconst ROOM_ANCHORS')
inject('const directFeed=location.protocol', 'const directFeed=false&&location.protocol')
inject("const socketsAvailable=directFeed||location.protocol==='http:' || location.protocol==='https:';",'const socketsAvailable=false;')
inject('}else{\n      nextSourceFrame=-Infinity;renderAt(now);','}else{\n      nextSourceFrame=-Infinity;renderAt(performance.now());')
inject("const offlineStudio=location.protocol==='file:'&&!directFeed;",'const offlineStudio=true;')
inject('return {edited,begin,paused,','return {'+read('v3.js')+'edited,begin,paused,')
inject('return {mount,frame,still,','return {'+read('plus.js')+'mount,frame,still,')
inject("canvas.dataset.ready='true';","canvas.dataset.ready='true'; mountLab();")
inject('</script>',read('lab.js')+'\n</script>')
test=root/'栖光工作室-彩蛋试映室.html'
test.write_text(html,encoding='utf-8')
print(test)
if '--lab' in sys.argv:webbrowser.open(test.as_uri())
elif '--studio' in sys.argv:webbrowser.open(studio.as_uri())

