// node output/companion-studio/tests/daily-journal.cjs [studio.html]
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html'));
const live='http://127.0.0.1/studio',journal='qiguang.journal.v1';
const errors=[];
async function open(browser,url,zone='Asia/Shanghai'){
  const page=await browser.newPage({offline:true,timezoneId:zone,viewport:{width:1240,height:846}});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('websocket',()=>errors.push('unexpected websocket'));
  await page.route('**/*',r=>{
    if(url.startsWith(live)&&r.request().url()===url)return r.fulfill({path:file,contentType:'text/html; charset=utf-8'});
    if(r.request().url().startsWith('file:'))return r.continue();
    errors.push('unexpected request');return r.abort();
  });
  await page.addInitScript(key=>{
    const Clock=Date;
    const test=window.checkClock={wall:+new Clock(2026,11,20,23,59,30),reads:0,writes:[],errors:[]};
    window.Date=class extends Clock{
      constructor(...args){super(...(args.length?args:[test.wall]))}
      static now(){return test.wall}
    };
    window.requestAnimationFrame=()=>0;
    window.WebSocket=class extends EventTarget{static OPEN=1;close(){}};
    window.fetch=async url=>{
      if(!['/usage','/state','/studio/conversation'].includes(url))test.errors.push('unexpected fetch');
      return Response.json({});
    };
    test.advance=ms=>test.wall+=ms;
    const old=JSON.stringify({
      '2026-12-06':{rounds:9},'2026-12-07':{rounds:2},'2026-12-08':{rounds:4},
      '2026-12-19':{rounds:3,ids:['gpt','@private-id','claude','gpt'],task:'secret-task',orders:-1},
      '2026-12-31':{rounds:5},'not-a-date':{task:'private-id'}
    });
    if(!sessionStorage.getItem('seeded')){
      localStorage.setItem(key,old);
      sessionStorage.setItem('seeded','1');
    }
    const proto=Storage.prototype,get=proto.getItem,put=proto.setItem;
    proto.getItem=function(k){if(this===localStorage&&k===key)test.reads++;return get.call(this,k)};
    proto.setItem=function(k,v){if(this===localStorage&&k===key)test.writes.push(String(v));return put.call(this,k,v)};
    test.raw=()=>get.call(localStorage,key);
    test.untouched=()=>test.raw()===old&&!test.reads&&!test.writes.length;
  },journal);
  await page.goto(url,{timeout:60000});
  await page.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true',null,{polling:100,timeout:45000});
  return page;
}
async function close(page){
  assert.deepEqual(await page.evaluate(()=>checkClock.errors),[]);
  await page.close();
}
function validate(raw){
  const book=JSON.parse(raw);
  const allowed='busy waiting done rounds pat praise orders win loss draw photos run best full rain cranes ids focusSessions focusMinutes'.split(' ').sort();
  assert.ok(Object.keys(book).length<=14);
  for(const [date,data] of Object.entries(book)){
    assert.match(date,/^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(Object.keys(data).sort(),allowed);
    for(const [k,v] of Object.entries(data)){
      if(k==='ids'){
        assert.ok(Array.isArray(v)&&v.every(id=>/^(gpt|claude|deepseek|dsh|gemini|glm|kimi|qwen|doubao|grok|minimax)$/.test(id)));
      }else assert.ok(Number.isSafeInteger(v)&&v>=0);
    }
  }
  assert.doesNotMatch(raw,/private-id|secret-task|private-company|token|apiKey|account|sk-test|docs|balance|data:image|\.txt|12345\.67/i);
  return book;
}
async function stats(browser){
  const page=await open(browser,live);
  const initial=validate(await page.evaluate(()=>checkClock.raw()));
  assert.deepEqual(Object.keys(initial),['2026-12-07','2026-12-08','2026-12-19','2026-12-20']);
  assert.equal(initial['2026-12-19'].orders,0);
  assert.equal(initial['2026-12-19'].focusMinutes,0);
  assert.equal(initial['2026-12-19'].focusSessions,0);
  assert.deepEqual(initial['2026-12-19'].ids,['gpt','claude']);
  const result=await page.evaluate(()=>{
    const check=(condition,what)=>{if(!condition)throw Error(what)};
    const t=checkClock;
    setLive(false);
    applyRoster(['gpt','claude'],true);
    const [a,b]=slots;
    const send=(s,state,ts=Date.now())=>setResidentState(s,state,{
      source:'private-company',state,ts,text:'secret-task: D:/docs/todo.txt',
      account:'private-id',balance:12345.67,apiKey:'sk-test'});
    // Nothing externally supplied can double as an approved ID.
    a.key='@private-id';
    send(a,'busy');send(b,'coding');t.advance(10000);
    send(a,'busy');send(b,'waiting');t.advance(10000);
    send(a,'waiting');t.advance(15000);
    send(b,'done');t.advance(1500);send(b,'done');t.advance(500);
    send(a,'expired');send(b,'unknown');t.advance(1200);
    const after=dailyJournal.today();
    send(a,'done',Date.now()-50000);send(a,'unknown');
    check(dailyJournal.today().rounds===1,'expired, unknown or old done counted');
    const history=JSON.parse(t.raw());
    // No more time should accrue after the resident leaves.
    send(a,'busy');t.advance(710);
    applyRoster(['gemini'],true);t.advance(9800);
    check(dailyJournal.today().busy===710,'removed station still counting');
    // Check the shared affection entry, including denied and cancelled actions.
    let tick=performance.now();
    const place=id=>{
      applyRoster([id],true);
      const s=slots[0];
      setResidentState(s,'idle');
      Object.assign(s.position,{lastState:'idle',activity:'pause',nextAt:activityClock+20,path:[]});
      renderAt(tick+=6000);
      return s;
    };
    let s=place('claude');
    check(livingPlus.perform(s,'pat',tick),'first pat');
    check(!livingPlus.perform(s,'pat',tick+1),'rejected pat');
    check(livingPlus.perform(s,'praise',tick+=5000),'praise');
    check(livingPlus.perform(s,'rps',tick+=5000),'cancelled game');
    livingPlus.playKey(3,tick+10);
    check(!dailyJournal.today().win,'cancelled round');
    for(const player of [2,2,2,0,1]){
      const c={s,skin:'claude',end:tick+5000};
      rps.start(c);c.round.npc=0;
      check(rps.choose(c,player,tick),'move');
      rps.tick(c,tick+750);rps.tick(c,tick+900);rps.tick(c,tick+1000);
      tick+=1500;
    }
    s=place('gpt');waitForPick(s,tick);
    check(!issueOrder(s,[-300,-100],'roam',tick),'invalid order');
    check(issueOrder(s,'desk0','work',tick),'valid order');
    applyRoster(['gpt','claude','gemini','kimi'],true);
    skyControl.value='rain';skyControl.dispatchEvent(new Event('change'));
    return {history,after,now:dailyJournal.today()};
  });
  const before=result.history['2026-12-20'];
  assert.deepEqual([before.busy,before.waiting,before.done,before.rounds],[30000,30000,0,0]);
  assert.deepEqual(Object.keys(result.history),['2026-12-08','2026-12-19','2026-12-20','2026-12-21']);
  const {after,now}=result;
  assert.deepEqual([after.busy,after.waiting,after.done,after.rounds],[0,12000,2000,1]);
  assert.deepEqual([now.pat,now.praise,now.orders,now.win,now.loss,now.draw,now.best,now.full,now.rain],[1,1,1,3,1,1,3,1,1]);
  await page.click('[data-do=journal]');
  assert.equal(await page.inputValue('#journal-day'),'2026-12-21');
  assert.equal(await page.innerText('[data-stat=win]'),'3');
  await page.selectOption('#journal-day','2026-12-20');
  assert.equal(await page.innerText('[data-stat=busy]'),'00:00:30');
  await page.click('#journal-close');
  await page.click('[data-tide=snap]');
  assert.equal(await page.evaluate(()=>dailyJournal.today().photos),1);
  const records=await page.evaluate(()=>checkClock.writes);
  assert.ok(records.length>1);
  records.forEach(validate);
  await page.reload({timeout:60000});
  await page.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true',null,{polling:100,timeout:40000});
  assert.equal(await page.evaluate(()=>dailyJournal.today().busy),30000);
  const later=await page.evaluate(()=>{
    setLive(false);applyRoster(['gpt'],true);
    setResidentState(slots[0],'busy');
    checkClock.advance(18*86400000);
    setResidentState(slots[0],'idle');
    return checkClock.raw();
  });
  const days=validate(later);
  assert.equal(Object.keys(days).length,14);
  assert.equal(Object.keys(days)[0],'2026-12-25');
  assert.equal(days['2027-01-01'].busy,86400000);
  await close(page);
  console.log('PASS journal: local midnight, parallel states, roster changes, completion deduplication, interactions, player results, history, retention and private field allowlist');
}
async function localTime(browser){
  const page=await open(browser,live,'America/New_York');
  const raw=await page.evaluate(()=>{
    setLive(false);
    const t=checkClock;
    t.wall=+new Date(2026,2,7,23,59,55);
    applyRoster(['claude'],true);
    setResidentState(slots[0],'busy');
    t.wall=+new Date(2026,2,9,0,0,5);
    setResidentState(slots[0],'idle');
    return t.raw();
  });
  const book=validate(raw);
  assert.equal(book['2026-03-07'].busy,5000);
  assert.equal(book['2026-03-08'].busy,23*3600000);
  assert.equal(book['2026-03-09'].busy,5000);
  await close(page);
}
async function memory(browser){
  const page=await open(browser,pathToFileURL(file).href+'?lang=en');
  const info=await page.evaluate(()=>{
    applyRoster(['gpt'],true);
    const s=slots[0];
    setResidentState(s,'busy');checkClock.advance(6000);
    setResidentState(s,'done');setResidentState(s,'idle');
    renderAt(performance.now());
    checkClock.advance(86400000);renderAt(performance.now()+100);
    dailyJournal.observe();
    return {cranes:dailyJournal.today().cranes,isolated:checkClock.untouched()};
  });
  assert.ok(info.isolated);assert.equal(info.cranes,2);
  await page.click('[data-do=journal]');
  assert.match(await page.innerText('#journal-heading'),/Today/);
  assert.match(await page.innerText('.journalStamps'),/Consecutive/);
  await page.selectOption('#journal-day','2026-12-20');
  assert.equal(await page.innerText('[data-stat=rounds]'),'1');
  assert.equal(await page.innerText('[data-stat=busy]'),'00:00:06');
  assert.ok(await page.evaluate(()=>checkClock.untouched()));
  await close(page);
  console.log('PASS local DST, cranes, English, preview with zero journal storage reads/writes');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-background-networking']});
  try{
    await stats(browser);
    await localTime(browser);
    await memory(browser);
    await require('./journal-card.cjs')(browser,file);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
