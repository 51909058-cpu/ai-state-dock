const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
save('tea.png',await p.evaluate(()=>{
const c=styleMakeCanvas(960,780),ctx=c.getContext('2d');ctx.fillStyle='#bcab99';ctx.fillRect(0,0,c.width,c.height);
Object.keys(cups).forEach((key,i)=>{let [id,skin]=(key==='dsh'?'deepseek-dsh':key).split('-');loadOutfits(skin?{[id]:skin}:{});for(let j=0;j<2;j++){
g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,800,480);g.translate(100,180);paintFrontTea({id},160,j?1.6:0);g.restore();
ctx.drawImage(canvas,0,0,200,200,(i%3*2+j)*160-20,Math.floor(i/3)*190,200,200)
}});return c.toDataURL()}))}finally{await b.close()}})()
