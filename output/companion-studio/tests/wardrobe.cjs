const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const assert=require('node:assert/strict');
await p.evaluate(()=>applyRoster(['deepseek'],true));
const menu=p.getByLabel('工位 1 装扮',{exact:true});
if(await p.locator('#demoUI').count())await p.click('[data-do=settings]');
await menu.selectOption('amber');
assert.equal(await menu.locator('option:checked').textContent(),'“claude”？');
assert.equal(await p.evaluate(()=>nameOf(slots[0])),'DeepSeek');
await menu.selectOption('dsh');
const reload=async()=>{await p.reload();await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:18000})};
await reload();
assert.equal(await menu.inputValue(),'dsh');
const result=await p.evaluate(()=>{
 const channels={},outfits={},alias=['dsh','deepseek-harness','deepseek harness','deepseekharness','deepseek_harness'].map(sourceCast);
 const report=(img,name)=>{
   const c=styleMakeCanvas(img.width,img.height),d=c.getContext('2d');
   d.drawImage(img,0,0);
   const a=d.getImageData(0,0,c.width,c.height).data;
   let blue=0,count=0;
   for(let i=0;i<a.length;i+=4)if(a[i+3]>=64){
     count++;
     if(a[i+2]>a[i]+8&&a[i+2]>a[i+1]+3)blue++;
   }
   channels[name]={count,blue,frames:spriteMetrics.get(img)?.frames.length||1};
 };
 for(const [tag,img] of packImages)if(tag.startsWith('dsh-'))report(img,tag);
 report(residentPortrait(slots[0]),'portrait');
 report(bayLowerLegs(residentPoseImage(slots[0],'desk-rear'),'dsh'),'bay-typing');
 const s=slots[0];
 for(let step=0;step<=8;step++)report(seatedMaster(s,step),'lap-'+step);
 for(let i=0;i<48;i++){
   for(const kind of ['tea','rice']){
     g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);g.translate(170,285);
     (kind==='tea'?paintFrontTea:frontMeal)(s,230,i*(kind==='tea'?3.4:7.5)/47);
     g.restore();report(canvas,kind+i);
   }
 }
 // Isolate the pose matrix from the menu's saved, station-specific choice.
 loadSlotOutfits({});
 for(const key of Object.keys(bodyProfiles)){
   const [id,skin]=(key==='dsh'?'deepseek-dsh':key).split('-');
   loadOutfits(skin?{[id]:skin}:{});
   if(outfitKey({id})!==key)throw Error('unexpected outfit '+key);
   const m=portraitMaster({id}),base=m.art.getContext('2d').getImageData(0,0,400,190).data;
   let mismatch=0;
   for(let n=0;n<=8;n++){
     const a=seatedMaster({id},n).getContext('2d').getImageData(0,0,400,190).data;
     for(let j=0;j<base.length;j++)if(a[j]!==base[j])mismatch++;
   }
   outfits[key]=mismatch;
 }
 const list=[...controls.children[0].querySelector('select').options].map(o=>o.value);
 return {alias,channels,outfits,list,room:roomPlan().stationKey}
});
await p.evaluate(()=>localStorage.setItem(prefKey,JSON.stringify({ids:['dsh']})));
await reload();
assert.equal(await menu.inputValue(),'dsh');
assert.equal(await p.evaluate(()=>slots[0].id),'deepseek');
if(await p.locator('#demoUI').count())await p.click('[data-do=settings]');
await menu.selectOption('');
assert.equal(await p.evaluate(()=>outfitKey(slots[0])),'deepseek');
await reload();
assert.equal(await p.evaluate(()=>outfitKey(slots[0])),'deepseek');
assert(!result.list.includes('dsh')&&result.alias.every(k=>k==='deepseek')&&result.room==='bay');
const rows=Object.entries(result.channels);
result.blue=rows.reduce((n,[k,v])=>n+v.blue,0);
result.frames=rows.reduce((n,[k,v])=>n+v.frames,0);
fs.writeFileSync('../evidence/wardrobe.json',JSON.stringify(result,null,2));
console.log(result.frames,result.blue,rows.filter(([k,v])=>v.blue).slice(0,8),result.outfits);
assert(rows.every(([k,v])=>v.count>0&&!v.blue));
assert.equal(Object.keys(result.outfits).length,13);
assert(Object.values(result.outfits).every(n=>!n));
}finally{await b.close()}})()
