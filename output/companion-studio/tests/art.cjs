const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
save('art.png',await p.evaluate(()=>{
let c=styleMakeCanvas(960,620),ctx=c.getContext('2d');ctx.fillStyle='#beb4a6';ctx.fillRect(0,0,c.width,c.height);
function add(img,i,n){if(!img)return;const m=spriteMetrics.get(img),f=m?.frames[n];if(!f)return;
let w=f.right-f.left,h=f.bottom-f.top;ctx.drawImage(img,f.start+f.left,f.top,w,h,120*(i%8),150*Math.floor(i/8),w*136/h,136)}
let ids=[...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight'];
ids.forEach((key,i)=>{let [id,skin]=key.split('-');loadOutfits(skin?{[id]:skin}:{});add(residentPortrait(id),i,0);add(residentPoseImage(id,'turn'),16+i,0)});
add(dragonSheets.get('water'),13,0);add(dragonSheets.get('water'),14,8);add(packImages.get('deepseek-rice'),15,8);
return c.toDataURL()}))}finally{await b.close()}})()
