const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{once}=require('node:events');
const report=await p.evaluate(()=>{
 const rooms=[
   ['gpt',273,170,316],['deepseek',511,113,390],['claude',411,127,300],['gemini',387,99,360],
   ['grok',173,108,225],['minimax',585,163,244],['glm',193,146,273],['qwen',592,111,278],
   ['doubao',301,75,213],['kimi',469,86,311],['duo',402,132,366],['quad',662,112,272]
 ];
 const temp=styleMakeCanvas(800,480),d=temp.getContext('2d',{willReadFrequently:true}),out=[];
 const saved=g;
 window.plates=rooms.map(([id,x,y,w])=>{
   applyRoster(id==='duo'?['gpt','claude']:id==='quad'?['deepseek','gpt','gemini','claude']:[id],true);
   const layout=roomPlan(),plate=apartmentPlate('morning');
   const title=CAST[id]?.[0]||(id==='duo'?'双人间':'四人间');
   const h=w*.59,px=Math.min(800-w,Math.max(0,x-w/2)),py=Math.max(0,y-h/2);
   const paints=(frame,sky='morning')=>{
     d.setTransform(1,0,0,1,0,0);d.clearRect(0,0,800,480);
     d.scale(800/WIDTH,480/HEIGHT);
     paintWindowReel(layout,frame/24,sky);
     return d.getImageData(0,0,800,258).data;
   };
   g=d;
   const stats={id,difference:0,changedFrames:0,seams:[],end:0};
   const diff=(a,b)=>{
     let n=0;for(let i=3;i<a.length;i+=4)if((a[i]||b[i])&&(a[i]!==b[i]||a[i-1]!==b[i-1]||a[i-2]!==b[i-2]||a[i-3]!==b[i-3]))n++;
     return n;
   };
   const first=paints(0);let last=first;
   for(let frame=1;frame<192;frame++){
     const next=paints(frame);
     if(diff(last,next)>0)stats.changedFrames++;
     if(frame%17===1)stats.difference=Math.max(stats.difference,diff(next,first));
     last=next;
   }
   stats.end=diff(last,first);
   for(const sky of ['morning','night','sunset','rain']){
     stats.seams.push(diff(paints(0,sky),paints(192,sky))+diff(paints(50,sky),paints(434,sky)));
   }
   out.push(stats);g=saved;
   return {id,px,py,w,h,plate,layout,title};
 });
 const m=styleMakeCanvas(1680,906),ctx=m.getContext('2d');
 window.reelFilm=frame=>{
   ctx.fillStyle='#19251f';ctx.fillRect(0,0,m.width,m.height);
   for(const [i,{id,px,py,w,h,plate,layout,title}] of plates.entries()){
     const left=i%4*420,top=Math.floor(i/4)*302;
     ctx.save();ctx.translate(left+8,top+8);
     ctx.beginPath();ctx.roundRect(0,0,404,238,10);ctx.clip();
     ctx.scale(404/w,238/h);ctx.translate(-px,-py);
     ctx.drawImage(plate,0,0,800,480);
     g=ctx;ctx.scale(800/WIDTH,480/HEIGHT);paintWindowReel(layout,frame/24);ctx.restore();g=saved;
     ctx.font='600 19px "Microsoft YaHei UI"';ctx.fillStyle='#f9cf90';ctx.fillText(title,left+14,top+280);
     const name=ROOM_ANCHORS.rooms[layout.stationKey].name;
     ctx.font='16px "Microsoft YaHei UI"';ctx.fillStyle='#d1e0d8';ctx.textAlign='right';ctx.fillText(name,left+401,top+280);ctx.textAlign='left';
   }
   return m.toDataURL('image/jpeg',.962);
 };
 return out;
});
fs.writeFileSync('../evidence/window-check.json',JSON.stringify(report,null,2));console.table(report);
save('atelier/windows.jpg',await p.evaluate(()=>reelFilm(65)));
for(const r of report){assert(r.changedFrames>=183&&r.difference>75,r.id);assert(r.seams.every(n=>n===0),r.id)}
if(process.argv[3]!=='--quick'){
 const ff=spawn(process.env.FFMPEG,['-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart','../windows.mp4'],{stdio:['pipe','inherit','inherit'],windowsHide:true});
 const done=once(ff,'close');
 try{
   for(let start=0;start<192;start+=8){
     const frames=await p.evaluate(k=>Array.from({length:8},(_,j)=>reelFilm(k+j)),start);
     for(const frame of frames)if(!ff.stdin.write(Buffer.from(frame.split(',')[1],'base64')))await once(ff.stdin,'drain');
   }
 }finally{ff.stdin.end();assert.equal((await done)[0],0)}
}

}finally{await b.close()}})()
