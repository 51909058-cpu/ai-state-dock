const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const {spawn}=require('node:child_process'),{once}=require('node:events');
const bay=process.argv[3]==='bay',fps=30,lead=30,hold=115,exit=bay?72:51;
const shots=await p.evaluate(({fps,lead,hold,exit,bay})=>{
 const sims=[],ids=bay?['deepseek','deepseek-dsh','deepseek-amber']:['gpt','claude','gemini'];
 let t=performance.now();renderAt(t);
 paceControl.value='test';skyControl.value='morning';
 let seed=81;Math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
 const W=bay?484:352,H=bay?416:302;
 const all=[];
 for(const who of ids){
  if(previewTrial)finishPreviewTrial(activityClock);
  const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});applyRoster([id],true);
  setResidentState(slots[0],'idle');pendingTrial='coding';
  canvas.width=1600;canvas.height=960;
  const a=slots[0].position,seat=roomPlan().seating.desk0;
  const x=Math.floor(sx(seat[1])*1600/WIDTH-W*(bay?.443:.5)),y=Math.floor(sy(seat[2])*960/HEIGHT-(bay?248:237));
  const frames=[],details=[];let arrival=-1;
  for(let k=0;k<700;k++){
   renderAt(t+=1000/fps);
   if(a.node==='desk0'&&!a.path.length&&a.sit>0&&arrival===-1)arrival=k;
   if(arrival===-1&&frames.length===lead){frames.shift();details.shift()}
   const c=styleMakeCanvas(W,H);
   c.getContext('2d').drawImage(canvas,x,y,W,H,0,0,W,H);
   frames.push(c);details.push(+a.sit.toFixed(3));
   if(arrival!==-1&&k-arrival===hold-1)pendingTrial='rest';
   if(arrival!==-1&&k-arrival===hold+exit-1)break;
  }
  const start=details.indexOf(1),leave=details.lastIndexOf(1);
  if(arrival<lead||start<0||leave<hold||details.at(-1)!==0)throw Error(who+' movement incomplete '+[arrival,start,leave,details.length]);
  all.push(frames);sims.push({who,arrival:lead,start,leave,frames:frames.length})
 }
 const width=W*3+64,height=H+124;
 const out=styleMakeCanvas(width,height),pen=out.getContext('2d');
 window.pics=[];let preview;
 for(let i=0;i<all[0].length;i++){
  pen.fillStyle='#15231f';pen.fillRect(0,0,width,height);
  pen.fillStyle='#fff3d9';pen.font='bold 24px Microsoft YaHei UI';pen.textAlign='left';
  pen.fillText(bay?'鲸歌深海舱   /   一把椅子，三套装扮':'栖光工作室   /   书桌近景',22,38);
  pen.font='17px Microsoft YaHei UI';pen.textAlign='right';pen.fillStyle='#b7daca';
  pen.fillText(i<lead?'走近':i<sims[0].start?'入座':i<=sims[0].leave?'写代码':'起身离开',width-23,37);
  for(let j=0;j<3;j++){
   const x=20+j*(W+12);pen.save();
   pen.beginPath();pen.roundRect(x,58,W,H,12);pen.clip();
   pen.drawImage(all[j][i],x,58);pen.restore();
   pen.fillStyle='#f2e6cf';pen.font='19px Microsoft YaHei UI';pen.textAlign='center';
   pen.fillText((bay?['DeepSeek   ·   默认装扮','DeepSeek   ·   DSH','DeepSeek   ·   “claude”？']:['GPT   ·   白龙云上茶庭','Claude   ·   枫窗装帧阁','Gemini   ·   棱镜猫画室'])[j],x+W*.5,height-29);
  }
  window.pics.push(out.toDataURL('image/jpeg',.977));
  if(i===lead+90)preview=out.toDataURL()
 }
 return {sims,preview,count:pics.length}
},{fps,lead,hold,exit,bay});
console.log(shots.sims);
save(bay?'contact/bay-chair.png':'contact/chairs.png',shots.preview);
const film=spawn(process.env.FFMPEG,['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',bay?'../bay-chair.mp4':'../chairs.mp4'],{stdio:['pipe','inherit','inherit'],windowsHide:true});
const closed=once(film,'close');
try{
 for(let j=0;j<shots.count;j+=15){
  const frames=await p.evaluate(n=>pics.slice(n,n+15),j);
  for(const frame of frames)if(!film.stdin.write(Buffer.from(frame.split(',')[1],'base64')))await once(film.stdin,'drain');
 }
}finally{film.stdin.end();if((await closed)[0])process.exitCode=1}
}finally{await b.close()}})()
