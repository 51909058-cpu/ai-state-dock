const displayToggle=document.querySelector('#display-toggle');
const displayStatus=document.querySelector('#display-status');
const displayKeyRow=document.querySelector('#display-key-row');
const displayFrame=document.createElement('canvas');
displayFrame.width=800;displayFrame.height=480;
const displayContext=displayFrame.getContext('2d',{alpha:false});
const displayFrameAreas=new Map();
let displaySession=null, captureBusy=false, lastCapture=-Infinity, displayConflictBlocked=false;
let displayWanted=false,displayStarting=false,displayEpoch=0,nextCapture=-Infinity,nextAttempt=0;
const qualityHints=new Map();
const displayMetrics={render:0,attempted:0,busy:0,reencoded:0,adjusted:0,oversize:0,failed:0,
  stale:0,accepted:0,taps:0,missedTaps:0,frames:[]};
const displayFps=20;
const displayPeriod=1000/displayFps;
const handledDisplayInputs=new Map();
const pendingDisplayInputs=[];
const publishable=()=>previewOnly?displayWorker:liveMode&&connected&&!realtimeTrial&&demoStart===null;
const displayStartLabel=()=>replayServer?'开始本机投送测试':'投送到实体屏';
function forgetDisplay(status,keepWanted=false) {
  const previous=displaySession;
  displayEpoch++;
  displaySession=null;
  displayWanted=keepWanted;
  displayFrameAreas.clear();
  handledDisplayInputs.clear();
  pendingDisplayInputs.length=0;
  displayKeyRow.hidden=true;
  document.querySelector('#display-key').textContent='';
  displayToggle.textContent=keepWanted?'取消重试':displayStartLabel();
  displayToggle.setAttribute('aria-pressed',String(keepWanted));
  displayStatus.textContent=status;
  return previous;
}
async function releaseDisplay(previous,keepalive=false){
  if(!previous)return;
  try{
    await fetch('/studio/display/session',{method:'DELETE',headers:{'X-Dock-Publisher':previous},
      signal:AbortSignal.timeout(2500),keepalive});
  }catch{} // The bounded lease is a final fallback after abrupt navigation.
}
function stopForTrial(){
  if(previewOnly||!displayWanted||(!realtimeTrial&&liveMode&&demoStart===null))return;
  releaseDisplay(forgetDisplay('试演和手动预览不投送。回到实时页后可重新开启。'));
}
function blockDisplay(){
  displayConflictBlocked=true;
  forgetDisplay('另一间工作间正在投送，请先在原窗口停止。');
}
async function beginDisplay(){
  if(displayStarting||displaySession)return;
  if(!publishable()){
    displayStatus.textContent='请先连接实时状态并退出试演。';
    return;
  }
  displayConflictBlocked=false;
  displayStarting=true;displayWanted=true;
  const epoch=++displayEpoch;
  try{
    const reply=await fetch('/studio/display/session',{method:'POST',signal:AbortSignal.timeout(4000)});
    if(reply.status===409){if(epoch===displayEpoch)blockDisplay();return;}
    if(!reply.ok)throw new Error('unable to create display session');
    const {publisher,key}=await reply.json();
    if(epoch!==displayEpoch||!displayWanted||!publishable()){
      await releaseDisplay(publisher);return;
    }
    displayFrameAreas.clear();handledDisplayInputs.clear();
    pendingDisplayInputs.length=0;
    lastCapture=nextCapture=-Infinity;displaySession=publisher;
    if(!replayServer){
      document.querySelector('#display-key').textContent=key;
      displayKeyRow.hidden=false;
    }
    displayToggle.textContent='停止投送';
    displayToggle.setAttribute('aria-pressed','true');
    displayStatus.textContent='正在准备画面…';
  }catch{
    if(epoch===displayEpoch){
      nextAttempt=performance.now()+1500;
      forgetDisplay('等待本机服务，稍后重试…',true);
    }
  }finally{displayStarting=false;}
}

