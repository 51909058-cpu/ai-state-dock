const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const assert=require('node:assert/strict');
const evidence=await p.evaluate(()=>{
 let now=performance.now(),seed=613;
 Object.defineProperty(performance,'now',{value:()=>now});
 Math.random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
 const shots={},errors=[],cases=[],routes=[],marks=[];let checks=0,maxStride=0;
 const check=(v,...e)=>{checks++;if(!v&&errors.length<30)errors.push(e)};
 const frame=(n=1)=>{for(let k=0;k<n;k++)renderAt(now+=60)};
 const set=(ids)=>{
   cancelDirection();pendingTrial=null;if(previewTrial)finishPreviewTrial(activityClock);
   applyRoster(ids,true);for(const s of slots)if(s.id)setResidentState(s,'idle');
   frame(2);return slots[0]
 };
 const snap=name=>{shots[name]=canvas.toDataURL('image/jpeg',.97)};
 const click=(x,y)=>{
   const b=canvas.getBoundingClientRect();
   canvas.dispatchEvent(new PointerEvent('pointerup',{button:0,bubbles:true,
     clientX:b.left+x*b.width/WIDTH,clientY:b.top+y*b.height/HEIGHT}));
 };
 const tap=s=>{
   const key=rosterKey(s),b=hitAreas.find(z=>z.key===key);
   for(const fy of [.35,.13,.50,.67,.8])for(const fx of [.5,.3,.76]){
     const x=b.x+b.width*fx,y=b.y+b.height*fy;
     if(residentAt(x,y)!==key)continue;
     click(x,y);return;
   }
   throw Error('no actor hit '+key)
 };
 const wait=(condition,max=640)=>{for(let k=0;k<max&&!condition();k++)frame();return !!condition()};
 const target=(s,act,node)=>roomTargets(s).find(p=>p.show&&p.action===act&&(!node||p.node===node));
 function send(s,act,node){
   const p=target(s,act,node);
   if(!p)throw Error(s.id+' missing '+act+' '+node);
   click(p.cx,p.cy);
   check(s.directive?.mode==='go'&&s.directive.action===act&&s.directive.target===p.node,'target',s.id,act,node,s.directive?.action,s.directive?.target,reply?.message);
 }
 function arrive(s,label){
   const a=s.position,from=a.node,goal=s.directive?.target;
   for(let j=0;j<720&&s.directive&&!s.directive.arrived;j++){
     const last=[a.x,a.y],sit=a.sit;
     frame();const cur=[a.x,a.y],step=dist(last,cur);
     maxStride=Math.max(step,maxStride);
     check(step<=.06*NAV_WALK_SPEED+.01,'stride',s.id,step);
     if(step>0)check(sit<=.001&&floorGeometry.routeClear([last,cur],movementSurface(roomPlan()).holes).ok,'crossing',label,s.id,from,last,cur,sit);
   }
   const ok=!!s.directive?.arrived&&movementArrived(a)&&navEqual(goal,a.goal)&&dist([a.x,a.y],navAt(goal))<.02;
   check(ok,'not arrived',s.id,label,goal,a.node,a.goal,a.activity,a.path.length,a.routeIssue);
   routes.push({id:s.id,from,goal,label,ok});
 }
 const prime=s=>{
   tap(s);check(!picking&&tapSession?.slot===s,'select',s.id);
   tap(s);frame();check(picking===s,'waiting',s.id,s.position.activity);
 };
 skyControl.value='morning';paceControl.value='test';
 for(const id of Object.keys(CAST)){
   const s=set([id]);prime(s);
   const ground=movementSurface(roomPlan());
   const pt=Object.values(POINTS).find(v=>ground.at(v)&&!furnitureAt(roomTargets(s),...v)&&!residentAt(...v)&&dist(v,[s.position.x,s.position.y])>30);
   check(!!pt,'missing floor',id);if(pt){
     const old=s.directive.previous;
     click(...pt);check(!picking&&!s.directive&&s.position.activity===old.activity&&navEqual(s.position.goal,old.goal)&&s.position.path===old.path,'floor resume',id);
     frame(2);prime(s);
   }
   send(s,'rest','seat0');frame(2);
   const keep=s.directive,goal=s.position.goal;
   click(7,60);check(s.directive===keep&&navEqual(goal,s.position.goal),'reject wall',id);
   if(!wait(()=>s.position.sit>.3&&s.position.node==='seat0'))check(false,'partial',id,s.position.node);
   send(s,'tea');arrive(s,'redirect from cushion');frame(19);
   if(id==='gpt')snap('tea');
   prime(s);send(s,'rest','seat0');arrive(s,'sit');
   if(id==='deepseek'){
     prime(s);snap('pick');click(sx(1466),sy(422));arrive(s,'rice');
     check(riceVisit(s),'rice');frame(47);snap('rice');
   }
   setResidentState(s,'coding');frame();check(!s.directive&&s.position.goal==='desk0','preempt',id,s.position.goal);
   check(wait(()=>s.position.node==='desk0'&&s.position.sit>.999),'work',id);
   const previous=s.message;tap(s);frame(2);check(!s.reaction&&s.position.activity==='work','uninterrupted',id);frame(8);
   if(id==='deepseek')snap('focused');
   tap(s);tap(s);frame(12);
   check(!s.directive&&s.reaction?.kind==='angry'&&s.message===previous&&s.state==='coding'&&s.position.activity==='work','working',id);
   if(id==='gpt')snap('working');
   frame(71);check(!s.reaction&&s.position.node==='desk0','restored',id);
   cases.push(id);
 }
 for(const [act,n]of [['pcgame',1],['board',2],['coop',2],['console',2],['board',4],['coop',4],['watch',2],['watch',4]]){
   const s=set(['gpt','deepseek','claude','gemini'].slice(0,n));
   pendingTrial=act;frame();
   check(wait(()=>previewTrial&&(act==='pcgame'?seatedFor(s,'pcgame'):gathering?.phase==='active'&&s.position.sit>=.99)),'start trial',act,n);
   const before=s.position.activity;
   tap(s);frame(2);tap(s);frame(3);
   if(act!=='watch'){
     check(!picking&&tapSession?.warning&&reply?.message&&s.position.activity===before,'warning',act,n,before,s.position.activity,reply?.message);
     if(act==='board'&&n===2)snap('playing');
     tap(s);frame(10);
     check(s.reaction?.kind==='angry','anger',act,n,s.reaction?.kind);
     if(act==='board'&&n===2)snap('angry');
   }
   check(picking===s&&!s.position.social,'paused',act,n);
   const group=gathering;
   click(15,HEIGHT-10);frame();
   check(!picking&&s.position.activity===before&&(!group||gathering===group&&group.members.includes(s)&&s.position.social),'resume',act,n,s.position.activity);
   tap(s);tap(s);if(act!=='watch')tap(s);frame();
   if(n===4&&act!=='watch')check(gathering?.members.filter(m=>m!==picking).length===3,'residual group',act);
   const free=roomTargets(s).find(p=>p.action==='rest'&&!p.blocked);
   if(free){send(s,'rest',free.node);arrive(s,act+' '+n)}
   else check(false,'no seat',act,n);
   cases.push(act+n);
 }
 const s=set(['deepseek','gemini']);const r=slots[1];
 prime(s);send(s,'rest','seat0');frame(2);prime(r);
 const same=target(r,'rest','seat0');click(same.cx,same.cy);
 check(same.blocked&&picking===r&&s.position.goal==='seat0'&&tapLines.taken.includes(reply?.message),'reservation',picking?.id,reply?.message);
 send(r,'rest','seat1');arrive(s,'same sofa L');arrive(r,'same sofa R');
 prime(s);send(s,'watch');arrive(s,'tv solo');check(sharedMedia()==='watch','tv');
 prime(s);document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));frame();
 check(!picking&&s.directive?.action==='watch','escape');
 const locked=set(['gpt']);prime(locked);quotaTrial.click();frame();
 check(locked.position.quota&&!picking&&!locked.directive,'quota');tap(locked);tap(locked);check(!picking,'locked');quotaTrial.click();frame();
 const reset=set(['claude']);prime(reset);applyRoster(['gpt'],true);frame();
 check(!picking&&!tapSession,'room switch');
 return {shots,report:{checks,errors,cases,routes,maxStride}}
});
for(const [id,pic] of Object.entries(evidence.shots))save('atelier/control-'+id+'.jpg',pic);
fs.writeFileSync('../evidence/clicks.json',JSON.stringify(evidence.report,null,2));
console.log(evidence.report.checks,evidence.report.routes.length,JSON.stringify(evidence.report.errors));assert.deepEqual(evidence.report.errors,[]);
}finally{await b.close()}})()
