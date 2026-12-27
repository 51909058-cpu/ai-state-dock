// Run against an offline HTML. No traffic to localhost or any account.
const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
 try{
 for(const live of [false,true,'server']){
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:850}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(4500);
 await p.addInitScript(()=>{
   window.WebSocket=class extends EventTarget{
     static OPEN=1;
     constructor(url){super();this.url=url;window.mock=this}
     start(){this.readyState=1;this.dispatchEvent(new Event('open'))}
     post(source,state,ts=0){this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({source,state,ts:window.baseTs+ts})}))}
     close(){this.readyState=3;this.dispatchEvent(new Event('close'))}
   };
   window.baseTs=Date.now();window.samePage=Math.random();
 });
 const url=live==='server'?'http://127.0.0.1:8765/studio':pathToFileURL(process.argv[2]).href+(live?'?live=1':'');
 if(live==='server')await p.route('**/*',route=>route.request().url()===url?
   route.fulfill({path:process.argv[2],contentType:'text/html; charset=utf-8'}):route.fulfill({json:{}}));
 // The single-file page is ~50 MB; loading it through an intercepted route can
 // take longer than the short interaction timeout on a busy machine/CI runner.
 await p.goto(url,{timeout:30000});await p.waitForSelector('#stage[data-ready=true]',{timeout:30000});
 const first=await p.evaluate(()=>samePage);
 const click=q=>p.locator(q).first().click();
 const staff='#demoUI [data-do=staff]',picker='#guestPicker',choice=k=>'[data-pick="'+k+'"]';
 const confirm=async()=>{assert.equal(p.url(),url);assert.equal(await p.evaluate(()=>samePage),first);assert(await p.isVisible('.statusPane'));assert(!await p.isVisible('#work-config'))};
 await click('[data-do=tab-status]');
 if(!live){
    await click(staff);await confirm();assert(await p.isVisible(picker));await click('#clearPicks');await click(choice('kimi'));await click('#admit');
    assert.deepEqual(await p.evaluate(()=>slots.filter(s=>s.id).map(rosterKey)),['kimi']);
    await click('#localConnect');
 }
 await confirm();
 assert.equal(await p.evaluate(()=>mock.url),'ws://127.0.0.1:8765/ui/ws');
 await p.evaluate(()=>{
   mock.start();
   ['codex','claude','dsh','gemini','chatgpt','hermes','kimi','grok'].forEach((name,i)=>mock.post(name,['busy','waiting','idle','done','error','idle','expired','unknown'][i]));
 });
 await p.waitForFunction(()=>document.querySelectorAll('.sourcePick').length===6);
 if(await p.isEnabled('#clearPicks'))await click('#clearPicks');
 for(const key of ['codex','dsh','chatgpt','hermes'])await click(choice(key));
 assert(await p.isDisabled(choice('claude')));
 if(!live)await p.screenshot({path:'本机入住.jpg',quality:92,fullPage:true});
 await click('#admit');await confirm();
 assert.deepEqual(await p.evaluate(()=>slots.map(s=>[s.id,s.message?.source,s.state,outfitKey(s)])),[
  ['gpt','codex','busy','gpt'],['deepseek','dsh','idle','dsh'],['gpt','chatgpt','error','gpt'],['gpt','hermes','idle','gpt']]);
 await click(staff);await confirm();
 await p.evaluate(()=>mock.post('hermes','expired',2));
 await p.waitForFunction(()=>document.querySelectorAll('.sourcePick').length===5);
 assert(!await p.isDisabled(choice('gemini')));
 await click(choice('gemini'));await click('#admit');
 await p.evaluate(()=>mock.post('chatgpt','waiting',2));
 assert.deepEqual(await p.evaluate(()=>slots.map(s=>s.state)),['busy','idle','waiting','done']);
 await click(staff);await click('#clearPicks');await click(choice('claude'));await click('#admit');await confirm();
 assert.equal(await p.evaluate(()=>apartment),'solo');
 await click('[data-do=tab-room]');
 assert(await p.isVisible('#stage'));assert.equal(await p.evaluate(()=>slots[0].message.source),'claude');
 await click('[data-do=tab-status]');
 await p.evaluate(()=>mock.close());
 await click(staff);
 assert.equal(await p.locator('.sourcePick').count(),0);
 await click('#localConnect');await confirm();
 assert.equal(await p.evaluate(()=>liveMode),false);
 assert.deepEqual(errors,[]);
 await p.close();console.log(live==='server'?'HTTP studio OK':live?'live entry OK':'standalone entry OK');
 }
 }finally{await browser.close()}
})()
