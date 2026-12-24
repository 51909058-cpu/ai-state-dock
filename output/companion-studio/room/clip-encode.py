from pathlib import Path
import subprocess,json,hashlib
from PIL import Image,ImageDraw,ImageFont
r=Path('.')
import os
exe=os.environ.get("FFMPEG","ffmpeg")
name='二维工作间-四项修正对照.mp4'
temp=r/'motion-preview-frames';temp.mkdir(exist_ok=True)
info=json.loads((r/'clip-report.json').read_text(encoding='utf-8'))
font=lambda n: ImageFont.truetype(r'C:\Windows\Fonts\msyh.ttc',n)
label=['单人间 · 入座时椅背不再盖住头发','喝水 · 抬杯、停顿、放回','吃饭 · 舀、送到嘴边、停顿','Grok · 放慢脚步，减少起伏','四人间 · 右侧笔记本与座位对齐']
frame=0
for chapter,count in enumerate(info['n']):
 for j in range(count):
  canvas=Image.new('RGB',(656,276),'#1b1b25')
  for k,x in enumerate((12,336)):
   path=r/f'clipfig-{k}-{frame}.jpg'
   with Image.open(path) as inset: canvas.paste(inset,(x,57))
  d=ImageDraw.Draw(canvas)
  d.text((12,8),label[chapter],fill='#fff5ef',font=font(19))
  d.text((12,35),'当前实时页',fill='#e1d9d9',font=font(14))
  d.text((336,35),'新候选',fill='#bee7d8',font=font(14))
  d.rectangle((12,264,644,267),fill='#403d4b')
  d.rectangle((12,264,12+int(632*(j+1)/count),267),fill='#8fc9af')
  canvas.save(temp/f'{frame:05d}.jpg',quality=91)
  frame+=1
subprocess.run([exe,'-hide_banner','-loglevel','error','-y','-framerate',str(info['FPS']),'-i',str(temp/'%05d.jpg'),'-c:v','libx264','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart',name],check=True)
subprocess.run([exe,'-hide_banner','-loglevel','error','-i',name,'-f','null','-'],check=True)
print(name, (r/name).stat().st_size, round(frame/info['FPS'],2))
