"""Run after build_preview.py to assemble the offline gesture rehearsal."""
from pathlib import Path

lab=Path(__file__).resolve().parent
room=lab.parent/'output/companion-studio/room'
page=(room/'AI-2.5D-工作间.html').read_text(encoding='utf-8')

def inject(key, replacement):
    global page
    if page.count(key)!=1:
        raise RuntimeError('Missing or ambiguous marker '+key)
    page=page.replace(key,replacement)

def read(name):
    return (lab/name).read_text(encoding='utf-8-sig')

inject('<title>ai-state-dock/ai桌宠2.5D v0.9</title>',"""<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>ai桌宠2.5D · 互动小剧场</title>""")
inject('<body>','<body>'+read('care.html'))
inject('<script>\nconst ROOM_ANCHORS','<script>\n'+read('sandbox.js').split('let labOffset')[0]+'\nconst ROOM_ANCHORS')
inject("const offlineStudio=location.protocol==='file:'&&!directFeed;",'const offlineStudio=true;')
inject('const directFeed=location.protocol', 'const directFeed=false&&location.protocol')
inject("const socketsAvailable=directFeed||location.protocol==='http:' || location.protocol==='https:';",'const socketsAvailable=false;')
inject('return {mount,frame,still,pat,perform,available,','''return {labFree(s){cooldown.delete('pat/'+key(s));cue=null},mount,frame,still,pat,perform,available,''')
inject("canvas.dataset.ready='true';","canvas.dataset.ready='true';mountCareLab();")
inject('  captureDisplay(now,states);','  window.carePreview?.(now);')
# The close-up has a persistent nameplate and subtitles outside the crop.
inject('    paintBadge(slot.drawnX??actor.x,','    if(!window.carePreview)paintBadge(slot.drawnX??actor.x,')
inject('  for(const {slot,state} of cueOrder)paintResidentCue(', '  if(!window.carePreview)for(const {slot,state} of cueOrder)paintResidentCue(')
inject('</script>',read('care.js')+'\n</script>')
out=room.parent/'栖光-互动小剧场.html'
out.write_text(page,encoding='utf-8')
print(out)
