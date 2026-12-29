// node output/companion-studio/tests/focus-mode.cjs [room.html]
// The existing live message handler runs against an in-page socket. No server.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html'));
const origin='http://127.0.0.1/studio',errors=[];

async function open(browser,preview=false){
  const page=await browser.newPage({offline:true,timezoneId:'Asia/Shanghai',
    viewport:preview?{width:360,height:780}:{width:1280,height:900}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('websocket',()=>errors.push('unexpected socket'));
  await page.route('**/*',r=>{
    const url=r.request().url();
    if(!preview&&url===origin)return r.fulfill({path:file,contentType:'text/html; charset=utf-8'});
    if(url.startsWith('file:'))return r.continue();
    errors.push(url);return r.abort();
  });
  await page.addInitScript(()=>{
    const Native=Date,m=window.mock={wall:+new Native(2026,11,20,22),frame:1000,writes:[],requests:[]};
    window.Date=class extends Native{
      constructor(...args){super(...(args.length?args:[m.wall]))}
      static now(){return m.wall}
    };
    Object.defineProperty(performance,'now',{value:()=>m.frame});
    window.requestAnimationFrame=()=>0;
    const put=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(this===localStorage)m.writes.push([k,String(v)]);
      return put.call(this,k,v);
    };
    window.fetch=async url=>{
      if(!['/usage','/state','/studio/conversation'].includes(url))m.requests.push(url);
      return Response.json({});
    };
    window.WebSocket=class extends EventTarget{
      constructor(url){super();m.ws=this;if(url!=='ws://127.0.0.1/ui/ws')m.requests.push(url)}
      close(){this.dispatchEvent(new Event('close'))}
    };
    m.send=(source,state)=>m.ws.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({
      state,source,ts:++m.wall,text:'private-focus-task',account:'demo-account'
    })}));
  });
  await page.goto(preview?pathToFileURL(file).href+'?eggs=0&lang=en':origin,{timeout:60000});
  await page.waitForSelector('#stage[data-ready=true]',{timeout:45000});
  return page;
}

