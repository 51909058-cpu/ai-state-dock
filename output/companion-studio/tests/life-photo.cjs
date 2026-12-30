// node output/companion-studio/tests/life-photo.cjs [studio.html]
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');

async function verify(browser,file){
 const page=await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1240,height:850}});
 page.setDefaultTimeout(14000);
 const faults=[];
 page.on('pageerror',e=>faults.push(e.message));
 page.on('websocket',()=>faults.push('unexpected socket'));
 await page.route('**/*',r=>{
   if(r.request().url().startsWith('file:'))return r.continue();
   faults.push('unexpected request');return r.abort();
 });
 const url=pathToFileURL(file).href;
 await page.addInitScript(()=>{
   window.requestAnimationFrame=()=>0;
   const params=new URLSearchParams(location.search);
   window.opens=0;
   if(params.has('deny')||params.has('eggs')||params.has('life')){
     Object.defineProperty(window,'indexedDB',{get(){opens++;throw new DOMException('Denied','SecurityError')}});
   }
   window.withBook=async op=>{
     const db=await new Promise((resolve,reject)=>{
       const req=indexedDB.open('qiguang.photo-book',1);
       req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
     });
     try{
       return await new Promise((resolve,reject)=>{
         const tx=db.transaction('prints','readwrite'),store=tx.objectStore('prints');
         const request=op(store);
         tx.oncomplete=()=>resolve(request?.result);tx.onabort=()=>reject(tx.error);
       });
     }finally{db.close()}
   };
 });
 const visit=async query=>{
   await page.goto(url+query,{timeout:70000});
   await page.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:40000});
 };
 const click=q=>page.locator(q).first().click(),album=()=>click('.tPhotos [data-tide=album]');
 const ready=()=>page.waitForSelector('#photo-book[open] .bookPreview:not([hidden]) img');
 const count=()=>page.evaluate(()=>withBook(store=>store.count()));
 try{
   await visit('?lang=zh');
   const action=await page.evaluate(()=>{
     window.t=performance.now();Math.random=()=>.99;
     Object.defineProperty(performance,'now',{value:()=>t});
     const setup=id=>{
       loadOutfits({});applyRoster([id],true);
       const s=slots[0];
       setResidentState(s,'idle');
       const node=Object.keys(POINTS).find(k=>!roomPlan().seating?.[k]);
       Object.assign(s.position,{node,goal:node,activity:'pause',path:[],x:POINTS[node][0],y:POINTS[node][1],sit:0,
         lastState:'idle',testingActivity:true,nextAt:1e8});
       renderAt(t+=1000);
       return s;
     };
     const ids=[...Object.keys(CAST),'dsh'],poses=[];
     for(const id of ids){
       const s=setup(id),before=[s.position.x,s.position.y];
       if(!lifePhoto.take()||lifePhoto.take())throw Error('shutter debounce');
       renderAt(t+=645);
       poses.push([id,deskPersona(s),lifePhoto.posing(s,'idle'),s.uniformHeadTrace?.angle,
         before[0]===s.position.x&&before[1]===s.position.y]);
       renderAt(t+=370);
       if(lifePhoto.posing(s,'idle'))throw Error('pose did not expire');
     }
     const s=setup('gpt');
     lifePhoto.take();setResidentState(s,'waiting');
     if(lifePhoto.posing(s,'waiting'))throw Error('waiting lost priority');
     return poses;
   });
   assert.equal(action.length,11);
   for(const row of action)assert.deepEqual(row,[row[0],row[0],true,'front',true]);
   // Probe transitive private pixels, not just strings in PNG metadata.
   const raw=await page.evaluate(()=>{
     applyRoster(['gpt','claude'],true);customResidents.set('gpt','DeskAlias-196');
     setResidentState(slots[0],'waiting',{state:'waiting',ts:Date.now(),source:'DeskAlias-196',
       text:'TestPrivate-971',account:'DeskAlias-196',balance:849163});
     tell(slots[0],'TestPrivate-971 C:\\private-dir',t,5000);
     const proto=CanvasRenderingContext2D.prototype,dirty=new WeakSet();
     const draw=proto.drawImage,fill=proto.fillText,encode=HTMLCanvasElement.prototype.toDataURL;
     window.report={labels:[],raw:[],clean:true};
     proto.fillText=function(value,...rest){
       if(/DeskAlias-196|TestPrivate-971|private-dir|849163/.test(value))dirty.add(this.canvas);
       (this.canvas===canvas?report.raw:report.labels).push(String(value));
       return fill.call(this,value,...rest);
     };
     proto.drawImage=function(src,...rest){
       if(src===canvas||src instanceof HTMLVideoElement||dirty.has(src))dirty.add(this.canvas);
       return draw.call(this,src,...rest);
     };
     HTMLCanvasElement.prototype.toDataURL=function(...args){
       if(this!==canvas&&dirty.has(this))report.clean=false;
       return encode.apply(this,args);
     };
     renderAt(t+=1050);return report.raw.join('');
   });
   assert.match(raw,/DeskAlias-196/);assert.match(raw,/TestPrivate-971/);
   await page.keyboard.press('p');
   assert.equal(await page.innerText('.albumCount'),'12');
   assert.equal(await page.evaluate(()=>lifePhoto.posing(slots[0],'waiting')),false);
   await album();
   const print=await page.evaluate(()=>{
     const img=document.querySelector('.albumPic img'),link=document.querySelector('.photoOriginal a');
     return {url:img.src,separate:img.src!==link.href,...report};
   });
   assert.ok(print.clean&&print.separate);
   assert.match(print.labels.join(''),/ai桌宠2\.5D/);
   assert.match(print.labels.join(''),/\d{4}\.\d{2}\.\d{2}/);
   assert.doesNotMatch(print.labels.join(''),/DeskAlias-196|TestPrivate-971|private-dir|849163/);
   const download=page.waitForEvent('download');
   await click('[data-photo-png]');
   const fileBytes=await readFile(await (await download).path());
   assert.ok(fileBytes.equals(Buffer.from(print.url.split(',')[1],'base64')));
   assert.equal(fileBytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   assert.deepEqual([fileBytes.readUInt32BE(16),fileBytes.readUInt32BE(20)],[800,540]);
   await click('[data-photo-save]');
   await page.waitForFunction(()=>document.querySelector('[data-photo-save]').textContent==='已收藏',null,{polling:50});
   const saved=await page.evaluate(async()=>{
     const keys=await withBook(s=>s.getAllKeys()),blob=await withBook(s=>s.get(keys[0]));
     if(!(blob instanceof Blob)||blob.type!=='image/png')throw Error('unexpected fields');
     const reader=new FileReader();
     const url=await new Promise(resolve=>{reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob)});
     return {keys,url,rawLocal:Object.values(localStorage).some(s=>s.includes('data:image/png'))};
   });
   assert.equal(saved.keys.length,1);
   assert.ok(Number.isSafeInteger(saved.keys[0])&&!saved.rawLocal);
   assert.ok(saved.url===print.url,'Only the signed PNG may enter the book');
   await visit('?lang=en');
   await page.setViewportSize({width:390,height:844});
   await album();await ready();
   assert.equal(await page.locator('#photo-book').evaluate(d=>d.scrollWidth<=d.clientWidth+1),true);
   assert.match(await page.innerText('#photo-book'),/Favorites/);
   const remove=()=>click('[data-book=remove]');
   await remove();assert.equal(await count(),1);
   await remove();
   await page.waitForSelector('#photo-book .bookPreview[hidden]',{state:'attached'});
   assert.equal(await count(),0);
   await click('[data-book=close]');
   // Seed 29 tiny synthetic PNGs so this checks the real transaction
   // boundary without saving 30 full screenshots to the test profile.
   await page.evaluate(async()=>{
     const c=document.createElement('canvas');c.width=1;c.height=1;
     const png=await new Promise(resolve=>c.toBlob(resolve));
     await withBook(store=>{for(let i=1;i<=29;i++)store.put(png,i)});
   });
   const add=async()=>{
     await click('[data-tide=snap]');await album();await click('[data-photo-save]');
     await page.waitForFunction(()=>!!document.querySelector('[data-photo-note]').textContent,null,{polling:40});
   };
   await add();assert.equal(await count(),30);
   await click('[data-tide=closeAlbum]');await page.waitForTimeout(460);await add();
   assert.match(await page.innerText('[data-photo-note]'),/full/);
   assert.equal(await count(),30);
   await click('[data-photo-book]');await ready();
   await page.keyboard.press('ArrowRight');
   await page.waitForFunction(()=>document.querySelector('#photo-book small').textContent==='2 / 30',null,{polling:40});
   await visit('?lang=en&deny=1');
   await add();assert.match(await page.innerText('[data-photo-note]'),/temporary/);
   await click('[data-photo-book]');await ready();
   for(const param of ['life=0','eggs=0']){
     await visit('?'+param);
     await click('[data-tide=snap]');await album();
     assert.equal(await page.locator('[data-photo-save],[data-photo-book]').count(),0);
     assert.equal(await page.evaluate(()=>opens),0);
   }
   assert.deepEqual(faults,[]);
   console.log('PASS life photo: 11 front poses, interruptions, 12 recent, private PNG, favorites, refresh, deletion, 30 cap, memory fallback, disabled and offline');
 }finally{await page.close()}
}
module.exports=verify;
if(require.main===module)(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--disable-background-networking']});
 try{await verify(browser,path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html')))}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
