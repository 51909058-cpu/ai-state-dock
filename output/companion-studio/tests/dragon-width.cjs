const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
console.log(await p.evaluate(()=>{const r={};for(const [k,art] of dragonSheets){let m=spriteMetrics.get(art);r[k]=[...new Set(m.frames.map(f=>f&&Math.round(120*f.headWidth/m.restHeight*spriteBreadth({key:'gpt'},art))))]}return r}))
}finally{await b.close()}})()
