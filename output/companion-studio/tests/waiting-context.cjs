// node ../tests/waiting-context.cjs [room.html]
// The document, dashboard, clock and existing /usage poll all run in memory.
// Do not start the service or let the browser contact a real account.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html'));
const origin='http://127.0.0.1/studio';
const failures=[];
async function open(browser,url){
  const p=await browser.newPage({offline:true,viewport:{width:1360,height:900}});
  p.on('pageerror',err=>failures.push(err.message));
  p.on('websocket',()=>failures.push('unexpected socket'));
  await p.route('**/*',route=>{
    const u=route.request().url();
    if(u===url&&u.startsWith(origin))return route.fulfill({path:file,contentType:'text/html; charset=UTF-8'});
    if(u.startsWith('file:'))return route.continue();
    failures.push('unexpected request '+u);return route.abort();
  });
  await p.addInitScript(()=>{
    const mock=window.mock={wall:Date.now(),clock:5000,usage:{},writes:[],unexpected:[],calls:0};
    Date.now=()=>mock.wall;
    Object.defineProperty(performance,'now',{value:()=>mock.clock});
    window.requestAnimationFrame=()=>0;
    const timeout=window.setTimeout;
    window.setTimeout=(fn,ms,...args)=>{
      if(ms===5000&&fn?.name==='poll'){mock.poll=fn;return 1}
      return timeout(fn,ms,...args);
    };
    const store=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(this===localStorage)mock.writes.push([k,String(v)]);
      return store.call(this,k,v);
    };
    window.fetch=async url=>{
      if(url==='/usage'){
        mock.calls++;
        if(mock.fail)throw Error('test poll failure');
        return Response.json(mock.usage);
      }
      if(!['/state','/studio/conversation'].includes(url))mock.unexpected.push(String(url));
      return Response.json({});
    };
    window.WebSocket=class extends EventTarget{
      constructor(url){
        super();mock.ws=this;
        if(url!=='ws://127.0.0.1/ui/ws')mock.unexpected.push(url);
      }
      close(){this.dispatchEvent(new Event('close'))}
    };
    mock.emit=data=>mock.ws.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}));
    mock.send=(source,state,ts=mock.wall)=>mock.emit({source,state,ts,priority:0,text:'private-chat-6fe42'});
  });
  await p.goto(url,{timeout:60000});
  await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100});
  return p;
}
async function close(p){
  assert.deepEqual(await p.evaluate(()=>mock.unexpected),[]);
  await p.close();
}

