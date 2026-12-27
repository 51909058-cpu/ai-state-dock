// Run against an offline HTML. No traffic to localhost or any account.
const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
 try{

 const p=await browser.newPage({offline:true,viewport:{width:1330,height:920}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(6500);
 await p.addInitScript(()=>{
   window.chrome.webview=new EventTarget();
   window.detect=(...sources)=>chrome.webview.dispatchEvent(new MessageEvent('message',{data:{type:'running-clients',sources}}));
   window.WebSocket=class extends EventTarget{
     static OPEN=1;
     constructor(url){super();window.ws=this}
     start(){this.readyState=1;this.dispatchEvent(new Event('open'))}
     post(source,state,i=0){this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({source,state,ts:window.t0+i})}))}
     close(){this.readyState=3;this.dispatchEvent(new Event('close'))}
   };
   window.t0=Date.now();
 });
 const url=pathToFileURL(process.argv[2]).href+'?live=1';
 await p.goto(url);await p.waitForSelector('#stage[data-ready=true]',{timeout:18000});
 const click=q=>p.locator(q).first().click(),card=id=>'[data-pick="'+id+'"]';
 const staff='#demoUI [data-do=staff]';
 const size=n=>p.waitForFunction(n=>document.querySelectorAll('.sourcePick').length===n,n);
 const states=()=>p.evaluate(()=>slots.map(s=>[s.nativeId,s.state,s.message?.source||'',outfitKey(s)]));
 await click('[data-do=tab-status]');
 await p.evaluate(()=>detect('chatgpt','codex','coopanion','dsh','codex','cursor','gemini'));
 await size(6);
 assert.match(await p.innerText(card('codex')),/运行中 · 未接入/);
 await click('#clearPicks');
 for(const id of ['codex','chatgpt','dsh','coopanion'])await click(card(id));
 assert(await p.isDisabled(card('cursor')));
 assert(await p.isEnabled('#admit'));
 await click('#admit');
 assert.deepEqual(await states(),[['codex','unknown','','gpt'],['chatgpt','unknown','','gpt'],['dsh','unknown','','dsh'],['coopanion','unknown','','deepseek']]);
 await click(staff);
 // A malformed snapshot cannot invent sources, evict residents or alter live messages.
 await p.evaluate(()=>detect('bad/id'));
 await size(6);
 await p.evaluate(()=>{ws.start();ws.post('Codex-CLI','busy');ws.post('deepseek-harness','waiting');ws.post('coopanion','idle');ws.post('claude','error');ws.post('qwen','expired')});
 await size(7);
 assert.deepEqual(await states(),[['codex','busy','Codex-CLI','gpt'],['chatgpt','unknown','','gpt'],['dsh','waiting','deepseek-harness','dsh'],['coopanion','idle','coopanion','deepseek']]);
 assert.equal(await p.locator('.sourcePick[aria-pressed=true]').count(),4);
 await p.screenshot({path:'进程与真实状态.jpg',quality:92,fullPage:true});
 await p.evaluate(()=>{ws.post('Codex-CLI','expired',1);ws.post('deepseek-harness','error',1);detect('codex','chatgpt','dsh','coopanion')});
 await size(5);
 await p.waitForFunction(()=>document.querySelector('[data-pick=codex]').textContent.includes('状态过期'));
 assert.equal((await states())[2][1],'error');
 await p.evaluate(()=>ws.post('Codex-CLI','coding',2));
 assert.equal((await states())[0][1],'coding');
 await p.evaluate(()=>{ws.close();clearTimeout(retry)});
 await size(4);
 assert.equal((await states())[0][1],'unknown');
 assert(await p.isEnabled('#admit'));
 await p.waitForFunction(()=>document.getElementById('life-mode').textContent==='本机进程检测');
 await p.screenshot({path:'仅进程入住.jpg',quality:92,fullPage:true});
 await p.evaluate(()=>detect('codex','dsh'));
 await size(2);
 assert.equal(await p.locator('.sourcePick[aria-pressed=true]').count(),2);
 assert.equal(await p.evaluate(()=>slots.filter(s=>s.id).length),4);
 await p.evaluate(()=>{connect();ws.start();ws.post('chatgpt','waiting');ws.post('codex','done')});
 await size(3);
 assert.deepEqual((await states()).map(x=>x[1]),['done','waiting','unknown','unknown']);
 await click('#localConnect');
 assert.equal(await p.evaluate(()=>localClients.ids.size),0);
 await p.evaluate(()=>detect('chatgpt'));
 assert.equal(await p.evaluate(()=>localClients.ids.size),0);
 assert.deepEqual(errors,[]);
 console.log('PASS process-only admission, active source merge, selection order, alias handoff, status priority, disconnection, process exit, reconnection, scan stop');
 }finally{await browser.close()}
})()