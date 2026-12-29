// From room/: node ../tests/card-stools.cjs ./AI-2.5D-工作间.html
const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
  try{
    const page=await browser.newPage({offline:true});
    await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
    await page.goto(pathToFileURL(process.argv[2]).href);
    await page.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100,timeout:30000});
    console.log(await page.evaluate(()=>{
      const check=(ok,message)=>{if(!ok)throw Error(message)};
      const looks=[...Object.keys(CAST),'deepseek-amber','deepseek-dsh','gemini-starlight'];
      // Surveyed on the empty master, independently of the navigation graph.
      const chairs={seat4:100,seat5:218,seat6:79,seat7:205};
      const stats={looks:looks.length,seats:0,frames:0,bootChecks:0,minHem:Infinity,maxHem:0};
      canvas.width=1619;canvas.height=971;
      g.setTransform(1619/WIDTH,0,0,971/HEIGHT,0,0);
      const shoes=rearFootwork;
      rearFootwork=(slot,h,p,...rest)=>{
        if(p<.54||p>.74)return shoes(slot,h,p,...rest);
        const x=chairs[slot.position.node],sample=()=>g.getImageData(x-26,737,52,32).data;
        const base=sample();
        shoes(slot,h,p,...rest);
        const foot=sample();
        check(foot.every((v,i)=>v===base[i]),outfitKey(slot)+' boot crossed stool');
        stats.bootChecks++;
      };
      loadSlotOutfits({});
      for(const look of looks){
        const [id,skin]=look.split('-');
        loadOutfits(skin?{[id]:skin}:{});
        applyRoster([id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,4),true);
        const plan=roomPlan(),s=slots[0],a=s.position,states=slots.map(()=>'idle');
        for(const other of slots.slice(1))other.id='';
        const plate=apartmentPlate('morning');
        gathering=null;
        for(const node of plan.social.board){
          const rear=plan.cardBackSeats.includes(node),x=chairs[node],tag=look+'/'+node;
          Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],
            activity:'rest',approachView:rear?'away':'toward',testingActivity:true,lastState:'idle'});
          s.seatProp=null;s.anchorMemory=null;
          const h=standardCharacterHeight(s,a.y),poses=new Map();
          const sample=(y,w=35)=>g.getImageData(x-w,y,w*2,24).data;
          const draw=(t,room)=>{
            hitAreas=[];g.clearRect(0,0,sx(345),HEIGHT);
            if(!room)return paintRoomActor(s,0,'idle',t,.04);
            drawRoomPlate(plate);
            const layers=littleRoomLayers(plate,states,t,t);
            layers.push([a.y,()=>paintRoomActor(s,0,'idle',t,.04)]);
            layers.sort((a,b)=>a[0]-b[0]).forEach(([,paint])=>paint());
          };
          drawRoomPlate(plate);
          const empty=sample(rear?742:610);
          for(const [i,p] of [.19,.28,.4,.49,.55,.62,.72,.86,1,.86,.72,.62,.55,.49,.4,.28,.19].entries()){
            const t=1+i*.05;
            a.sit=p;a.path=i>8?[rear?'gameFrontLeft':'gameRearLeft']:[];
            draw(t,false);
            const pose=[s.drawnX,s.drawnBottom,s.drawnHeight,s.drawnTop];
            check(pose.every(Number.isFinite)&&h===standardCharacterHeight(s,a.y),tag+' size');
            if(poses.has(p))check(poses.get(p).every((v,j)=>Math.abs(v-pose[j])<.001),tag+' reversal');
            poses.set(p,pose);
            stats.frames++;
            if(p!==1)continue;
            check(Math.abs(s.drawnX-sx(x))<sx(2),tag+' off centre');
            if(rear){
              // Read the centre of the actual coat or skirt. Loose ribbons,
              // asymmetric tails and the bounds of the source tile are ignored.
              const pixels=g.getImageData(x-3,700,7,75).data;
              const hems=Array.from({length:7},(_,u)=>{
                for(let v=74;v>=0;v--)if(pixels[(v*7+u)*4+3]>190)return 700+v;
                return 0;
              });
              const hem=hems.sort((a,b)=>a-b)[3];
              check(hem>=726&&hem<=741,tag+' hem '+hem);
              stats.minHem=Math.min(stats.minHem,hem);stats.maxHem=Math.max(stats.maxHem,hem);
              const grip=tableGrip(node,0,s);
              check(grip.x>=10&&grip.x<=WIDTH-10,tag+' cropped card fan');
            }
            draw(t,true);
            const occupied=sample(rear?742:610);
            if(rear){
              const shade=occupied.some((v,j)=>j<70*4*4&&j%4===0&&empty[j]-v>8);
              check(shade,tag+' missing contact shade');
              check(occupied.slice(70*4*16).every((v,j)=>Math.abs(v-empty[70*4*16+j])<5),tag+' stool obscured');
            }else{
              check(occupied.every((v,j)=>Math.abs(v-empty[j])<5),tag+' legs crossed felt');
            }
            stats.seats++;
          }
        }
      }
      check(stats.seats===52&&stats.bootChecks===132,'missing looks or shoe passes');
      return stats;
    }));
  }finally{await browser.close()}
})();