async function live(browser){
  const p=await open(browser);
  await p.evaluate(()=>{
    mock.ws.dispatchEvent(new Event('open'));
    applyRoster(['gpt','claude'],true);
    mock.send('codex','idle');mock.send('claude','idle');
    renderAt(mock.frame);
    startQuietGathering(currentSharedLayout(),slots.slice(0,2),slots,activityClock,'auto',1,'chat');
    if(!gathering)throw Error('missing chat fixture');
    slots[0].moment={code:'tea',end:999999};
    slots[0].position.socialLine='old conversation';
    mock.writes.length=0;
  });
  const toggle=p.locator('#focus-toggle');
  await toggle.click();
  assert.equal(await p.inputValue('#focus-dialog input:checked'),'25');
  await p.click('#focus-start');
  await p.waitForSelector('#focus-toggle .pause');
  assert.equal(await p.innerText('#focus-time'),'25:00');
  const quiet=await p.evaluate(()=>{
    mock.light=()=>{
      const stage=g;
      try{
        g=styleMakeCanvas(WIDTH,HEIGHT).getContext('2d',{willReadFrequently:true});
        focusMode.paintLight();
        return g.getImageData(0,0,WIDTH,HEIGHT).data.some((v,i)=>i%4===3&&v>1);
      }finally{g=stage}
    };
    mock.wall+=61234;
    focusMode.tick();
    for(let i=0;i<12;i++){
      nextActivity=0;
      renderAt(mock.frame+=20000);
      if(gathering||living.duet||livingPlus.current||slots.some(s=>s.id&&(s.moment||sharedActivityCue(s))))return false;
    }
    return focusMode.quiet&&mock.light()&&!focusMode.start(45);
  });
  assert.ok(quiet);
  assert.equal(await p.innerText('#focus-time'),'23:59');
  await p.click('#focus-time');
  await p.waitForSelector('#focus-toggle .play');
  assert.deepEqual(await p.evaluate(()=>{
    mock.wall+=3600000;focusMode.tick();
    return [focusMode.state,focusMode.quiet,mock.light(),focusMode.remainingMs,dailyJournal.today().focusSessions];
  }),['paused',false,false,1438766,0]);
  await toggle.click();
  assert.equal(await p.evaluate(()=>focusMode.remainingMs),1438766);
  await p.click('#focus-cancel');
  assert.deepEqual(await p.evaluate(()=>{
    mock.wall+=1800000;focusMode.tick();
    nextActivity=0;nextInvitation=Infinity;nextPcGame=Infinity;
    renderAt(mock.frame+=100);
    return [focusMode.state,focusMode.remainingMs,dailyJournal.today().focusSessions,!!gathering,mock.light()];
  }),['idle',0,0,true,false]);

  // This session ends before midnight, but the tab wakes after midnight.
  await toggle.click();await p.check('#focus-dialog input[value="15"]');await p.click('#focus-start');
  const result=await p.evaluate(()=>{
    const check=(ok,message)=>{if(!ok)throw Error(message)};
    const [a,b]=slots;
    const text=[],paint=g.fillText;
    g.fillText=function(v,...args){text.push(v);return paint.call(this,v,...args)};
    const draw=()=>{text.length=0;renderAt(mock.frame+=500);return text.join('|')};
    mock.send('codex','waiting');mock.send('claude','error');
    const since=a.since;
    const first=draw();
    check(first.includes('等待确认')&&first.includes('出错')&&waitingButtons.has('gpt'),'missing live badges '+first);
    mock.wall+=240000;focusMode.tick();
    check(draw().includes('方便时请确认一下'),'soft waiting prompt masked');
    mock.wall+=480000;focusMode.tick();
    check(draw().includes('12 分钟')&&a.since===since&&b.state==='error','quiet waiting prompt masked');
    check(focusMode.state==='running'&&!gathering,'live state stopped the timer');
    mock.wall=+new Date(2026,11,21,0,5);
    dailyJournal.observe();
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pageshow'));focusMode.tick();
    const last=draw();
    check(focusMode.state==='idle'&&!mock.light()&&last.includes('出错')&&last.includes('静候确认'),'completion masked alerts');
    check(!slots.some(s=>s.id&&(s.position.activity==='tea'||s.finishKind)),'urgent status displaced');
    check(mock.writes.every(([key,v])=>key==='qiguang.journal.v1'&&!/private-focus|demo-account|deadline|remaining/.test(v)),'private storage');
    const book=JSON.parse(localStorage.getItem('qiguang.journal.v1'));
    return ['2026-12-20','2026-12-21'].map(d=>{
      const r=book[d];return [r.focusSessions,r.focusMinutes,r.rounds,r.orders];
    });
  });
  assert.deepEqual(result,[[1,15,0,0],[0,0,0,0]]);
  // An explicit assignment may proceed. A real error interrupts the order
  // through normal state handling without cancelling the focus session.
  assert.deepEqual(await p.evaluate(()=>{
    mock.send('codex','idle');mock.send('claude','idle');
    focusMode.start();renderAt(mock.frame+=500);
    const s=slots[0];
    waitForPick(s,mock.frame,false);
    const accepted=issueOrder(s,stationFor('tea'),'tea');
    renderAt(mock.frame+=500);
    const manual=s.directive?.action;
    mock.send('codex','error');renderAt(mock.frame+=500);
    const result=[accepted,manual,!!s.directive,s.visualState,focusMode.state];
    focusMode.cancel();
    return result;
  }),[true,'tea',false,'error','running']);
  assert.deepEqual(await p.evaluate(()=>mock.requests),[]);
  await p.close();
}
async function offline(browser){
  const p=await open(browser,true);
  await p.evaluate(()=>{
    applyRoster(['gpt'],true);
    renderAt(mock.frame);
    mock.writes.length=0;
  });
  await p.click('#focus-toggle');
  assert.equal(await p.innerText('#focus-heading'),'Focus companion');
  await p.check('#focus-dialog input[value="45"]');
  await p.click('#focus-start');
  const info=await p.evaluate(()=>{
    const from=focusMode.remainingMs;
    for(let i=0;i<140;i++)renderAt(mock.frame+=90);
    mock.wall+=from-1;focusMode.tick();
    const edge=focusMode.remainingMs;
    mock.wall++;
    window.dispatchEvent(new Event('pageshow'));
    focusMode.tick();focusMode.cancel();
    const tea=slots[0].position.activity;
    for(let i=0;i<160&&!atStation(slots[0].position,'tea');i++)renderAt(mock.frame+=90);
    const row=dailyJournal.today();
    return [from,edge,tea,atStation(slots[0].position,'tea'),row.focusSessions,row.focusMinutes,row.rounds,
      row.orders,mock.writes,mock.requests,document.querySelector('#focus-strip').dataset.state];
  });
  assert.deepEqual(info,[2700000,1,'tea',true,1,45,0,0,[],[],'tea']);
  await p.click('[data-do=journal]');
  assert.equal(await p.innerText('[data-stat=focusSessions]'),'1');
  assert.equal(await p.innerText('[data-stat=focusMinutes]'),'45');
  await p.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-background-networking']});
  try{
    await live(browser);await offline(browser);
    assert.deepEqual(errors,[]);
    console.log('PASS focus: 15/25/45, pause/resume/cancel, quiet room and recovery, waiting/error priority, midnight, one tea break, journal, offline preview, eggs=0, en');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
