// node ../tests/resident-life.cjs ./AI-2.5D-工作间.html
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const room=path.resolve(__dirname,'../room');
const data={goals:require('../room/life-goals.json'),lines:require('../room/life-lines.json')};
const create=vm.runInNewContext(fs.readFileSync(path.join(room,'life-ledger.js'),'utf8')+'\ncreateLifeLedger');
const minute=60000,day=24*60*minute,key='qiguang.life.v1';
const source=pathToFileURL(path.resolve(process.argv[2]||path.join(room,'AI-2.5D-工作间.html'))).href;

function ledger(){
  let now=+new Date(2026,10,1,12),raw,writes=0;
  const storage={getItem:k=>{assert.equal(k,key);return raw},setItem:(k,v)=>{assert.equal(k,key);writes++;raw=v}};
  const load=()=>create(data,storage,()=>now);
  let book=load();
  for(let n=1;n<=30;n++){
    for(const id of book.ids){
      const last=n>1?book.snapshot(id).goal.id:null;
      assert.ok(book.visit(id));assert.ok(!book.visit(id));
      const p=book.snapshot(id);
      assert.equal(p.days,n);
      if([3,7,30].includes(n))assert.equal(p.memories[0].type,'visitStreak');
      if(last)assert.equal(last,p.goal.id);
      assert.equal(p.goal.done,false);
      if(n<=3){
        const [what,item]=p.goal.condition.split(':');
        const action=what==='rps_win'?'rpsWin':what;
        const event=book.record(id,action,item);
        assert.ok(event.completed&&event.line,id+' '+p.goal.condition);
        assert.equal(book.record(id,action,item).completed,false);
      }
    }
    const old=book.snapshot('kimi').goal.id;
    book.together(['kimi','glm']);book.together(['glm','kimi']);
    book=load();assert.equal(book.snapshot('kimi').goal.id,old);
    assert.equal(book.pairs('kimi')[0].shared,n);
    if(n===4)assert.equal(book.pairs('glm')[0].stage,2);
    if(n===7)assert.equal(book.snapshot('gpt').visits,7);
    if(n<30){now+=day;assert.notEqual(book.snapshot('kimi').goal.id,old)}
  }
  assert.equal(book.snapshot('glm').memories.length,30);
  book.together(['glm','kimi'],'duet');book.together(['glm','kimi'],'activity');
  assert.equal(book.pairs('kimi')[0].shared,32);assert.equal(book.pairs('kimi')[0].episodes,1);
  assert.equal(book.snapshot('glm').bond,3);
  const id='gpt',snap=()=>book.snapshot(id);
  const pin=snap().memories[0].id;assert.ok(book.edit(id,pin,true));
  for(let i=0;i<40;i++)book.record(id,'pat');
  assert.equal(snap().memories.length,30);assert.ok(snap().memories.some(m=>m.id===pin));
  book.record(id,'written','TEMP_NOTE');assert.ok(!raw.includes('TEMP_NOTE'));
  book.record(id,'written','quiet',true);assert.equal(snap().note,'quiet');assert.equal(book.quiet(),false);
  assert.ok(!book.record(id,'written','太'.repeat(21),true));
  assert.ok(!book.record(id,'written','C:\\private\\file',true));
  book.record(id,'written','今天一切顺利',true);assert.equal(snap().note,'今天一切顺利');
  assert.ok(!raw.includes('"note":"quiet"'));
  assert.ok(book.edit(id,snap().memories[0].id));assert.ok(!raw.includes('今天一切顺利'));
  book.setting('goalsOn',false);
  for(let i=0;i<3;i++)book.record(id,'rpsLose');
  assert.equal(snap().mood,'rainy');assert.equal(snap().playerBest,3);
  book.record(id,'pat');assert.equal(snap().mood,'sunny');
  now+=21*minute;assert.equal(snap().mood,'cloudy');
  for(let i=0;i<3;i++)book.record(id,'rpsWin');
  assert.equal(snap().best,3);assert.equal(snap().playerStreak,0);
  for(let i=0;i<3;i++)assert.ok(book.record(id,'gift','rice'));
  assert.equal(book.record(id,'gift','tea'),false);
  now+=day*3;
  assert.ok(book.visit(id));assert.equal(snap().memories[0].type,'returnAfter');
  assert.equal(snap().days,1);assert.equal(snap().gifts,0);
  book.setting('memoryOn',false);const before=writes;
  book.record(id,'pat');book.record(id,'written','SECRET',true);book.collect(id,'match',1);
  book.mark(id,'invite');assert.equal(snap().memories.length,0);assert.equal(writes,before);
  book.setting('proactive','lively');assert.equal(JSON.parse(raw).lastInvite,0);
  book.clear();assert.equal(Object.keys(JSON.parse(raw).residents).length,0);
  book.setting('memoryOn',true);assert.equal(book.pairs('kimi').length,0);
  // A full day at one decision per minute, with an immediate dismissal.
  for(const [mode,cap] of [['normal',3],['lively',5],['quiet',0]]){
    now=+new Date(2026,11,3);book.clear();book.setting('proactive',mode);
    const invited=new Set();let last=0;
    for(let i=0;i<1440;i++,now+=minute){
      for(const who of book.ids)if(book.canInvite(who)){
        assert.ok(now-last>=90*minute);assert.ok(!invited.has(who));
        invited.add(who);last=now;book.mark(who,'invite');book.mark(who,'decline');
      }
    }
    assert.equal(invited.size,cap);
  }
  book.setting('proactive','normal');book.record(id,'note','quiet');
  now+=120*minute-1;assert.equal(book.canInvite(id),false);
  now++;assert.ok(book.canInvite(id));
  now=+new Date(2026,11,6,23,40);book.mark(id,'invite');book.mark(id,'decline');
  now+=239*minute;assert.equal(book.canInvite(id),false);now+=minute;assert.ok(book.canInvite(id));
  const store=storage.setItem;
  book.record(id,'written','REMOVE_ME',true);
  storage.setItem=()=>{throw Error('quota')};
  book.record(id,'pat');assert.ok(book.failed);
  storage.setItem=store;book.clear();book=load();assert.ok(!raw.includes('REMOVE_ME'));
  raw=JSON.stringify({version:1,profile:{token:'LEAK'},residents:{gpt:{note:'LEAK',task:'LEAK',memories:[{type:'gift',detail:'LEAK',id:1,day:book.day()}]},LEAK:{}},pairs:{LEAK:{}}});
  book=load();book.visit(id);assert.ok(!raw.includes('LEAK'));
  console.log('PASS 30 local days, 33 goals, 11 residents, milestones, limits, moods, opt-out, relationships, 24-hour invitation caps');
}

