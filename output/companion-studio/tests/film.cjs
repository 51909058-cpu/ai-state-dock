const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const {spawn}=require('node:child_process'),{once}=require('node:events');
const fps=24;
const film=spawn(process.env.FFMPEG,['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','../studio.mp4'],{stdio:['pipe','inherit','inherit'],windowsHide:true});
const closed=once(film,'close');
try{
await p.evaluate(()=>{window.tm=performance.now();renderAt(tm);paceControl.value='test';let seed=7543;Math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;});
const pair=['gemini','gpt'],team=['deepseek','gpt','claude','gemini'];
let count=0,chapters=[];
for(const [ids,kind,sky,lead,hold] of [
 [['gpt'],'coding','morning',2.2,1.8],
 [null,'quota','morning',8,2.7],
 [null,'tea','morning',.95,4.3],
 [['claude'],'signature','sunset',.45,3.6],
 [['gemini'],'signature','morning',.7,2.5],
 [['deepseek'],'coding','morning',3.6,2.5],
 [null,'rice','morning',1.8,7.4],
 [['deepseek-dsh'],'tea','morning',.6,3.2],
 [['glm'],'signature','morning',.8,2.4],
 [['qwen'],'rest','morning',.8,1.5],
 [['kimi'],'signature','night',.6,3.1],
 [['grok'],'rest','morning',1.35,3.45],
 [['doubao'],'coding','morning',.95,2.1],
 [['minimax'],'signature','morning',.8,3.1],
 [null,'coding','sunset',1.45,1.6],
 [pair,'mail','morning',1.4,11.9],
 [pair,'musicCircle','sunset',1.8,5.6],
 [team,'discuss','morning',1.1,3.2],
 [team,'voyage','morning',1.1,14.1],
 [team,'stars','night',2.2,13.4]]){
 const result=await p.evaluate(({ids,kind,sky,lead,hold,fps})=>{
  skyControl.value=sky;
  if(previewTrial)finishPreviewTrial(activityClock);
  if(ids){loadOutfits(ids[0]==='deepseek-dsh'?{deepseek:'dsh'}:{});applyRoster(ids.map(k=>k.split('-')[0]),true);}
  for(const s of slots)if(s.id)setResidentState(s,'idle');
  if(quotaDemo)quotaTrial.click();
  if(kind==='quota')quotaTrial.click();
  else pendingTrial=kind;
  const pics=[];let arrived=-1;
  for(let k=0;k<fps*53;k++){
   renderAt(tm+=1000/fps);
   if(kind!=='quota'&&previewTrial?.kind!==kind)break;
   const ready=kind==='quota'?quotaSeated(slots[0].position):previewTrial.group?gathering?.phase==='active':kind==='discuss'?codingTogether?.started!=null&&previewTrial.members.every(s=>s.position.sit>=.999):previewTrial.members.every(s=>movementArrived(s.position)&&(!roomPlan().seating[s.position.node]||s.position.sit>=.999));
   if(ready&&arrived<0)arrived=k;
   if(arrived<0&&pics.length>=Math.round(fps*lead))pics.shift();
   pics.push(canvas.toDataURL('image/jpeg',.965));
   if(arrived>=0&&k-arrived>=fps*hold)break;
  }
  if(arrived<0)throw new Error(kind+' missing');
  window.pics=pics;return pics.length;
 },{ids,kind,sky,lead,hold,fps});
 chapters.push({ids,kind,sky,start:count/fps,duration:result/fps});console.log(kind,result);count+=result;
 for(let start=0;start<result;start+=18){
 const frames=await p.evaluate(n=>pics.slice(n,n+18),start);
 for(const frame of frames)if(!film.stdin.write(Buffer.from(frame.split(',')[1],'base64')))await once(film.stdin,'drain');
 }
}
fs.writeFileSync('../evidence/film.json',JSON.stringify({fps,count,chapters},null,2))
}finally{film.stdin.end();if((await closed)[0])process.exitCode=1}
}finally{await b.close()}})()
