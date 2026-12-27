const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
try{const p=await browser.newPage({offline:true,viewport:{width:1440,height:940}});p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);
await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100,timeout:16000});
const fs=require('fs');const report=await p.evaluate(()=>{
const looks=['gpt','deepseek','claude','gemini','glm','grok','doubao','qwen','minimax','kimi','deepseek-amber','deepseek-dsh','gemini-starlight'];

// Force one CPU rasterizer throughout the readback comparison.
g=styleMakeCanvas(canvas.width,canvas.height).getContext('2d',{willReadFrequently:true});
const check=(pass,msg)=>{if(!pass)throw Error(msg)};
let cases=0,knees=0,dips=0,frames=0;
const actual=paintKnees;
paintKnees=(...args)=>{knees++;return actual(...args)};
for(const look of looks){
 const [id,skin]=look.split('-');loadOutfits(skin?{[id]:skin}:{});
 for(const n of [1,2,4]){
   applyRoster([id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,n),true);
   for(const s of slots.slice(1))s.id='';
   const s=slots[0],a=s.position,plan=roomPlan(),node=plan.leisure?.sofa?.[0]||'seat0',site=plan.anchors.seats[node],seat=plan.seating[node];
   Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],activity:'rest',direction:'front',facing:1,testingActivity:true,lastState:'idle',nextAt:1e7});
   setResidentState(s,'idle');s.performance=null;s.anchorMemory=null;
   const plate=apartmentPlate('morning'),h=standardCharacterHeight(s,a.y),name=look+' '+n;
   const pressure=seat[0]!=='back'&&site.role==='sofa';
   const start=knees;
   const heights=new Map();
   let original;
   for(const sit of [0,.42,.52,.56,.61,.7,.81,.92,1,.92,.81,.7,.61,.56,.52,.42,0]){
     a.sit=sit;hitAreas=[];g.resetTransform();g.clearRect(0,0,canvas.width,canvas.height);drawRoomPlate(plate);
     const layers=[];loadCushions(plate,plan,layers);
     check(layers.length===Number(pressure&&sit>.58),name+' cushion layers '+sit);
     for(const [,draw] of layers)draw();
     const x=Math.round(sx(site.support[0])*canvas.width/WIDTH);
     const y=Math.round(sy(site.support[1])*canvas.height/HEIGHT);
     if(sit===0||sit===1){
       const pixels=g.getImageData(x-75,y-28,150,56).data;
       if(!original)original=pixels;
       const delta=pixels.reduce((sum,v,i)=>sum+Math.abs(v-original[i]),0);
       if(sit===1&&pressure){check(delta>2000,name+' missing deformation');dips++}
       else check(delta===0,name+' moved unloaded or masked furniture '+sit+' '+delta+' '+Math.max(...pixels.map((v,i)=>Math.abs(v-original[i]))));
     }
     paintRoomActor(s,0,'idle',1.65,0);
     check(Math.abs(standardCharacterHeight(s,a.y)-h)<.01,name+' changed scale');
     if(heights.has(sit))check(Math.abs(heights.get(sit)-s.drawnHeight)<.01,name+' different rise height '+sit);
     heights.set(sit,s.drawnHeight);
     check([s.drawnTop,s.drawnBottom,s.drawnX].every(Number.isFinite),name+' invalid bounds');
     frames++;
   }
   if(seat[0]==='front')check(knees>start,name+' missing knee layer');
   else check(knees===start,name+' unexpected replacement');
   cases++;
 }
}
return {cases,frames,dips,knees};
});console.log(report);}finally{await browser.close()}})()
