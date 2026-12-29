// From room/: node ../tests/table-contacts.cjs ./AI-2.5D-工作间.html
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
 try{
  const page=await browser.newPage({offline:true});
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await page.goto(pathToFileURL(process.argv[2]).href);
  await page.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
  console.log(await page.evaluate(()=>{
   const looks=['gpt','deepseek','deepseek-dsh','deepseek-amber','claude','gemini','gemini-starlight','glm','qwen','kimi','grok','doubao','minimax'];
   const original=playingCard;
   let capture=false,flight,checks=0,native=0,worst=0,frames=0;
   const check=(yes,reason)=>{if(!yes)throw Error(reason)};
   playingCard=(ctx,x,y,...args)=>{
     const p=ctx.getTransform().transformPoint({x,y});
     if(capture)flight=[p.x*WIDTH/canvas.width,p.y*HEIGHT/canvas.height];
     original(ctx,x,y,...args);
   };
   loadSlotOutfits({});
   for(const look of looks){
     const [id,skin]=look.split('-');loadOutfits(skin?{[id]:skin}:{});
     for(const n of [2,4]){
       applyRoster([id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,n),true);
       const plan=roomPlan(),nodes=plan.social.board;
       for(const [i,node] of nodes.entries()){
         for(const [j,s] of slots.slice(0,n).entries()){
           const goal=nodes[(i+j)%n];
           Object.assign(s.position,{node:goal,goal,x:POINTS[goal][0],y:POINTS[goal][1],sit:1,
             activity:'board',path:[],testingActivity:true,lastState:'idle'});
           s.seatProp=null;s.anchorMemory=null;
         }
         const s=slots[0],states=slots.map(()=>'idle');
         const hasSheet=n===2&&!!residentPoseImage(s,'cards');
         const mark=look+'/'+node;
         gathering={kind:'board',members:slots.slice(0,n),phase:'active',realStarted:0,turn:0,turnAt:0};
         let release;
         for(const t of [0,.379999,.38,.61,.85]){
           hitAreas=[];capture=t===.38;flight=null;
           const plate=apartmentPlate('morning');drawRoomPlate(plate);
           const layers=littleRoomLayers(plate,states,t,t);
           for(let j=0;j<n;j++){
             layers.push([slots[j].position.y,()=>paintRoomActor(slots[j],j,'idle',t,.04)]);
           }
           layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
           if(t===.379999){
             if(hasSheet){
               check(s.seatProp?.kind==='deal'&&s.uniformHeadTrace.frame===4,mark+' missing sleeve');
               native++;
             }
             const grip=hasSheet?s.seatProp:tableGrip(node,boardCardMotion(t/2).reach,s);
             release=[grip.x,grip.y];
           }
           if(capture){
             check(flight&&release,mark+' missing release');
             const gap=dist(release,flight);
             check(gap<.01,mark+' disconnected '+gap);
             check(flight[0]>0&&flight[0]<WIDTH&&flight[1]>0&&flight[1]<HEIGHT,mark+' outside');
             worst=Math.max(worst,gap);checks++;
           }
           frames++;
         }
         gathering=null;
       }
     }
   }
   check(native===22&&checks===78,'missing seat');
   return {checks,native,frames,maxReleaseGap:+worst.toFixed(5)};
  }));
 }finally{await browser.close()}
})();