function mirrorFrame(states) {
  // The DOM frame and artwork belong to the PC. Use the native 800×480
  // backing canvas and its unscaled hit map even in cinema mode.
  const ctx=displayContext;
  ctx.drawImage(canvas,0,0);
  const areas=touchHitMap();
  panelInput.mark(ctx,areas);
  const waiting=slots.filter((item,i)=>item.id&&states[i]==='waiting')
    .sort((a,b)=>(a.since||0)-(b.since||0));
  const selected=slots.findIndex(item=>item.id&&rosterKey(item)===selectedResident);
  if(selected<0&&!waiting.length)return areas;
  const slot=selected>=0?slots[selected]:waiting[0];
  const state=selected>=0?states[selected]:'waiting';
  const label=selected>=0?nameOf(slot):'谁在等我 · '+waiting.length+' 位';
  const response=selected>=0?responseFor(slot,state):null;
  const value=response?.message||(selected>=0?residentLine(slot,state):nameOf(slot)+' 等你确认 · '+elapsed(slot.since||Date.now()));
  ctx.save();
  ctx.font='600 18px "Microsoft YaHei UI",sans-serif';
  const width=Math.min(340,Math.max(164,ctx.measureText(value).width+34,ctx.measureText(label).width+34));
  ctx.beginPath();ctx.roundRect(16,15,width,69,11);
  ctx.fillStyle='#242623f2';ctx.strokeStyle=modes[state][1];ctx.fill();ctx.stroke();
  ctx.fillStyle='#fff0d8';ctx.fillText(label,29,42,width-24);
  ctx.font='15px "Microsoft YaHei UI",sans-serif';
  ctx.fillStyle=modes[state][1];ctx.fillText(value,29,66,width-24);
  ctx.restore();
  areas.push({key:rosterKey(slot),x:16,y:15,width,height:69});
  return areas;
}

const rpsTag=new Uint8Array([255,254,0,6,82,80,83,49]);
function gameFrame(blob){
  return new Blob([blob.slice(0,2),rpsTag,blob.slice(2)],{type:'image/jpeg'});
}

function jpegForDisplay(quality) {
  return new Promise(resolve=>displayFrame.toBlob(resolve,'image/jpeg',quality));
}

function handleDisplayInput(input,shown){
  if(!input||!shown)return false;
  const now=performance.now();
  for(const [key,expires] of handledDisplayInputs)if(expires<=now)handledDisplayInputs.delete(key);
  // Current services label each press once across WebSocket and frame replies.
  // Older services lack that ID, so keep their frame-based fallback.
  const key=Number.isSafeInteger(input.event_id)?input.event_id:
    [input.sequence,input.action??'',input.x??'',input.y??''].join('|');
  if(handledDisplayInputs.has(key))return false;
  if(!panelInput.receive(input,shown))return false;
  handledDisplayInputs.set(key,now+7000);
  displayMetrics.taps++;
  nextCapture=-Infinity;
  return true;
}

function queueDisplayInput(input){
  if(!displaySession)return false;
  const shown=displayFrameAreas.get(input?.sequence);
  if(shown)return handleDisplayInput(input,shown);
  // The server can push an input before this page has processed the upload
  // response that records that frame's hit areas. Keep it briefly and replay
  // as soon as the matching snapshot arrives instead of waiting a full tick.
  if(input?.sequence)pendingDisplayInputs.push({input,until:performance.now()+7000});
  return false;
}

