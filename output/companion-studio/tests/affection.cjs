const fs=require('fs'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url');
(async()=>{
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
try{
const p=await b.newPage({offline:true,viewport:{width:1400,height:940}});
p.on('pageerror',e=>{console.error(e);process.exitCode=1});
await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);
await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
const report=await p.evaluate(()=>{
 const looks=['gpt','deepseek','deepseek-dsh','deepseek-amber','claude','gemini','gemini-starlight','glm','qwen','kimi','grok','doubao','minimax'];
 let t=performance.now(),checks=0;
 Object.defineProperty(performance,'now',{value:()=>t});
 Math.random=()=>.89;
 const check=(v,msg)=>{if(!v)throw Error(msg);checks++};
 const step=(dt=40)=>renderAt(t+=dt);
 const rows=[],shapes=new Set();
 function place(look,node,size){
   const [id,skin]=look.split('-');loadSlotOutfits({});loadOutfits(skin?{[id]:skin}:{});
   resetDirections();applyRoster([id,...Object.keys(CAST).filter(x=>x!==id)].slice(0,size),true);
   const s=slots[0],a=s.position;
   for(const o of slots)if(o.id)setResidentState(o,'idle');
   Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],sit:+node.startsWith('seat'),
     activity:node.startsWith('seat')?'rest':'pause',nextAt:1e8,testingActivity:true,lastState:'idle'});
   step(4200);selectedResident=rosterKey(s);refreshPresence();
   return s;
 }
 const key=s=>JSON.stringify([s.position.x,s.position.y,s.position.node,s.position.goal,s.position.sit,
   s.position.activity,s.position.path,s.directive?.action]);
 for(const look of looks){
   for(const [node,size] of [['south',1],['seat0',1],['seat0',2],['seat3',2]]){
     const s=place(look,node,size);
     for(const kind of affection.kinds){
       step(4100);
       const before=key(s),name=look+'/'+node+'/'+size+'/'+kind;
       const button=document.querySelector('[data-care='+kind+']');
       refreshPresence();check(!button.disabled,name+' unavailable '+s.position.activity+' '+s.position.sit);
       button.click();
       const c=livingPlus.current;
       check(c?.s===s&&c.kind===kind&&c.skin===outfitKey(s),name+' dispatch');
       check(!livingPlus.perform(s,kind),name+' cooldown');
       check([...c.text].length<=31,name+' length');
       for(const u of [.14,.36,.57,.87]){
         step(c.at+u*(c.end-c.at)-t);
         check(c===livingPlus.current&&livingPlus.line(s)===c.text&&c.motion&&isFinite(c.motion.u),name+' render');
         check(key(s)===before&&!picking,name+' moved');
       }
       rows.push(name);
       if(size===2)shapes.add(seatFor(s.position)?.[0]);
       step(kind==="rps"?1100:500);check(!affection.is(livingPlus.current),name+' release');
     }
   }
 }
 for(const kind of affection.kinds){
   for(const state of ['coding','busy','compact','parallel','waiting','error','unknown','expired','done','quota','pick']){
     const s=place('gpt','south',1);
     setResidentState(s,'rest');s.position.lastState='rest';step();
     check(livingPlus.perform(s,kind),'rest '+kind);
     step(470);
     if(state==='quota')quotaTrial.click();
     else if(state==='pick'){tapResident(s,true);tapResident(s,true)}
     else setResidentState(s,state);
     step();refreshPresence();
     check(!affection.is(livingPlus.current)&&!livingPlus.perform(s,kind),state+' priority '+kind);
     check(document.querySelector('[data-care='+kind+']').disabled,state+' card');
     if(state==='quota')quotaTrial.click();
   }
 }
 const s=place('deepseek','seat0',2);
 s.position.activity='board';
 check(!livingPlus.perform(s,'rps'),'card game');
 s.position.activity='rest';s.position.sit=.5;
 check(!livingPlus.perform(s,'pat'),'mid sit');
 s.position.sit=1;
 check(livingPlus.perform(s,'pat'),'settled');
 loadOutfits({deepseek:'dsh'});step();
 check(!affection.is(livingPlus.current),'outfit');
 return {checks,actions:rows.length,views:[...shapes]};
});
console.log(report);
await p.goto(pathToFileURL(process.argv[2]).href+'?eggs=0');
await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
if(!await p.evaluate(()=>{
 applyRoster(['gpt'],true);setResidentState(slots[0],'idle');renderAt(performance.now());
 chooseResident(rosterKey(slots[0]));
 return document.querySelector('#care-actions').hidden&&affection.kinds.every(k=>!livingPlus.perform(slots[0],k))
}))throw Error('eggs=0');
console.log('off switch OK');
}finally{await b.close()}})()
