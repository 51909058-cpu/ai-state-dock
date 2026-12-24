const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const assert=require('node:assert/strict'),report=[];
for(const [w,h,cinema,touch]of [[1380,890,false,false],[992,554,true,false],[390,844,false,true],[844,390,true,true]]){
 const q=await b.newPage({offline:true,viewport:{width:w,height:h},hasTouch:touch});
 const errors=[];q.on('pageerror',x=>errors.push(String(x)));
 try{
 await q.goto(pathToFileURL(process.argv[2]).href);
 await q.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true');
 await q.evaluate(()=>{applyRoster(['deepseek'],true);setResidentState(slots[0],'coding')});
 if(cinema)await q.click('#cinema');
 await q.waitForFunction(()=>slots[0].position.sit>=.999,null,{timeout:20000});
 const click=async type=>{
   const [x,y]=await q.evaluate(what=>{
    const s=slots[0],a=what==='resident'?hitAreas.find(x=>x.key===rosterKey(s)):roomTargets(s).find(t=>t.action===what&&t.show);
    const bound=canvas.getBoundingClientRect();return [bound.x+(a.cx??a.x+a.width*.5)*bound.width/WIDTH,bound.y+(a.cy??a.y+a.height*.3)*bound.height/HEIGHT];
   },type);
   if(touch)await q.touchscreen.tap(x,y);else await q.mouse.click(x,y);
 };
 await click('resident');await click('resident');await click('resident');
 await q.waitForFunction(()=>slots[0].reaction?.kind==='angry'&&slots[0].state==='coding'&&!picking,null,{timeout:2500});
 await q.evaluate(()=>{setResidentState(slots[0],'idle')});
 await q.waitForFunction(()=>!slots[0].reaction);
 await click('resident');await click('resident');
 await q.waitForFunction(()=>picking===slots[0],null,{timeout:2500});
 await q.screenshot({path:'../evidence/atelier/picker-'+w+'.jpg',quality:90});
 await click('water');await q.waitForFunction(()=>slots[0].directive?.action==='water',null,{timeout:1800});
 await q.waitForFunction(()=>slots[0].directive?.arrived&&riceVisit(slots[0]),null,{timeout:22000});
 report.push({w,h,cinema,touch,errors});assert.deepEqual(errors,[]);
 }finally{await q.close()}
}
console.log(report);fs.writeFileSync('../evidence/input-views.json',JSON.stringify(report,null,2))
}finally{await b.close()}})()
