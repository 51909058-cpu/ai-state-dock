const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const results=await p.evaluate(()=>{
 const groups=[['grok','minimax','glm','qwen','doubao','kimi'],['gpt','deepseek','claude','gemini','duo','quad']];
 const summaries=[],images={};
 const t=1.42;
 for(const [index,keys] of groups.entries())for(const sky of ['morning','night','sunset','rain']){
  const c=styleMakeCanvas(1120,1008),pen=c.getContext('2d');
  for(const [j,id] of keys.entries()){
   const ids=id==='duo'?['gpt','claude']:id==='quad'?['deepseek','gpt','gemini','claude']:[id];
   applyRoster(ids,true);
   const s=slots[0],a=s.position,plan=roomPlan(),node=ids.length===1?'south':'seat0';
   Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],sit:0,activity:'signature',lastState:'idle',testingActivity:true});
   s.performance={action:a.activity,since:0};
   const plate=apartmentPlate(sky);drawRoomPlate(plate);drawWeather(sky,t,1,plate);
   const layers=littleRoomLayers(plate,slots.map(()=> 'idle'),t,t);
   for(const [i,slot] of slots.entries())if(slot.id){
     const point='seat'+i;
     if(ids.length>1)Object.assign(slot.position,{node:point,goal:point,x:POINTS[point][0],y:POINTS[point][1],path:[],sit:1,activity:'rest',lastState:'idle',testingActivity:true});
     layers.push([slot.position.y,()=>paintRoomActor(slot,i,'idle',t,0)]);
   }
   layers.sort((a,b)=>a[0]-b[0]).forEach(([,d])=>d());
   roomLight(sky,1);
   const rgba=g.getImageData(0,0,800,480).data;
   let lum=0,b=0;
   for(let k=0;k<rgba.length;k+=16){
     const light=.213*rgba[k]+.715*rgba[k+1]+.072*rgba[k+2];
     lum+=light;b+=light>158?1:0;
   }
   summaries.push({sky,id,light:Math.round(lum/96000),bright:b});
   pen.drawImage(canvas,j%2*560,Math.floor(j/2)*336,560,336);
  }
  images[sky+(index?'-atelier':'-homes')]=c.toDataURL('image/jpeg',.954)
 }
 return {summaries,images}
});
for(const [sky,src] of Object.entries(results.images))save('layout/'+sky+'.jpg',src);
console.log(results.summaries.map(s=>s.id+' '+s.sky+' '+s.light).join(' | '));
if(!process.argv[3])fs.writeFileSync('../evidence/skies.json',JSON.stringify(results.summaries,null,2));
}finally{await b.close()}})()
