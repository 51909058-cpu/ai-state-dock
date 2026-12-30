// Run against a built page. Never opens the status service, user profile or a real panel.
const {chromium}=require('playwright-core'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
// Give each silent PCM sample a distinct duration so the browser's decoder
// tells us which resident actually played, independently of the current UI.
function sample(index){
 const raw=Buffer.alloc(44+2*(16000+index*160));
 raw.write('RIFF');raw.writeUInt32LE(raw.length-8,4);raw.write('WAVEfmt ',8);raw.writeUInt32LE(16,16);
 raw.writeUInt16LE(1,20);raw.writeUInt16LE(1,22);raw.writeUInt32LE(16000,24);
 raw.writeUInt32LE(32000,28);raw.writeUInt16LE(2,32);raw.writeUInt16LE(16,34);
 raw.write('data',36);raw.writeUInt32LE(raw.length-44,40);
 return {name:'my-private-clip.wav',mimeType:'audio/wav',buffer:raw};
}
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
   if(target===url||target===url+'/preview')return route.fulfill({path:file,contentType:'text/html; charset=UTF-8'});
   if(target.startsWith('file:'))return route.continue();
   requests.push(target);return route.abort();
  });
  p.setDefaultTimeout(8000);
  p.setDefaultNavigationTimeout(60000);
  await p.exposeFunction('unexpectedFetch',target=>requests.push(target));
  await p.addInitScript(()=>{
   window.WebSocket=class extends EventTarget{static OPEN=1;close(){}};
   window.fetch=async url=>{
    if(!['/usage','/state','/studio/conversation','/studio/preview/settings-v2'].includes(url))await unexpectedFetch(String(url));
    return Response.json({});
   };
   window.heard=[];window.players=[];window.peak=0;window.clipOpens=0;
   const open=IDBFactory.prototype.open;
   IDBFactory.prototype.open=function(name,...args){
     if(name==='qiguang.arrival-clips')clipOpens++;
     return open.call(this,name,...args);
   };
   window.blockOnce=sessionStorage.getItem('simulate-block')==='1';
   sessionStorage.removeItem('simulate-block');
   const Base=window.Audio;
   window.Audio=class extends Base {
    constructor(){
     super();players.push(this);
     this.addEventListener('playing',()=>{
       const names=[...Object.keys(ROOM_VOICES),'replacement'];
       heard.push(this.src.startsWith('blob:')?names[Math.round((this.duration-1)*100)]:'nonlocal');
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
  const keys=await p.evaluate(()=>Object.keys(ROOM_VOICES));assert.equal(keys.length,11);
  assert.ok(await p.evaluate(()=>STUDIO_GREETINGS===STUDIO_ORIGINAL&&Object.keys(STUDIO_GREETINGS).length===0));
  assert.equal(await p.locator('#greeting-bank').count(),0);
  const put=async(id,index=keys.indexOf(id))=>{
    await p.selectOption('#greeting-persona',id);
    const chooser=p.waitForEvent('filechooser');
    await p.click('#greeting-import');
    await (await chooser).setFiles(sample(index));
    await p.waitForFunction(()=>['已保存到本机','录音仅在本页可用'].some(k=>
      document.querySelector('.arrivalVoice [role=status]').textContent===I18n.t(k)));
    assert.equal(await p.isDisabled('#greeting-reset'),false);
  };
  const savedKeys=()=>p.evaluate(()=>Object.fromEntries(Object.entries(localStorage)
    .filter(([k])=>/^qiguang\.(hello|local-greeting)/.test(k))));
  // Neither an empty first arrival nor a manual greeting may create a player.
  await cog();
  assert.deepEqual((await p.locator('#greeting-persona option').evaluateAll(a=>a.map(o=>o.value))).sort(),[...keys].sort());
  await p.selectOption('#greeting-mode','once');await p.waitForTimeout(460);
  await p.selectOption('#greeting-mode','click');await p.selectOption('#greeting-persona','deepseek');
  assert.equal(await p.isDisabled('#greeting-listen'),true);
  assert.equal(await p.isDisabled('#greeting-reset'),true);
  await p.click('#greeting-say');
  assert.ok(await p.evaluate(()=>document.querySelector('.arrivalVoice [role=status]').textContent===I18n.t('请先为这位住客导入录音')));
  assert.deepEqual(await p.evaluate(()=>[players.length,clipOpens]),[0,0]);
  await p.selectOption('#greeting-mode','once');await p.selectOption('#greeting-mode','off');
  for(const id of keys)await put(id);
  assert.deepEqual(await p.evaluate(()=>heard),[]);
  assert.doesNotMatch(JSON.stringify(await savedKeys()),/my-private-clip|audio\/wav|blob:/);
  await p.keyboard.press('Escape');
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
  await p.evaluate(()=>{const e=document.querySelector('#greeting-level');e.value='42';e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))});
  await quiet();
  // Confirm the real WAV decoder and speaker selection across all 11 personas.
  for(const id of keys){
    await p.selectOption('#greeting-persona',id);await p.click('#greeting-listen');
    wanted.push(id);await listen(wanted);await quiet();
  }
  await put('kimi',keys.length);
  await p.click('#greeting-listen');wanted.push('replacement');await listen(wanted);
  // Reload with a saved automatic policy. No player until a trusted gesture.
  await p.evaluate(()=>sessionStorage.setItem('simulate-block','1'));
  await p.reload();await ready();
  await p.waitForTimeout(520);
  assert.equal(await p.evaluate(()=>players.length),0);
  assert.equal(await p.evaluate(()=>window.blockOnce),true);
  await p.click('[data-do=settings]');
  await p.waitForSelector('.arrivalToggle[data-blocked=true]',{state:'attached'});
  assert.equal(await p.evaluate(()=>window.blockOnce),false);
  await p.click('[data-do=arrival]');await listen(['replacement']);await quiet();
  assert.equal(await p.inputValue('#greeting-level'),'42');
  await p.click('#greeting-reset');await p.waitForSelector('#greeting-reset:disabled');
  assert.equal(await p.isDisabled('#greeting-listen'),true);
  await p.keyboard.press('Escape');await p.reload();await ready();
  await cog();await p.waitForTimeout(520);
  assert.equal(await p.inputValue('#greeting-persona'),'kimi');
  assert.equal(await p.isDisabled('#greeting-reset'),true);
  assert.equal(await p.evaluate(()=>players.length),0,'Deleting the recording must leave the greeting silent');
  await p.keyboard.press('Escape');
  await roster(['deepseek']);await p.evaluate(()=>{slotOutfitChoices.set('deepseek','dsh');manJing.refresh(performance.now(),true)});
  await listen(['dsh']);await quiet();
  await p.evaluate(()=>{
   applyRoster(['claude'],true);setResidentState(slots[0],'waiting');manJing.refresh(performance.now(),true);
  });
  await p.waitForTimeout(510);assert.deepEqual(await p.evaluate(()=>heard),['dsh']);
  // Returning from the background resumes only pending, unheard greetings.
  const background=async hidden=>p.evaluate(h=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:h});
    document.dispatchEvent(new Event('visibilitychange'));
  },hidden);
  await roster(['qwen']);await background(true);await p.waitForTimeout(520);
  assert.deepEqual(await p.evaluate(()=>heard),['dsh']);
  await background(false);await listen(['dsh','qwen']);await quiet();
  await background(true);await background(false);await p.waitForTimeout(520);
  assert.deepEqual(await p.evaluate(()=>heard),['dsh','qwen']);
  await p.click('.arrivalToggle');await p.reload();await ready();await p.waitForTimeout(460);
  assert.equal(await p.evaluate(()=>players.length),0);
  // The rehearsal must not see saved clips on the same origin or persist its own.
  const previous=await savedKeys();
  await p.goto(url+'/preview');await ready();await cog();
  assert.equal(await p.inputValue('#greeting-mode'),'off');
  await p.selectOption('#greeting-mode','click');await p.selectOption('#greeting-persona','gpt');
  assert.equal(await p.isDisabled('#greeting-reset'),true);
  await put('gpt',keys.length);
  await p.click('#greeting-listen');await listen(['replacement']);await quiet();
  assert.deepEqual(await savedKeys(),previous);
  assert.equal(await p.evaluate(()=>clipOpens),0);
  await p.reload();await ready();
  assert.equal(await p.inputValue('#greeting-mode'),'off');
  await cog();await p.selectOption('#greeting-persona','gpt');
  assert.equal(await p.isDisabled('#greeting-reset'),true);
  // A double-clicked studio retains the recording but starts muted each time.
  await p.goto(pathToFileURL(file).href);await ready();await cog();
  await p.selectOption('#greeting-mode','click');await put('kimi');
  await p.reload();await ready();await cog();
  assert.equal(await p.inputValue('#greeting-mode'),'off');
  assert.deepEqual(await p.evaluate(()=>heard),[]);
  await p.selectOption('#greeting-mode','click');await p.selectOption('#greeting-persona','kimi');
  await p.click('#greeting-listen');await listen(['kimi']);await quiet();
  await p.click('#greeting-reset');await p.waitForSelector('#greeting-reset:disabled');
  await p.reload();await ready();await cog();await p.selectOption('#greeting-persona','kimi');
  assert.equal(await p.isDisabled('#greeting-reset'),true);
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('PASS • no bundled voices, 11 local WAV imports, click and once, solo return, no overlap, stop, reload, blocked autoplay, replace + delete, DSH, waiting, rehearsal isolation, standalone, offline');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
