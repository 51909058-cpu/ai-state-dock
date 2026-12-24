const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{
const p=await b.newPage({offline:true});p.on('pageerror',e=>console.error(e.message));await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href+'?bay=1');await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const all=await p.evaluate(()=>{
const rows=[], trace=[];
const art=new Map([...packImages,...dragonSheets].map(([key,img])=>[img,key]));
const original=g.drawImage.bind(g);
g.drawImage=function(img,...args){
 if((art.has(img)||residentStandardTags.has(img))&&spriteMetrics.has(img)){
   const [x,y,w,h]=args.slice(-4),m=g.getTransform(),a=m.transformPoint(new DOMPoint(x,y)),b=m.transformPoint(new DOMPoint(x+w,y+h));
   trace.push({sprite:art.get(img)||residentStandardTags.get(img),left:Math.min(a.x,b.x),right:Math.max(a.x,b.x),top:Math.min(a.y,b.y),bottom:Math.max(a.y,b.y)})
 }
 return original(img,...args)
};
for(const who of [...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight']){
 const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});
 for(const size of [1,2,4]){
 const list=[id,...Object.keys(CAST).filter(x=>x!==id)].slice(0,size);
 applyRoster(list,true);
 const room=apartment,plan=roomPlan();
 for(const node of Object.keys(plan.seating)){
 const desk=node.startsWith('desk'),i=desk?+node.slice(-1):0,ids=list.slice();
 [ids[i],ids[0]]=[ids[0],ids[i]];applyRoster(ids,true);
 const slot=slots[i],a=slot.position;
 for(let other of slots)if(other!==slot)other.id='';
 const act=desk?'work':node.startsWith('meet')?'discuss':plan.social?.board.includes(node)?'board':plan.social?.watch.includes(node)?'watch':'rest';
 const state=desk?'coding':'idle';a.testingActivity=true;a.lastState=state;
 const start=a.node;setDestination(a,node,act);
 const stages=[],route=a.path.slice(),plate=apartmentPlate('morning');
 let t=0,prior=0;const snap=phase=>{
 trace.length=0;drawRoomPlate(plate);paintActor(slot,i,state,t,.04);
 stages.push({phase,t,sit:a.sit,node:a.node,x:a.x,y:a.y,art:trace.slice()})};
 for(let k=0;k<550;k++){
 t+=.04;updatePosition(slot,i,state,slots,t,.04);
 if(!k)snap('走近');
 if(a.sit>0&&!prior)snap('对位');
 if(a.sit>=.25&&prior<.25)snap('屈膝');
 if(a.sit>=.75&&prior<.75)snap('初触');
 prior=a.sit;
 if(a.sit>=.999&&a.node===node){snap('坐稳');t+=.75;snap('使用');break}
 }
 const seat=plan.seating[node],states=slots.map(()=>state);
 drawRoomPlate(plate);
 const layers=littleRoomLayers(plate,states,t,t);
 layers.push([sofaContactDepth(a)??a.y,()=>paintRoomActor(slot,i,state,t,.04)]);
 layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
 const tile=document.createElement('canvas');tile.width=180;tile.height=168;
 tile.getContext('2d').drawImage(canvas,Math.min(620,Math.max(0,sx(seat[1])/1.2-90)),Math.min(312,Math.max(0,sy(seat[2])/1.2-112)),180,168,0,0,180,168);
 const pic=tile.toDataURL('image/jpeg',.9);
 const seated=a.node===node&&a.sit>=.999;
 a.lastState='idle';setDestination(a,start,'roam');
 for(let k=0;k<550;k++){t+=.04;updatePosition(slot,i,'idle',slots,t,.04);if(k===5)snap('起身');if(!a.path.length&&a.sit<.001){snap('离开');break}}
 rows.push({who,room,node,act,start,route,stages,seated,returned:a.node===start&&!a.path.length,
 pic,evidence:'seats/'+room+'-'+node+'-'+who+'.jpg',
 resolvedSprite:stages.find(s=>s.phase==='使用')?.art[0]?.sprite??null})
 }
 }
}
return rows});
fs.mkdirSync('../evidence/seats',{recursive:true});
for(const r of all){save(r.evidence,r.pic);delete r.pic}
fs.writeFileSync('../evidence/paths.json',JSON.stringify(all));console.log(all.length,all.filter(r=>!r.seated||!r.returned||!r.resolvedSprite).length)}finally{await b.close()}})()