async function captureDisplay(now,states) {
  const sourceFrame=++displayMetrics.render;
  if(!displayWanted)return;
  if(!publishable()){
    stopForTrial();
    if(displaySession&&!previewOnly&&!connected){
      releaseDisplay(forgetDisplay('等待状态台重连…',true));
    }
    return;
  }
  const active=displaySession;
  if(!active){
    if(!displayStarting&&!displayConflictBlocked&&performance.now()>=nextAttempt)beginDisplay();
    return;
  }
  if(now+1<nextCapture||now<=lastCapture)return;
  if(captureBusy){displayMetrics.busy++;return;}
  captureBusy=true;displayMetrics.attempted++;
  lastCapture=now;
  // Follow a 20 Hz deadline, not "encode duration + 50 ms". A stall deliberately
  // drops missed deadlines. There is never a queue of old source frames.
  const period=displayPeriod;
  nextCapture=nextCapture+period>now?nextCapture+period:now+period;
  const started=performance.now();
  try {
    const areas=mirrorFrame(states);
    const shownFrame=panelInput.snapshot(areas);
    const scene=apartment+'/'+(apartment==='solo'?soloLayout:'')+'/'+skyControl.value;
    const hint=qualityHints.get(scene);
    let quality=hint&&hint.until>started?hint.quality:.50;
    if(quality<.50)displayMetrics.adjusted++;
    let blob=await jpegForDisplay(quality);
    // Frame-scoped game flag. Both transports preserve this JPEG comment.
    const tag=shownFrame.round?rpsTag:null;
    const reduced=!!blob&&blob.size+(tag?.length||0)>65536;
    if(reduced){
      // One measured retry is cheaper than encoding twice every frame. Keep the
      // successful lower quality for this scene, and start lower for the next
      // frame instead of repeating the same 64 KiB overshoot every time.
      displayMetrics.reencoded++;
      quality=.32;blob=await jpegForDisplay(quality);
      if(blob&&blob.size+(tag?.length||0)>65536){
        quality=.23;blob=await jpegForDisplay(quality);
      }
      if(blob&&blob.size+(tag?.length||0)<=65536)qualityHints.set(scene,{quality,until:started+8000});
    }
    const encoded=performance.now();
    if(displaySession!==active||!publishable()){displayMetrics.stale++;return;}
    if(!blob)throw new Error('JPEG encoder unavailable');
    if(tag)blob=gameFrame(blob);
    if(blob.size>65536){
      displayMetrics.oversize++;displayStatus.textContent='画面超过 64 KiB，已跳过该帧。';return;
    }
    const result=await fetch('/studio/display/frame',{
      method:'POST',headers:{'Content-Type':'image/jpeg','X-Dock-Publisher':active},
      body:blob,signal:AbortSignal.timeout(4000)
    });
    if(displaySession!==active||!publishable()){displayMetrics.stale++;return;}
    if(result.status===409){
      // The service may have restarted. One fresh lease request distinguishes
      // that from an active owner, which permanently stops the retry loop.
      forgetDisplay('正在恢复投送…',true);
      await beginDisplay();return;
    }
    if(!result.ok)throw new Error('frame upload failed');
    const {sequence,touches}=await result.json();
    if(displaySession!==active||!publishable()){displayMetrics.stale++;return;}
    const accepted=performance.now();
    displayMetrics.accepted++;
    displayMetrics.frames.push({sourceFrame,sequence,bytes:blob.size,reduced,quality,scene,started,accepted,
      encodeMs:encoded-started,uploadMs:accepted-encoded});
    if(displayMetrics.frames.length>8192)displayMetrics.frames.splice(0,1024);
    displayFrameAreas.set(sequence,shownFrame);
    while(displayFrameAreas.size>72)displayFrameAreas.delete(displayFrameAreas.keys().next().value);
    let handled=false;
    for(const pending of pendingDisplayInputs.splice(0)) {
      const matching=displayFrameAreas.get(pending.input.sequence);
      if(matching) {
        if(handleDisplayInput(pending.input,matching))handled=true;
      } else if(pending.until>performance.now()) pendingDisplayInputs.push(pending);
    }
    for(const tap of touches) {
      const shown=displayFrameAreas.get(tap.sequence);
      if(shown&&handleDisplayInput(tap,shown))handled=true;
      else if(!shown)displayMetrics.missedTaps++;
    }
    if(handled)queueMicrotask(()=>renderAt(performance.now()));
    const status=replayServer?'回放帧已上传 · 未连接实屏':'画面已上传 · 未确认实屏显示';
    if(displayStatus.textContent!==status)displayStatus.textContent=status;
  }catch{
    displayMetrics.failed++;
    if(displaySession===active)displayStatus.textContent='投送中断，正在重试…';
  }finally{
    captureBusy=false;
  }
}

