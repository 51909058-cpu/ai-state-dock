const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const out=await p.evaluate(()=>{
 const images={},rows=[],checks=[],errors=[],hands=[];
 Math.random=()=>.55;
 const check=(x,msg)=>{checks.push(!!x);if(!x)errors.push(msg)};
 const names={courtyard:['gpt'],bay:['deepseek'],qwen:['qwen'],glm:['glm'],kimi:['kimi'],grok:['grok'],doubao:['doubao'],minimax:['minimax'],attic:['claude'],gemini:['gemini'],duo:['gpt','claude'],quad:['gpt','deepseek','claude','gemini']};
 for(const [key,ids] of Object.entries(names)){
   applyRoster(ids,true);
   const plan=roomPlan(),layout=ROOM_ANCHORS.rooms[key];
   check(plan.stationKey===key,key+' configuration');
   const plate=apartmentPlate('morning');drawRoomPlate(plate);
   littleRoomLayers(plate,slots.map(()=>'idle'),0,0).sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
   images[key]=canvas.toDataURL('image/jpeg',.954);
   for(const [node,v] of Object.entries({...layout.seats,...layout.stations})){
     const mark=key+'/'+node;
     check(equalPoint(POINTS[node],[sx(v.floor[0]),sy(v.floor[1])]),mark+' floor');
     if(v.support)check(equalPoint(plan.seating[node].slice(1,3),v.support),mark+' cushion');
     if(v.screen)check(plan.geometry.monitors[+node.slice(4)].every((x,j)=>x===scaleRect(v.screen)[j]),mark+' screen');
     if(v.surface)check(plan.surfaces[node]===v.surface,mark+' surface');
     if(v.backCut!==undefined)check(!!plan.layers[v.backCut],mark+' backrest mask');
     if(!v.support){
       const a=slots[0].position;
       for(const s of slots.slice(1))s.id='';
       a.testingActivity=true;a.lastState='idle';
       setDestination(a,node,v.actions[0]);
       for(let j=0;j<700&&(a.node!==node||a.path.length);j++)updatePosition(slots[0],0,'idle',slots,j*.04,.04);
       check(atStation(a),mark+' approach');
       const x=a.x;a.x+=1;check(!atStation(a),mark+' drift');a.x=x;
       a.pendingGoal={};check(!atStation(a),mark+' queued');a.pendingGoal=null;
       a.courtesy={};check(!atStation(a),mark+' yielding');a.courtesy=null;
       check(!atStation(a,'rest'),mark+' wrong activity');
     }
   }
 }
 let drawing=false,painted=false,overlays=[];
 for(const method of ['drawImage','fill','fillRect','stroke','fillText']){
  const orig=g[method].bind(g);
  g[method]=function(...args){
   if(drawing){
    if(method==='drawImage')painted=true;
    else if(painted)overlays.push(method);
   }
   return orig(...args)
  }
 }
 let samples=0;
 const whoList=[...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight'];
 for(const who of whoList){
  const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});
  for(const size of [1,2,4]){
   const ids=[id,...Object.keys(CAST).filter(x=>x!==id)].slice(0,size);
   applyRoster(ids,true);
   const plan=roomPlan(),key=plan.stationKey;
   for(const [node,v] of Object.entries(plan.anchors.seats)){
    const index=v.role==='desk'?+node.slice(4):0,list=ids.slice();[list[index],list[0]]=[list[0],list[index]];
    applyRoster(list,true);
    const slot=slots[index],a=slot.position;
    Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],sit:1,testingActivity:true});
    const mark=who+'/'+key+'/'+node;
    let count=0;
    const actions=v.actions.filter(x=>['rest','watch','pcgame','work','deskWait'].includes(x));
    if(!actions.length)actions.push('discuss');
    for(const act of actions){
      a.activity=act;
      const state=act==='work'?'coding':act==='deskWait'?'waiting':act==='discuss'?'coding':'idle';
      for(const t of [0,.22,.65,1.76,2.35,3.14,5.8,8.7]){
        g.setTransform(5/6,0,0,5/6,0,0);hitAreas=[];overlays=[];painted=false;drawing=true;
        paintRoomActor(slot,index,state,t,.04);
        drawing=false;
        check(painted&&!overlays.length&&!slot.seatProp,mark+' '+act+' @'+t+' '+overlays);
        check(!atStation(a,'tea')&&!atStation(a,'signature'),mark+' floor prop');
        samples++;count++;
        if(slot.deskTrace){
          const trace=slot.deskTrace,[mx,my,span]=v.surface;
          if(v.seatEdge){
            const [edge,rim]=v.seatEdge;
            if(v.dock==='pearl-chair'){
              check(trace.sole>sy(v.support[1])&&trace.sole<=sy(rim),mark+' shoe behind rim '+act+' '+t);
              check(v.view==='back'&&slot.uniformHeadTrace?.art==='dragon/walk-away',mark+' same rear drawing');
              check(Math.abs(trace.at[0]-sx(v.screen[0]+v.screen[2]/2))<=1,mark+' monitor axis');
            }else check(trace.foot?.heel>=sx(edge+3)&&trace.foot.sole>=sy(rim+26),mark+' dangling feet '+act+' '+t);
          }
          const offset=Math.abs(trace.hand[1]-sy(my)),dx=Math.abs(trace.hand[0]-sx(mx));
          if(act==='work'&&!t)hands.push([who,+dx.toFixed(2),+offset.toFixed(2)]);
          check(dist(trace.at,[sx(v.support[0]),sy(v.support[1])])<.02,mark+' support error');
          check(dx<=sx(span)&&offset<=3.8,mark+' keyboard '+offset);
        }
      }
    }
    rows.push({who,key,node,count});
   }
  }
 }
 return {images,report:{seats:rows.length,samples,checks:checks.length,passed:checks.filter(Boolean).length,errors,hands,rows}}
});
fs.mkdirSync('../evidence/anchors',{recursive:true});
for(const [k,pic] of Object.entries(out.images))save('anchors/'+k+'.jpg',pic);
const {rows,errors,...summary}=out.report;
console.log(summary,errors.slice(0,10));
fs.writeFileSync('../evidence/anchor-check.json',JSON.stringify(out.report,null,2));
if(errors.length||rows.length!==312||summary.hands.length!==1)process.exitCode=1;
}finally{await b.close()}})()