async function pageFor(browser,query='',deny=false){
  const p=await browser.newPage({offline:true,timezoneId:'Asia/Shanghai',viewport:{width:1250,height:820}});
  p.on('pageerror',e=>{console.error(e);process.exitCode=1});
  p.on('request',r=>{if(/^https?:/.test(r.url())){console.error(r.url());process.exitCode=1}});
  p.on('websocket',()=>{process.exitCode=1});
  await p.addInitScript(({key,deny})=>{
    const Clock=Date,m=window.mock={now:+new Clock(2026,11,10,12),t:2000,reads:0,writes:0};
    window.Date=class extends Clock{
      constructor(...args){super(...(args.length?args:[m.now]))}
      static now(){return m.now}
    };
    const {getItem,setItem}=Storage.prototype;
    Storage.prototype.getItem=function(k){if(k===key){m.reads++;if(deny)throw Error('denied')}return getItem.call(this,k)};
    Storage.prototype.setItem=function(k,v){if(k===key){m.writes++;if(deny)throw Error('denied')}return setItem.call(this,k,v)};
    Object.defineProperty(performance,'now',{value:()=>m.t});
    Math.random=()=>.98;
    window.requestAnimationFrame=()=>0;
    window.step=(ms=40)=>{m.now+=ms;renderAt(m.t+=ms)};
    window.idle=()=>{
      const s=slots[0],a=s.position;setResidentState(s,'idle');
      Object.assign(a,{node:'desk0',goal:'desk0',x:POINTS.desk0[0],y:POINTS.desk0[1],lastState:'idle',activity:'pause',
        path:[],sit:0,social:null,nextAt:1e10,testingActivity:true,pendingGoal:null});
      s.reaction=s.directive=s.moment=s.after=null;
      step();return s;
    };
  },{key,deny});
  await p.goto(source+query);
  await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:80});
  return p;
}
async function run(){
  ledger();
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
  try{
    const p=await pageFor(browser);
    await p.evaluate(()=>{
      const s=idle();s.message={text:'PRIVATE_SLOT_SENTINEL',source:'PRIVATE_ACCOUNT',ts:mock.now};
      residentLife.talk('deepseek','written','DO_NOT_STORE');
      residentLife.talk('deepseek','written','保留这一句',true);
      residentLife.talk('deepseek','gift','tea');
      step();
    });
    await p.reload();await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:80});
    assert.equal(await p.evaluate(()=>residentLife.snapshot('deepseek').note),'保留这一句');
    const checks=await p.evaluate(()=>{
      const check=(v,msg)=>{if(!v)throw Error(msg)};
      const s=idle(),id=deskPersona(s),snap=()=>residentLife.snapshot(id);
      const store=()=>localStorage.getItem('qiguang.life.v1');
      check(!/PRIVATE_|DO_NOT_STORE/.test(store()),'only explicitly saved notes');
      const note=snap().memories.find(m=>m.type==='note');residentLife.edit(id,note.id);
      check(!store().includes('保留这一句'),'delete across refresh');
      check(livingPlus.perform(s,'pat'),'perform');
      residentLife.talk(id,'gift','flower');step();
      check(livingPlus.line(s)&&!residentLife.line(s),'care wins');
      step(2600);check(residentLife.line(s),'deferred response');
      for(const state of ['waiting','error','done','expired','unknown','coding']){
        setResidentState(s,state);step();check(!residentLife.line(s),state);
      }
      const before=snap().memories.length;
      idle();step(80);check(snap().memories.length===before,'status was not a room memory');
      residentLife.setting('memoryOn',false);
      const writes=mock.writes;residentLife.signal(id,'pat');step();
      check(writes===mock.writes&&!snap().memories.length,'opt-out');
      residentLife.setting('memoryOn',true);
      const prior=snap().goal.id;
      for(let i=0;i<7;i++){step(86400000);idle()}
      check(snap().days===8&&snap().goal.id!==prior,'seven midnights');
      check(snap().memories.some(m=>m.type==='visitStreak'&&m.n===7),'seventh day');
      residentLife.clear();step();check(!snap().memories.length&&!residentLife.line(s),'clear');
      return true;
    });
    assert.ok(checks);
    await p.close();
    for(const query of ['?eggs=0','?life=0']){
      const off=await pageFor(browser,query);
      assert.equal(await off.evaluate(()=>{idle();step(1000000);return !residentLife.enabled&&!document.querySelector('#life-open')&&!mock.writes&&!mock.reads}),true);
      await off.close();
    }
    const denied=await pageFor(browser,'',true);
    assert.equal(await denied.evaluate(()=>{idle();residentLife.signal('deepseek','pat');return residentLife.transient&&residentLife.snapshot('deepseek').pat===1}),true);
    await denied.close();
    const q=await pageFor(browser);
    await q.evaluate(()=>{
      const s=idle(),id=deskPersona(s);
      const expect=(v,why)=>{if(!v)throw Error(why)};
      const invited=()=>residentLife.invitation;
      step(7*60000);expect(!invited(),'too soon');
      step(61000);expect(invited()?.id===id,'invite');
      expect(!document.querySelector('.lbInvite').hidden,'visible choice');
      setResidentState(s,'waiting');step();expect(!invited()&&!residentLife.line(s),'interrupted');
      idle();step(6*3600000);expect(!invited(),'no repeat');
      residentLife.talk(id,'note','quiet');step(60*60000);expect(residentLife.quiet(),'quiet');
      step(60*60000);expect(!residentLife.quiet(),'quiet expired');
      applyRoster(['gpt','claude','kimi','glm'],true);
      for(const r of slots)setResidentState(r,'idle');
      step();for(let i=0;i<3;i++)residentLife.together(slots,'activity');
      expect(residentLife.sequels(slots).length===6,'all six pairs');
      setResidentState(slots[2],'error');step();expect(!residentLife.sequels(slots).length,'skip unsafe duets');
      residentLife.clear();expect(!residentLife.snapshot('gpt').pairs.length,'pair reset');
    });
    await q.close();
    console.log('PASS offline browser, real events and priority, 7 midnights, refresh, storage denial, disabled modes, privacy, invitation interruption');
  }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
