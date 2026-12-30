// Exercise same-origin deletion, the real form, and room-specific click targets.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html'));
const url=pathToFileURL(file).href;
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
  try{
    const ctx=await browser.newContext({offline:true,timezoneId:'Asia/Shanghai',viewport:{width:375,height:810}});
    const errors=[];
    ctx.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())});
    await ctx.addInitScript(()=>{
      const Real=Date;
      window.wall=+new Real(2026,11,12,12);
      window.Date=class extends Real{constructor(...a){super(...(a.length?a:[wall]))}static now(){return wall}};
      Math.random=()=>.99;
    });
    async function open(){
      const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
      await p.goto(url);await p.waitForSelector('#life-open',{timeout:50000});
      return p;
    }
    const a=await open(),b=await open();
    await a.click('#life-open');
    const type=async(v,save)=>{
      await a.fill('.lbCustom input[type=text]',v);
      if(save)await a.check('#life-keep');
      await a.click('.lbCustom button');
      assert.ok(!await a.isChecked('#life-keep'));
    };
    const get=()=>a.evaluate(()=>localStorage.getItem('qiguang.life.v1'));
    await type('今天想吃糖',true);await type('一会儿吃桃酥',true);await type('不要保留',false);
    assert.ok(!/今天想吃糖|不要保留/.test(await get()));
    await b.waitForFunction(()=>residentLife.snapshot('deepseek').note==='一会儿吃桃酥');
    await b.evaluate(()=>residentLife.clear());
    await a.waitForFunction(()=>!residentLife.snapshot('deepseek').note);
    for(const gift of ['flower','tea','snack'])await a.click('[data-gift='+gift+']');
    assert.equal(await a.locator('[data-gift]:disabled').count(),6);
    assert.ok(!(await get()).includes('一会儿吃桃酥'));
    const goal=await a.textContent('.lbGoal b');
    await a.fill('.lbCustom input[type=text]','零点的草稿');
    await a.check('#life-keep');await a.evaluate(()=>wall+=86400000);
    await a.waitForSelector('[data-gift=tea]:enabled');
    assert.notEqual(await a.textContent('.lbGoal b'),goal);
    assert.equal(await a.inputValue('.lbCustom input[type=text]'),'零点的草稿');
    assert.equal(await a.isChecked('#life-keep'),true);
    assert.ok(!(await get()).includes('零点的草稿'));
    await b.close();
    await a.keyboard.press('Escape');await a.setViewportSize({width:1200,height:850});
    await a.evaluate(()=>{
      const s=slots[0],p=s.position;
      Object.assign(p,{x:480,y:460,lastState:'idle',path:[],node:'middle',goal:'middle',activity:'pause',sit:0,nextAt:1e8});
      s.reaction=s.moment=null;residentLife.signal('deepseek','gift','flower');
      renderAt(performance.now());
    });
    const box=await a.locator('#stage').boundingBox();
    await a.mouse.click(box.x+box.width*137/960,box.y+box.height*272/576);
    await a.waitForSelector('#life-book[open] .isHere',{timeout:4500});
    assert.match(await a.innerText('.isHere'),/小花/);
    await a.keyboard.press('Escape');
    const sameArt=await a.evaluate(()=>{
      registerSource('codex',true);applyRoster(['gpt','@codex'],true);
      const [one,two]=slots;
      selectedResident=rosterKey(two);renderAt(performance.now());
      residentLife.talk('gpt','note','good');
      residentLife.frame(performance.now()+50);
      return [one.id,two.id,residentLife.slot('gpt')===two,!!residentLife.line(one),!!residentLife.line(two)];
    });
    assert.deepEqual(sameArt,['gpt','gpt',true,false,true]);
    assert.ok(!(await get()).includes('codex'));
    await a.goto(url+'?lang=en');await a.setViewportSize({width:360,height:790});
    await a.click('#life-open');await a.click('.lbFoot button');
    assert.ok(await a.locator('#work-config nav').evaluate(nav=>nav.scrollWidth<=nav.clientWidth+1));
    assert.match(await a.innerText('[data-group=together] h3'),/Life together/);
    await a.selectOption('#life-rate','quiet');await a.keyboard.press('Escape');
    assert.equal(await a.evaluate(()=>residentLife.quiet()),true);
    assert.deepEqual(errors,[]);
    console.log('PASS two-window deletion, opt-in note, midnight draft, gift limits, room keepsakes, duplicate personas, narrow English settings');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
