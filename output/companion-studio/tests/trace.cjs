const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

for(let kind of ['coding','coop']){
console.log((await p.evaluate(kind=>{
let tm=performance.now();renderAt(tm);paceControl.value='high';
applyRoster(['gpt','claude','deepseek','gemini'],true);
for(const s of slots)setResidentState(s,kind==='coding'?kind:'idle');
Math.random=()=>.9;
const list=[];
for(let k=0;k<320;k++){
renderAt(tm+=85);
if(k===0&&kind==='coop'){nextActivity=0;nextInvitation=1e9;nextPcGame=0;}
if(k%15===0)list.push(k+' '+slots.map(({position:a})=>[a.node,a.path[0],a.trafficAction].filter(Boolean).join('>')).join(' '));
if(gathering?.phase==='active'||codingTogether?.started!=null){list.push('ok '+k);break}
}
return list},kind)).join('\n'));
}
}finally{await b.close()}})()
