// Offline regression for both the WebView2 entry and /studio. No real sockets or usage requests.
const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
 try{
  for(const web of [false,true]){
   const p=await browser.newPage({offline:true,viewport:{width:1360,height:900}});
   p.on('pageerror',e=>{console.error(e);process.exitCode=1});
   await p.addInitScript(()=>{
     window.requestAnimationFrame=()=>0;
     window.WebSocket=class extends EventTarget{static OPEN=1;readyState=1;close(){}};
     window.chrome.webview=new EventTarget();
     window.fetch=async()=>new Response('{}',{status:200});
   });
   let url=pathToFileURL(process.argv[2]).href+'?live=1';
   if(web){
     url='http://localhost/studio';
     await p.route('**/*',route=>route.request().url()===url?
       route.fulfill({path:process.argv[2],contentType:'text/html; charset=UTF-8'}):route.abort());
   }
   await p.goto(url);
   await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100,timeout:20000});
   const report=await p.evaluate(()=>{
     const errors=[],check=(v,k)=>{if(!v)errors.push(k)};
     let t=performance.now(),stamp=Date.now()-30000;
     const step=()=>renderAt(t+=80);
     const send=value=>{
       const codex={observed_at:stamp+=1000,windows:[300,10080].map(minutes=>({minutes,remaining:value}))};
       if(directFeed)window.chrome.webview.dispatchEvent(new MessageEvent('message',{data:{type:'codex-limits',codex}}));
       else updateCodexQuota(codex);
       step();
     };
     applyRoster(['gpt'],true);const s=slots[0],a=s.position;
     const toggle=document.querySelector('#realtime-test-toggle'),code=document.querySelector('[data-action="coding"]');
     send(0);
     for(let i=0;i<420&&!quotaSeated(a);i++)step();
     check(quotaSeated(a)&&quotaTrial.hidden,'zero locks live');
     const saved=localStorage.getItem(quotaKey);
     toggle.click();step();
     check(realtimeTrial&&!a.quota&&!quotaTrial.hidden&&!code.hidden&&!code.disabled,'test entry unlock');
     check(localStorage.getItem(quotaKey)===saved&&codexQuota.empty,'no cache mutation');
     send(0);
     check(!a.quota,'repeated zero stays out of trial');
     code.click();step();
     check(previewTrial?.members.includes(s)&&previewTrial.kind==='coding','coding starts');
     for(let i=0;i<460&&!(a.node==='desk0'&&a.sit>=.999);i++)step();
     check(a.node==='desk0'&&a.sit>=.999,'leaves sofa and works');
     quotaTrial.click();step();
     check(realtimeTrial&&a.quota&&!previewTrial&&quotaTrial.textContent==='模拟额度恢复','simulate lock');
     quotaTrial.click();step();
     check(realtimeTrial&&!a.quota&&codexQuota.empty,'simulate recovery stays in trial');
     toggle.click();
     check(!realtimeTrial&&a.quota&&quotaTrial.hidden,'exit relocks immediately');
     quotaTrial.click();step();check(a.quota,'hidden click cannot bypass lock');
     toggle.click();step();send(23);
     quotaTrial.click();step();check(a.quota&&!codexQuota.empty,'local lock independent of recovery');
     document.querySelector('[data-life=stop]').click();
     check(!realtimeTrial&&!a.quota&&quotaTrial.hidden,'stop uses latest recovery');
     toggle.click();step();send(0);
     check(a.quota&&!quotaTrial.hidden&&quotaTrial.textContent==='模拟额度恢复','new exhaustion can be cancelled');
     quotaTrial.click();send(0);
     check(!a.quota&&realtimeTrial&&codexQuota.empty,'manual recovery survives poll');
     return {errors,liveMode,directFeed};
   });
   console.log(report);assert.deepEqual(report.errors,[]);
   await p.reload();await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
   assert(await p.evaluate(()=>{renderAt(performance.now());return !realtimeTrial&&codexQuota.empty&&slots.find(s=>s.id==='gpt').position.quota}));
   await p.close();
  }
 }finally{await browser.close()}
})();
