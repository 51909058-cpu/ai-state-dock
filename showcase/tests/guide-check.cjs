const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const assert=require('node:assert/strict'),report={views:[],switched:[],network:[]};
p.on('request',r=>{if(/^https?:/.test(r.url()))report.network.push(r.url())});
const el=async q=>p.locator(q).evaluate(node=>node.click());
async function inspect(){
 const page='body';
 for(const width of [1360,960,760,360]){
   await p.setViewportSize({width,height:850});
   const result=await p.evaluate(async page=>{
     const root=document.querySelector(page),guide=document.getElementById('resident-guide');
     const photos=[...guide.querySelectorAll('.guide-photo img')];
     await Promise.all(photos.map(i=>i.decode()));
     const rows=[...guide.querySelectorAll('tbody tr')],links=[...guide.querySelectorAll('a')];
     const overflow=root.scrollWidth>root.clientWidth+1||document.body.scrollWidth>innerWidth;
     return {width:innerWidth,embedded:page!=='body',overflow,
      rooms:rows.length,photos:photos.filter(i=>i.naturalWidth===800&&i.naturalHeight===480).length,
      cited:rows.filter(row=>row.querySelectorAll('a').length>=2).length,
      links:links.length,safe:links.every(a=>a.protocol==='https:'&&a.target==='_blank'&&a.rel.includes('noreferrer'))}
   },page);
   report.views.push(result);console.log(result.width,result.overflow,result.rooms,result.links);
   assert(!result.overflow&&result.rooms===10&&result.photos===12&&result.cited===10&&result.links>=35&&result.safe);
   if([1360,360].includes(width))await p.screenshot({path:'../evidence/guide-'+width+'.jpg',quality:90});
 }
 await el('.guide-photo >> nth=0');
 await p.locator('#guide-large').evaluate(i=>i.decode());
 assert((await p.textContent('#guide-caption')).includes('Grok'));
 await p.keyboard.press('ArrowRight');
 assert((await p.textContent('#guide-caption')).includes('MiniMax'));
 await el('#guide-prev');await el('#guide-prev');
 assert((await p.textContent('#guide-caption')).includes('云港飞艇公会'));
 await p.keyboard.press('Escape');
 assert(await p.locator('#guide-lightbox').isHidden());
}
assert.equal(await p.locator('#guide-open,#guide-book,#resident-guide').count(),0);
assert(!await p.evaluate(()=>document.documentElement.innerHTML.includes('住客图鉴')));
report.detached=true;
await p.evaluate(()=>applyRoster(['gpt'],true));
// In the Manjing interface, resident selectors live in the settings dialog.
await p.locator('[data-do="settings"]').click();
await p.locator('#work-config[open] [data-group="staff"]').waitFor({state:'visible'});
for(const id of await p.evaluate(()=>Object.keys(CAST))){
 await p.selectOption('select[aria-label="工位 1 角色"]',id);
 const state=await p.evaluate(()=>{renderAt(performance.now());return {id:slots[0].id,room:roomPlan().name,mode:apartment}});
 assert.equal(state.id,id);assert.equal(state.mode,'solo');report.switched.push(state);
}
await p.goto(pathToFileURL(require('path').resolve('../住客性格与房间图鉴.html')).href);
await inspect();
const credit=await p.locator('.guide-notes').textContent();
for(const author of ['上善无形','ZipZipPipe','CrossPet','CC BY-NC-SA 4.0','ZysinESP','Apache License'])
 assert(credit.includes(author),author);
assert.equal(new Set(report.switched.map(x=>x.room)).size,10);
assert.deepEqual(report.network,[]);
fs.writeFileSync('../evidence/guide-check.json',JSON.stringify(report,null,2));
}finally{await b.close()}})()
