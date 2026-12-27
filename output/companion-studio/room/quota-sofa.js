// Exhaustion is distinct from an expired connection, a failed request or
// a pending approval. Store only the timestamp and window durations. Never
// persist balances, percentages, account details, prompts or access tokens.
const quotaKey='companion-studio.codex-quota.v1';
const quotaTrial=document.querySelector('#quota-trial');
const quotaNote=document.querySelector('#quota-note');
let quotaDemo=false,quotaSeen=false,quotaTimer=0,quotaProbe=0;
let codexQuota={at:0,empty:false,required:[]};
function restoreQuota(){
  if(previewOnly)return;
  try{
    const x=JSON.parse(localStorage.getItem(quotaKey));
    if(x&&Number.isSafeInteger(x.at)&&x.at>0&&x.at<=Date.now()+300000&&typeof x.empty==='boolean'&&
      Array.isArray(x.required)&&x.required.length&&x.required.every(v=>Number.isInteger(v)&&v>0&&v<=525600))
      codexQuota={at:x.at,empty:x.empty,required:x.required.slice()};
  }catch{}
}
function updateCodexQuota(raw,now=Date.now()){
  if(previewOnly||!raw||!Array.isArray(raw.windows)||!raw.windows.length)return false;
  const stamp=raw.observed_at;
  const at=typeof stamp==='number'?(stamp<1e11?Math.round(stamp*1000):stamp):
    typeof stamp==='string'&&/^\d{4}-\d\d-\d\dT/.test(stamp)?Date.parse(stamp):NaN;
  if(!Number.isSafeInteger(at)||at<=0||at<codexQuota.at||at>now+300000)return false;
  const reports=new Map();
  let missing=false,zero=false;
  for(const w of raw.windows){
    if(!w||!Number.isInteger(w.minutes)||w.minutes<=0||w.minutes>525600||reports.has(w.minutes))return false;
    const reset=w.resets_at;
    const valid=Number.isFinite(w.remaining)&&w.remaining>=0&&w.remaining<=100&&
      (reset==null||(Number.isSafeInteger(reset)&&reset*1000>now));
    reports.set(w.minutes,valid?w.remaining:null);
    if(!valid)missing=true;
    else if(w.remaining===0)zero=true;
  }
  if(!zero&&missing)return false;
  if(at===codexQuota.at&&(!zero||codexQuota.empty)){quotaSeen=true;return false;}
  // A partial update cannot make an exhausted weekly window disappear.
  const mustSee=new Set([...codexQuota.required,...reports.keys()]);
  if(!zero&&codexQuota.empty&&[...mustSee].some(m=>!(reports.get(m)>0)))return false;
  quotaSeen=true;
  codexQuota={at,empty:zero,required:[...mustSee]};
  try{localStorage.setItem(quotaKey,JSON.stringify(codexQuota))}catch{}
  return true;
}
function mountQuota(){
  restoreQuota();
  // In the Windows companion, only the local host can post the sanitized
  // quota projection. A file opened directly never tries to fetch /usage.
  if(!previewOnly&&directFeed&&window.chrome?.webview){
    window.chrome.webview.addEventListener('message',e=>{
      if(e.data?.type==='codex-limits')updateCodexQuota(e.data.codex);
    });
  }
  if(!previewOnly&&!directFeed&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&
     location.pathname==='/studio'){
    async function poll(){
      const request=++quotaProbe;
      try{
        const response=await fetch('/usage',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000)});
        if(response.ok){
          const data=await response.json();
          if(request===quotaProbe)updateCodexQuota(data.codex);
        }
      }catch{}
      if(request===quotaProbe)quotaTimer=setTimeout(poll,5000);
    }
    poll();
    window.addEventListener('pagehide',()=>{quotaProbe++;clearTimeout(quotaTimer)});
    window.addEventListener('pageshow',e=>{if(e.persisted)poll()});
  }
  quotaTrial.addEventListener('click',()=>{
    if(!slots.some(s=>s.id==='gpt'))return;
    if(previewOnly){
      if(previewTrial||pendingTrial||lifePreview)stopLife();
      if(demoStart!==null)setDemo(false);
      quotaDemo=!quotaDemo;
    }else if(realtimeTrial&&!lifePreview){
      // stopLife() would leave the live test and reinstate the real lock.
      pendingTrial=null;
      finishPreviewTrial(activityClock,true);
      realtimeTrialPrevious.quotaOverride=!slots.some(s=>s.id==='gpt'&&s.position.quota);
    }else return;
    syncQuotaResidents();
  });
}
function quotaStatus(slot){
  return slot.position.path.length||slot.position.sit<.999?'额度用完，去沙发':'额度用完，等恢复';
}
function quotaSeated(a){
  return a.quota&&a.activity==='quota'&&a.sit>=.999&&a.node===a.goal&&!a.path.length&&
    !a.pendingGoal&&!a.courtesy&&roomPlan().anchors.quotaSofa?.includes(a.node);
}
function syncQuotaResidents(){
  const testing=realtimeTrial&&!lifePreview;
  const override=testing?realtimeTrialPrevious.quotaOverride:undefined;
  const simulated=previewOnly||override!==undefined;
  const blocked=previewOnly?quotaDemo:(override??codexQuota.empty);
  const mapped=blocked&&!simulated?liveSources():null;
  let changed=false;
  for(const s of slots){
    const a=s.position;
    const source=mapped?.get(s);
    const locked=Boolean(s.id==='gpt'&&blocked&&(simulated||/^(codex|codex-cli|gpt|gpt-desktop|chatgpt)$/i.test(source||'')||
      (a.quota&&!source&&rosterKey(s)==='gpt')));
    if(Boolean(a.quota)===locked)continue;
    if(locked){
      if(previewTrial?.members.includes(s))finishPreviewTrial(activityClock,true);
      if(gathering?.members.includes(s))finishGathering(slots,activityClock,8);
      if(codingTogether?.members.includes(s)){
        for(const other of codingTogether.members)if(other!==s)other.position.lastState='';
        codingTogether=null;discussionReadyAt=null;
      }
      if(reply?.key===rosterKey(s))reply=null;
      s.seatProp=null;s.anchorMemory=null;s.microDetail=null;s.performance=null;
    }
    Object.assign(a,{quota:locked,lastState:'',pendingGoal:null,courtesy:null,routeIssue:null,
      social:false,socialLine:'',cardReach:0,testingActivity:false,actionLead:0,nextAt:0});
    if(!locked&&a.sit>.001&&a.activity==='quota')a.riseFromQuota=a.node;
    changed=true;
  }
  if(changed){lifeStamp=-Infinity;renderControls();refreshPresence();}
  const has=slots.some(s=>s.id==='gpt'),asleep=slots.find(s=>s.position.quota);
  quotaTrial.hidden=(!previewOnly&&!testing)||!has||baySeatMode;
  const caption=asleep?'模拟额度恢复':'试试额度用完';
  if(quotaTrial.textContent!==caption)quotaTrial.textContent=caption;
  if(quotaTrial.getAttribute('aria-pressed')!==String(!!asleep))quotaTrial.setAttribute('aria-pressed',String(!!asleep));
  const note=asleep?(simulated?'模拟 · ':'')+'GPT '+quotaStatus(asleep):
    !has||previewOnly?'':testing&&override===false?'仅本页测试 · GPT 模拟额度可用':quotaSeen?'已读取 Codex 额度':directFeed&&!window.chrome?.webview?'额度联动请打开「栖光实时陪伴.exe」':'等待 Codex 额度';
  if(quotaNote.textContent!==note)quotaNote.textContent=note;
  quotaNote.hidden=!note;
}
function seekQuotaSofa(slot,actors){
  const a=slot.position,seats=roomPlan().anchors.quotaSofa;
  if(!seats)return;
  const used=occupiedGoals(slot,actors);
  const available=seats.filter(n=>!used.has(n));
  const best=available.map(n=>[n,a.node===n&&equalPoint([a.x,a.y],navAt(n))?-1:
    floorRouteFrom(a,n,{onlyGraph:true})?.length??Infinity]).sort((a,b)=>a[1]-b[1])[0];
  if(best){
    setDestination(a,best[0],'quota');
  }else{
    // Wait for a shared seat reservation to clear, without displacing anyone.
    a.path=[];a.goal=null;a.activity='pause';a.quotaRetry=.25;
  }
}
function quotaSeatView(a,seat){
  if(apartment==='quad'||!seat||!roomPlan().anchors.quotaSofa?.includes(a.node))return seat;
  if(!(a.quota&&a.activity==='quota'&&a.node===a.goal)&&a.riseFromQuota!==a.node)return seat;
  return ['front',seat[1],seat[2],.758];
}

