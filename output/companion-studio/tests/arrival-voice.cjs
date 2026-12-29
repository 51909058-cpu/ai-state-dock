// Run against a built page. Never opens the status service, user profile or a real panel.
const {chromium}=require('playwright-core'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-background-networking']});
 const file=path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html'));
 const url='http://127.0.0.1/studio';
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1100,height:740}});
  const errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
   const target=route.request().url();
   if(target===url)return route.fulfill({path:file,contentType:'text/html; charset=UTF-8'});
   if(target.startsWith('file:'))return route.continue();
   requests.push(target);return route.abort();
  });
  p.setDefaultTimeout(8000);
  p.setDefaultNavigationTimeout(60000);
  await p.exposeFunction('unexpectedFetch',target=>requests.push(target));
  await p.addInitScript(()=>{
   window.WebSocket=class extends EventTarget{static OPEN=1;close(){}};
   window.fetch=async url=>{
    if(!['/usage','/state','/studio/conversation'].includes(url))await unexpectedFetch(String(url));
    return Response.json({});
   };
   window.heard=[];window.players=[];window.peak=0;
   window.blockOnce=sessionStorage.getItem('simulate-block')==='1';
   sessionStorage.removeItem('simulate-block');
   const Base=window.Audio;
   window.Audio=class extends Base {
    constructor(){
     super();players.push(this);
     this.addEventListener('playing',()=>{
       const find=pack=>Object.keys(pack).find(id=>pack[id].src===this.src);
       const k=find(STUDIO_GREETINGS), original=!k&&find(STUDIO_ORIGINAL);
       heard.push(k||(original?'original-'+original:'local'));
       peak=Math.max(peak,players.filter(a=>!a.paused&&!a.ended).length);
     });
    }
    play(){
     if(window.blockOnce){window.blockOnce=false;return Promise.reject(new DOMException('Blocked for test','NotAllowedError'))}
     this.playbackRate=3;
     return super.play();
    }
   };
  });
  const ready=async()=>{
    await p.waitForSelector('#stage[data-ready=true]',{timeout:30000});
    await p.evaluate(()=>setLive(false));
  };
  const roster=ids=>p.evaluate(ids=>{applyRoster(ids,true);manJing.refresh(performance.now(),true)},ids);
  const listen=async(expected)=>{
    try{await p.waitForFunction(n=>heard.length>=n,expected.length,{timeout:11000})}
    catch(e){
      console.error('Expected',expected,await p.evaluate(()=>({heard,blockOnce,hidden:document.hidden,
        gated:document.querySelector('.arrivalToggle')?.dataset.blocked,
        message:document.querySelector('[data-group=arrival] [role=status]')?.textContent,
        players:players.map(a=>[a.readyState,a.error?.code,a.paused])})));
      throw e;
    }
    assert.deepEqual(await p.evaluate(()=>heard),expected);
    assert.equal(await p.evaluate(()=>peak),1);
  };
  const quiet=async()=>p.waitForFunction(()=>players.every(a=>a.paused||a.ended));
  const cog=async()=>{await p.click('[data-do=settings]');await p.click('[data-do=arrival]')};
  await p.goto(url);await ready();await roster(['deepseek']);await p.waitForTimeout(470);
  assert.equal(await p.evaluate(()=>players.length),0);
  assert.equal(await p.getAttribute('.arrivalToggle','aria-pressed'),'false');
  const keys=await p.evaluate(()=>Object.keys(STUDIO_GREETINGS));assert.equal(keys.length,11);
  await p.click('.arrivalToggle');const wanted=['deepseek'];await listen(wanted);await quiet();
  // Picking a different costume, scene light, status, or the same room must not replay.
  await p.evaluate(()=>{
    slotOutfitChoices.set('deepseek','amber');
    setResidentState(slots[0],'coding');manJing.refresh(performance.now(),true);
    setResidentState(slots[0],'idle');manJing.refresh(performance.now(),true);
    slotOutfitChoices.delete('deepseek');
  });
  await roster(['deepseek']);await p.waitForTimeout(510);assert.deepEqual(await p.evaluate(()=>heard),wanted);
  await roster(['gpt']);await roster(['kimi']);await roster(['claude']);
  wanted.push('claude');await listen(wanted);
  await roster(['deepseek']);await p.waitForTimeout(510);assert.deepEqual(await p.evaluate(()=>heard),wanted);
  await roster(['deepseek','claude','gpt','gemini']);
  wanted.push('gpt','gemini');await listen(wanted);await quiet();
  await roster(['gemini','gpt']);await p.evaluate(()=>chooseResident('gpt',false));
  await roster(['gpt','gemini','deepseek','claude']);await p.waitForTimeout(540);
  assert.deepEqual(await p.evaluate(()=>heard),wanted);
  await roster(['gpt','gemini','grok','claude']);wanted.push('grok');await listen(wanted);
  await p.click('.arrivalToggle');await quiet();await roster(['kimi']);await p.waitForTimeout(480);
  assert.deepEqual(await p.evaluate(()=>heard),wanted);
  await cog();await p.selectOption('#greeting-mode','click');
  await p.selectOption('#greeting-persona','kimi');await p.waitForTimeout(510);
  assert.deepEqual(await p.evaluate(()=>heard),wanted);
  await p.click('#greeting-say');wanted.push('kimi');await listen(wanted);await quiet();
  await p.selectOption('#greeting-mode','once');await p.waitForTimeout(510);
  assert.deepEqual(await p.evaluate(()=>heard),wanted);
  const installed=await p.evaluate(()=>STUDIO_ORIGINAL!==STUDIO_GREETINGS);
  if(path.basename(file)!=='栖光工作室-本机音色.html')
    assert.equal(installed,false,'shareable studio must not include a private greeting bank');
  assert.equal(await p.locator('#greeting-bank').count(),installed?1:0);
  if(installed){
    assert.equal(await p.inputValue('#greeting-bank'),'breeze');
    await p.selectOption('#greeting-bank','original');
    await p.selectOption('#greeting-persona','kimi');
    await p.click('#greeting-listen');wanted.push('original-kimi');await listen(wanted);await quiet();
    await p.selectOption('#greeting-bank','breeze');
  }
  await p.evaluate(()=>{const e=document.querySelector('#greeting-level');e.value='42';e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))});
  await quiet();
  // Confirm the real MP3 decoder and speaker selection across all 11 personas.
  for(const id of keys){
    await p.selectOption('#greeting-persona',id);await p.click('#greeting-listen');
    wanted.push(id);await listen(wanted);await quiet();
  }
  const raw=Buffer.alloc(32044);
  raw.write('RIFF');raw.writeUInt32LE(raw.length-8,4);raw.write('WAVEfmt ',8);raw.writeUInt32LE(16,16);
  raw.writeUInt16LE(1,20);raw.writeUInt16LE(1,22);raw.writeUInt32LE(16000,24);
  raw.writeUInt32LE(32000,28);raw.writeUInt16LE(2,32);raw.writeUInt16LE(16,34);
  raw.write('data',36);raw.writeUInt32LE(raw.length-44,40);
  await p.selectOption('#greeting-persona','kimi');
  await p.setInputFiles('#greeting-file',{name:'demo.wav',mimeType:'audio/wav',buffer:raw});
  await p.waitForSelector('#greeting-reset:enabled');
  await p.click('#greeting-listen');wanted.push('local');await listen(wanted);
  // Reload with a saved automatic policy. No player until a trusted gesture.
  await p.evaluate(()=>sessionStorage.setItem('simulate-block','1'));
  await p.reload();await ready();
  await p.waitForTimeout(520);
  assert.equal(await p.evaluate(()=>players.length),0);
  assert.equal(await p.evaluate(()=>window.blockOnce),true);
  await p.click('[data-do=settings]');
  await p.waitForSelector('.arrivalToggle[data-blocked=true]',{state:'attached'});
  assert.equal(await p.evaluate(()=>window.blockOnce),false);
  await p.click('[data-do=arrival]');await listen(['local']);await quiet();
  assert.equal(await p.inputValue('#greeting-level'),'42');
  await p.click('#greeting-reset');await p.waitForSelector('#greeting-reset:disabled');
  await p.keyboard.press('Escape');await p.reload();await ready();
  await p.click('[data-do=settings]');await listen(['kimi']);await quiet();await p.keyboard.press('Escape');
  await roster(['deepseek']);await p.evaluate(()=>{slotOutfitChoices.set('deepseek','dsh');manJing.refresh(performance.now(),true)});
  await listen(['kimi','dsh']);await quiet();
  await p.evaluate(()=>{
   applyRoster(['claude'],true);setResidentState(slots[0],'waiting');manJing.refresh(performance.now(),true);
  });
  await p.waitForTimeout(510);assert.deepEqual(await p.evaluate(()=>heard),['kimi','dsh']);
  // Returning from the background resumes only pending, unheard greetings.
  const background=async hidden=>p.evaluate(h=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:h});
    document.dispatchEvent(new Event('visibilitychange'));
  },hidden);
  await roster(['qwen']);await background(true);await p.waitForTimeout(520);
  assert.deepEqual(await p.evaluate(()=>heard),['kimi','dsh']);
  await background(false);await listen(['kimi','dsh','qwen']);await quiet();
  await background(true);await background(false);await p.waitForTimeout(520);
  assert.deepEqual(await p.evaluate(()=>heard),['kimi','dsh','qwen']);
  await p.click('.arrivalToggle');await p.reload();await ready();await p.waitForTimeout(460);
  assert.equal(await p.evaluate(()=>players.length),0);
  // The standalone preview keeps settings and even imported recordings in memory.
  await p.goto(pathToFileURL(file).href);await ready();await cog();
  assert.equal(await p.inputValue('#greeting-mode'),'off');
  await p.selectOption('#greeting-mode','click');await p.selectOption('#greeting-persona','kimi');
  await p.setInputFiles('#greeting-file',{name:'preview.wav',mimeType:'audio/wav',buffer:raw});
  await p.waitForSelector('#greeting-reset:enabled');
  await p.click('#greeting-listen');await listen(['local']);await quiet();
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).filter(k=>/qiguang\.(hello|local-greeting)/.test(k))),[]);
  assert.deepEqual(await p.evaluate(async()=>(await indexedDB.databases()).filter(db=>db.name==='qiguang.arrival-clips')),[]);
  await p.reload();await ready();
  assert.equal(await p.inputValue('#greeting-mode'),'off');
  await cog();await p.selectOption('#greeting-persona','kimi');
  assert.equal(await p.isDisabled('#greeting-reset'),true);
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('PASS • 11 MP3s, click and once, solo return, no overlap, stop, reload, blocked autoplay, local recording + restore, DSH, waiting, memory-only preview, offline');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
