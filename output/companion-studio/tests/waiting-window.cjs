// node output/companion-studio/tests/waiting-window.cjs [room.html]
// Exercise the rendered canvas and real pointer events. Both the state service
// and the WebView2 host are simulated. No OS window is selected or activated.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html'));
const studio='http://127.0.0.1:8765/studio',local=pathToFileURL(file).href;
const errors=[];
// Run the exact document-start hook installed by both native hosts.
const native=require('node:fs').readFileSync(path.join(__dirname,'../../../desktop/WaitingWindow.cs'),'utf8');
const hook=native.match(/const string GestureScript = @"([^"]+)";/)[1];

const pending=native.match(/const string Pending = "([^"]+)";/)[1];

async function open(browser,url,host=true){
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:900}});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>{errors.push('unexpected dialog');return d.dismiss()});
  p.on('websocket',()=>errors.push('unexpected socket'));
  p.on('popup',()=>errors.push('unexpected window'));
  await p.route('**/*',r=>{
    const target=r.request().url();
    if(target===studio)return r.fulfill({path:file,contentType:'text/html; charset=utf-8'});
    if(target.startsWith('file:'))return r.continue();
    errors.push(target);return r.abort();
  });
  if(host)await p.addInitScript({content:hook});
  await p.addInitScript(()=>{
    const m=window.mock={frame:5000,ts:Date.now()-100,sent:[],unexpected:[]};
    Object.defineProperty(performance,'now',{value:()=>m.frame});
    window.requestAnimationFrame=()=>0;
    window.fetch=async url=>{
      if(url==='/studio/conversation')return Response.json({codex_thread:'11111111-2222-3333-4444-555555555555'});
      if(!['/state','/usage'].includes(url))m.unexpected.push(url);
      return Response.json({});
    };
    window.WebSocket=class extends EventTarget{
      static OPEN=1;
      constructor(url){
        super();m.ws=this;this.readyState=1;
        if(url!=='ws://127.0.0.1:8765/ui/ws')m.unexpected.push(url);
      }
      close(){this.readyState=3;this.dispatchEvent(new Event('close'))}
    };
    m.emit=data=>m.ws.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}));
    m.send=(state,source='codex')=>m.emit({source,state,ts:++m.ts,priority:0,
      text:'private task D:/example/item.txt',account:'example-account'});
    // A generic WebView without the host's gesture hook must not opt in.
    const bridge=window.chrome.webview=new EventTarget();
    bridge.postMessage=data=>m.sent.push(data);
    m.result=(status,ts=m.ts)=>bridge.dispatchEvent(new MessageEvent('message',{
      data:{type:'waiting-window-result',ts,status}
    }));
  });
  await p.goto(url,{timeout:60000});
  await p.waitForSelector('#stage[data-ready=true]',{timeout:45000});
  await p.evaluate(()=>{
    applyRoster(['gpt'],true);
    if(mock.ws){
      mock.ws.dispatchEvent(new Event('open'));
      mock.emit({replay:false});
    }
    mock.draw=()=>renderAt(mock.frame+=4000);
    mock.wait=(source='codex')=>{
      if(mock.ws)mock.send('waiting',source);
      else setResidentState(slots[0],'waiting',{source,state:'waiting',ts:++mock.ts});
      mock.draw();
      if(slots[0].state!=='waiting'||slots[0].message?.source!==source)throw Error('missing waiting fixture');
    };
  });
  return p;
}
async function point(p,kind='bubble'){
  return p.evaluate(kind=>{
    const areas=hitAreas.filter(a=>a.key==='gpt');
    const a=kind==='body'?areas[0]:areas.at(-1);
    if(areas.length<3||!a)throw Error('expected actor, badge and waiting bubble');
    const b=canvas.getBoundingClientRect();
    return [b.left+(a.x+a.width/2)*b.width/WIDTH,b.top+(a.y+a.height/2)*b.height/HEIGHT];
  },kind);
}
async function checkSent(p,expected){
  assert.deepEqual(await p.evaluate(()=>[mock.sent,mock.unexpected]),[expected,[]]);
}
async function excluded(p){
  assert.equal(await p.evaluate(()=>hitAreas.some(a=>a.jumpTs)),false);
  await p.mouse.click(...await point(p));
  await checkSent(p,[]);
}
async function shell(browser,url){
  const p=await open(browser,url);
  await p.evaluate(()=>mock.wait('codex-cli'));
  await excluded(p);
  await p.evaluate(()=>{mock.emit({replay:true});mock.wait()});
  await excluded(p);
  await p.evaluate(()=>{mock.emit({replay:false});mock.wait()});
  const bubble=await point(p);
  await p.mouse.click(...await point(p,'body'));
  assert.equal(await p.evaluate(()=>window.__qgPendingJump()),0);
  await p.evaluate(([clientX,clientY])=>{
    const a=hitAreas.find(a=>a.jumpTs===mock.ts);
    if(!a)throw Error('live Codex bubble missing');
    for(const type of ['pointerdown','pointerup'])canvas.dispatchEvent(new PointerEvent(type,{
      isPrimary:true,pointerId:1,button:0,clientX,clientY,bubbles:true
    }));
    directTap(a.x+a.width/2,a.y+a.height/2,hitAreas);
    const mirrored=touchHitMap(),b=mirrored.at(-1);
    touchRoom(b.x+b.width/2,b.y+b.height/2,mirrored);
  },bubble);
  assert.equal(await p.evaluate(()=>window.__qgTakeTap()),false);
  await checkSent(p,[]);

  // A new wait can occupy exactly the same pixels while the pointer is held.
  await p.mouse.move(...bubble);await p.mouse.down();
  await p.evaluate(()=>{mock.send('idle');mock.wait()});
  await p.mouse.up();
  await checkSent(p,[]);
  const expected=[];
  const jump=async(choose=false)=>{
    const ts=await p.evaluate(()=>mock.ts);
    if(choose)await p.keyboard.down('Shift');
    try{await p.mouse.click(...await point(p))}
    finally{if(choose)await p.keyboard.up('Shift')}
    assert.deepEqual(await p.evaluate(()=>[window.__qgTakeTap(),window.__qgTakeTap()]),[(choose?'choose:':'jump:')+ts,false]);
    // WebView2 serializes JS numbers using scientific notation on some builds.
    assert.equal(await p.evaluate(pending),String(ts));
    expected.push('waiting-window:codex:'+ts);
    await checkSent(p,expected);
    assert.equal(await p.evaluate(()=>window.__qgPendingJump()),ts);
  };
  const before=await p.evaluate(()=>JSON.stringify(localStorage));
  await jump();
  assert.match(await p.locator('#stage').getAttribute('title'),/Shift/);
  assert.match(await p.locator('#stage').getAttribute('aria-description'),/Codex/);
  await p.evaluate(()=>mock.result('ok'));
  assert.deepEqual(await p.evaluate(()=>[window.__qgPendingJump(),JSON.stringify(localStorage)]),[0,before]);
  await jump();
  await p.mouse.click(...await point(p));
  await checkSent(p,expected);
  const note=p.locator('#waiting-window-note');
  await p.evaluate(()=>mock.result('missing',mock.ts-1));
  assert.ok(await note.isHidden());
  await p.evaluate(()=>mock.result('missing'));
  assert.ok(await note.isVisible());
  assert.match(await note.innerText(),/暂时没找到对应的 Codex 窗口/);
  assert.equal(await p.evaluate(()=>window.__qgPendingJump()),0);

  await p.evaluate(()=>{slots[0].since=Date.now()-4*60000;mock.draw()});
  await jump(true);
  await p.evaluate(()=>mock.result('choose'));
  assert.equal(await p.evaluate(()=>window.__qgPendingJump()===mock.ts),true);
  await p.evaluate(()=>{mock.send('expired');mock.draw();mock.result('denied',mock.ts-1)});
  assert.ok(await note.isHidden());
  assert.equal(await p.evaluate(()=>window.__qgPendingJump()),0);
  await p.evaluate(()=>{mock.wait();slots[0].since=Date.now()-12*60000;mock.draw()});
  await jump();
  await p.evaluate(()=>{mock.ws.close();clearTimeout(retry);mock.draw();mock.result('missing')});
  assert.deepEqual(await p.evaluate(()=>[slots[0].state,window.__qgPendingJump()]),['unknown',0]);
  assert.ok(await note.isHidden());
  await checkSent(p,expected);
  await p.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-background-networking']});
  try{
    await shell(browser,studio);
    await shell(browser,local+'?live=1');
    for(const [url,host] of [[studio,false],[local,true]]){
      const p=await open(browser,url,host);
      await p.evaluate(()=>mock.wait());
      await excluded(p);
      assert.equal(await p.locator('#waiting-window-note').count(),0);
      await p.close();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS waiting window: both hosts, local taps, exact source and timestamp, stale replies, disconnect, no replay, P4, scripted or preview activation, offline');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
