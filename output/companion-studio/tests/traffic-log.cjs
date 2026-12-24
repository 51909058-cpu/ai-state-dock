const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const rows=await p.evaluate(()=>{
let seed=87325191;Math.random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const rows=[];let t=0;
for(const n of [2,3,4])for(let repeat=0;repeat<3;repeat++){
 applyRoster(['gpt','deepseek','claude','gemini'].slice(0,n),true);
 const layout=currentSharedLayout(),actors=slots.slice(0,n),waiting=actors.map(()=>0),dt=.08,frames=7500;
 const history=[];const info=()=>actors.map(({position:a})=>[a.node,a.goal,a.path[0],Math.round(a.x),Math.round(a.y),+a.sit.toFixed(2),a.activity,a.trafficAction,a.pendingGoal?.to]);let closest;let overlap=0,stall=0,min=1e3,groups=new Set(),peak=null;
 for(let k=0;k<frames;k++){
 t+=dt;
 const states=actors.map((s,i)=>k>=frames-520?'parallel': k<800?'idle': (k+173*i+repeat*57)%840<137?'coding':(k+173*i+repeat*57)%840<199?'waiting':'idle');
 for(const [i,s] of actors.entries()){
 const a=s.position,x=a.x,y=a.y;
 updatePosition(s,i,states[i],slots,t,dt);
 waiting[i]=a.path.length&&a.sit<.001&&Math.hypot(x-a.x,y-a.y)<.001?waiting[i]+dt:0;
 if(waiting[i]>stall){stall=waiting[i];peak={k,i,states,detail:info(),nodes:actors.map(({position:b})=>[b.node,b.goal,b.path[0],b.trafficAction])}}
 }
 updateSharedActivities(layout,slots,states,t,'auto',false,Math.random,t);
 if(gathering?.phase==='active')groups.add(gathering.kind);
 if(false&&k>3060&&k<3230&&k%16===0)history.push([k,...actors.slice(0,2).map(s=>{const a=s.position;return [a.node,a.goal,a.path.slice(0,3),a.trafficAction,a.courtesy,Math.round(a.x),Math.round(a.y),a.blockedFor,a.collisionWait]})]);
 if((n===2&&repeat===1&&k>=6150||n===4&&repeat===2&&k>865&&k<1120)&&k%6===0)history.push([k,...actors.map(({position:a})=>[a.node,a.goal,a.path[0],Math.round(a.x*10)/10,Math.round(a.y*10)/10,+a.sit.toFixed(2),a.activity,a.routeIssue,a.lastState,a.courtesy?.peer, a.pendingGoal?.to, a.trafficAction])]);
 const seats=actors.filter(s=>s.position.sit>.001).map(s=>s.position.node);
 if(new Set(seats).size!==seats.length)overlap++;
 for(let i=0;i<n;i++)for(let j=0;j<i;j++){const d=dist(trafficFoot(actors[i].position).p,trafficFoot(actors[j].position).p);if(d<min){min=d;closest=[k,i,j,info()]}}
 }
 const home=actors.every((s,i)=>s.position.node==='desk'+i&&s.position.sit>.999);
 rows.push({n,repeat,frames,stall:+stall.toFixed(2),overlap,min:+min.toFixed(2),groups:[...groups],home,peak,history,closest,end:info()})
}
return rows});
fs.writeFileSync('../evidence/traffic-log.json',JSON.stringify(rows,null,2));console.log(rows.map(({n,stall,overlap,min,home,groups})=>[n,stall,overlap,min,home,groups.length]));
if(rows.some(r=>r.overlap||!r.home||r.stall>10||r.min<19))process.exitCode=1
}finally{await b.close()}})()