async function exercise(){
  const check=(ok,why)=>{if(!ok)throw Error(why)};
  const step=ms=>{mock.wall+=ms;mock.clock+=ms;renderAt(mock.clock)};
  mock.ws.dispatchEvent(new Event('open'));
  applyRoster(['gpt','claude'],true);
  const [s,other]=slots;
  const send=(state,ms=10)=>{mock.wall+=ms;mock.clock+=ms;mock.send('codex',state);step(0)};
  const written=[],marks=[];
  const text=g.fillText,mark=paintStatusMark;
  g.fillText=function(v,...args){written.push(v);return text.call(g,v,...args)};
  paintStatusMark=(ctx,kind,...args)=>{marks.push(kind);mark(ctx,kind,...args)};
  const frame=ms=>{written.length=marks.length=0;step(ms);return written.join('|')};
  mock.send('claude','coding');
  send('waiting');
  const start=s.since;
  check(waitingStage(s)===0&&waitingStage(other)===-1,'initial states');
  check(waitingStage(s,'waiting',start+179999)===0&&waitingStage(s,'waiting',start+180000)===1,'3m boundary');
  check(waitingStage(s,'waiting',start+599999)===1&&waitingStage(s,'waiting',start+600000)===2,'10m boundary');
  check(frame(240000).includes('方便时请确认一下')&&waitingStage(s)===1,'4 min cue');
  mock.send('codex','waiting');
  check(s.since===start,'heartbeat restarted waiting');
  check(frame(480000).includes('12 分钟')&&marks.includes('sigh')&&waitingStage(s)===2,'quiet 12 min cue');
  check(waitingButtons.get('gpt').getAttribute('aria-label').includes('静候确认'),'quiet accessible label');
  send('idle');check(waitingStage(s)===-1&&!frame(10).includes('静候确认'),'waiting did not clear');
  send('waiting');check(s.since>start&&waitingStage(s)===0,'next wait did not restart');
  mock.emit({presence:{codex:{events:[{state:'waiting',ts:mock.wall-720000}]}}});
  check(waitingStage(s)===2,'presence did not backfill');
  for(const state of ['expired','unknown']){
    send(state);frame(100);
    check(!marks.length&&!s.finishKind&&s.visualState===state&&!waitingButtons.has('gpt'),'false completion '+state);
  }
  send('busy');send('done',12000);frame(1);
  check(s.finishKind==='nod'&&marks.includes('nod'),'short task');
  send('coding');send('waiting',700000);send('done');frame(1);
  check(s.finishKind==='tea'&&marks.includes('tea'),'long task');
  const completed=s.message.ts;
  frame(DONE_DISPLAY_MS+1);
  check(!marks.length&&s.position.lastState!=='done','done overstayed');
  send('expired');check(!s.finishKind&&!s.workSince,'stale duration after expiry');
  send('done');check(s.finishKind==='nod','default completion');
  send('coding');frame(40);check(!s.finishKind,'completion did not clear');
  mock.writes.length=0;
  const buttons=()=>[...document.querySelectorAll('button.desk-context')];
  const paint=()=>{
    const list=[];deskContext.layers(list,mock.clock);
    const dst=styleMakeCanvas(960,576),ctx=dst.getContext('2d',{willReadFrequently:true}),saved=g;
    try{g=ctx;list.forEach(([,draw])=>draw())}finally{g=saved}
    const buf=ctx.getImageData(0,0,960,576).data;
    let count=0;for(let k=3;k<buf.length;k+=4)if(buf[k]>100)count++;
    return count;
  };
  function deltaAtDesk(){
    // Render the same instant with/without just the environment layer.
    // Read the tabletop, away from name badges and both sitters.
    const grab=()=>{
      renderAt(mock.clock);
      return g.getImageData(Math.floor(1199*canvas.width/1619),
        Math.floor(423*canvas.height/971),Math.ceil(76*canvas.width/1619),Math.ceil(67*canvas.height/971)).data;
    };
    const orig=deskContext.layers;
    let base;
    try{deskContext.layers=()=>{};base=grab()}finally{deskContext.layers=orig}
    return grab().reduce((sum,v,i)=>sum+Number(Math.abs(v-base[i])>16),0);
  }
  const usage=async (percent,options={})=>{
    mock.clock+=10;mock.wall+=10;
    const entry={source:options.source||'codex',observed_at:options.stamp||mock.wall,
      account:'hidden-account-023',label:'hidden-label',context:{percent,limit_tokens:100000},
      limits:options.limits||[]};
    mock.usage={ledger:{sources:percent===null?[]:[entry]},codex:options.codex,
      deepseek:{balances:[{total_balance:98423.715}]}};
    await mock.poll();step(0);
  };
  await usage(99,{source:'chatgpt'});check(!paint(),'matched unbound alias');
  await usage(79.9);check(!paint()&&!buttons().length,'below threshold');
  await usage(80);const thin=paint();
  check(thin>100&&buttons().length===1&&buttons()[0].dataset.hint==='上下文接近上限','80% stack');
  check(deltaAtDesk()>45,'paper missing from the actual desk');
  buttons()[0].click();check(buttons()[0].getAttribute('aria-expanded')==='true','click hint');
  await usage(95);const thick=paint();
  check(thick>thin&&buttons()[0].dataset.hint==='上下文即将用满','95% stack');
  await usage(30);check(paint()>0&&!buttons().length,'missing tidy-up');
  step(800);await usage(30);step(800);check(!paint(),'tidy-up looped');
  await usage(92);await usage(null);check(!paint()&&!buttons().length,'missing data was recovery');
  await usage(95);mock.usage.ledger.sources.push({...mock.usage.ledger.sources[0]});
  await mock.poll();check(!paint()&&!buttons().length,'ambiguous source');
  await usage(96,{limits:[{used_percent:95,resets_at:Math.ceil(mock.wall/1000)+1}]});
  const sample=mock.wall;
  step(2200);await usage(96,{stamp:sample});
  check(!buttons().length&&paint()>0,'elapsed window did not tidy the desk');
  step(1700);await usage(96,{stamp:sample});check(!paint(),'expired window repeatedly tidied the desk');
  await usage(99,{stamp:mock.wall-49*3600000});check(!paint(),'stale context was shown');
  await usage('95');check(!paint(),'unvalidated percentage');
  await usage(82);mock.fail=true;await mock.poll();mock.fail=false;
  check(!paint()&&!buttons().length,'failed poll left paper');
  const limits=v=>[{used_percent:v,resets_at:Math.floor(mock.wall/1000)+125}];
  await usage(96,{limits:limits(100)});
  await usage(96,{limits:limits(4)});
  check(!buttons().length&&paint()>0,'ledger recovery');
  step(1700);check(!paint(),'ledger animation persisted');
  const quota=value=>({observed_at:mock.wall,windows:[{minutes:300,remaining:value,resets_at:Math.ceil(mock.wall/1000)+3600}]});
  await usage(97,{codex:quota(0)});
  check(s.position.quota&&buttons().length===1,'existing quota lock');
  const stamp=mock.wall;
  await usage(97,{codex:quota(62.735),stamp});
  check(!s.position.quota&&!buttons().length&&paint()>0,'confirmed Codex recovery');
  step(1700);await usage(97,{stamp});check(!paint(),'old sample reappeared');
  await usage(94,{source:'claude'});
  check(buttons().length===1&&buttons()[0].getAttribute('aria-label').includes('2'),'wrong desk');
  mock.send('claude','unknown');check(!buttons().length&&paint()===0,'unknown still shows ledger');
  await usage(85);setRealtimeTrial(true);await usage(95);
  check(realtimeTrial&&!paint()&&!buttons().length,'real ledger leaked into rehearsal');
  setRealtimeTrial(false);
  await usage(83);send('waiting');mock.ws.close();frame(20);
  check(!buttons().length&&!paint()&&!marks.length&&s.state==='unknown'&&!s.finishKind,'disconnect');
  connect();mock.ws.dispatchEvent(new Event('open'));mock.send('codex','done',completed);frame(20);
  check(s.finishKind==='past'&&!marks.length,'replayed old completion');
  mock.ws.close();connect();mock.ws.dispatchEvent(new Event('open'));
  step(900000);
  mock.emit({presence:{codex:{events:[{state:'waiting',ts:mock.wall-240000},{state:'busy',ts:mock.wall-800000}]}}});
  send('waiting');check(waitingStage(s)===1,'initial history did not restore waiting');
  send('done');check(s.finishKind==='tea','lost previous work when connecting mid-wait');
  send('unknown');send('waiting');
  mock.emit({presence:{codex:{events:[{state:'waiting',ts:mock.wall},{state:'unknown',ts:mock.wall-10},{state:'busy',ts:mock.wall-900000}]}}});
  send('done');check(s.finishKind==='nod','history crossed an unknown state');
  const writes=mock.writes;
  check(!JSON.stringify([...writes,...Object.entries(localStorage)]).match(/hidden-account|hidden-label|private-chat|98423|62\.735|percent|balance|context|%/i),'private storage');
  // Status transitions now also update the local journal. Keep the quota
  // schema strict and reject unknown storage keys or non-aggregate rows.
  const fields='busy waiting done rounds pat praise orders win loss draw photos run best full rain cranes focusSessions focusMinutes'.split(' ');
  check(writes.every(([key,v])=>{
    const data=JSON.parse(v);
    if(key===quotaKey)return Object.keys(data).sort().join()==='at,empty,required';
    return key==='qiguang.journal.v1'&&Object.entries(data).every(([day,row])=>
      /^\d{4}-\d{2}-\d{2}$/.test(day)&&Object.entries(row).every(([k,n])=>k==='ids'?
        Array.isArray(n)&&n.every(id=>id==='dsh'||Object.hasOwn(CAST,id)):
        fields.includes(k)&&Number.isSafeInteger(n)&&n>=0));
  }),'unexpected persistent data');
  return {stages:[0,1,2],thin,thick,polls:mock.calls,quotaWrites:writes.filter(([k])=>k===quotaKey).length};
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-background-networking']});
  try{
    const live=await open(browser,origin);
    console.log(await live.evaluate(exercise));
    await close(live);
    for(const url of [origin+'?lang=en',origin+'?eggs=0',pathToFileURL(file).href]){
      const p=await open(browser,url);
      const result=await p.evaluate(()=>{
        if(mock.ws)mock.ws.dispatchEvent(new Event('open'));
        applyRoster(['gpt'],true);
        const s=slots[0],ts=Date.now()-720000;
        if(mock.ws)mock.send('codex','waiting',ts);else setResidentState(s,'waiting',{source:'codex',state:'waiting',ts});
        deskContext.update({sources:[{source:'codex',observed_at:Date.now(),context:{percent:95}}]});
        renderAt(mock.clock);
        return [waitingStage(s),residentLine(s),document.querySelector('.desk-context')?.dataset.hint||'',mock.calls];
      });
      if(url.endsWith('en'))assert.deepEqual(result,[2,'Awaiting confirmation · 12m','Context almost full',1]);
      else if(url.endsWith('eggs=0'))assert.deepEqual(result,[0,'等你确认 · 12 分钟','',1]);
      else assert.deepEqual(result,[2,'静候确认 · 12 分钟','',0]);
      await close(p);
    }
    assert.deepEqual(failures,[]);
    console.log('PASS waiting/context, state resets, local quota, privacy, en, eggs=0, offline. No external requests.');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
