// Serve the real file at a synthetic project path. No HTTP server or account.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
(async()=>{
 const file=path.resolve(process.argv[2]);
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
 try{
  for(const mode of ['static','file','touch']){
   const isURL=mode!=='file';
   const base=isURL?'https://example.invalid/qiguang/studio.html':pathToFileURL(file).href;
   const page=await browser.newPage({offline:true,hasTouch:mode==='touch',viewport:mode==='touch'?{width:390,height:844}:{width:1366,height:768}});
   const unexpected=[],errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,180))});
   await page.route('**/*',r=>{
    const u=r.request().url();
    if(u.startsWith('file:'))return r.continue();
    if(u.split(/[?#]/)[0]===base)return r.fulfill({path:file,contentType:'text/html; charset=utf-8'});
    unexpected.push(u);return r.abort();
   });
   await page.routeWebSocket('**/*',w=>{unexpected.push(w.url());w.close()});
   page.setDefaultTimeout(7500);
   await page.goto(base+'?live=1&display=1'+(mode==='static'?'#quota':''),{timeout:45000});
   await page.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true'||!document.querySelector('#error').hidden,null,{timeout:35000});
   assert.deepEqual(errors,[]);
   assert.deepEqual(await page.evaluate(()=>[publicStudio,offlineStudio,liveMode,socketsAvailable,displayWorker,previewOnly]),[true,true,false,false,false,true]);
   assert(!await page.locator('#feed-link').isVisible());
   assert(!await page.locator('[data-do="tab-panel"]').isVisible());
   assert(await page.locator('#peek').isVisible());
   const snap=async name=>{if(process.env.REVIEW_SHOTS)await page.screenshot({path:path.join(process.env.REVIEW_SHOTS,mode+'-'+name+'.jpg'),quality:92})};
   const tap=sel=>mode==='touch'?page.tap(sel):page.click(sel);
   const choose=async key=>{await tap('#peek');await page.waitForSelector('#highlights[open]');if(key==='rice')await snap('menu');await tap('[data-scene="'+key+'"]')};
   if(mode==='static'){
    await page.waitForFunction(()=>quotaSeated(slots[0].position),null,{timeout:28000});
    await snap('quota');await tap('#peek');
    assert(await page.evaluate(()=>!quotaDemo&&!slots[0].position.quota));
    await choose('waiting');
    await page.waitForFunction(()=>slots[2]?.state==='waiting'&&slots[0].state==='coding');
    await tap('[data-do=tab-status]');
    await page.waitForFunction(()=>document.querySelector('.statusCount').textContent.includes('1 位待确认'));
    await snap('waiting');await tap('#peek');await tap('[data-do=tab-room]');
    assert(await page.evaluate(()=>slots.every(s=>s.state==='idle')));
    for(const key of ['rice','mail','stars']){
     await choose(key);
     await page.waitForFunction(k=>k==='rice'?riceVisit(slots[0])&&movementArrived(slots[0].position):gathering?.kind===k&&gathering.phase==='active',key,{timeout:45000});
     await page.waitForTimeout(1100);await snap(key);
    }
   }else{
    await snap('start');await choose('rice');
    await page.waitForFunction(()=>slots[0].id==='deepseek'&&previewTrial?.kind==='signature');
    await page.waitForTimeout(300);await snap('rice');
    await choose('quota');
    await page.waitForFunction(()=>quotaDemo&&slots[0].position.quota);
    await tap('#peek');assert(!await page.evaluate(()=>quotaDemo));
    if(mode==='touch'){
     for(const [width,height] of [[360,740],[844,390],[800,480],[667,375],[1280,720]]){
      await page.setViewportSize({width,height});await page.waitForTimeout(300);
      const view=await page.evaluate(()=>[document.body.scrollWidth,...['#stage','.actbox','#peek'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)})]);
      console.log('layout',width,height,JSON.stringify(view));await snap('w'+width);
      assert(view[0]<=width+1);
      for(const [l,t,r,d] of view.slice(1))assert(l>=-1&&t>=-1&&r<=width+1&&d<=height+1&&r>l&&d>t,'control clipped: '+width+'x'+height);
     }
    }
   }
   assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
   console.log('PASS',mode,'No external requests, sockets or page errors');await page.close();
  }
 }finally{await browser.close()}
})();
