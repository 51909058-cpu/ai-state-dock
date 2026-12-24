const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const assert=require('node:assert/strict');
const states=await p.evaluate(()=>{
 window.tm=performance.now();renderAt(tm);
 const before=paceControl.value;
 setResidentState(slots[0],'parallel');
 for(let k=0;k<125;k++)renderAt(tm+=85);
 document.querySelector('[data-life="tea"]').click();
 let tea=false;
 for(let k=0;k<430;k++){
  renderAt(tm+=85);
  if(previewTrial?.kind==='tea'&&movementArrived(slots[0].position))tea=true
 }
 const a=slots[0].position;
 return {before,after:paceControl.value,tea,state:slots[0].state,restored:!previewTrial&&a.node==='desk0'&&a.sit>.999&&a.activity==='work'};
});
assert(states.tea&&states.before===states.after&&states.state==='parallel'&&states.restored);
console.log(states);
await p.goto(pathToFileURL(require('path').resolve('../evidence/gallery.html')).href);
const counts={};
for(const k of ['solo','duo','quad','act']){
 await p.selectOption('#mode',k);
 counts[k]=await p.locator('main img').count();
 await p.evaluate(()=>Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode()})));
 if(k!=='act'){
 await p.evaluate(()=>{
 const tiles=[...document.images];const c=document.createElement('canvas'),g=c.getContext('2d');
 c.width=tiles.length/13*105;c.height=13*98;
 tiles.forEach((img,i)=>g.drawImage(img,i%(tiles.length/13)*105,Math.floor(i/(tiles.length/13))*98,105,98));
 c.id='sheet';c.style.cssText='position:absolute;top:0;left:0;z-index:1000';document.body.append(c)});
 await p.locator('#sheet').screenshot({path:'../evidence/'+k+'-seats.jpg',quality:92});
 await p.locator('#sheet').evaluate(c=>c.remove())
 }
}
assert.equal(Object.values(counts).reduce((a,b)=>a+b),463);
console.log(counts);fs.writeFileSync('../evidence/delivery.json',JSON.stringify({states,counts},null,2));
}finally{await b.close()}})()
