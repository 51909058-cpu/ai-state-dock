const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const base=await p.evaluate(()=>{applyRoster(['gpt'],true);const s=slots[0];return {full:portraitMaster(s).art.toDataURL(),seat:seatedMaster(s,8).toDataURL()}});save('atelier/gpt-front.png',base.full);save('atelier/gpt-seat.png',base.seat);
}finally{await b.close()}})()
