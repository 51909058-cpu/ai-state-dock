const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const s=await p.evaluate(()=>{applyRoster(['deepseek'],true);const c=styleMakeCanvas(3*192,192),d=c.getContext('2d'),out=[];for(const [i,key] of ['','dsh','amber'].entries()){loadOutfits({deepseek:key});const im=residentPoseImage('deepseek','desk-straight');const m=spriteMetrics.get(im);d.drawImage(im,0,0,m.cell,im.height,i*192,0,192,192);out.push([outfitKey('deepseek'),m.cell,im.height,im.width,m.restHeight,m.frames[0],outfitBreadth(outfitKey('deepseek'),'desk-straight')]);}return [c.toDataURL(),out];});save('atelier/rears.png',s[0]);console.log(s[1]);
}finally{await b.close()}})()
