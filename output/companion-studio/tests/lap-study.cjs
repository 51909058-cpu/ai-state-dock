const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const assert=require('node:assert/strict');
const out=await p.evaluate(()=>{
 const c=styleMakeCanvas(6*176,6*175),d=c.getContext('2d');d.fillStyle='#777271';d.fillRect(0,0,c.width,c.height);
 const ico=(im,k,j,n=0)=>{const m=spriteMetrics.get(im);if(!m)return;const f=m.frames[n],w=f.right-f.left,h=f.bottom-f.top;d.drawImage(im,(f.start||0)+f.left,f.top,w,h,176*k+88-w*69/h,j*175+15,138*w/h,138)};
 for (const [j,id] of ['glm','qwen','kimi','grok','doubao','minimax'].entries()){
 applyRoster([id],true);const s=slots[0];d.fillStyle='#fff';d.font='13px Consolas';d.fillText(id,5,175*j+15);
 ico(residentPortrait(id),0,j);
 d.drawImage(portraitMaster(s).art,176,175*j,175,175);
 d.drawImage(seatedMaster(s,8),352,175*j,175,175);
 ico(residentPoseImage(id,'seated-front'),3,j);ico(packImages.get(id+'-turn'),4,j,8);
 ico(packImages.get(id+'-turn'),5,j,9)
 }
 return c.toDataURL()
});save('atelier/lap-'+(process.argv[3]||'before')+'.png',out);
}finally{await b.close()}})()
