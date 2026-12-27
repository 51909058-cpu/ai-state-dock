const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const {png,info}=await p.evaluate(()=>{
const c=styleMakeCanvas(4*290,4*290),d=c.getContext('2d');d.fillStyle='#476359';d.fillRect(0,0,c.width,c.height);
const info=[];
[...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight'].forEach((key,i)=>{
 const [id,skin]=key.split('-');
 loadOutfits(skin?{[id]:skin}:{});
 const im=residentPoseImage({id},'desk-straight'),m=spriteMetrics.get(im);
 if(!m?.frames.length)throw Error('Missing rear desk art for '+key);
 info.push([key,im.width,im.height,residentStandardTags.get(im)]);
 d.save();d.translate((i%4)*290,Math.floor(i/4)*290);d.drawImage(im,0,0,m.cell,im.height,0,0,288,288);
 for(let x=20;x<192;x+=20){d.strokeStyle='#fff6';d.lineWidth=.35;d.beginPath();d.moveTo(x*1.5,0);d.lineTo(x*1.5,288);d.moveTo(0,x*1.5);d.lineTo(288,x*1.5);d.stroke();
 d.fillStyle='#fff';d.font='10px Consolas';d.fillText(x,x*1.5-4,285);d.fillText(x,1,x*1.5+1)}
 d.restore()
})
return {png:c.toDataURL(),info}});
fs.mkdirSync('../evidence/contact',{recursive:true});save('contact/hair.png',png);console.log(info)
}finally{await b.close()}})()
