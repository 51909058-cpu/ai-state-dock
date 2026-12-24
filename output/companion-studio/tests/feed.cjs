const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('http://**',r=>r.abort());
await p.goto(pathToFileURL(process.argv[2]).href+'?live=1');
await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{timeout:14000});
await p.waitForFunction(()=>connected&&messages.size>0,null,{timeout:9000}).catch(()=>{});
const snap=()=>p.evaluate(()=>({liveMode,connected,directFeed,realtimeTrial,events:messages.size,assigned:slots.filter(s=>s.id&&s.state!=='unknown').length,displayWanted}));
const start=await snap();await p.locator('[data-life=tea]').click();await p.waitForFunction(()=>realtimeTrial&&!!previewTrial,null,{timeout:3000});const sim=await snap();
await p.locator('[data-life=stop]').click();const end=await snap();
await p.locator('[data-life=tea]').click();
await p.waitForFunction(()=>realtimeTrial&&!!previewTrial,null,{timeout:3000});
await p.waitForFunction(()=>!realtimeTrial&&!previewTrial,null,{timeout:22000});
const auto=await snap();
if(!auto.connected||auto.realtimeTrial)process.exitCode=1;
const r={start,sim,end,auto,errors};console.log(r);fs.writeFileSync('../evidence/feed.json',JSON.stringify(r,null,2));
if(!end.connected||!end.events||end.realtimeTrial||errors.length)process.exitCode=1;
}finally{await b.close()}})()
