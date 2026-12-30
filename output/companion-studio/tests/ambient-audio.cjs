// node output/companion-studio/tests/ambient-audio.cjs [studio.html]
// Real Web Audio nodes in an isolated, offline browser. Inspect scheduling
// and gain changes, not perceived loudness or the quality of the mix.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html'));
const live='http://127.0.0.1/studio';
const failures=[];
async function open(browser,url,seed=false){
  const p=await browser.newPage({offline:true,viewport:{width:1200,height:830}});
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>failures.push(e.message));
  p.on('websocket',()=>failures.push('socket'));
  await p.route('**/*',r=>{
    if(r.request().url()===url&&url.startsWith(live))return r.fulfill({path:file,contentType:'text/html; charset=utf-8'});
    if(r.request().url().startsWith('file:'))return r.continue();
    failures.push('unexpected request');return r.abort();
  });
  await p.addInitScript(seed=>{
    const mock=window.mock={contexts:[],gains:[],tones:[],sources:[],writes:[],resume:0,plays:0,unexpected:[],ms:0};
    const Clock=Date;
    mock.hour=h=>{mock.wall=new Clock(2026,2,4,h).getTime()};
    mock.hour(16);
    window.Date=class extends Clock{
      constructor(...args){super(...(args.length?args:[mock.wall]))}
      static now(){return mock.wall}
    };
    const now=performance.now.bind(performance);
    Object.defineProperty(performance,'now',{value:()=>mock.ms+now()});
    mock.advance=ms=>{mock.ms+=ms;mock.wall+=ms};
    window.requestAnimationFrame=()=>0;
    window.WebSocket=class extends EventTarget{static OPEN=1;close(){}};
    window.fetch=async url=>{
      if(!['/state','/studio/conversation','/usage'].includes(url))mock.unexpected.push(String(url));
      return Response.json({});
    };
    const key='qiguang.sound.v1';
    if(seed){
      localStorage.setItem(key,JSON.stringify({ambient:true,scene:'waves',effects:true,ambientLevel:41}));
      localStorage.setItem('qiguang.hello.v1',JSON.stringify({mode:'once'}));
    }
    const put=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(this===localStorage&&/^qiguang\.(sound|hello|local-greeting)/.test(k))mock.writes.push([k,String(v)]);
      return put.call(this,k,v);
    };
    window.AudioContext=class extends AudioContext{
      constructor(){super();mock.contexts.push(this)}
      resume(){mock.resume++;return super.resume()}
      createGain(){const g=super.createGain();mock.gains.push(g);return g}
      createBufferSource(){
        const node=super.createBufferSource(),stop=node.stop.bind(node);
        mock.sources.push(node);node.stop=t=>{node.finished=true;stop(t)};return node;
      }
      createOscillator(){
        const node=super.createOscillator(),start=node.start.bind(node);
        node.start=t=>{mock.tones.push(node.frequency.value);start(t)};return node;
      }
    };
    window.Audio=class extends Audio{
      play(){mock.plays++;mock.player=this;this.stopped=false;this.onplaying?.();return Promise.resolve()}
      pause(){this.stopped=true}
    };
    mock.count=()=>mock.tones.filter(n=>n===740).length;
    mock.idle=()=>{applyRoster(['gpt','claude'],true);for(const s of slots)if(s.id)setResidentState(s,'idle');renderAt(performance.now())};
    mock.active=()=>mock.sources.filter(n=>!n.finished).length;
  },seed);
  await p.goto(url,{timeout:60000});
  await p.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true',null,{polling:100,timeout:40000});
  return p;
}
async function prefs(p){
  await p.click('[data-do=settings]');
  await p.click('[data-do=arrival]');
}
async function close(p){
  assert.deepEqual(await p.evaluate(()=>mock.unexpected),[]);
  await p.close();
}
async function run(browser){
  const p=await open(browser,live,true);
  // A saved-on profile, a fresh waiting state and scripted controls still
  // have no permission to create or resume an audio context.
  await p.evaluate(()=>{
    setLive(false);mock.idle();
    setResidentState(slots[0],'waiting');
    document.querySelector('#ambient-enabled').click();
    document.querySelector('#ambient-enabled').click();
    ambientAudio.sync();
  });
  await p.waitForTimeout(420);
  assert.deepEqual(await p.evaluate(()=>[mock.contexts.length,mock.resume,mock.plays]),[0,0,0]);
  await prefs(p);
  await p.waitForFunction(()=>mock.contexts[0]?.state==='running',null,{polling:60});
  assert.equal(await p.inputValue('#ambient-scene'),'waves');
  assert.equal(await p.inputValue('#ambient-level'),'41');
  assert.equal(await p.evaluate(()=>mock.active()),2);
  await p.selectOption('#greeting-mode','click');
  await p.evaluate(()=>mock.idle());
  await p.selectOption('#greeting-persona','gpt');
  await p.click('#greeting-say');
  assert.equal(await p.evaluate(()=>mock.plays),0,'No player without a recording');
  assert.equal(await p.isDisabled('#greeting-listen'),true);
  // Use a short silent, in-memory PCM sample, never a packaged recording.
  const wav=Buffer.alloc(44+1600);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);
  wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
  await p.setInputFiles('#greeting-file',{name:'test.wav',mimeType:'audio/wav',buffer:wav});
  await p.waitForFunction(()=>!document.querySelector('#greeting-listen').disabled,null,{polling:50});
  await p.click('#greeting-say');
  await p.waitForFunction(()=>mock.plays===1,null,{polling:50});
  const voice=await p.evaluate(()=>mock.player.volume);
  assert.ok(voice>0&&voice<=.7);
  await p.click('#sound-muted');
  await p.waitForFunction(()=>mock.gains[0].gain.value<.001,null,{polling:50});
  assert.deepEqual(await p.evaluate(()=>[mock.active(),mock.player.stopped,ambientAudio.effect('pat')]),[0,true,false]);
  await p.click('#sound-muted');
  await p.click('#ambient-enabled');
  assert.equal(await p.inputValue('#ambient-scene'),'off');
  assert.equal(await p.evaluate(()=>mock.active()),0);
  await p.click('#ambient-enabled');
  for(const scene of ['rain','study','waves']){
    const previous=await p.evaluate(()=>mock.sources.length);
    await p.selectOption('#ambient-scene',scene);
    assert.deepEqual(await p.evaluate(()=>[mock.contexts.length,mock.active(),mock.sources.length]),[1,2,previous+2]);
  }
  await p.evaluate(()=>{
    for(const id of ['ambient-level','effects-level']){
      const e=document.getElementById(id);e.value=id==='ambient-level'?23:61;
      e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));
    }
  });
  await p.waitForFunction(()=>Math.abs(mock.gains[1].gain.value-.23)<.003&&Math.abs(mock.gains[2].gain.value-.61)<.003,null,{polling:50});
  await p.click('#quiet-enabled');
  const checkHour=async(h,quiet)=>{
    const state=await p.evaluate(h=>{
      mock.hour(h);ambientAudio.sync();
      return [ambientAudio.voiceAllowed(),ambientAudio.effect('knock'),mock.active()];
    },h);
    assert.deepEqual(state,[!quiet,!quiet,quiet?0:2],'hour '+h);
  };
  for(const h of [21,22,23,0,7,8])await checkHour(h,h>=22||h<8);
  await p.selectOption('#quiet-start','9');await p.selectOption('#quiet-end','11');
  for(const h of [8,9,10,11])await checkHour(h,h===9||h===10);
  await p.selectOption('#quiet-start','11');await checkHour(15,true);
  await p.click('#quiet-enabled');
  // Waiting sounds are edge-triggered across all residents. Replayed old
  // snapshots, active cooldown, hidden tabs and disabled channels stay quiet.
  const counts=await p.evaluate(()=>{
    const steps=[];
    const wait=(slot,ts=Date.now())=>{
      setResidentState(slot,'waiting',{state:'waiting',source:defaultSource(slot),ts});steps.push(mock.count());
    };
    mock.idle();
    const [one,two]=slots;
    wait(one);mock.advance(200);wait(one);wait(two);
    setResidentState(one,'expired');setResidentState(one,'unknown');wait(one);
    mock.advance(31000);wait(one);
    setResidentState(one,'busy');wait(one,Date.now()-80000);
    setResidentState(one,'busy');wait(one);
    mock.advance(31000);
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    setResidentState(two,'busy');wait(two);
    delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));
    steps.push(mock.count());
    return steps;
  });
  assert.deepEqual(counts,[1,1,1,1,1,1,2,2,2]);
  await p.click('#effects-enabled');
  assert.deepEqual(await p.evaluate(()=>{
    setResidentState(slots[0],'busy');setResidentState(slots[0],'waiting');
    return [mock.count(),ambientAudio.effect('shutter'),mock.active()];
  }),[2,false,2]);
  await p.click('#effects-enabled');
  await p.keyboard.press('Escape');
  await p.click('[data-tide=sound]');
  assert.equal(await p.getAttribute('[data-tide=sound]','aria-pressed'),'true');
  assert.equal(await p.evaluate(()=>mock.active()),0);
  await p.click('[data-tide=sound]');
  assert.equal(await p.evaluate(()=>mock.active()),2);
  const data=await p.evaluate(()=>{
    ambientAudio.setVolume(0);
    const muted=!ambientAudio.voiceAllowed()&&!ambientAudio.effect('pat')&&!mock.active();
    ambientAudio.setVolume(4);
    return [muted,ambientAudio.effect('pat'),JSON.parse(localStorage.getItem('qiguang.sound.v1')),mock.writes];
  });
  assert.deepEqual(data.slice(0,2),[true,true]);
  assert.deepEqual(data[2],{ambient:true,ambientLevel:23,effectLevel:61,effects:true,muted:false,scene:'waves',quiet:false,start:11,end:11});
  assert.ok(data[3].every(([k])=>['qiguang.sound.v1','qiguang.hello.v1','qiguang.hello.v1.custom.gpt'].includes(k)));
  await p.evaluate(async()=>{
    await mock.contexts[0].suspend();mock.before=mock.resume;
    ambientAudio.sync();ambientAudio.effect('knock');
  });
  assert.equal(await p.evaluate(()=>mock.resume-mock.before),0);
  await p.click('[data-tide=snap]');
  await p.waitForFunction(()=>mock.contexts[0].state==='running',null,{polling:60});
  assert.equal(await p.evaluate(()=>mock.contexts.length),1);
  assert.ok(await p.evaluate(()=>mock.resume>mock.before));
  await close(p);
}
async function preview(browser){
  const p=await open(browser,pathToFileURL(file).href+'?lang=en',true);
  await p.evaluate(()=>mock.idle());
  assert.equal(await p.inputValue('#greeting-mode'),'off');
  assert.equal(await p.inputValue('#ambient-scene'),'off');
  await prefs(p);
  assert.equal(await p.getAttribute('#quiet-enabled','aria-label'),'Quiet hours');
  assert.equal(await p.getAttribute('#ambient-scene','aria-label'),'Soundscape');
  await p.click('#ambient-enabled');
  await p.click('#effects-enabled');
  await p.selectOption('#greeting-mode','click');
  await p.click('#quiet-enabled');await p.click('#quiet-enabled');
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>mock.contexts[0]?.state==='running',null,{polling:50});
  // Run the normal action paths, including rejection of a second pat.
  await p.evaluate(()=>{
    const effect=ambientAudio.effect;
    mock.heard=[];
    ambientAudio.effect=(kind,...args)=>{
      const played=effect(kind,...args);
      if(played)mock.heard.push(kind);
      return played;
    };
    const frame=panelInput.snapshot(touchHitMap());
    panelInput.receive({action:'knock'},frame);
    panelInput.receive({action:'pat'},frame);
    panelInput.receive({action:'pat'},frame);
  });
  await p.click('[data-tide=snap]');
  assert.deepEqual(await p.evaluate(()=>mock.heard),['knock','pat','shutter']);
  const stage=p.locator('#stage');
  const click=async(x,y)=>{
    const box=await stage.boundingBox();await p.mouse.click(box.x+x*box.width/800,box.y+y*box.height/480);
  };
  // Window and record player in the two-person room.
  await click(402,120);assert.equal(await p.inputValue('#ambient-scene'),'waves');
  await click(684,74);assert.equal(await p.inputValue('#ambient-scene'),'study');
  await click(402,120);assert.equal(await p.inputValue('#ambient-scene'),'keys');
  // Observe the envelope on the actual keyboard noise source, independently
  // of the effects channel. No key should be scheduled before or after work.
  await p.evaluate(()=>{
    mock.keys=0;
    const param=mock.gains.at(-1).gain,ramp=param.linearRampToValueAtTime.bind(param);
    param.linearRampToValueAtTime=(...args)=>{mock.keys++;return ramp(...args)};
  });
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(()=>mock.keys),0);
  await p.evaluate(()=>setResidentState(slots[0],'busy'));
  await p.waitForFunction(()=>mock.keys>0,null,{polling:60});
  const keys=await p.evaluate(()=>{setResidentState(slots[0],'idle');return mock.keys});
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(()=>mock.keys),keys);
  await click(402,120);assert.equal(await p.inputValue('#ambient-scene'),'off');
  assert.deepEqual(await p.evaluate(()=>[mock.writes,mock.plays,mock.contexts.length]),[[],0,1]);
  await close(p);
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-background-networking']});
  try{
    await run(browser);
    await preview(browser);
    assert.deepEqual(failures,[]);
    console.log('PASS audio: gesture gate, one context, four scenes, busy-only keys, sliders, quiet hours, cooldown, master/handheld mute, voice stop, offline preview, shortcuts, en, no external requests');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
