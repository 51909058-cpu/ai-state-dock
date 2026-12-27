const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
 try{
  const p=await b.newPage({offline:true});
  p.on('pageerror',e=>{console.error(e);process.exitCode=1});
  await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await p.goto(pathToFileURL(process.argv[2]).href);
  await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
  const data=await p.evaluate(()=>{
    let t=performance.now(),count=0;
    Object.defineProperty(performance,'now',{value:()=>t});
    function check(ok,label){if(!ok)throw Error(label+' focus='+selectedResident);count++}
    const frame=(ms=50)=>{
      renderAt(t+=ms);
      return panelInput.snapshot(mirrorFrame(slots.map(tapState)));
    };
    const set=ids=>{
      resetDirections();selectedResident='';loadOutfits({});applyRoster(ids,true);
      for(const s of slots.filter(s=>s.id)){
        setResidentState(s,'idle');
        Object.assign(s.position,{nextAt:1e8,activity:'pause',lastState:'idle',path:[],testingActivity:true});
      }
      return frame();
    };
    const press=(action,shown=frame())=>panelInput.receive({action},shown);
    const touch=(s,shown)=>{
      const a=shown.areas.find(r=>r.key===rosterKey(s));
      panelInput.receive({x:Math.round(a.x+a.width*.5),y:Math.round(a.y+a.height*.45)},shown);
    };
    const cast=['gpt','deepseek','claude','gemini'];
    let shown=set(cast);
    touch(slots[2],shown);
    check(selectedResident==='claude'&&!picking,'touch selects');
    press('next',shown);
    check(selectedResident==='gemini','shared focus');
    press('pat',shown);frame(150);
    check(livingPlus.current?.kind==='pat'&&livingPlus.current.s===slots[3]&&!picking,'K1 pat');
    const shot=displayFrame.toDataURL('image/jpeg',.95);
    press('next',shown);check(selectedResident==='deepseek','rightmost');
    press('next',shown);check(selectedResident==='gpt','wrap');
    press('prev',shown);check(selectedResident==='deepseek','reverse');
    press('prev',shown);press('prev',shown);press('praise');frame();
    check(livingPlus.current?.s===slots[2]&&livingPlus.current.kind==='praise'&&livingPlus.current.text.includes('间距'),'K2');
    press('feed');frame();
    check(livingPlus.current?.kind==='praise','K3 cooldown');
    frame(3100);
    press('feed');frame();
    check(livingPlus.current?.s===slots[2]&&livingPlus.current.round?.phase==='pick','K3');
    press('cancel');frame();
    check(!livingPlus.current?.round,'K4 cancel');
    press('knock');frame();
    check(reply?.key==='claude'&&reply.message.includes('敲门')&&!picking,'SW');
    for(const st of ['waiting','error','coding','expired','unknown']){
      setResidentState(slots[2],st);
      const f=frame();
      for(const cmd of ['pat','praise','feed','knock']){
        press(cmd,f);
        const ack=st==='coding'&&cmd==='knock';
        check(!affection.is(livingPlus.current)&&!slots[2].directive&&!!responseFor(slots[2],st)===ack&&!picking,st+cmd);
      }
    }
    let solo=set(['deepseek']);
    check(!press('praise',shown),'reject previous room');
    touch(slots[0],solo);press('rps');frame();
    check(livingPlus.current?.kind==='rps'&&livingPlus.current.text.includes('起手式')&&
      !slots[0].directive&&!picking,'DeepSeek RPS, no furniture order');
    press('rps');frame(910);check(livingPlus.current?.round?.player===2,'K3 paper');
    solo=set(['gpt']);let s=slots[0];
    const target=roomTargets(s).find(v=>v.action==='tea');
    panelInput.receive({x:Math.round(target.cx*800/WIDTH),y:Math.round(target.cy*480/HEIGHT)},solo);
    check(s.directive?.action==='tea'&&selectedResident==='gpt'&&!picking,'default highlight then tea');
    solo=set(['gpt']);s=slots[0];touch(s,solo);
    panelInput.receive({x:Math.round(target.cx*800/WIDTH),y:Math.round(target.cy*480/HEIGHT)},solo);
    check(s.directive?.action==='tea'&&!picking,'one selection then tea');
    solo=set(['gpt']);touch(slots[0],solo);touch(slots[0],solo);
    check(picking===slots[0],'old double tap');
    panelInput.receive({x:795,y:476},solo);check(!picking,'blank cancel');
    quotaTrial.click();frame();
    for(const cmd of ['knock','feed','praise','pat']){
      press(cmd);check(slots[0].position.quota&&!responseFor(slots[0],'idle')&&!slots[0].directive,'quota '+cmd);
    }
    return {count,shot};
  });
  if(process.argv[3])fs.writeFileSync(process.argv[3],Buffer.from(data.shot.split(',')[1],'base64'));
  console.log('Panel focus, actions, furniture, priority checks',data.count);
 }finally{await b.close()}
})();
