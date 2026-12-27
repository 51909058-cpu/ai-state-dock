const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

await p.evaluate(()=>{window.tm=performance.now();renderAt(tm);for(let j=0;j<65;j++)renderAt(tm+=84)});
await p.screenshot({path:'../evidence/page.jpg',quality:88});
for(let [size,action] of [['solo','tea'],['duo','mail'],['duo','musicCircle'],['quad','voyage'],['quad','stars'],['quad','discuss']]){
 await p.click('[data-do=settings]');await p.selectOption('#room-choice',size);
 await p.click('#work-config [data-do=close]');
 await p.evaluate(()=>{for(let i=0;i<4;i++)renderAt(tm+=84)});
 if(action==='discuss')await p.evaluate(()=>{paceControl.value='test';requestPreviewAction('discuss')});
 else {await p.click('[data-do=settings]');await p.click('#work-config [data-do=routine]');await p.locator('[data-life='+action+']').click()}
 let {pic,...r}=await p.evaluate(action=>{
 let done=false;
 for(let j=0;j<620;j++){
 renderAt(tm+=84);
 if(previewTrial?.kind===action&&(gathering?.phase==='active'||action==='tea'&&movementArrived(slots[0].position)||action==='discuss'&&codingTogether?.started!=null)){done=true;break}
 }
 for(let j=0;j<(action==='stars'?145:action==='mail'?34:action==='voyage'?118:18);j++)renderAt(tm+=84);
 return {done,pic:canvas.toDataURL(),kind:gathering?.kind,phase:gathering?.phase}
 },action);if(!r.done)process.exitCode=1;console.log(size,action,r);save('demo-'+action+'.png',pic);
 await p.evaluate(()=>{stopLife();renderAt(tm+=100)});
}
for(const width of [360,760,900,1440]){await p.setViewportSize({width,height:860});console.log(width,await p.evaluate(()=>document.body.scrollWidth))}
await p.click('[data-do=tab-status]');
const url=await p.locator('#feed-link').getAttribute('href');
require('node:assert/strict').match(url,/\?live=1$/);
console.log('feed target',url.split('?')[1])
}finally{await b.close()}})()