const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const {spawn}=require('node:child_process'),{once}=require('node:events');
const fps=30;
const groups=[
 ['deepseek','deepseek-dsh','deepseek-amber','gpt'],
 ['glm','qwen','kimi','grok'],
 ['claude','gemini','gemini-starlight','duo:doubao'],
 ['quad:gpt','quad:deepseek','quad:claude','quad:gemini'],
 ['quad:glm','quad:qwen','quad:kimi','quad:grok'],
 ['quad:deepseek-dsh','quad:deepseek-amber','quad:doubao','quad:minimax'],
 ['quad:gemini-starlight','duo:gpt','duo:deepseek','duo:minimax']
];

const film=spawn(process.env.FFMPEG,['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart','../seat-flow.mp4'],{stdio:['pipe','inherit','inherit'],windowsHide:true});
const closed=once(film,'close');
try{
for(const [part,group]of groups.entries()){
 const count=await p.evaluate(({part,group})=>{
  const W=496,H=346,dt=1/45,lead=18,total=172;
  const clips=[],labels=[];
  const names={gpt:'GPT',claude:'Claude',deepseek:'DeepSeek',gemini:'Gemini',glm:'GLM',kimi:'Kimi',grok:'Grok',doubao:'豆包',qwen:'千问',minimax:'MiniMax'};
  canvas.width=1440;canvas.height=864;
  for(const spec of group){
   const [mode,who]=spec.includes(':')?spec.split(':'):['solo',spec];
   const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});
   const n=mode==='quad'?4:mode==='duo'?2:1,i=n===4?2:0;
   const ids=[id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,n);
   [ids[0],ids[i]]=[ids[i],ids[0]];applyRoster(ids,true);
   for(const [j,s]of slots.entries())if(i!==j)s.id='';
   const s=slots[i],a=s.position,plan=roomPlan(),node='desk'+i,site=plan.anchors.seats[node];
   const home=a.node;Object.assign(a,{testingActivity:true,lastState:'coding'});
   setDestination(a,node,'work');
   const plate=apartmentPlate('morning'),frames=[],pending=[];
   const lab=names[id]+(skin?{dsh:' · DSH',amber:' · “claude”？',starlight:' · 星轨'}[skin]:'');
   labels.push([lab,n===4?'四人间板凳':n===2?'双人间靠背椅':site.layer==='stool'?'单人间板凳':'单人间靠背椅']);
   let landed=false,leaving=false,done=false;
   const scale=1.5,cx=sx(site.support[0]),cy=sy(site.support[1]);
   const span=mode==='solo'?314:274;
   const start=Math.max(0,Math.min(WIDTH-span,cx-span*(site.dock==='bay-chair'?.425:.50)));
   const y=cy-span*.51;
   const capture=(t,state)=>{
    hitAreas=[];drawRoomPlate(plate);
    const layers=littleRoomLayers(plate,slots.map(()=>state),t,t);
    layers.push([a.y,()=>paintRoomActor(s,i,state,t,dt)]);
    layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
    const c=styleMakeCanvas(W,H);
    c.getContext('2d').drawImage(canvas,start*scale,y*scale,span*scale,span*scale*H/W,0,0,W,H);
    return c;
   };
   for(let j=0;j<900;j++){
    const t=1+j*dt;
    if(frames.length===102){leaving=true;a.lastState='idle';setDestination(a,home,'roam')}
    const state=leaving?'idle':'coding';
    updatePosition(s,i,state,slots,t,dt);
    if(!frames.length&&a.sit<=0){
     if(Math.hypot(a.x-POINTS[node][0],a.y-POINTS[node][1])<65){
      pending.push(capture(t,state));if(pending.length>lead)pending.shift()
     }
     continue;
    }
    if(!frames.length){
     if(!pending.length)throw Error(spec+' missing approach');
     while(pending.length<lead)pending.unshift(pending[0]);frames.push(...pending);
    }
    frames.push(capture(t,state));landed||=a.sit===1;done||=leaving&&a.sit===0;
    if(frames.length===total)break;
   }
   if(!landed||!done||frames.length!==total)throw Error([spec,landed,done,frames.length]);
   clips.push(frames);
  }
  const out=styleMakeCanvas(1040,856),d=out.getContext('2d');window.pics=[];
  for(let k=0;k<total;k++){
   d.fillStyle='#142425';d.fillRect(0,0,out.width,out.height);
   d.fillStyle='#fff0d2';d.font='bold 24px Microsoft YaHei';d.fillText('栖光工作室   /   背坐与起身',20,39);
   d.textAlign='right';d.fillStyle='#bee3d9';d.font='18px Microsoft YaHei';d.fillText((k<lead?'走近':k<90?'入座':k<102?'坐稳':k<160?'起身':'离开')+'     ·     ⅔ 倍慢放      '+(part+1)+' / 7',1018,39);d.textAlign='left';
   for(let j=0;j<4;j++){
    const x=17+(j%2)*510,y=62+Math.floor(j/2)*394;
    d.drawImage(clips[j][k],x,y);
    d.font='bold 18px Microsoft YaHei';d.fillStyle='#fff0d2';d.fillText(labels[j][0],x+1,y+H+28);
    d.textAlign='right';d.font='16px Microsoft YaHei';d.fillStyle='#bee3d9';d.fillText(labels[j][1],x+W-2,y+H+28);d.textAlign='left';
   }
   pics.push(out.toDataURL('image/jpeg',.954));
  }
  return total
 },{part,group});
 save('contact/seat-flow-'+part+'.jpg',await p.evaluate(()=>pics[94]));
 for(let j=0;j<count;j+=10){
  const frames=await p.evaluate(n=>pics.slice(n,n+10),j);
  for(const frame of frames)if(!film.stdin.write(Buffer.from(frame.split(',')[1],'base64')))await once(film.stdin,'drain');
 }
 console.log(part,count)
}
}finally{film.stdin.end();if((await closed)[0])process.exitCode=1}
}finally{await b.close()}})()
