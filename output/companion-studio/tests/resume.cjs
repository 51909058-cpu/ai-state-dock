const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const assert=require('node:assert/strict');
const result=await p.evaluate(()=>{
  let now=performance.now(),errors=[],shots={},checks=0;
  Object.defineProperty(performance,'now',{value:()=>now});
  const check=(ok,...label)=>{checks++;if(!ok)errors.push(label)};
  const frame=(n=1)=>{while(n-->0)renderAt(now+=50)};
  const wait=(f,n=600)=>{while(n--&&!f())frame();if(!f())throw Error('timeout '+String(f))};
  const pick=s=>{chooseResident(rosterKey(s),true);chooseResident(rosterKey(s),true);check(picking===s,'pick',s.id)};
  const floor=()=>directTap(18,HEIGHT-12,hitAreas);
  const setup=(mode,id='claude')=>{
    paceControl.value=mode;applyRoster([id],true);const s=slots[0];
    setResidentState(s,'idle');frame(3);return s;
  };
  frame(); // Prime the render clock before sampling any of the three rates.
  const rates=[];
  for(const mode of ['low','medium','high']){
    const s=setup(mode),a=s.position;
    pick(s);const point=roomTargets(s).find(t=>t.action==='tea');
    directTap(point.cx,point.cy,hitAreas);
    check(s.directive?.action==='tea','order',mode);
    const path=[];
    for(let i=0;i<12;i++){frame();path.push([a.x,a.y,a.walkDistance].map(x=>+x.toFixed(3)))}
    wait(()=>s.directive?.arrived!=null);
    const began=now,sequence=[];
    for(let i=0;i<62;i++){
      frame();if(i%4===0)sequence.push(s.teaTrace?.k);
    }
    const order=s.directive,age=now/1000-s.performance.since;
    pick(s);frame(40);floor();
    check(!picking&&s.directive===order&&a.activity==='tea'&&Math.abs(now/1000-s.performance.since-age)<.001,'resume sip',mode);
    wait(()=>!s.directive);
    const seconds=(now-began)/1000-2;
    check(Math.abs(seconds-5.1*activityPaces[mode])<.06,'duration',mode,seconds);
    rates.push({mode,path,sequence,seconds});
  }
  check(rates.every(r=>JSON.stringify(r.path)===JSON.stringify(rates[0].path))&&rates[0].path.at(-1)[2]>0,'walking cadence');
  check(rates.every(r=>JSON.stringify(r.sequence)===JSON.stringify(rates[0].sequence))&&new Set(rates[0].sequence).size>3,'sip frames');
  skyControl.value='morning';
  const s=setup('medium','deepseek');const a=s.position;
  pick(s);issueOrder(s,'seat0','rest');wait(()=>s.directive?.arrived!=null);
  frame(6);pick(s);frame(42);
  const layers=()=>{
    const c=document.createElement('canvas');c.width=WIDTH;c.height=HEIGHT;
    const ctx=c.getContext('2d'),prev=g;g=ctx;
    try{paintTapGuide(now);paintFurnitureGlow(now)}finally{g=prev}
    return ctx.getImageData(0,0,WIDTH,HEIGHT).data.filter((v,i)=>i%4===3&&v>0).length;
  };
  const snapshot=name=>shots[name]=canvas.toDataURL('image/jpeg',.97);
  const off=layers();snapshot('quiet');
  glowChoice.click();frame();const glow=layers();snapshot('glow');
  check(off===0&&glow>0&&!glowSetting.hidden,'toggle',off,glow);
  paceControl.value='test';frame();const labels=layers();snapshot('test');
  check(testHints()&&labels>0&&glowSetting.hidden,'labels');
  document.querySelector('#cinema').click();frame();
  check(!testHints()&&layers()>0,'cinema glow');document.querySelector('#cinema').click();
  paceControl.value='medium';frame();floor();
  check(s.directive?.action==='rest'&&a.sit>.995&&a.node==='seat0'&&!layers(),'stay seated');
  pick(s);frame(10);setResidentState(s,'coding');frame();
  check(!s.directive&&!picking&&a.goal==='desk0','preemption');
  const q=setup('low');document.querySelector('[data-life="tea"]').click();
  wait(()=>previewTrial?.holdUntil!=null);
  const startAt=now;frame(37);
  const since=q.performance.since;
  paceControl.value='high';paceControl.dispatchEvent(new Event('change'));frame();
  check(previewTrial?.kind==='tea'&&q.performance.since===since&&!testHints(),'switch during sip');
  wait(()=>!previewTrial);
  const mixed=(now-startAt)/1000;
  check(Math.abs(mixed-5.85)<.06,'quick duration',mixed);
  frame(5);
  const r=setup('high');pick(r);frame(602);
  check(!picking&&!r.directive,'timeout');
  return {shots,report:{checks,errors,rates,mixed,off,glow,labels}};
});
for(const [key,pic] of Object.entries(result.shots))save('atelier/selection-'+key+'.jpg',pic);
fs.writeFileSync('../evidence/resume.json',JSON.stringify(result.report,null,2));
console.log(result.report);assert.deepEqual(result.report.errors,[]);
}finally{await b.close()}})()
