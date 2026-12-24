const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
save('profiles.png',await p.evaluate(()=>{
let c=styleMakeCanvas(800,600),ctx=c.getContext('2d');ctx.fillStyle='#b9ada2';ctx.fillRect(0,0,c.width,c.height);
[...Object.keys(CAST).slice(1),'deepseek-dsh','deepseek-amber','gemini-starlight'].forEach((key,i)=>{
let [id,skin]=key.split('-');loadOutfits(skin?{[id]:skin}:{});const img=residentPortrait(id),m=spriteMetrics.get(img),f=m.frames[0];
let w=f.right-f.left,h=f.bottom-f.top;ctx.drawImage(img,f.left,f.top,w,h,100+200*(i%4)-w*80/h,20+200*Math.floor(i/4),w*160/h,160);
});return c.toDataURL()}))}finally{await b.close()}})()
