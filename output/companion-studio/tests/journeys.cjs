const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const assert=require('node:assert/strict');
const fps=process.argv.includes('--rates');
const report=await p.evaluate(rates=>{
 let t=0,steps=0,maxStride=0,leastGap=1e4,maxStall=0,overlaps=0;
 const cases=[],errors=[],choices=['gpt','deepseek','claude','gemini'];
 const targets=(n,group)=>Array.from({length:n},(_,i)=>group+i);
 function run(start,end,dt=.06){
  applyRoster(choices.slice(0,start.length),true);
  const actors=slots.filter(s=>s.id),plan=roomPlan();
  const tag=start.join(',')+' → '+end.join(',');
  const waits=actors.map(()=>0);
  let held=0,min=1e3,conflict=0,finished=false,blocked=null,frame=0;
  const info=()=>actors.map(({position:a})=>[a.node,a.goal,a.path[0],Math.round(a.x),Math.round(a.y),+a.sit.toFixed(2),a.activity,a.trafficAction,a.pendingGoal?.to,a.courtesy?.peer,a.routeIssue]);
  const act=n=>n.startsWith('desk')?'work':n.startsWith('seat')?'rest':'roam';
  for(const [i,s]of actors.entries()){
    const a=s.position,k=start[i];
    Object.assign(a,{node:k,goal:k,x:POINTS[k][0],y:POINTS[k][1],path:[],sit:plan.seating[k]?1:0,
      lastState:'idle',testingActivity:true,activity:act(k),nextAt:0});
  }
  for(const [i,s]of actors.entries())setDestination(s.position,end[i],act(end[i]));
  for(;frame*dt<39;frame++){
   t+=dt;steps++;
   for(const [i,s]of actors.entries()){
    const a=s.position,x=a.x,y=a.y,sit=a.sit;
    updatePosition(s,i,'idle',slots,t,dt);
    const dl=Math.hypot(a.x-x,a.y-y);
    maxStride=Math.max(maxStride,dl);
    if(dl>NAV_WALK_SPEED*dt+.03||!Number.isFinite(dl))errors.push([tag,'step',frame,dl]);
    if(dl>.01&&!floorGeometry.routeClear([[x,y],[a.x,a.y]],movementSurface(plan).holes).ok)errors.push([tag,'furniture',frame,i,info()]);
    if(a.sit>.001&&(!plan.seating[a.node]||!equalPoint([a.x,a.y],POINTS[a.node])))errors.push([tag,'phantom seat',frame,i]);
    waits[i]=dl<.001&&Math.abs(sit-a.sit)<.0001&&!movementArrived(a)?waits[i]+dt:0;
    if(waits[i]>held){held=waits[i];blocked=info()}
   }
   const seats=actors.filter(s=>s.position.sit>.001).map(s=>s.position.node);
   if(new Set(seats).size!==seats.length)conflict++;
   for(let i=0;i<actors.length;i++)for(let j=0;j<i;j++){
     const d=dist(trafficFoot(actors[j].position).p,trafficFoot(actors[i].position).p);
     min=Math.min(min,d);
   }
   if(actors.every(({position:a},i)=>movementArrived(a)&&a.node===end[i]&&a.goal===end[i]&&(!plan.seating[a.node]||a.sit>.999))){
     finished=true;break;
   }
  }
  maxStall=Math.max(held,maxStall);leastGap=Math.min(min,leastGap);overlaps+=conflict;
  cases.push({tag,dt,duration:+(frame*dt).toFixed(2),held:+held.toFixed(2),min:+min.toFixed(2),finished,conflict,...(!finished||held>6||min<19?{blocked,end:info()}:{})});
 }
 for(const [a,b]of [
  [['desk0','desk1'],['seat3','seat4']], [['desk0','seat4'],['seat3','desk1']],
  [['desk0','water'],['seat0','desk1']],[['seat4','east'],['desk0','seat3']],
  [['seat0','seat1'],['seat1','seat0']],[['desk0','desk1'],['desk1','desk0']],
  [['seat3','seat4'],['seat4','seat3']], [['seat5','seat6'],['seat6','seat5']],
  [['seat0','seat6'],['seat5','seat1']],[['seat4','desk0'],['desk1','seat3']],
  [['west','east'],['east','west']], [['water','music'],['desk0','seat0']],
  [['seat0','seat1','seat2','seat3'],['desk0','desk1','desk2','desk3']],
  [['desk0','desk1','desk2','desk3'],['seat3','seat2','seat1','seat0']],
  [['seat4','seat5','seat6','seat7'],['desk0','desk1','desk2','desk3']],
  [['desk0','desk1','desk2','desk3'],['seat4','seat5','seat6','seat7']],
  [['seat3','seat2','desk2','desk3'],['desk0','desk1','seat1','seat0']],
  [['seat5','seat6','desk2','desk3'],['desk0','desk1','seat4','seat7']],
  [['desk0','seat1','seat2','desk3'],['seat3','desk1','desk2','seat0']],
  [['seat0','seat1','seat2','seat3'],['seat3','seat2','seat1','seat0']],
  [['desk0','desk1','desk2','desk3'],['desk3','desk2','desk1','desk0']],
  [['seat4','seat5','seat6','seat7'],['seat7','seat6','seat5','seat4']],
  [['seat0','seat4','seat7','east'],['desk0','desk1','desk2','desk3']],
  [['west','east','south','window'],['seat2','seat0','seat1','seat3']],
  [['seat5','seat6','desk2'],['desk0','desk1','seat4']],
  [['seat0','desk1','seat2'],['seat3','desk2','seat4']],
  [['desk0','seat0','seat7'],['seat4','desk1','desk2']],
  [['west','seat3','desk2'],['east','seat0','seat5']]
 ])for(const dt of rates)run(a,b,dt);
 return {total:cases.length,steps,maxStride,leastGap,maxStall,overlaps,errors:errors.slice(0,20),cases};
},fps?[1/120,1/75,1/60,1/50,1/40,1/30,1/25,1/24,1/20,1/16,1/15,1/12,.09]:[.06]);
fs.writeFileSync(fps?'../evidence/journeys-rates.json':'../evidence/journeys.json',JSON.stringify(report,null,2));
const {cases,...summary}=report;
console.log(summary);
const issues=cases.map((c,i)=>!c.finished||c.min<19||c.held>7||c.conflict?[i,c.tag,c.finished,c.held,c.min]:null).filter(Boolean);
console.log(issues);assert.deepEqual(report.errors,[]);assert(!issues.length);
}finally{await b.close()}})()