// Draw only facial features, in the original 400-square seated master.
// Hair, horns, dress, wings, tail and shoes all retain their normal pixels.
function drawSpentEyes(g,x,y,w,h){
  g.save();g.translate(x,y);g.scale(w/400,h/400);
  const face=g.createLinearGradient(0,158,0,192);
  face.addColorStop(0,'#f1c9c2');face.addColorStop(.58,'#ffdfd1');face.addColorStop(1,'#ffe8d8');
  for(const [cx,cy,side]of [[160,174,-1],[220,171,1]]){
    g.save();g.translate(cx,cy);g.rotate(side*.047);
    g.beginPath();g.moveTo(-17,-8);g.quadraticCurveTo(-4,-16,14,-9);
    g.lineTo(17,-1);g.quadraticCurveTo(17,11,8,14);g.lineTo(-5,15);
    g.quadraticCurveTo(-16,11,-17,-8);g.fillStyle=face;g.fill();
    const blush=g.createRadialGradient(0,11,0,0,11,15);
    blush.addColorStop(0,'#ed9a929c');blush.addColorStop(1,'#f0939700');
    g.fillStyle=blush;g.fillRect(-16,0,32,17);
    g.beginPath();g.moveTo(-15,-3);g.bezierCurveTo(-16,-10,12,-10,15,-5);
    g.bezierCurveTo(17,5,11,9,-1,8.2);g.bezierCurveTo(-12,8,-16,5,-15,-3);
    g.fillStyle='#fffefa';g.fill();g.strokeStyle='#795352';g.lineWidth=2.4;g.stroke();
    g.lineCap='round';g.beginPath();g.moveTo(-15,-4);g.quadraticCurveTo(-9,-10,14,-6);
    g.strokeStyle='#462933';g.lineWidth=3.6;g.stroke();
    line(g,side*14,-5,side*18,-6,'#472c35',2.5);g.restore();
  }
  g.save();g.translate(191,193);g.rotate(-.045);
  g.beginPath();g.moveTo(-11,1);g.bezierCurveTo(-13,-5,-8,-4,0,-4);
  g.bezierCurveTo(10,-6,14,-5,11,2);g.quadraticCurveTo(4,6,-9,4);g.closePath();
  g.fillStyle='#b75c67';g.fill();g.strokeStyle='#764553';g.lineWidth=1.45;g.stroke();
  ellipse(g,1,2,8,2.1,'#f49ca6');
  for(const [i,dx] of [-7,8].entries()){
    const length=i?10:13;
    g.beginPath();g.moveTo(dx-2.6,2);g.quadraticCurveTo(dx-1,6,dx-1.8,length);
    g.quadraticCurveTo(dx,length+3,dx+1.6,length);
    g.lineTo(dx+2,5);g.quadraticCurveTo(dx+4,1,dx-2.6,2);
    g.fillStyle='#aaf4fa';g.fill();g.strokeStyle='#669eaf';g.lineWidth=.9;g.stroke();
    line(g,dx-.6,4,dx-.8,length-1,'#faffff',.88);
  }
  g.restore();g.restore();
}

// Cache the soft contact shadow with its alpha. A freshly composited
// gradient may dither differently when a canvas switches render backends.
function paintQuotaShade(x,y,radius){
  if(!paintQuotaShade.art){
    const layer=styleMakeCanvas(256,32),d=layer.getContext('2d');
    d.translate(128,16);d.scale(128,16);
    const shade=d.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'#27152a9c');shade.addColorStop(.62,'#35151b60');shade.addColorStop(1,'#2c152500');
    d.globalAlpha=.8;d.fillStyle=shade;d.fillRect(-1,-1,2,2);
    paintQuotaShade.art=layer;
  }
  g.drawImage(paintQuotaShade.art,x-radius,y-5,2*radius,10);
}