function mountDisplay() {
  const local=socketsAvailable&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  if(!local)return;
  window.addEventListener('pagehide',()=>{
    if(displayWanted)releaseDisplay(forgetDisplay('投送已结束'),true);
  });
  if(previewOnly)return;
  document.querySelector('#display-tools').hidden=false;
  displayToggle.addEventListener('click',async ()=>{
    displayToggle.disabled=true;
    try {
      if(displayWanted)await releaseDisplay(forgetDisplay('投送已结束'));
      else await beginDisplay();
    }finally{displayToggle.disabled=false;}
  });
  // These handlers run after the existing mode buttons. Delete the lease
  // synchronously on trial entry, before even one test image can be encoded.
  for(const button of [realtimeTrialToggle,liveButton,demoButton])button?.addEventListener('click',stopForTrial);
  window.setInterval(()=>{
    if(displayWanted&&document.hidden)renderAt(performance.now());
  },displayPeriod);
}

// The cast button only exists on the loopback HTTP studio. Offline HTML and the
// EXE's embedded file:// page explain why casting is unavailable here and offer
// the working route instead of leaving the user with a silently hidden button.
function mountDisplayHint() {
  const host=document.querySelector('.underDevice');
  if(!host)return;
  let hint=document.querySelector('#display-mode-hint');
  if(!hint){
    hint=document.createElement('div');
    hint.id='display-mode-hint';hint.className='displayHint';hint.setAttribute('role','note');
    const tools=document.querySelector('#display-tools');
    if(tools&&tools.parentNode===host)host.insertBefore(hint,tools);else host.append(hint);
  }
  const local=socketsAvailable&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const en=I18n.lang==='en';
  const webview=window.chrome?.webview;
  const href='http://127.0.0.1:8765/studio';
  if(local&&!previewOnly){hint.hidden=true;hint.replaceChildren();return;}
  hint.hidden=false;
  if(local&&previewOnly){
    hint.innerHTML='<strong>'+(en?'Preview page':'预览页面')+'</strong><p>'+
      (en?'Casting is disabled on preview and rehearsal pages. Open the live studio to cast.'
        :'预览和预演页面不会投送。请回到实时工作室再投送。')+
      '</p><div class="hintActions"><a class="hintLink" href="'+href+'" target="_blank" rel="noopener">'+
      (en?'Open live studio':'打开实时工作室')+'</a></div>';
    return;
  }
  const title=en?'Casting is only available from the local service page':'当前页面不能直接投送';
  const body=en
    ?'This is the offline / embedded EXE page. Start the local status service, then open the casting page in your browser (http://127.0.0.1:8765/studio), switch to <b>Panel</b> and press <b>Cast to device</b>.'
    :'当前是离线或 EXE 内嵌页面。请先启动本机状态服务，再用浏览器打开投送页（http://127.0.0.1:8765/studio），切到顶部「单片机」后点击「投送到实体屏」。';
  const guide=webview
    ?(en?'With the bundled runtime, “Start local service” opens the browser for you.':'带内置运行时时，可以直接点「启动本机服务」，服务启动后会自动打开浏览器。')
    :(en?'Offline HTML cannot start a process: double-click “启动状态台.cmd” next to the EXE first.':'离线打开的 HTML 不能自行启动进程：请先双击同目录的「启动状态台.cmd」，再打开投送页。');
  hint.innerHTML='<strong>'+title+'</strong><p>'+body+'</p><p class="hintNote">'+guide+'</p><div class="hintActions">'+
    (webview?'<button type="button" id="display-start-service">'+(en?'Start local service':'启动本机服务')+'</button>':'')+
    '<a class="hintLink" href="'+href+'" target="_blank" rel="noopener">'+(en?'Open casting page in browser':'在浏览器打开投送页')+'</a></div>';
  const start=hint.querySelector('#display-start-service');
  if(start)start.addEventListener('click',()=>{
    if(!webview)return;
    start.disabled=true;start.textContent=en?'Starting…':'正在启动…';
    try{webview.postMessage('start-service');}catch{}
    window.setTimeout(()=>{if(start.isConnected){start.disabled=false;start.textContent=en?'Start local service':'启动本机服务';}},5000);
  });
}

function previewSettings() {
  const occupied=slots.filter(slot=>slot.id);
  return {layout:soloLayout,sky:skyControl.value,ids:occupied.map(rosterKey),
    states:occupied.map(slot=>slot.state),demo:demoStart!==null,skins:Object.fromEntries(skinOverrides),tv:tvMode.value,
    pace:paceControl.value,outfits:Object.fromEntries(outfitChoices),
    slotOutfits:Object.fromEntries(occupied.map(s=>[rosterKey(s),outfitCode(s)]))};
}

