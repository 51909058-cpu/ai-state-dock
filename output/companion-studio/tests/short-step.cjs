const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{
const p=await b.newPage({offline:true});p.on('pageerror',e=>console.error(e.message));await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href+'?bay=1');await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const all=await p.evaluate(()=>{
const rows=[],trace=[];
let shoe=false,cover=false,clean=false;
const orig=g.drawImage.bind(g);
g.drawImage=function(img,...args){
 const tag=residentStandardTags.get(img)||'';
 if(tag.endsWith('-feet')){shoe=true;if(clean)return}
 if(tag.endsWith('-tucked'))cover=true;
 orig(img,...args)
};
if(typeof rearSeatCel!=='undefined'){
 const real=rearSeatCel;
 rearSeatCel=(art,p,...other)=>{
   if(clean&&p>0&&shoeEdges[residentStandardTags.get(art)]){
    const {coat}=rearLayers.get(art)||splitRearLayers(art,shoeEdges[residentStandardTags.get(art)]);
    return coat;
   }
   return real(art,p,...other)
 };
}
for(const who of [...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight']){
 const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});
 for(const size of [1,2,4]){
 const list=[id,...Object.keys(CAST).filter(x=>x!==id)].slice(0,size);
 applyRoster(list,true);
 const room=apartment,plan=roomPlan();
 for(const node of Object.keys(plan.seating)){if(!['desk2','seat0'].includes(node)||size!==4)continue;
 const desk=node.startsWith('desk'),i=desk?+node.slice(-1):0,ids=list.slice();
 [ids[i],ids[0]]=[ids[0],ids[i]];applyRoster(ids,true);
 const slot=slots[i],a=slot.position;
 for(let other of slots)if(other!==slot)other.id='';
 const act=desk?'work':node.startsWith('meet')?'discuss':plan.social?.board.includes(node)?'board':plan.social?.watch.includes(node)?'watch':'rest';
 const state=desk?'coding':'idle';a.testingActivity=true;a.lastState=state;
 const start=a.node;setDestination(a,node,act);
 const site=plan.anchors.seats[node],view=site.view,back=view==='back';
 const side=['left','right','away-left','away-right'].includes(view);
 const frames=[],samples=[],hashes=[];
 let t=0;
 const draw=(p,exit)=>{
   hitAreas=[];slot.anchorMemory=null;shoe=false;cover=false;
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,800,480);
   g.setTransform(1,0,0,1,400-a.x,238-a.y);
   paintActor(slot,i,state,t,.04);
   if(!Number.isFinite(slot.drawnTop+slot.drawnBottom+slot.drawnX))throw Error('bad transform '+[who,node,view]);
   const x=Math.round(slot.drawnX-a.x)+295,y=Math.round(slot.drawnBottom-a.y)+158;
   if(side||back&&p>.211)return g.getImageData(x,y,210,104).data;
 };
 let prev=0;
 for(const exit of [false,true]){
   if(exit){a.lastState='idle';setDestination(a,start,'roam')}
   for(let j=0;j<600;j++){
    t+=.04;updatePosition(slot,i,exit?'idle':state,slots,t,.04);
    const p=a.sit;
    if(p>0||prev>0){
     const image=draw(p,exit);
     if(side){
       let hash=2166136261;
       for(const v of image)hash=Math.imul(hash^v,16777619);
       hashes.push(hash);
     }
     if(back&&p>.211){
       const layers=[shoe,cover];clean=true;const other=draw(p,exit);clean=false;
       let diff=0;
       for(let n=3;n<image.length;n+=4)if(image[n]-other[n]>50)diff++;
       samples.push([+p.toFixed(4),diff,...layers]);
     }
     frames.push(+p.toFixed(4));
    }
    prev=p;
    if(!exit&&p>=.999&&a.node===node)break;
    if(exit&&!a.path.length&&a.sit<.001)break;
   }
   if(!exit&&a.sit<.999)throw new Error('did not sit '+[who,node]);
 }
 if(a.node!==start||a.sit>.001)throw new Error('failed return '+[who,node]);
 rows.push({who,room,node,view,side,back,frames:frames.length,hashes,samples})
 }
 }
}
return rows});
const f='../evidence/flow-'+(process.argv[3]||'test')+'.json';
const side=all.filter(s=>s.side),rear=all.filter(s=>s.back),leaks=rear.filter(r=>r.samples.some(s=>s[0]===1&&s[1]>0));
const result={rows:all.length,frames:all.reduce((n,r)=>n+r.frames,0),side:side.length,sideFrames:side.reduce((n,r)=>n+r.frames,0),rear:rear.length,leaks:leaks.length};
if(false){
 const before=JSON.parse(fs.readFileSync('../evidence/flow-baseline.json')).all.filter(s=>s.side);
 result.sideDiff=side.filter((s,j)=>JSON.stringify(s.hashes)!==JSON.stringify(before[j].hashes)).map(s=>[s.who,s.node]);
}
console.log(result);fs.writeFileSync(f,JSON.stringify({result,all}));
if(result.leaks||result.sideDiff?.length)process.exitCode=1
}finally{await b.close()}})()
