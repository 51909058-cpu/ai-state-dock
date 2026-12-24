const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const data=await p.evaluate(()=>{
 const layouts={...soloLayouts,attic:floorPlans.solo,...sharedLayouts};
 const output={};
 for(const [name,plan] of Object.entries(layouts)){
  const {name:title,points,seating,docks,chairDepth,chairs,keyboardTray,monitors,tv,surfaces,cardTable,discussionSurface,leisure,social,paths}=plan;
  output[name]={title,points,seating,docks,chairDepth,chairs:chairs?.map(c=>[c.seat,c.depth]),keyboardTray,monitors,tv,surfaces,cardTable,discussionSurface,leisure,social,paths};
 }
 return output
});
fs.writeFileSync('../archive/chairs-v1/stations.json',JSON.stringify(data,null,2),{flag:'wx'});
}finally{await b.close()}})()
