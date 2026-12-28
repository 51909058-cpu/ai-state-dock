const {chromium}=require('playwright-core'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:840}});
  const errors=[],network=[],websockets=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
  p.on('websocket',w=>websockets.push(w.url()));
  await p.goto(pathToFileURL(process.argv[2]).href);
  await p.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true');
  const settings=async(group='staff')=>{
    await p.click('[data-do=settings]');
    if(group!=='staff')await p.click('#work-config [data-do='+group+']');
  };
  const closeSettings=()=>p.click('#work-config [data-do=close]');
  await settings();
  const homes=[];
  for(const key of ['grok','minimax','deepseek']){
    assert.equal(await p.locator('#guide-open,#guide-book,#resident-guide').count(),0);
    await p.selectOption('select[aria-label="工位 1 角色"]',key);
    await p.waitForFunction(k=>slots[0].id===k&&document.getElementById('life-title').textContent===roomPlan().name,key);
    homes.push(await p.textContent('#life-title'));
  }
  await p.selectOption('select[aria-label="工位 1 状态"]','coding');
  await closeSettings();
  await p.waitForFunction(()=>slots[0].bayChairTrace?.step===1,null,{timeout:24000});
  const deep=await p.evaluate(()=>({
    ai:nameOf(slots[0]),rear:slots[0].bayChairTrace.art,view:roomPlan().anchors.seats.desk0.view,
    clothes:outfits.deepseek,room:roomPlan().name
  }));
  assert.equal(deep.ai,'DeepSeek');assert.equal(deep.clothes.amber,'“claude”？');assert.equal(deep.view,'back');
  assert.equal(await p.textContent('select[aria-label="工位 1 装扮"] option[value="amber"]'),'“claude”？');
  assert(deep.rear.endsWith('desk-straight'));
  const tapAt=async target=>{
    const [x,y]=await p.evaluate(target=>{
      const box=canvas.getBoundingClientRect();
      const h=hitAreas.find(r=>r.key==='deepseek');
      const spot=roomTargets(slots[0]).find(t=>t.action===target);
      return [box.left+(spot?.cx??h.x+h.width*.5)*box.width/WIDTH,box.top+(spot?.cy??h.y+h.height*.32)*box.height/HEIGHT]
    },target);
    await p.mouse.click(x,y);
  };
  for(let j=0;j<3;j++)await tapAt('actor');
  await p.waitForFunction(()=>slots[0].reaction?.kind==='angry'&&slots[0].state==='coding'&&!picking,null,{timeout:3000});
  await p.waitForTimeout(750);
  await p.screenshot({path:'../evidence/portable-app.jpg',quality:90});
  await settings();await p.selectOption('select[aria-label="工位 1 状态"]','idle');await closeSettings();
  await p.waitForFunction(()=>!slots[0].reaction);
  await tapAt('actor');await tapAt('actor');
  await p.waitForFunction(()=>picking===slots[0],null,{timeout:3000});
  assert.equal(await p.isChecked('#furniture-glow'),false);
  await settings('appearance');await p.check('#furniture-glow');await closeSettings();
  const [x,y]=await p.evaluate(()=>{
    const r=canvas.getBoundingClientRect();
    return [r.x+12,r.bottom-12];
  });
  await p.mouse.click(x,y);
  await p.waitForFunction(()=>!picking&&!slots[0].directive,null,{timeout:1500});
  await tapAt('actor');await tapAt('actor');
  await p.waitForFunction(()=>picking===slots[0],null,{timeout:2500});
  await tapAt('water');
  await p.waitForFunction(()=>slots[0].directive?.arrived&&riceVisit(slots[0]),null,{timeout:22000});
  await settings('voices');
  await p.selectOption('#dialogue-actor','deepseek');
  await p.fill('#dialogue-text','下班一起吃饭吧！');await p.click('#dialogue-save');await p.click('#dialogue-close');
  await p.reload();await p.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true');
  assert.equal(await p.isChecked('#furniture-glow'),true);
  assert.equal(await p.evaluate(()=>customLine({id:'deepseek'},cueDefaults.hello)),'下班一起吃饭吧！');
  await p.goto(pathToFileURL(process.argv[3]).href);
  await p.locator('.guide-photo').first().click();
  await p.locator('#guide-large').evaluate(im=>im.decode());
  await p.keyboard.press('ArrowRight');assert((await p.textContent('#guide-caption')).includes('MiniMax'));
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(websockets,[]);
  assert.equal(await p.locator('.guide-photo').count(),12);
  const result={homes,errors,network,websockets,floorCancel:true,rememberGlow:true,clickRice:true,angerMark:true,deepseekSeated:true,deep,dialogue:true,photos:await p.locator('.guide-photo').count()};
  console.log(result);fs.writeFileSync('../evidence/portable-check.json',JSON.stringify(result,null,2));
 }finally{await browser.close()}
})();
