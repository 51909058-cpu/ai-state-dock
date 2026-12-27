const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const assert=require('node:assert/strict');
const out=await p.evaluate(()=>{
 const check=(v,what)=>{if(!v)throw Error(what)};
 const rows=[],shots={};let tm=performance.now();Object.defineProperty(performance,'now',{value:()=>tm});
 skyControl.value='morning';
 const tick=(ms=50)=>renderAt(tm+=ms);
 const seen=[];const real=g.fillText;g.fillText=function(v,...args){seen.push(v);real.call(this,v,...args)};
 const step=(ms=50)=>{seen.length=0;tick(ms)};
 const setup=(ids,clothes={})=>{
   cancelDirection();resetDirections();loadOutfits(clothes);applyRoster(ids,true);
   for(const s of slots)if(s.id)setResidentState(s,'idle');
   step();return slots[0];
 };
 const snap=k=>shots[k]=canvas.toDataURL('image/jpeg',.95);
 const station=s=>{
   const key='desk0';setResidentState(s,'coding');
   Object.assign(s.position,{node:key,goal:key,lastState:'coding',activity:'work',x:POINTS[key][0],y:POINTS[key][1],path:[],sit:1});
 };
 const pointer=(x,y)=>{
   const b=canvas.getBoundingClientRect();
   canvas.dispatchEvent(new PointerEvent('pointerup',{button:0,bubbles:true,clientX:b.left+x*b.width/800,clientY:b.top+y*b.height/480}))
 };
 let s=setup(['deepseek'],{deepseek:'dsh'});station(s);
 const box=g.strokeRect;let terminal=0;
 g.strokeRect=function(...a){if(a.join()==='-11,-8,22,16')terminal++;return box.apply(this,a)};
 step();check(s.lamp===tm,'selftest');step(60001);
 check(terminal&&seen.includes('并行排查'),'terminal');snap('terminal');rows.push('dsh');
 const sign=LIVING_DATA.outfitAndStatusFixes.quotaPlacard;
 check(sign.placardText==='阿吧龙·今日歇业','placard');
 for(const n of [1,2,4]){
  s=setup(['gpt','deepseek','claude','gemini'].slice(0,n));
  quotaTrial.click();for(let i=0;i<450&&!quotaSeated(s.position);i++)step(75);
  check(quotaSeated(s.position),'arrival');step(400);check(!seen.includes(sign.placardText),'early');
  step(340);check(seen.includes(sign.placardText)===(n!==4),'sign '+n);
  check(seen.includes('额度用完')&&quotaNote.textContent.endsWith(sign.keepOfficialSideNote),'official '+n+seen);
  snap('sign-'+n);quotaTrial.click();step(10);step(300);
  check(!seen.includes(sign.placardText)&&living.paused(s)&&s.position.sit===1&&seen.join('').includes(s.after.text),'recover '+n+seen);
  snap('recovery-'+n);rows.push(s.after.text);step(320);check(!living.paused(s),'release')
 }
 s=setup(['kimi']);step(12000);check(!living.duet,'solo');
 s=setup(['kimi','glm']);step(10001);
 const pair=living.duet;check(pair&&seen.includes(pair.script.lineA),'duet A '+seen);
 step(1399);check(!seen.includes(pair.script.lineB),'early duet');
 step(1);check(seen.includes(pair.script.lineA)&&seen.includes(pair.script.lineB),'two lines '+seen);
 snap('duet');step(2400);check(!seen.includes(pair.script.lineA)&&seen.includes(pair.script.lineB),'duration');
 step(1400);check(!living.duet,'end');step(60000);check(!living.duet,'cooldown');rows.push('duet');
 for(const item of LIVING_DATA.clickableProps){
   s=setup([item.owner==='dsh'?'deepseek':item.owner],item.owner==='dsh'?{deepseek:'dsh'}:{});
   if(item.owner!=='dsh')station(s);step();step(1300);
   for(const [x,y]of item.points||[[item.x,item.y]]){
     const session=tapSession;
     pointer(x,y);step(200);
     check(living.prop?.item===item&&living.active(item.room)&&tapSession===session&&(item.owner==='dsh'||s.position.sit===1&&s.position.activity==='work'),'prop '+item.prop+' '+seen);
     const at=living.prop.at;pointer(x,y);check(living.prop.at===at,'debounce');snap(item.owner+x);
     step(850);check(!living.active(item.room),'effect duration');
     setResidentState(s,'waiting');step();check(!living.prop&&!living.line(s),'waiting');
     station(s);step()
   }
   rows.push(item.owner)
 }
 s=setup(['deepseek']);tapResident(s,true);tapResident(s,true);check(picking===s,'pick start');pointer(721,186);step();check(!living.prop&&picking!==s,'pick routing');
 s=setup(['gpt']);setResidentState(s,'error');step();setResidentState(s,'done');step(1000);
 check(seen.includes(LIVING_DATA.stateTransitions.errorToDone.gpt),'done '+seen);
 setResidentState(s,'error');step();check(!living.line(s),'error override');setResidentState(s,'done');step(180001);check(!s.after,'expiry');
 s=setup(['deepseek']);outfitChoices.set('deepseek','amber');living.changed(s);step();check(s.after?.kind==='dress','dress');
 const oldRand=Math.random;Math.random=()=>0;
 step(4000);Object.assign(s.position,{node:'water',goal:'water',path:[],activity:'tea',testingActivity:true,lastState:'idle'});step();
 check(s.after?.kind==='spoon','spoon');Math.random=oldRand;
 s=setup(['claude']);station(s);step();tapResident(s,true);tapResident(s,true);tapResident(s,true);step();
 const due=s.angryAt;check(due>tm,'anger');step(due-tm-1);check(!s.after,'early calm');step(1);check(s.after?.kind==='calm','calm');
 check(living.windows(new Date(2026,11,21,8),'rain').join()==='rain,monday,morning','morning');
 check(living.windows(new Date(2026,11,25,18),'night').join()==='friday,meal','meal');
 check(living.windows(new Date(2026,11,26,1),'night').includes('lateNight'),'night');
 // Use fixed local time and roll only in this isolated page.
 const LocalDate=Date;
 window.Date=class extends LocalDate{constructor(...a){super(...(a.length?a:[2026,11,23,14,0]))}};
 skyControl.value='rain';Math.random=()=>0;
 s=setup(['qwen']);station(s);step();step(60001);
 check(s.moment?.code==='focus'&&!s.moment.aside,'focus retained');
 step(58000);
 check(s.moment?.code==='drift'&&living.line(s)===LIVING_DATA.timeWeather.lines.qwen.rain,'rain');
 snap('rain');
 const fakeIdle=()=>{s.moment={code:'walk',id:'qwen',start:tm,end:tm+3200};living.cues()};
 s=setup(['qwen']);fakeIdle();check(!s.moment.aside,'weather cooldown');
 step(1500001);fakeIdle();check(s.moment.aside===''+LIVING_DATA.timeWeather.lines.qwen.rain,'cooldown complete');
 for(const st of ['waiting','error','expired','unknown']){
   setResidentState(s,st);step();check(!living.line(s)&&!living.prop&&!living.duet,'priority '+st);
 }
 // Keep the mocked afternoon while checking duets. A real late-night yawn
 // can legitimately take the speech slot before the second resident speaks.
 Math.random=oldRand;
 s=setup(['gpt','claude']);step(10001);check(living.duet,'pair two');
 setResidentState(s,'waiting');step(1400);check(!living.duet&&!living.line(slots[1]),'interrupted pair');
 s=setup(['grok']);station(s);step();pointer(424,219);step(120);
 check(living.prop,'fireplace');setResidentState(s,'error');step();
 check(!living.prop&&!living.line(s),'cancel prop');
 s=setup(['gpt']);quotaTrial.click();for(let n=0;n<400&&!quotaSeated(s.position);n++)step(75);
 step(700);quotaTrial.click();step();check(living.paused(s),'pause');
 setResidentState(s,'coding');step();check(!living.paused(s)&&!living.line(s),'work preemption');
 rows.push('weather, cooldown, priorities, preemption');
 // Exercise normal matching and cooldowns, without the lab's forced duet.
 const scripts=LIVING_DATA.coPresentDuets.scripts,played=new Set();
 for(const scenario of scripts){
   setup(['gpt']);step(125000);
   setup([scenario.a,scenario.b],{deepseek:'dsh'});
   for(const resident of slots.filter(o=>o.id)){
     Object.assign(resident.position,{activity:'pause',nextAt:1e9,testingActivity:true});
     if(resident.id==='deepseek')check(deskPersona(resident)==='dsh','outfit lost');
   }
   step(10001);
   const d=living.duet;
   check(d&&d.a.id===d.script.a&&d.b.id===d.script.b&&seen.includes(d.script.lineA),'cast '+scenario.a+'/'+scenario.b);
   step(1400);check(seen.includes(d.script.lineB),'reply '+d.script.lineB);
   played.add(d.script);
 }
 check(played.size===18&&[...played].filter(x=>[x.a,x.b].includes('deepseek')).length===6,'script coverage');
 rows.push('18 natural duets including 6 DSH');
 window.Date=LocalDate;
 return {shots,rows}
});
for(const [key,img] of Object.entries(out.shots))save('atelier/v3-'+key+'.jpg',img);
console.log(out.rows)
}finally{await b.close()}})()
