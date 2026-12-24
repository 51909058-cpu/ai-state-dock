const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
save('front.png',await p.evaluate(()=>{
let c=styleMakeCanvas(1000,800),ctx=c.getContext('2d');ctx.fillStyle='#bdb5a4';ctx.fillRect(0,0,c.width,c.height);
function add(img,i,n){const m=spriteMetrics.get(img),f=m?.frames[n];if(!f)return;
let w=f.right-f.left,h=f.bottom-f.top;ctx.drawImage(img,f.start+f.left,f.top,w,h,100*(i%10),125*Math.floor(i/10),w*110/h,110)}
for(const [i,id] of ['glm','qwen','kimi','grok','doubao','minimax'].entries()) [4,7,8,9,10,11,12,13,24,25].forEach((v,j)=>add(packImages.get(id+'-turn'),10*i+j,v));
return c.toDataURL()}))}finally{await b.close()}})()
