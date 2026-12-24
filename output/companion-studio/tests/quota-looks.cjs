const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const all=await p.evaluate(()=>{
 let tm=performance.now();skyControl.value='morning';const out={};
 for(const n of [1,2,4]){
   applyRoster(['gpt','deepseek','claude','gemini'].slice(0,n),true);
   for(const s of slots)if(s.id)setResidentState(s,'coding');
   for(let i=0;i<153;i++) renderAt(tm+=70);
   quotaTrial.click(); const a=slots[0].position;
   for(let i=0;i<412&&!quotaSeated(a);i++)renderAt(tm+=70);
   for(let i=0;i<40;i++)renderAt(tm+=70);
   const c=styleMakeCanvas(400,400),d=c.getContext('2d');
   const real=g;g=d;frontMasters.delete('gpt');d.translate(194,280);frontSeat(slots[0],320,.75);g=real;
   out[n]=[a.quota,a.node,a.goal,a.sit,canvas.toDataURL('image/jpeg',.977),c.toDataURL()];
   quotaTrial.click();renderAt(tm+=70);
 }
 return out
});for(const [n,[lock,node,goal,sit,full,face]]of Object.entries(all)){console.log(n,lock,node,goal,sit);save('atelier/sofa-'+n+'.jpg',full);if(n==1)save('atelier/spent.png',face)}
}finally{await b.close()}})()
