const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const assert=require('node:assert/strict');
const results=await p.evaluate(()=>{
 const details={},stools=[],cameras=[],errors=[];
 canvas.width=800;canvas.height=480;
 const changed=(p,q)=>{
   let count=0;
   for(let i=0;i<p.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(p[i+k]-q[i+k])))>=5)count++;
   return count;
 };
 // Read the final ordered layers, so a light hidden behind its own
 // equipment cannot pass merely because the source color was drawn.
 for(const [id,box] of Object.entries({
   gpt:[416,73,39,39],claude:[634,22,68,68],deepseek:[329,19,361,171],gemini:[363,32,71,99],
   grok:[389,176,78,86],minimax:[15,185,20,20],doubao:[458,246,40,19],
   kimi:[340,20,220,77],qwen:[357,85,116,95],glm:[424,49,44,45]})){
  applyRoster([id],true);
  const plan=roomPlan(),s=slots[0],a=s.position,site=plan.anchors.seats.desk0;
  const plate=apartmentPlate('morning');
  const draw=(state,t)=>{
    const seated=state==='coding'||state==='waiting';
    const node=seated?'desk0':'south';
    Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],sit:+seated,
      activity:seated?(state==='coding'?'work':'deskWait'):state==='done'?'roam':'signature',lastState:state,testingActivity:true});
    drawRoomPlate(plate);drawWeather('morning',t,1,plate);
    const layers=littleRoomLayers(plate,[state],t,t);
    layers.push([a.y,()=>paintRoomActor(s,0,state,t,0)]);
    layers.sort((a,b)=>a[0]-b[0]).forEach(([,paint])=>paint());
    if(id==='minimax'){
      const redLights=[[25,195],[771,229]].map(([x,y])=>g.getImageData(x,y,1,1).data[0]);
      cameras.push({state,redLights});
      if(!redLights.every(r=>state==='waiting'?r<160:r>225))errors.push('tally '+state+' '+redLights);
    }
    if(seated&&['doubao','minimax'].includes(id)){
       const z=s.sideStoolTrace;
       const center=Math.hypot(z.x-sx(site.support[0]),z.hip-sy(site.support[1]));
       const dx=Math.abs(z.handX-sx(site.surface[0])),dy=Math.abs(z.handY-sy(site.surface[1]));
       const drop=z.bottom-z.hip;
       stools.push({id,state,center,dx,dy,drop});
       if(center>.01||dx>sx(site.surface[2])||dy>4.5||drop<14)errors.push('stool '+id);
    }
    return g.getImageData(...box).data;
  };
  const quiet=draw('waiting',.25),busy=draw('coding',1.125),routine=draw('idle',2.73);
  const motion=Math.max(changed(quiet,busy),changed(quiet,routine),changed(busy,routine));
  details[id]={box,motion};
  if(motion<4)errors.push(id+' motion '+motion);
 }
 const signals=[];
 for(const [id,count,probes] of [['duo',2,[[40,181],[206,181]]],['quad',4,[[224,56],[316,56],[539,56],[619,56]]]]){
   applyRoster(['gpt','claude','deepseek','gemini'].slice(0,count),true);
   const plate=apartmentPlate('morning'),plan=roomPlan();
   const draw=states=>{
     drawRoomPlate(plate);
     littleRoomLayers(plate,states,1.25,1.25).sort((a,b)=>a[0]-b[0]).forEach(([,paint])=>paint());
     return probes.map(([x,y])=>g.getImageData(x-5,y-5,10,10).data);
   };
   const blank=draw(slots.map(()=> 'idle'));
   let total=0;
   for(let i=0;i<count;i++)for(const state of ['coding','waiting','error','done']){
     const hot=draw(slots.map((s,j)=>j===i?state:'idle'));
     const diff=hot.map((v,k)=>changed(blank[k],v));total+=diff[i];
     if(diff[i]<8||diff.some((c,k)=>k!==i&&c>0))errors.push([id,i,state,diff]);
     signals.push({id,i,state,diff});
   }
   details[id]={probes,motion:total};
 }
 return {details,stools,cameras,signals,errors}
});
fs.writeFileSync('../evidence/details-check.json',JSON.stringify(results,null,2));
console.log(results);assert.deepEqual(results.errors,[]);
}finally{await b.close()}})()
