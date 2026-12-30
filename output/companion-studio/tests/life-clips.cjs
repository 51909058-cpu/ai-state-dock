// node output/companion-studio/tests/life-clips.cjs [studio.html]
// Native metadata and playback use an in-memory, silent PCM recording.
// No microphone, real recordings, credentials or external services are used.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url'),path=require('node:path');

function sample(seconds=6){
 const wav=Buffer.alloc(44+seconds*16000);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
 wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);
 wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
 wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
 return {name:'test-private-file-574.wav',mimeType:'audio/wav',buffer:wav};
}
async function verify(browser,file){
 const page=await browser.newPage({offline:true,viewport:{width:1260,height:820}});
 const local=pathToFileURL(file).href,studio='http://127.0.0.1/studio',errors=[];
 const prefs='#work-config .lifeClip',resident='#life-book .lifeClip';
 page.setDefaultTimeout(10000);
 page.on('pageerror',err=>errors.push(err.message));
 page.on('websocket',()=>errors.push('unexpected socket'));
 await page.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith('file:'))return route.continue();
   if(url===studio+'/preview'||url===studio+'?deny=1')
     return route.fulfill({path:file,contentType:'text/html; charset=UTF-8'});
   errors.push('unexpected request');return route.abort();
 });
 await page.addInitScript(()=>{
   window.requestAnimationFrame=()=>0;
   window.WebSocket=class extends EventTarget{static OPEN=1;close(){}};
   const log=window.traceClips={calls:0,starts:0,actors:[],opens:0,errors:[]};
   window.fetch=async target=>{
     const local=location.pathname==='/studio/preview'?['/studio/preview/settings-v2']:
       location.protocol==='file:'?[]:['/usage','/state','/studio/conversation'];
     if(!local.includes(target))log.errors.push('unexpected fetch '+target);
     return Response.json({});
   };
   if(location.search.includes('deny=1')){
     const save=Storage.prototype.setItem;
     Storage.prototype.setItem=function(k,v){
       if(k==='qiguang.life.v1')throw new DOMException('Storage disabled','QuotaExceededError');
       return save.call(this,k,v);
     };
   }
   const open=IDBFactory.prototype.open;
   IDBFactory.prototype.open=function(name,...args){
     if(name==='qiguang.arrival-clips')log.opens++;
     return open.call(this,name,...args);
   };
   log.records=async()=>{
     const db=await new Promise((resolve,reject)=>{
       const req=open.call(indexedDB,'qiguang.arrival-clips',1);
       req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
     });
     try{
       return await new Promise((resolve,reject)=>{
         const tx=db.transaction('hello'),files=tx.objectStore('hello');
         const keys=files.getAllKeys(),clips=files.getAll();
         tx.oncomplete=()=>resolve(keys.result.map((id,i)=>{
           const v=clips.result[i];
           return [id,v instanceof Blob&&!(v instanceof File),v.type,v.size];
         }));
         tx.onabort=()=>reject(tx.error);
       });
     }finally{db.close()}
   };
   log.active=()=>log.actors.filter(a=>!a.paused&&!a.ended);
   window.Audio=class extends Audio{
     play(){
       log.calls++;log.actors.push(this);
       if(!this.src.startsWith('blob:')){log.errors.push('unexpected sound');return Promise.reject(Error())}
       this.addEventListener('playing',()=>{
         log.starts++;
         if(log.active().length>1)log.errors.push('overlap');
       });
       return super.play();
     }
   };
 });
 const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:50});
 const visit=async url=>{
   await page.goto(url,{timeout:65000});
   await page.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true',null,{timeout:40000,polling:100});
   await page.evaluate(()=>{
     setLive(false);applyRoster(['gpt'],true);
     setResidentState(slots[0],'idle');renderAt(performance.now());manJing.refresh(performance.now(),true);
   });
 };
 const calls=()=>page.evaluate(()=>traceClips.calls);
 const opens=()=>page.evaluate(()=>traceClips.opens);
 const quiet=()=>wait(()=>!traceClips.active().length);
 const select=(key,base=prefs)=>page.selectOption(base+' select',key);
 const status=(text,base=prefs)=>wait(([base,text])=>document.querySelector(base+' [role=status]').textContent===I18n.t(text),[base,text]);
 const settings=async()=>{
   await page.click('[data-do=settings]');await page.click('[data-do=arrival]');
   if(!await page.locator(prefs).evaluate(el=>el.open))await page.click(prefs+' summary');
   await page.selectOption('#greeting-persona','gpt');
 };
 const importClip=async(file=sample())=>{
   const chooser=page.waitForEvent('filechooser');
   await page.click(prefs+' [data-clip=add]');
   await (await chooser).setFiles(file);
 };
 const play=async(base=prefs)=>{
   const count=await calls();
   await page.click(base+' [data-clip=play]');
   await wait(n=>traceClips.starts>n,count);
   assert.equal(await calls(),count+1);
 };
 const silentClick=async text=>{
   const count=await calls();
   await page.click(prefs+' [data-clip=play]');await status(text);
   assert.equal(await calls(),count);
 };
 const records=()=>page.evaluate(()=>traceClips.records());
 const check=async()=>{
   assert.deepEqual(await page.evaluate(()=>traceClips.errors),[]);
   assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage))),
     /test-private-file-574|audio\/wav|blob:|pat\/gpt|waiting\/gpt/);
 };
 const saved='已保存到本机',absent='还没有这段录音，可在声音设置中添加。',blocked='请先解除静音';
 try{
   await visit(local);
   assert.equal(await page.evaluate(()=>residentLife.transient),false);
   assert.equal(await calls(),0);assert.equal(await opens(),0);
   await settings();
   assert.equal(await page.inputValue('#greeting-mode'),'off');
   assert.equal(await page.locator('#greeting-persona option').count(),11);
   assert.deepEqual(await page.locator(prefs+' option').evaluateAll(list=>list.map(x=>x.value)),['pat','waiting','error','goal']);
   for(const invalid of [sample(11),{...sample(),buffer:Buffer.alloc(2*1024*1024+1)},
       {...sample(),mimeType:'text/plain'}, {...sample(),buffer:Buffer.alloc(256)}]){
     await importClip(invalid);await status('请选择 10 秒以内、2 MB 以下的本地音频');
   }
   assert.equal(await calls(),0);assert.equal(await opens(),0);
   await importClip();await status(saved);
   await select('waiting');await importClip();await status(saved);
   const entries=['pat/gpt','waiting/gpt'].map(k=>[k,true,'audio/wav',sample().buffer.length]);
   assert.deepEqual(await records(),entries);
   await page.locator(prefs+' [data-clip=play]').evaluate(b=>b.click());
   await page.waitForTimeout(180);
   assert.equal(await calls(),0,'Import and synthetic clicks must stay silent');
   await play();
   const volume=await page.evaluate(()=>{
     const level=document.querySelector('#greeting-level');
     level.value='42';level.dispatchEvent(new Event('input'));
     return [traceClips.active()[0].volume,.42*ambientAudio.voiceGain()];
   });
   assert.ok(volume[0]>0&&Math.abs(volume[0]-volume[1])<1e-6);
   await page.selectOption('#greeting-persona','claude');await quiet();
   await silentClick(absent);
   await page.selectOption('#greeting-persona','gpt');await play();
   await select('error');await quiet();await silentClick(absent);
   await select('pat');await play();
   await page.click('#sound-muted');await quiet();await silentClick(blocked);
   await page.click('#sound-muted');
   await play();await page.evaluate(()=>ambientAudio.setVolume(0));await quiet();
   await silentClick(blocked);await page.evaluate(()=>ambientAudio.setVolume(4));
   await page.check('#quiet-enabled');
   await page.selectOption('#quiet-start','8');await page.selectOption('#quiet-end','8');
   await silentClick(blocked);await page.uncheck('#quiet-enabled');
   await play();await page.keyboard.press('Escape');await quiet();
   const before=await calls();
   await page.evaluate(()=>{
     const s=slots[0],t=performance.now();
     for(const [i,state] of ['error','idle','waiting'].entries()){
       setResidentState(s,state);renderAt(t+100*i);manJing.refresh(t+100*i,true);
     }
   });
   await page.click('#life-open');
   await page.click(resident+' summary');
   assert.equal(await page.inputValue(resident+' select'),'waiting');
   assert.equal(await calls(),before,'State changes and opening details are silent');
   await play(resident);
   await page.click(resident+' [data-clip=play]');await quiet();
   await play(resident);await page.keyboard.press('Escape');await quiet();
   await check();
   await visit(local);
   assert.equal(await opens(),0,'No automatic database reads after reload');
   assert.equal(await calls(),0);
   await settings();await select('waiting');await play();
   await page.click(prefs+' [data-clip=remove]');await status('已删除这段录音');await quiet();
   assert.deepEqual(await records(),entries.slice(0,1));
   await silentClick(absent);
   await select('pat');await play();
   await page.evaluate(()=>{
     Object.defineProperty(document,'hidden',{configurable:true,value:true});
     document.dispatchEvent(new Event('visibilitychange'));
   });
   await quiet();
   await check();
   await visit(studio+'/preview');
   assert.equal(await page.locator('.lifeClip').count(),0);
   assert.equal(await opens(),0);assert.equal(await calls(),0);
   await check();
   await visit(studio+'?deny=1');
   assert.equal(await page.evaluate(()=>residentLife.transient),true);
   await settings();await importClip();await status('录音仅在本页可用');
   assert.equal(await opens(),0,'Temporary clips must never open the shared database');
   await play();await page.keyboard.press('Escape');await quiet();await check();
   assert.deepEqual(errors,[]);
   console.log('PASS life clips: offline WAV validation, user playback only, volume, mute, quiet hours, selection, context, stop, reload, delete, preview isolation, memory fallback');
 }finally{await page.close()}
}
module.exports=verify;
if(require.main===module)(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--disable-background-networking']});
 try{await verify(browser,path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html')))}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
