const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
try{const p=await browser.newPage({offline:true,viewport:{width:1440,height:940}});p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);
await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100,timeout:16000});
const report=await p.evaluate(()=>{
const looks=['gpt','deepseek','claude','gemini','glm','grok','doubao','qwen','minimax','kimi','deepseek-amber','deepseek-dsh','gemini-starlight'];

// Force one CPU rasterizer throughout the readback comparison.
g=styleMakeCanvas(canvas.width,canvas.height).getContext('2d',{willReadFrequently:true});
const check=(pass,msg)=>{if(!pass)throw Error(msg)};
let cases=0,knees=0,dips=0,frames=0,cinema=0;
function checkCinema(slot,plate,name){
 const a=slot.position,left=a.node==='seat3',x=left?149:310;
 const fx=canvas.width/1619,fy=canvas.height/971;
 const sample=(u,v,w,h)=>g.getImageData(Math.round(u*fx),Math.round(v*fy),Math.round(w*fx),Math.round(h*fy)).data;
 // Independent windows on the artwork: exposed back above the piping,
 // fabric below it, the rigid embroidered panel and the outer grip.
 const read=()=>[sample(x-10,left?667:674,20,6),sample(x-22,left?694:701,44,7),
    sample(x-32,746,64,32),sample(left?52:340,642,64,43)];
 const delta=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0);
 const render=(mode,body)=>{
   a.activity=mode;
   gathering={kind:mode,phase:'active',members:[slot],realStarted:0};
   hitAreas=[];drawRoomPlate(plate);
   const layers=littleRoomLayers(plate,slots.map(()=>'idle'),1.65,1.65);
   if(body)layers.push([a.y,()=>paintRoomActor(slot,0,'idle',1.65,0)]);
   layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
   return read();
 };
 drawRoomPlate(plate);
 const frame=read()[2];
 paintRoomActor(slot,0,'idle',1.65,0);
 const art=read(),loaded=render('watch',false),watch=render('watch',true);
 slot.seatProp={kind:'console',since:0};
 const game=render('console',true);
 check(delta(art[1],loaded[1])>500,name+' no body at pad');
 for(const view of [watch,game]){
   check(delta(art[0],view[0])<20,name+' back lost above pad');
   check(delta(loaded[1],view[1])<20,name+' hair through pad');
   check(delta(frame,view[2])<20,name+' rigid frame moved');
 }
 check(delta(watch[3],game[3])>500,name+' hidden controller');
 gathering=null;a.activity='rest';slot.seatProp=null;
 cinema++;
}
const actual=paintKnees;
paintKnees=(...args)=>{knees++;return actual(...args)};
for(const look of looks){
 const [id,skin]=look.split('-');loadOutfits(skin?{[id]:skin}:{});
 for(const n of [1,2,4]){
   applyRoster([id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,n),true);
   for(const s of slots.slice(1))s.id='';
   const s=slots[0],a=s.position,plan=roomPlan();
   const seats=Object.entries(plan.anchors.seats).filter(([,site])=>['sofa','cinema'].includes(site.role));
   check(seats.length===(n===1?1:4),'soft seats missing '+look+' '+n);
   for(const [node,site] of seats){
   const seat=plan.seating[node];
   Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],activity:'rest',direction:'front',facing:1,testingActivity:true,lastState:'idle',nextAt:1e7});
   setResidentState(s,'idle');s.performance=null;s.anchorMemory=null;
   const plate=apartmentPlate('morning'),h=standardCharacterHeight(s,a.y),name=look+' '+n+' '+node;
   const start=knees;
   const heights=new Map();
   let original;
   for(const sit of [0,.42,.52,.56,.61,.7,.81,.92,1,.92,.81,.7,.61,.56,.52,.42,0]){
     a.sit=sit;hitAreas=[];g.resetTransform();g.clearRect(0,0,canvas.width,canvas.height);drawRoomPlate(plate);
     const layers=[];loadCushions(plate,plan,layers);
     const stationary=n===2?2:0;
     check(layers.length===stationary+Number(site.role!=='cinema'&&sit>.58),name+' cushion layers '+sit);
     if(sit===1&&site.view==='back')check(layers[0][0]>a.y,name+' roll drawn behind actor');
     for(const [,draw] of layers)draw();
     const x=Math.round(sx(site.support[0])*canvas.width/WIDTH);
     const seam=site.role==='cinema'?site.support[1]-8:n===4?697:id==='claude'&&n===1?572:site.support[1];
     const y=Math.round(sy(seam)*canvas.height/HEIGHT);
     if(sit===0||sit===1){
       const pixels=g.getImageData(x-75,y-28,150,56).data;
       if(!original)original=pixels;
       const delta=pixels.reduce((sum,v,i)=>sum+Math.abs(v-original[i]),0);
       if(sit===1){check(delta>2000,name+' missing deformation');dips++}
       else check(delta===0,name+' moved unloaded or masked furniture '+sit+' '+delta+' '+Math.max(...pixels.map((v,i)=>Math.abs(v-original[i]))));
     }
     paintRoomActor(s,0,'idle',1.65,0);
     if(sit===1&&site.role==='cinema'){
       const loaded=s.drawnTop,span=s.drawnHeight,apply=cushionSink;
       try{
         cushionSink=()=>0;paintRoomActor(s,0,'idle',1.65,0);
         check(loaded-s.drawnTop>=sy(28)&&loaded-s.drawnTop<=sy(31),name+' wrong TV seat recess');
         check(Math.abs(span-s.drawnHeight)<.01,name+' TV pose stretched');
       }finally{cushionSink=apply;}
       checkCinema(s,plate,name);
     }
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
}
check(cinema===26,'incomplete cinema wardrobe');
return {cases,frames,dips,knees,cinema};
});console.log(report);}finally{await browser.close()}})()
