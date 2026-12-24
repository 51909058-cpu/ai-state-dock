const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const assert=require('node:assert/strict');
const result=await p.evaluate(()=>{
 const errors=[],homes=[],seats=new Set(),desks=new Set();
 let frames=0,routes=0,edges=0;
 const problem=(id,msg)=>{if(errors.length<80)errors.push(id+' '+msg)};
 for(const id of Object.keys(personalLayouts)){
  applyRoster([id],true);
  const plan=roomPlan(),r=plan.anchors;
  const s=slots[0],a=s.position;
  const named=Object.keys(POINTS),cases=[];
  const spot=n=>r.seats[n]||r.stations[n];
  const act=n=>spot(n)?.actions[0]||'roam';
  desks.add(r.seats.desk0.support.join(','));
  seats.add(r.seats.seat0.support.join(','));
  for(const pair of plan.paths.split(' ')){
    const [l,h]=pair.split('-');
    if(!ADJACENT[l].includes(h)||!ADJACENT[h].includes(l))problem(id,'dropped edge '+pair);
    if(!floorGeometry.routeClear([plan.points[l],plan.points[h]],plan.obstacles).ok)problem(id,'blocked edge '+pair);
    edges++;
  }
  const floor=movementSurface(plan);
  if(!floor.regions.length||!floor.points.length)problem(id,'no free floor');
  for(const from of named)for(const to of named){
   if(from===to)continue;
   const tag=from+'→'+to,at=POINTS[from],state=to==='desk0'?'coding':'idle';
   Object.assign(a,{x:at[0],y:at[1],node:from,goal:from,sit:r.seats[from]?1:0,
    path:[],pendingGoal:null,routeIssue:null,courtesy:null,activity:act(from),testingActivity:true,lastState:state,actionLead:0});
   if(!setDestination(a,to,act(to))){problem(id,tag+' '+a.routeIssue);continue}
   const path=[at,...a.path.map(navAt)];
   if(!floorGeometry.routeClear(path,floor.holes)?.ok)problem(id,tag+' route intersects furniture');
   let ok=false,prev=at,maxStride=0;
   for(let k=0;k<970;k++){
     updatePosition(s,0,state,slots,k/25,.04);frames++;
     const pt=[a.x,a.y],stride=Math.hypot(pt[0]-prev[0],pt[1]-prev[1]);
     if(!Number.isFinite(stride)||stride>12){problem(id,tag+' jump '+stride);break}
     maxStride=Math.max(maxStride,stride);
     if(stride&&!floorGeometry.routeClear([prev,pt],floor.holes).ok){problem(id,tag+' step collides');break}
     prev=pt;
     if(movementArrived(a)&&a.node===to&&(r.seats[to]?a.sit>=.999:a.sit<=.001)){ok=true;break}
   }
   if(!ok)problem(id,tag+' did not reach '+a.node);
   cases.push({from,to,ok,maxStride});routes++;
  }
  homes.push({id,art:plan.art,nodes:named.length,edges:plan.paths.split(' ').length,
    blocks:floor.holes.length,routes:cases.length,arrivals:cases.filter(c=>c.ok).length,
    maxStride:Math.max(...cases.map(c=>c.maxStride))})
 }
 return {homes,frames,routes,edges,desks:desks.size,seats:seats.size,errors}
});
fs.writeFileSync('../evidence/homes-check.json',JSON.stringify(result,null,2));
console.log(result.frames,result.routes,result.edges,result.errors.slice(0,6));
assert.equal(result.seats,10);assert.equal(result.desks,10);
assert(result.homes.every(o=>o.routes===o.nodes*(o.nodes-1)&&o.arrivals===o.routes));
assert.deepEqual(result.errors,[]);
}finally{await b.close()}})()