function loadPreviewSettings(model) {
  if(!model)return;
  const old=previewSettings();
  const sameRoster=JSON.stringify(old.ids)===JSON.stringify(model.ids)
    && JSON.stringify(old.skins)===JSON.stringify(model.skins);
  skyControl.value=model.sky;
  tvMode.value=model.tv||'auto';
  paceControl.value=model.pace||'medium';
  loadOutfits(model.outfits);
  if(model.slotOutfits){
    for(const [key,code] of Object.entries(model.slotOutfits))slotOutfitChoices.set(key,code);
  }
  skinOverrides.clear();
  for(const [source,skin] of Object.entries(model.skins))skinOverrides.set(source,skin);
  if(!sameRoster)applyRoster(model.ids);
  model.states.forEach((state,i)=>setResidentState(slots[i],state));
  if(model.demo!==(demoStart!==null))setDemo(model.demo);
  renderControls();
}

function mountPreviewSync(loadImage) {
  const initial=previewSettings();
  if(!displayWorker)baySend.onclick=async()=>{
    try{await sendBay(null);showBaySwitch(false);}
    catch{displayStatus.textContent='恢复失败，请重试';}
  };
  const endpoint='/studio/preview/settings-v2';
  let confirmed, polling=false;
  const tick=async ()=>{
    if(polling)return;
    polling=true;
    try{
      const model=previewSettings(), next=JSON.stringify(model);
      if(model.pace!=='test')previewActionToSend=null;
      const outgoing=previewActionToSend;
      const send=!displayWorker&&confirmed!==undefined&&(next!==confirmed||outgoing);
      const reply=await fetch(endpoint,send?{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:outgoing?JSON.stringify({...model,action:outgoing}):next,signal:AbortSignal.timeout(2800)
      }:{cache:'no-store',signal:AbortSignal.timeout(2800)});
      if(!reply.ok)return;
      const {preview,displaying,action,bay:override}=await reply.json();
      const bay=enableBayStation&&override;
      if(!displayWorker)showBaySwitch(!!bay);
      if(preview){
        preview.outfits??={};
        preview.slotOutfits??=Object.fromEntries(preview.ids.map(id=>[id,preview.outfits[id]||'']));
      }
      if(send&&outgoing===previewActionToSend)previewActionToSend=null;
      if(!displayWorker) {
        displayStatus.textContent=displaying?(bay?'海湾模拟帧已上传':'后台模拟帧已上传'):'后台模拟投送尚未启动';
        // An edit made while the request was in flight will be sent next tick.
        const changedDuringRequest=JSON.stringify(previewSettings())!==next;
        if(!changedDuringRequest&&!send&&preview)loadPreviewSettings(preview);
        confirmed=preview?JSON.stringify(preview):'';
        paceControl.disabled=false;
      } else {
        if(bay){
          if(!baySeatMode){
            await openBaySeat(loadImage);
            if(previewTrial)finishPreviewTrial(activityClock);
            pendingTrial=null;
            setDemo(false);
            baySeatMode=true;
            displayFrameAreas.clear();
            chooseResident('');
            applyRoster(['deepseek'],true);
          }
          skyControl.value=bay.sky;
          setResidentState(slots[0],bay.state);
          confirmed=undefined;
        }else{
          if(baySeatMode){
            baySeatMode=false;
            displayFrameAreas.clear();
            chooseResident('');
          }
          const incoming=JSON.stringify(preview);
          if(incoming!==confirmed)loadPreviewSettings(preview||initial);
          confirmed=incoming;
        }
        if(!displaySession&&!displayConflictBlocked)await beginDisplay();
      }
      if(!displayWorker||!bay)receivePreviewAction(action);
    }catch{
      if(!displayWorker)displayStatus.textContent='后台投送暂不可用';
    }finally{polling=false;}
  };
  if(!displayWorker){
    displayToggle.hidden=true;
    document.querySelector('#display-tools').hidden=false;
  }
  tick();
  window.setInterval(tick,550);
  if(displayWorker)window.setInterval(()=>renderAt(performance.now()),48);
}
