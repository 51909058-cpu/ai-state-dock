const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert'),{pathToFileURL}=require('url'),{chromium}=require('playwright-core');
const f=path.resolve(process.argv[2]);
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try{
 const p=await b.newPage({offline:true}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;Math.random=()=>.37;});
 await p.goto(pathToFileURL(f).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true');
 const data=await p.evaluate(()=>{
  const results=[],pictures=[];
  const suites=[
   ['gpt','seat0','watch'],['claude','seat0','rest'],['deepseek','water','water'],
   ['deepseek-amber','water','water'],['gemini','pet','pet'],['glm','seat0','rest'],
   ['qwen','water','tea'],['kimi','music','music'],['grok','desk0','pcgame'],
   ['doubao','water','tea'],['minimax','seat0','watch'],['dsh','water','water']
  ];
  const set=(who)=>{
    const [id,skin]=who.split('-');
    applyRoster([id,id==='gpt'?'deepseek':'gpt'],true);
    loadOutfits(skin?{[id]:skin}:{});
    slots[1].id='';
    return slots[0];
  };
  for(const [who,node,act] of suites){
   const slot=set(who),a=slot.position; const [x,y]=POINTS[node];
   Object.assign(a,{node,x,y,sit:seatFor({...a,node,path:[]})?1:0,activity:act,path:[],nextAt:1e6,facing:1,direction:'right',lastState:'idle'});
   const log=[];
   const routines={stagePersonal,drawOriginalCat,drawRiceMeal,paintResidentDrink};
   paintResidentDrink=(...args)=>{log.push("attached-drink");return routines.paintResidentDrink(...args)};
   stagePersonal=(...args)=>{log.push('local-prop');return routines.stagePersonal(...args)};
   drawOriginalCat=(...args)=>{log.push('original-cat');return routines.drawOriginalCat(...args)};
   drawRiceMeal=(...args)=>{log.push('bowl-and-spoon');return routines.drawRiceMeal(...args)};
   const list=[];
   try{
    const ages=[.01,.3,.78,1.43,1.91,2.81,3.12,4.73,8.1,10.52];
    for(const age of ages){
     log.length=0;
     hitAreas.length=0;const plate=apartmentPlate('morning');
     g.setTransform(5/6,0,0,5/6,0,0);
     drawRoomPlate(plate);
     const layers=littleRoomLayers(plate,['idle'],age,age);
     layers.push([a.y,()=>paintRoomActor(slot,0,'idle',age,1/60)]);
     layers.sort((x,y)=>x[0]-y[0]);layers.forEach(([,run])=>run());
     const ctx=slot.uniformHeadTrace;
     list.push({age,detail:log.slice(),headRatio:ctx?.ratio,art:ctx?.art});
     if(age===1.91||age===4.73&&act==='water'){
       const c=document.createElement('canvas');c.width=176;c.height=158;
       c.getContext('2d').drawImage(canvas,Math.max(0,Math.min(624,Math.round(x/1.2)-88)),Math.max(0,Math.round(y/1.2)-134),176,158,0,0,176,158);
       pictures.push({who,age,img:c.toDataURL()});
     }
    }
   }finally{stagePersonal=routines.stagePersonal;drawOriginalCat=routines.drawOriginalCat;drawRiceMeal=routines.drawRiceMeal;paintResidentDrink=routines.paintResidentDrink;}
   results.push({who,act,tag:residentMicroScene[slot.id],list});
  }
  const trials=[];
  for(const who of ['deepseek','deepseek-amber','dsh']){
   const slot=set(who),a=slot.position;
   const prepare=()=>{
     finishPreviewTrial(activityClock);pendingTrial=null;
     const [x,y]=POINTS.water;
     Object.assign(a,{node:'water',x,y,sit:0,activity:'roam',goal:null,path:[],nextAt:1e8,facing:1,direction:'right',lastState:'idle'});
     slot.state='idle';slot.performance=null;
   };
   paceControl.value='test';
   prepare();
   let now=(renderAt.previous||performance.now())+200;
   const step=()=>{now+=1000/30;renderAt(now);};
   pendingTrial='rice';let ageStart=null,elapsed=null,states=[];
   for(let i=0;i<410;i++){
    step();
    if(previewTrial?.kind==='rice'&&previewTrial.holdUntil!=null){
      ageStart??=now;
      states.push(riceMealPose((now-ageStart)/1000));
    }
    if(ageStart!==null&&!previewTrial){elapsed=(now-ageStart)/1000;break;}
   }
   const bites=[1,2,3].map(bite=>states.some(x=>x.bite===bite&&x.lift>.96&&x.chew>0));
   prepare();pendingTrial='rice';for(let i=0;i<90;i++)step();
   const wasActive=previewTrial?.kind==='rice';
   pendingTrial='stop';step();
   const stopped=wasActive&&!previewTrial&&!a.testingActivity;
   prepare();
   const auto=[];
   for(const pace of ['test','low','medium','high']){
    paceControl.value=pace;
    a.activity='water';a.node='water';a.nextAt=0;a.goal='water';a.path=[];a.lastState='idle';
    updatePosition(slot,0,'idle',slots,30,1/60);
    auto.push({pace,seconds:(a.nextAt-30)*activityPaces[pace]});
   }
   trials.push({who,elapsed,bites,stopped,auto});
  }
  return {pictures,results,trials};
 });
 for(const q of data.pictures){fs.writeFileSync(path.join(__dirname,'role-'+q.who+'-'+q.age+'.png'),Buffer.from(q.img.split(',')[1],'base64'));delete q.img;}
 const sha256=crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 fs.writeFileSync(path.join(__dirname,'details.json'),JSON.stringify({sha256,errors,...data},null,2));
 console.log(JSON.stringify({sha256,errors,details:data.results.map(x=>[x.who,x.tag,x.list.reduce((n,s)=>n+s.detail.length,0)]),trials:data.trials}));
 assert.deepStrictEqual(errors,[]);
 // Claude no longer draws the seated book prop, and the three rice roles use
 // their original 12-frame front sheets instead of a composited arm/prop.
 // Their timing/pose contract is still verified by the rice trials below.
 const noCompositedDetail=new Set(['claude','deepseek','deepseek-amber','dsh']);
 assert(data.results.every(q=>(noCompositedDetail.has(q.who)||q.list.some(r=>r.detail.length))&&q.list.every(r=>r.headRatio===1)),'missing role detail or non-rigid head');
 assert(data.trials.every(q=>q.elapsed>=10.55&&q.elapsed<=10.71&&q.bites.every(Boolean)&&q.stopped&&q.auto.every(x=>Math.abs(x.seconds-10.6)<.01)),'meal timing, pauses or interrupt failed');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
