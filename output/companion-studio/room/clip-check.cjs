const fs=require('fs'),path=require('path'),assert=require('assert'),{pathToFileURL}=require('url'),{chromium}=require('playwright-core');
const FPS=16, lengths=[2.9,4.3,3.45,2.95,2.7], n=lengths.map(s=>Math.round(s*FPS));
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{
let report=[];for(const [ix,file] of process.argv.slice(2).entries()){
 const p=await b.newPage({offline:true}),errs=[];p.on('pageerror',e=>errs.push(String(e)));
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;Math.random=()=>.37;});
 await p.goto(pathToFileURL(path.resolve(file)).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true');
 const data=await p.evaluate(({FPS,n})=>{
   const shot=document.createElement('canvas');shot.width=308;shot.height=200;const ctx=shot.getContext('2d');
   const all=[],out={}; const set=ids=>{applyRoster(ids,true);loadOutfits({});};
   const park=(s,node,act,sit=0,dir='right')=>{
     Object.assign(s.position,{node,x:POINTS[node][0],y:POINTS[node][1],goal:node,path:[],sit,activity:act,facing:dir==='left'?-1:1,direction:dir,lastState:'idle',nextAt:1e8,approachView:dir});
     return s.position;
   };
   const paint=(plate,states,t)=>{
     g.setTransform(5/6,0,0,5/6,0,0);hitAreas.length=0;drawRoomPlate(plate);
     const layers=littleRoomLayers(plate,states,t,t);
     slots.forEach((s,i)=>{if(s.id)layers.push([s.position.y,()=>paintRoomActor(s,i,states[i],t,1/FPS)])});
     layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
   };
   const chapters=[
     {ids:['doubao'],node:'deskSide',act:'roam',to:'desk0',task:'work',state:'coding',crop:[563,148,225,225*200/308]},
     {ids:['qwen'],node:'water',act:'tea',state:'idle'},
     {ids:['deepseek'],node:'water',act:'water',state:'idle'},
     {ids:['grok'],node:'west',act:'roam',to:'window',task:'roam',state:'idle',crop:[114,232,324,324*200/308]},
     {ids:['gpt','claude','grok','qwen'],state:'coding',crop:[530,174,270,270*200/308]}
   ];
   for(const [k,c] of chapters.entries()){
     set(c.ids);const s=slots[0],a=c.node?park(s,c.node,c.act):slots.map((s,i)=>park(s,'desk'+i,'work',1));
     if(c.to&&!setDestination(a,c.to,c.task))throw new Error('missing path '+k);
     const plate=apartmentPlate('morning'),walk=[],states=c.ids.map(()=>c.state);
     const crop=c.crop||[Math.max(0,Math.min(645,a.x/1.2-79)),a.y/1.2-102,155,155*200/308];
     for(let j=0;j<n[k];j++){
       const t=100*k+j/FPS+1;
       if(c.to)updatePosition(s,0,c.state,slots,t,1/FPS);
       paint(plate,states,t);
       if(k===3)walk.push([a.walkDistance,s.uniformHeadTrace?.frame,a.x,a.y,a.direction,a.path.length]);
       ctx.drawImage(canvas,...crop,0,0,308,200);all.push(shot.toDataURL('image/jpeg',.91));
     }
     if(k===0)out.chairTrip={node:a.node,sit:a.sit};
     if(k===3){
       const active=walk.filter((x,j)=>j>0&&x[0]>walk[j-1][0]+.02);
       out.walk={distance:a.walkDistance,arrived:a.node==='window'&&!a.path.length,movingFrames:active.length,
        cycles:walk.reduce((n,x,j)=>n+(j>0&&x[5]&&x[4]===walk[j-1][4]&&walk[j-1][1]-x[1]>8?1:0),0),framesChanged:walk.reduce((n,x,j)=>n+(j>0&&x[5]&&x[1]!==walk[j-1][1]?1:0),0),first30:walk.slice(0,31)};
     }
   }
   return {all,out};
 },{FPS,n});
 assert.deepStrictEqual(errs,[]);assert(data.out.walk.arrived);assert(data.out.chairTrip.sit>.98);assert.strictEqual(data.all.length,n.reduce((a,b)=>a+b));
 data.all.forEach((s,i)=>fs.writeFileSync(path.join(__dirname,'clipfig-'+ix+'-'+i+'.jpg'),Buffer.from(s.split(',')[1],'base64')));
 report.push(data.out);await p.close();
}
assert(report[1].walk.cycles<report[0].walk.cycles&&report[1].walk.movingFrames>report[0].walk.movingFrames,'stride frequency did not drop');
fs.writeFileSync(path.join(__dirname,'clip-report.json'),JSON.stringify({lengths,n,FPS,report},null,2));
console.log(JSON.stringify(report.map(r=>[r.chairTrip,r.walk.arrived,r.walk.movingFrames,r.walk.cycles,r.walk.framesChanged])));
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
