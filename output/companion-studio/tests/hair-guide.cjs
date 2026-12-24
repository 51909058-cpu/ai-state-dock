const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

save('contact/guide.png',await p.evaluate(()=>{
 const c=styleMakeCanvas(1440,480),d=c.getContext('2d');d.fillStyle='#38533e';d.fillRect(0,0,c.width,c.height);
 ['claude','gemini','gemini-starlight'].forEach((id,i)=>{
 const im=packImages.get(id+'-desk-straight');d.save();d.translate(i*480,0);d.scale(2.5,2.5);d.drawImage(im,0,0);
 for(let x=10;x<192;x+=10){
   d.strokeStyle='#fff7';d.lineWidth=.28;d.beginPath();d.moveTo(x,0);d.lineTo(x,192);d.moveTo(0,x);d.lineTo(192,x);d.stroke();
   d.fillStyle='#fff';d.font='5px Consolas';d.fillText(x,x-4,188);d.fillText(x,1,x+1);
 }
 d.restore()
 });return c.toDataURL()
}))
}finally{await b.close()}})()
