const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const assert=require('node:assert/strict'),path=require('path');
const model=JSON.parse(fs.readFileSync('../room/anchors.json','utf8'));
await p.goto(pathToFileURL(path.resolve('../evidence/anchors.html')).href);
await p.screenshot({path:'../evidence/contact/map.png'});
await p.evaluate(()=>{document.querySelector('#zoom').click();document.querySelector('#cover').click()});
await p.screenshot({path:'../evidence/contact/cover-map.png'});
const checks=await p.evaluate(async()=>{
 let count=0;
 for(const k of Object.keys(model.rooms)){
  document.querySelector('[data-room="'+k+'"]').click();
  const i=new Image();i.src=svg.querySelector('image').getAttribute('href');await i.decode();
  for(const q of Object.keys(rows)){
   show(q);
   if(!document.querySelector('#info small').textContent.includes(k+' / '+q))throw Error(k+q);
   const parts=rows[q].backrest||[];
   if(document.querySelectorAll('polygon.cover').length!==parts.length)throw Error('cover '+k+q);
   if(document.querySelectorAll('polygon.rear').length!==(rows[q].farArm||[]).length)throw Error('arm '+k+q);
   if(Boolean(parts.length)!==(svg.viewBox.baseVal.width===444))throw Error('zoom '+k+q);
   if(Boolean(parts.length)===document.querySelector('#coverTools').hidden)throw Error('toggle '+k+q);
   count++
  }
  document.querySelector('#routes').click();
 }
 return count
});
console.log('map locations',checks);assert.equal(checks,Object.values(model.rooms).reduce((n,r)=>n+Object.keys({...r.seats,...r.stations,...r.targets}).length,0));
await p.locator('[data-room="bay"]').click();
await p.evaluate(()=>{show('desk0')});
await p.screenshot({path:'../evidence/contact/bay-map.png'});
await p.setViewportSize({width:410,height:930});
assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
await p.goto(pathToFileURL(path.resolve('../evidence/gallery.html')).href);
await p.setViewportSize({width:1300,height:1100});
await p.evaluate(async()=>{
 const ids=['gpt-rest','gpt-coding','glm-rest','minimax-rest','claude-coding','gemini-coding'];
 const labels=['GPT · 沙发','GPT · 书桌','GLM · 沙发','MiniMax · 沙发','Claude · 书桌','Gemini · 书桌'];
 const out=document.createElement('div');out.id='compare';
 out.style.cssText='background:#15221f;width:1156px;display:grid;grid-template-columns:repeat(4,268px);gap:16px;padding:18px;font:16px Microsoft YaHei UI;color:#fff4de;text-align:center;align-items:center';
 document.body.style.cssText='margin:0;width:100%;';document.body.replaceChildren(out);
 out.innerHTML='<div style="grid-column:1/-1;text-align:left;font-weight:bold;font-size:23px;margin-left:6px">栖光工作室　·　坐稳后 2.3 秒</div>';
 for(let j=0;j<ids.length;j++)for(const tag of ['before','after']){
 const cell=document.createElement('div');
 cell.innerHTML='<img style="width:268px;border-radius:10px;margin-bottom:6px" src="contact/'+tag+'/'+ids[j]+'.png"><span style="color:'+(tag==='after'?'#9be5b3':'#abb7b3')+'">'+labels[j]+(tag==='after'?'　修正后':'　修正前')+'</span>';
 out.append(cell);
 }
 await Promise.all([...document.images].map(i=>i.decode()));
});
await p.locator('#compare').screenshot({path:'../evidence/contact/compare.png'})
}finally{await b.close()}})()
