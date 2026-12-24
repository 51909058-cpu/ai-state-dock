const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const {spawn}=require('node:child_process'),{once}=require('node:events'),assert=require('node:assert/strict');
const fps=24,film=spawn(process.env.FFMPEG,['-v','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','../clicks.mp4'],{stdio:['pipe','inherit','inherit'],windowsHide:true});
const closed=once(film,'close'),chapters=[];
try{
await p.evaluate(()=>{
 let clock=performance.now(),seed=913,last=-999,pointer;
 Object.defineProperty(performance,'now',{value:()=>clock});
 Math.random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
 skyControl.value='morning';paceControl.value='test';
 function step(){renderAt(clock+=1000/24)}
 function tap(x,y){
   pointer=[x,y];last=clock;
   const b=canvas.getBoundingClientRect();
   canvas.dispatchEvent(new PointerEvent('pointerup',{button:0,bubbles:true,clientX:b.left+x*b.width/WIDTH,clientY:b.top+y*b.height/HEIGHT}));
 }
 window.recordScene=kind=>{
   if(previewTrial)finishPreviewTrial(activityClock);pendingTrial=null;
   applyRoster(kind==='board'?['gpt','deepseek']:kind==='work'?['deepseek']:['deepseek'],true);
   for(const s of slots)if(s.id)setResidentState(s,kind==='work'?'coding':'idle');
   const s=slots[0],a=s.position;
   paceControl.value=kind==='board'?'test':'medium';glowChoice.checked=true;
   if(kind==='board')pendingTrial='board';
   if(kind==='rice')document.querySelector('[data-life="rest"]').click();
   const ready=()=>kind==='board'?gathering?.phase==='active':kind==='rice'?a.node==='seat0'&&a.sit>.999:a.node==='desk0'&&a.sit>.999;
   for(let j=0;j<760&&!ready();j++)step();
   if(!ready())throw Error('setup '+kind);
   window.videoFrames=[];
   let seated=0,seen=new Set();
   for(let i=0;i<570;i++){
     const stamps=kind==='rice'?[24,51,115,139]:kind==='board'?[24,47,91]:[24,57,73];
     if(stamps.includes(i)){
       const z=hitAreas.find(a=>a.key===rosterKey(s));
       tap(z.x+z.width*.5,z.y+z.height*.34)
     }
     if(kind==='rice'&&i===86){
       if(!picking)throw Error('missing highlight');tap(270,HEIGHT-49);
       if(picking||a.node!=='seat0'||a.activity!=='rest')throw Error('failed resume');
     }
     if((kind==='rice'&&i===175)||(kind==='board'&&i===155)){
       if(picking!==s)throw Error('not in pick '+kind);
       const dest=roomTargets(s).find(r=>r.action===(kind==='rice'?'water':'rest')&&!r.blocked);
       tap(dest.cx,dest.cy);
     }
     step();
     if(s.reaction)seen.add(s.reaction.kind);
     if(s.directive?.arrived)seated++;
     if(clock-last<480){
       const v=(clock-last)/480;
       g.save();g.globalAlpha=1-v;g.strokeStyle='#fff4c4';g.lineWidth=3;
       g.beginPath();g.arc(...pointer,5+v*26,0,Math.PI*2);g.stroke();ellipse(g,...pointer,4,4,'#ffedb0');g.restore();
     }
     videoFrames.push(canvas.toDataURL('image/jpeg',.98));
     if(kind==='work'?i>=217:seated>=(kind==='rice'?126:45))break;
   }
   if(kind!=='work'&&!seated)throw Error('arrival '+kind);
   if(kind!=='rice'&&(!seen.has('angry')||seen.size!==1))throw Error('reaction '+kind);
   return {kind,length:videoFrames.length,seen:[...seen]}
 }
});
let count=0;
for(const kind of ['rice','board','work']){
 const shot=await p.evaluate(key=>recordScene(key),kind);
 chapters.push({...shot,start:count/fps});count+=shot.length;
 for(let j=0;j<shot.length;j+=16){
  const pics=await p.evaluate(n=>videoFrames.slice(n,n+16),j);
  for(const pic of pics)if(!film.stdin.write(Buffer.from(pic.split(',')[1],'base64')))await once(film.stdin,'drain');
 }
}
console.log(chapters);fs.writeFileSync('../evidence/click-film.json',JSON.stringify({count,fps,chapters},null,2))
}finally{film.stdin.end();assert.equal((await closed)[0],0)}
}finally{await b.close()}})()
