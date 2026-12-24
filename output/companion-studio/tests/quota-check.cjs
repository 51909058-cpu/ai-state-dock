const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.addInitScript(()=>{
 window.WebSocket=class extends EventTarget{static OPEN=1;readyState=1; close(){}};
 const bridge=new EventTarget();window.chrome.webview=bridge;
});
await p.goto(pathToFileURL(process.argv[2]).href+'?live=1');await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const assert=require('node:assert/strict');
const report=await p.evaluate(()=>{
 const errors=[],tests=[],ids=['gpt','claude','deepseek','gemini'];
 const verify=(v,...info)=>{if(!v&&errors.length<15)errors.push(info)};
 let tm=performance.now(),seed=718;
 Math.random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
 const frame=()=>renderAt(tm+=80);
 const base=Math.floor(Date.now()/1000)-85;
 const windowAt=(value,minutes=300)=>({minutes,remaining:value,resets_at:base+3500});
 const post=(at,windows)=>window.chrome.webview.dispatchEvent(new MessageEvent('message',{data:{type:'codex-limits',codex:{observed_at:base+at,windows}}}));
 const send=(at,value)=>post(at,[windowAt(value),windowAt(3,10080)]);
 verify(!previewOnly&&directFeed&&liveMode,'mode');
 send(1,42);verify(quotaSeen&&!codexQuota.empty,'real bridge');
 const saved=g,pad=styleMakeCanvas(960,576),context=pad.getContext('2d',{willReadFrequently:true});
 function paint(s,t){
   context.clearRect(0,0,pad.width,pad.height);
   try{g=context;paintRoomActor(s,slots.indexOf(s),'idle',t,0)}
   finally{g=saved}
   return pad.toDataURL();
 }
 for(const [i,n] of [1,2,3,4,4,2].entries()){
   const at=i*10+3;
   applyRoster(ids.slice(0,n),true);
   for(const slot of slots)if(slot.id)setResidentState(slot,'coding');
   const s=slots[0],a=s.position;
   for(let f=0;f<(i===4?13:172);f++)frame();
   if(i===5){
     setRealtimeTrial(true);paceControl.value='test';
     pendingTrial='mail';
     for(let j=0;j<240&&gathering?.phase!=='active';j++)frame();
     verify(gathering?.kind==='mail','mail in progress',gathering?.kind);
   }
   const from=a.node;
   const maxWait=470;let frames=0,maxStep=0;
   send(at,0);
   verify(codexQuota.empty,'zero received',n);
   for(;frames<maxWait&&!quotaSeated(a);frames++){
     const [x,y]=[a.x,a.y];frame();maxStep=Math.max(maxStep,Math.hypot(a.x-x,a.y-y));
   }
   verify(maxStep<=NAV_WALK_SPEED*.08001&&quotaSeated(a),'arrival',n,frames,maxStep,a.node,a.goal,a.activity);
   verify(!previewTrial?.members.includes(s)&&!gathering?.members.includes(s),'no party',n);
   if(realtimeTrial)setRealtimeTrial(false);
   const spriteDraws=[],draw=context.drawImage.bind(context);
   const ordinaryRear=rearSeatCel(residentPoseImage('gpt','seated-back'),1);
   context.drawImage=function(img,...args){spriteDraws.push(img);return draw(img,...args)};
   const hold=[a.x,a.y,a.sit,a.node],snap=paint(s,13);
   context.drawImage=draw;
   const rear=spriteDraws.includes(ordinaryRear);
   verify(rear===(n>=3),'normal sofa artwork',n,rear);
   const view=quotaSeatView(a,seatFor(a))[0];
   verify(view===(n>=3?'back':'front'),'sofa view',n,view);
   for(const state of ['idle','waiting','done','error','unknown','expired','coding']){
     setResidentState(s,state);chooseResident(rosterKey(s),true);chooseResident(rosterKey(s),true);
     for(let f=0;f<24;f++)frame();
     verify(!canGreet(s)&&!responseFor(s,state)&&!sharedActivityCue(s)&&!s.seatProp&&!a.social,'interaction',n,state);
     verify(hold.join() === [a.x,a.y,a.sit,a.node].join()&&quotaSeated(a),'position',n,state);
     verify(snap===paint(s,(tm+228)/1000),'pixel motion',n,state);
   }
   for(const [k,update] of [
     [at-1,[windowAt(10),windowAt(10,10080)]],[at,[windowAt(10),windowAt(10,10080)]],
     [at+1,[windowAt(80)]],[at+1,[windowAt(null),windowAt(7,10080)]],
     [at+2,[windowAt(9),{...windowAt(11,10080),resets_at:base}]],
     [at+2,[windowAt('1'),windowAt(10,10080)]],[at+800,[windowAt(90),windowAt(99,10080)]]]){
       post(k,update);frame();verify(codexQuota.empty&&quotaSeated(a),'invalid release',n,k);
   }
   send(at+3,6);setResidentState(s,'coding');frame();
   verify(!a.quota&&!codexQuota.empty,'unlocked',n);
   let back=0;
   for(;back<maxWait&&!(a.node==='desk0'&&a.sit>=.999);back++)frame();
   verify(back<maxWait,'resume',n,back,a.node,a.goal,a.sit,a.activity);
   tests.push({n,view,rear,from,seat:hold[3],seconds:frames*.08,maxStep,back:back*.08});
 }
 sourceBindings.set('gpt','unrelated');send(72,0);frame();
 verify(!slots[0].position.quota,'wrong source');
 sourceBindings.delete('gpt');frame();verify(slots[0].position.quota,'reassigned');
 const cache=JSON.parse(localStorage.getItem(quotaKey));
 verify(Object.keys(cache).sort().join()==='at,empty,required'&&cache.empty,'storage');
 return {tests,errors,bridge:quotaSeen};
});
console.log(report.tests,report.errors);
await p.reload();await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100});
report.restored=await p.evaluate(()=>{renderAt(performance.now());return codexQuota.empty&&!!slots.find(s=>s.id==='gpt')?.position.quota});
fs.writeFileSync('../evidence/quota-check.json',JSON.stringify(report,null,2));
assert(report.restored);assert.deepEqual(report.errors,[]);
}finally{await b.close()}})()
