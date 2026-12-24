const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

save('front-seated-study.png',await p.evaluate(()=>{
const c=styleMakeCanvas(800,800),d=c.getContext('2d');d.fillStyle='#867974';d.fillRect(0,0,800,800);
for(let [i,k] of Object.keys(cups).entries()){
 const [id,outfit]=(k==='dsh'?'deepseek-dsh':k).split('-');loadOutfits(outfit?{[id]:outfit}:{});
 g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,800,480);g.drawImage(seatedMaster({id},8),0,0,200,200);g.restore();
 let x=i%4*200,y=Math.floor(i/4)*200;d.drawImage(canvas,0,0,200,200,x,y,200,200);
 for(let j of [100,120,140,160]){d.fillStyle='#edd39265';d.fillRect(x,y+j,200,1)}
}
return c.toDataURL()}))
}finally{await b.close()}})()
