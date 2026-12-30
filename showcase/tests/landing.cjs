// Exercise the built public website offline under a project subpath, including touch and keyboard input.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(process.argv[2] || path.join(__dirname,'../dist/pages'));
const base='https://example.invalid/ai-state-dock/';
const ext={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.jpg':'image/jpeg','.mp4':'video/mp4'};
const sizes=[[1440,900],[1280,720],[1024,768],[820,1080],[390,844],[360,740],[320,640]];
async function test(browser,lang) {
  const p=await browser.newPage({offline:true,locale:lang==='zh'?'zh-CN':'en-US',hasTouch:true,viewport:{width:1440,height:900}});
  const errors=[],loads=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text().slice(0,200));});
  await p.routeWebSocket('**/*',w=>{errors.push(w.url());w.close();});
  await p.route('**/*',async r=>{
    const u=r.request().url();
    const file=u.split(/[?#]/)[0].slice(base.length)||'index.html';
    if(!u.startsWith(base)||file.includes('..')||!fs.existsSync(path.join(root,file))) {
      errors.push(u); return r.abort();
    }
    loads.push(file);
    return r.fulfill({path:path.join(root,file),contentType:ext[path.extname(file)]});
  });
  p.setDefaultTimeout(7500);
  const snap=async key=>{if(process.env.REVIEW_SHOTS)await p.screenshot({path:path.join(process.env.REVIEW_SHOTS,lang+'-'+key+'.jpg'),quality:90,fullPage:true});};
  await p.goto(base+'?lang='+lang+'#waiting');
  assert.deepEqual(errors,[]);
  assert.equal(await p.locator('#targets button').count(),4);
  assert.equal(await p.locator('#star').getAttribute('href'),(await p.locator('#source').getAttribute('href')));
  assert(/github\.com\/[a-z0-9_-]+\/[a-z0-9_.-]+$/i.test(await p.locator('#star').getAttribute('href')));
  assert(!loads.some(t=>/\.mp4$|studio.html|guide.html/.test(t)), 'Unexpected eager request for the large scene or video');
  assert(!loads.some(t=>/home-/.test(t)),'Solo thumbnails should load on demand');
  const film = p.locator('#film');
  assert.equal(await film.getAttribute('href'),'media/prototype.mp4');
  assert.equal(await film.innerText(),lang==='zh'?'10 秒实拍 ↗':'10s clip ↗');
  assert(fs.existsSync(path.join(root,'media','prototype.mp4')));
  for(const [width,height] of sizes){
    await p.setViewportSize({width,height});
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1),'horizontal overflow '+width);
    if([1440,390,320].includes(width))await snap('waiting-'+width);
  }
  await p.setViewportSize({width:390,height:844});
  const start = p.locator('#onboard');
  const dialog = p.locator('#firstSignal');
  const claude = p.getByRole('button',{name:'Claude',exact:true});
  assert(await start.isHidden());
  for(const name of ['GPT','Gemini','DeepSeek','Claude']){
    await p.getByRole('button',{name,exact:true}).tap();
    assert((await p.locator('.response').innerText()).includes(name));
    assert.equal(await start.isVisible(),name==='Claude');
  }
  await snap('found');
  assert(await start.evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight));
  await start.tap();
  assert(await dialog.isVisible());
  assert.equal(await dialog.locator('li').count(),3);
  assert((await p.locator('#signalSource').innerText()).includes(lang==='zh'?'断开连接':'Disconnect'));
  assert((await p.locator('#signalSource').innerText()).includes(lang==='zh'?'小任务':'small task'));
  assert.equal(await p.locator('#signalDownload').getAttribute('href'),await p.locator('#release').getAttribute('href'));
  assert((await p.locator('#signalDocs').getAttribute('href')).endsWith(lang==='zh' ? '/docs/adapters.md' : '/README_EN.md#ai-status-sources'));
  assert.equal(await p.locator('#signalDocs').getAttribute('href'),await p.locator('#adapters').getAttribute('href'));
  await snap('connect');
  for(const [width,height] of [[320,640],[667,375],[1366,768],[390,844]]){
    await p.setViewportSize({width,height});
    assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().bottom<=innerHeight+1),'setup overflow '+width);
  }
  await p.keyboard.press('Escape');
  assert(await dialog.isHidden());
  await claude.press('Enter');
  assert(await start.evaluate(b=>document.activeElement===b));
  await p.keyboard.press('Enter');
  assert(await dialog.isVisible());
  await p.locator('#signalDismiss').tap();
  assert(await dialog.isHidden());
  await p.getByRole('button',{name:'GPT',exact:true}).tap();
  assert(!(await start.isVisible()));
  assert(await p.locator('#intro').isVisible());
  await claude.tap();
  await p.locator('#lang').tap();
  assert(await start.isHidden());
  await p.locator('#lang').tap();
  assert(!loads.some(t=>/\.mp4$|studio.html|guide.html/.test(t)), 'Opening setup should not download the room or video');
  await p.locator('#copy').click();
  if(await p.locator('#url').isVisible())assert.equal(await p.locator('#url').inputValue(),base+'?lang='+lang+'#waiting');
  for(const [i,key] of ['waiting','hardware','quota','rice','mail','stars'].entries()){
    if(key==='hardware')await claude.tap();
    await p.locator('#scenes button').nth(i).tap();
    assert(await start.isHidden());
    assert.equal(new URL(p.url()).hash,'#'+key);
    assert.equal(await p.locator('#play').getAttribute('href'),key==='hardware'?'media/prototype.mp4':'studio.html?lang='+lang+'#'+key);
    await p.locator('#photo').evaluate(img=>img.decode());
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1),'overflow on '+key);
    assert.equal(await p.locator('#scenes button[aria-pressed=true]').count(),1);
    if(key==='hardware'||key==='waiting'){
      if(key==='hardware')await snap('hardware');
      if(key==='waiting')await claude.tap();
      await p.locator(key==='hardware'?'#play':'#watch').click();
      assert(await start.isHidden());
      await p.waitForFunction(()=>document.getElementById('movie').readyState>=2);
      const v=await p.locator('video').evaluate(m=>[m.duration,m.muted,m.videoWidth]);
      assert(Math.abs(v[0]-(key==='hardware'?10:15))<.3 && v[1] && v[2]>0,'unexpected video: '+v);
      if(key==='waiting')await p.locator('#watch').click();
    }
  }
  const visits=JSON.parse(fs.readFileSync(path.join(__dirname,'../homes.json'),'utf8'));
  const cast=JSON.parse(fs.readFileSync(path.join(__dirname,'../../output/companion-studio/room/guide.json'),'utf8')).residents;
  assert.deepEqual(visits.map(h=>h.id).sort(),cast.map(r=>r.id).sort());
  const roomNames=JSON.parse(fs.readFileSync(path.join(__dirname,'../../output/companion-studio/room/anchors.json'),'utf8')).rooms;
  await p.locator('#solo').tap();
  assert.equal(await p.locator('#homes button').count(),visits.length);
  for(const [i,home] of visits.entries()){
    const key='home-'+home.id;
    assert.equal(home.cn[1],roomNames[cast.find(r=>r.id===home.id).layout].name);
    await p.locator('#homes button').nth(i).tap();
    assert.equal(new URL(p.url()).hash,'#'+key);
    assert.equal(await p.locator('#play').getAttribute('href'),'studio.html?lang='+lang+'#'+key);
    assert.equal(await p.locator('#last').textContent(),home[lang==='zh'?'cn':'en'][1]);
    assert.equal(await p.locator('#photo').getAttribute('src'),'media/'+key+'.jpg');
    await p.locator('#photo').evaluate(img=>img.decode());
    assert.equal(await p.locator('#homes button[aria-pressed=true]').count(),1);
    assert.equal(await p.locator('#order').innerText(),String(i+1).padStart(2,'0')+' / 10');
    assert(await p.locator('#targets').isHidden());
    if(home.id==='kimi'){
      for(const [width,height] of sizes){
        await p.setViewportSize({width,height});
        assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1),'room overflow '+width);
        if([1440,390,320].includes(width))await snap('home-'+width);
      }
      await p.setViewportSize({width:390,height:844});
      await p.locator('#copy').click();
      if(await p.locator('#url').isVisible())assert.equal(await p.locator('#url').inputValue(),base+'?lang='+lang+'#'+key);
    }
  }
  await p.locator('#watch').tap();
  assert.equal(new URL(p.url()).hash,'#home-'+visits[0].id);
  await p.locator('#daily').tap();
  assert.equal(new URL(p.url()).hash,'#stars');
  await p.locator('#lang').click();
  assert.equal(await p.locator('html').getAttribute('lang'),lang==='zh'?'en':'zh-CN');
  assert.equal(new URL(p.url()).hash,'#stars');
  await p.goto(base+'?lang='+lang+'#unknown');
  assert((await p.locator('#play').getAttribute('href')).endsWith('#waiting'));
  await p.goto(base+'?lang='+lang+'#hardware');
  assert((await p.locator('#play').getAttribute('href')).endsWith('prototype.mp4'));
  assert.equal(await p.locator('#tryTogether').getAttribute('href'),'studio.html?lang='+lang+'#together');
  assert.match(decodeURI(await p.locator('#files').getAttribute('href')),/\/docs\/文件说明\.md$/);
  // A public page on the same origin must never reuse a formal studio profile.
  await p.evaluate(()=>{
    localStorage.setItem('qiguang.life.v1','formal');
    localStorage.setItem('qiguang.hello.v1.custom.deepseek','1');
  });
  await p.locator('#tryTogether').tap({timeout:45000});
  await p.waitForSelector('#life-book[open]',{timeout:30000});
  assert.equal(await p.locator('#greeting-persona option').count(),11);
  assert.deepEqual(await p.evaluate(()=>Object.keys(STUDIO_GREETINGS)),[]);
  await p.locator('[data-gift=tea]').tap();
  await p.locator('[data-life-tab=memories]').tap();
  assert.ok((await p.locator('.lbHistory').innerText()).includes(lang==='zh'?'热茶':'Tea'));
  await p.locator('[data-life-tab=play]').tap();
  assert.deepEqual(await p.evaluate(()=>[
    localStorage.getItem('qiguang.life.v1'),
    localStorage.getItem('qiguang.public.life.v1')?.includes('tea')
  ]),['formal',true]);
  await snap('together');
  await p.keyboard.press('Escape');
  await p.locator('[data-do=settings]').tap();
  await p.locator('[data-do=arrival]').tap();
  await p.selectOption('#greeting-persona','deepseek');
  assert.ok(await p.isDisabled('#greeting-reset'));
  assert.ok(await p.isDisabled('#greeting-listen'));
  await p.goto(base+'studio.html?lang='+lang+'#waiting',{timeout:45000});
  await p.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true',{},{timeout:30000});
  await p.waitForFunction(()=>slots[2]?.state==='waiting');
  assert.equal(await p.locator('#peek').innerText(),lang==='zh'?'结束模拟':'End scene');
  for(const {id} of visits){
    await p.goto(base+'studio.html?lang='+lang+'#home-'+id,{timeout:45000});
    await p.waitForFunction(resident=>slots[0].id===resident&&apartment==='solo'&&
      slots.filter(s=>s.id).length===1&&previewTrial?.kind==='signature'&&!quotaDemo,id);
    assert.equal(await p.evaluate(()=>roomPlan().stationKey),cast.find(r=>r.id===id).layout);
  }
  await p.locator('#peek').click();
  await p.locator('#highlights summary').click();
  await p.locator('[data-scene=home-claude]').click();
  await p.waitForFunction(()=>slots[0].id==='claude'&&previewTrial?.kind==='signature');
  assert.deepEqual(errors,[]);
  await p.close();
  console.log('PASS',lang,'screen sizes, resident taps, both videos, 6 scene links, 10 private rooms, language and isolated room');
}
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
 try{ for(const lang of ['zh','en']) await test(b,lang); }finally{ await b.close(); }
})();
