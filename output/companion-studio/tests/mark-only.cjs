const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const report=await p.evaluate(()=>{
const results=[],ctx=styleMakeCanvas(800,480).getContext('2d',{willReadFrequently:true});
const saved=g;
try{
for(const who of [...Object.keys(CAST),'deepseek-amber','deepseek-dsh','gemini-starlight']){
 const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});applyRoster([id],true);
 const s=slots[0],a=s.position;setResidentState(s,'coding');
 Object.assign(a,{node:'desk0',goal:'desk0',x:POINTS.desk0[0],y:POINTS.desk0[1],sit:1,activity:'work',path:[],lastState:'coding'});
 const now=performance.now();renderAt(now);
 const paint=()=>{
   g=ctx;ctx.setTransform(800/WIDTH,0,0,480/HEIGHT,0,0);ctx.clearRect(0,0,WIDTH,HEIGHT);
   paintRoomActor(s,0,'coding',1.5,0);g=saved;
   return ctx.canvas.toDataURL()
 };
 paint();const base=paint();
 const layers=[];
 for(let i=1;i<=3;i++){
   chooseResident(rosterKey(s),true);
   renderAt.previous=performance.now()+500;
   const actor=paint();
   g=ctx;paintAngerMarks(renderAt.previous,[]);g=saved;
   layers.push({identical:actor===base,overlay:ctx.canvas.toDataURL()!==actor});
 }
 results.push({who,layers});
}
}finally{g=saved;}
return results;
});
fs.writeFileSync('../evidence/mark-only.json',JSON.stringify(report,null,2));
const failed=report.filter(r=>r.layers.some((l,i)=>!l.identical||l.overlay!==(i===2)));console.log(report.length,failed);if(failed.length)process.exitCode=1;
}finally{await b.close()}})()
