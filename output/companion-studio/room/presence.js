const waitingList=document.querySelector('#waiting-list');
const waitingEmpty=document.querySelector('#waiting-empty');
const residentDetail=document.querySelector('#resident-detail');
const residentName=document.querySelector('#resident-name');
const residentState=document.querySelector('#resident-state');
const residentSeen=document.querySelector('#resident-seen');
const residentEvents=document.querySelector('#resident-events');
const residentConversation=document.querySelector('#resident-conversation');
const residentResponse=document.querySelector('#resident-response');
const waitingButtons=new Map();
let presenceBySource={}, codexThread=null, selectedResident='', reply=null, hitAreas=[];

function nameOf(slot) {
  return customResidents.get(rosterKey(slot))||CAST[slot.id][0].split(' ')[0];
}

// Status clocks are wall time. Animation clocks are monotonic and can be
// independently paused or accelerated by the rehearsal controls.
const rehearsalShell=!!document.querySelector('#lab,#p4,#care-lab');
const celebrated=new Map();
function phaseEnabled(){
  return livingEnabled&&!rehearsalShell&&!realtimeTrial&&!previewTrial&&demoStart===null;
}
function waitingStage(slot,state=slot.state,now=Date.now()){
  if(state!=='waiting'||slot.position?.quota)return -1;
  if(!phaseEnabled()||slot.state!==state||!slot.since)return 0;
  const age=now-slot.since;
  return age>=600000?2:age>=180000?1:0;
}
function waitLabel(stage){
  return I18n.t(stage===2?'静候确认':stage===1?'方便时请确认一下':'等你确认');
}
function paintStatusMark(ctx,kind,x,y,age,ink){
  ctx.save();ctx.translate(x,y);ctx.lineCap='round';
  if(kind==='nod'){
    const dip=Math.sin(Math.PI*Math.min(1,age/.63));
    ctx.translate(0,3*dip);
    line(ctx,-6,0,-2,4,ink,2);line(ctx,-2,4,5,-4,ink,2);
  }else{
    if(kind==='tea'){
      ctx.strokeStyle=ink;ctx.lineWidth=1.4;
      ctx.beginPath();ctx.arc(4,1.5,3,-1.5,1.5);ctx.stroke();
      rect(ctx,-6,-1,11,7,2.5,ink);ellipse(ctx,-.5,0,4.5,1,'#9c583c');
      line(ctx,-7,7,6,7,ink,1.4);
      ctx.translate(-2,-5);
    }else ctx.rotate(1.15);
    for(const side of [-1,1]){
      const u=side*2+.8*Math.sin(age*1.25+side);
      ctx.beginPath();ctx.moveTo(u,3);ctx.bezierCurveTo(u+3,0,u-2,-1,u,-4);
      ctx.lineWidth=1.3;ctx.strokeStyle=ink;ctx.stroke();
    }
  }
  ctx.restore();
}
function stateStart(message,event){
  return message?.source&&event?.state===message.state&&Number.isSafeInteger(event.ts)&&
    event.ts>0&&event.ts<=message.ts?event.ts:0;
}
function priorWork(events,since){
  // A page opened mid-wait can recover the immediately preceding task.
  // Never search past an expired, unknown or unrelated state.
  const previous=events?.[1];
  return events?.[0]?.state==='waiting'&&events[0].ts===since&&
    (previous?.state==='busy'||previous?.state==='coding')&&
    Number.isSafeInteger(previous.ts)&&previous.ts>0&&previous.ts<since?previous.ts:null;
}
function setResidentState(slot,state,message=null) {
  const source=message?.source;
  const switched=slot.message?.source!==source;
  const changed=slot.state!==state||switched;
  const enteredDone=state==='done'&&slot.state!=='done';
  if(changed||!slot.since){
    const stamp=Number(message?.ts)||Date.now();
    const events=presenceBySource[source]?.events;
    const event=stateStart(message,events?.[0]);
    // A presence snapshot can arrive before its state, or still describe
    // an earlier round that ended between two heartbeats.
    slot.since=event&&(switched||event>=(slot.message?.ts||0))?event:stamp;
    if(switched||!['waiting','done','busy','coding','compact','parallel'].includes(state))slot.workSince=null;
    if(state==='busy'||state==='coding'||message?.state==='busy'){
      if(switched||!WORK.has(slot.state)||!slot.workSince)slot.workSince=slot.since;
    }
    if(state==='waiting'&&event)slot.workSince??=priorWork(events,slot.since);
    slot.finishKind=null;
    if(state==='done'&&phaseEnabled()){
      const repeated=source&&(celebrated.get(source)>=slot.since||Date.now()-slot.since>=DONE_DISPLAY_MS);
      const longTask=slot.workSince&&slot.since-slot.workSince>=600000;
      slot.finishKind=repeated?'past':longTask?'tea':'nod';
      if(source&&!repeated)celebrated.set(source,slot.since);
    }
    if(state==='done')slot.workSince=null;
    if(changed){
      if(state==='waiting'&&slot.state!=='waiting'&&slot.id&&!slot.position.quota&&
         !realtimeTrial&&!previewTrial&&demoStart===null&&!replayServer)
        ambientAudio.waiting(slot.since);
      if(slot.state==='waiting'||slot.state==='done')slot.upperBody=null;
      slot.visualState=null;
      livingPlus.cancelCare(slot);
      if(switched||state==='unknown'||state==='expired')deskContext.forget(slot);
    }
  }
  slot.state=state;
  slot.message=message;
  if(changed)dailyJournal.state(slot,enteredDone);
}

function elapsed(timestamp,now=Date.now()) {
  const seconds=Math.max(0,Math.floor((now-timestamp)/1000));
  if(window.I18n?.lang==='en'){
    if(seconds<10)return 'just now';
    if(seconds<60)return seconds+'s';
    const minutes=Math.floor(seconds/60);
    if(minutes<60)return minutes+'m';
    return Math.floor(minutes/60)+'h '+minutes%60+'m';
  }
  if(seconds<10)return '刚刚';
  if(seconds<60)return seconds+' 秒';
  const minutes=Math.floor(seconds/60);
  if(minutes<60)return minutes+' 分钟';
  return Math.floor(minutes/60)+' 小时 '+minutes%60+' 分钟';
}

function chooseResident(key,interact=false) {
  const slot=slots.find(item=>item.id&&rosterKey(item)===key);
  tapResident(slot,interact);
  refreshPresence();
}

function responseFor(slot,state,now=performance.now()) {
  if(slot?.position.quota)return null;
  return reply?.key===rosterKey(slot)&&reply.state===state&&now<reply.until?{...reply,message:customLine(slot,reply.message,reply)}:null;
}

function residentArea(x,y,areas=hitAreas) {
  return [...areas].reverse().find(area=>x>=area.x&&x<=area.x+area.width
    &&y>=area.y&&y<=area.y+area.height);
}
function residentAt(x,y,areas=hitAreas) {
  return residentArea(x,y,areas)?.key||'';
}

function touchRoom(x,y,areas=hitAreas) {
  directTap(x,y,areas);
}

function residentLine(slot,state=slot.state) {
  if(slot.position.quota)return quotaStatus(slot);
  if(localClients.only(slot))return localClients.label(slot);
  const mode=modes[state]||modes.unknown;
  const status=mode[0];
  const since=slot.since;
  if(state==='unknown')return status;
  if(state==='waiting')return waitLabel(waitingStage(slot,state))+' · '+elapsed(since||Date.now());
  return since?status+' · '+elapsed(since):status;
}

function refreshPresence(states=slots.map(slot=>slot.state)) {
  const now=Date.now();
  const waiting=slots.filter((slot,i)=>slot.id&&!slot.position.quota&&states[i]==='waiting')
    .sort((a,b)=>(a.since||now)-(b.since||now));
  const order=new Set(waiting.map(rosterKey));
  for(const [key,button] of waitingButtons) {
    if(order.has(key))continue;
    button.parentElement.remove();
    waitingButtons.delete(key);
  }
  waiting.forEach((slot,i)=>{
    const key=rosterKey(slot);
    let button=waitingButtons.get(key);
    if(!button) {
      button=document.createElement('button');
      button.type='button';
      button.append(document.createElement('span'),document.createElement('span'));
      button.addEventListener('click',()=>chooseResident(key));
      const item=document.createElement('li');item.append(button);
      waitingList.append(item);
      waitingButtons.set(key,button);
    }
    if(waitingList.children[i]!==button.parentElement)waitingList.insertBefore(button.parentElement,waitingList.children[i]||null);
    button.children[0].textContent=nameOf(slot);
    button.children[1].textContent=elapsed(slot.since||now,now);
    button.setAttribute('aria-label',nameOf(slot)+' · '+waitLabel(waitingStage(slot,'waiting',now))+' · '+button.children[1].textContent);
    button.setAttribute('aria-pressed',String(selectedResident===key));
  });
  waitingEmpty.hidden=waiting.length>0;
  const emptyText=liveMode&&!connected?'正在等状态台连接…':'现在没人等你确认。';
  if(waitingEmpty.textContent!==emptyText)waitingEmpty.textContent=emptyText;

  const i=slots.findIndex(slot=>slot.id&&rosterKey(slot)===selectedResident);
  residentDetail.hidden=i<0;
  affection.card(slots[i]);
  residentLife.card(slots[i]);
  const portraitPanel=document.querySelector('#gpt-portrait-panel');
  portraitPanel.hidden=i<0;
  if(i>=0){
    const portrait=document.querySelector('#resident-portrait');
    const source=residentPortrait(slots[i])?.src;
    if(portrait.getAttribute('src')!==source)portrait.src=source;
  }
  if(i<0)return;
  const slot=slots[i], state=states[i];
  const native=liveMode&&!realtimeTrial&&slot.nativeId;
  residentName.textContent=native?localClients.display(native):nameOf(slot);
  const active=livingPlus.current;
  const response=responseFor(slot,state)||(affection.is(active)&&active.s===slot&&livingPlus.line(slot)?{message:active.text}:null);
  residentResponse.hidden=!response;
  if(response&&residentResponse.textContent!==response.message)residentResponse.textContent=response.message;
  const source=slot.message?.source;
  const presence=presenceBySource[source];
  const seen=presence?.seen_at??(slot.message&&!['unknown','expired'].includes(state)?slot.message.ts:null);
  residentState.textContent=residentLine(slot,state);
  residentSeen.textContent=localClients.only(slot)?'已检测到应用，暂时无法判断具体任务。收到状态后自动切换。':liveMode
    ?seen?'上次收到状态 '+elapsed(seen,now):'还没有收到这位住客的实时状态'
    :'再次点按住客可以互动';
  residentConversation.hidden=!(liveMode&&source==='codex'&&codexThread);
  if(!residentConversation.hidden)residentConversation.href='codex://threads/'+codexThread;
  const events=presence?.events?.slice(0,4)||[];
  const eventsText=events.map(event=>
    new Date(event.ts).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})+
    ' · '+(modes[event.state]?.[0]||(event.state==='busy'?'忙碌':'未知')));
  if(residentEvents.textContent!==eventsText.join('')){
    residentEvents.replaceChildren(...eventsText.map(text=>{
      const item=document.createElement('li');item.textContent=text;return item;
    }));
  }
}

function updatePresenceInfo(message) {
  presenceBySource=message;
  for(const slot of slots){
    if(!slot.message)continue;
    const events=message[slot.message.source]?.events;
    const start=stateStart(slot.message,events?.[0]);
    if(!start)continue;
    if(slot.workSince&&['busy','coding'].includes(slot.message.state))slot.workSince=Math.min(slot.workSince,start);
    if(slot.state==='waiting')slot.workSince??=priorWork(events,start);
    slot.since=start;
  }
}

function touchHitMap() {
  const xRatio=canvas.width/WIDTH,yRatio=canvas.height/HEIGHT;
  return hitAreas.map(({jumpTs,...area})=>({...area,x:area.x*xRatio,y:area.y*yRatio,
    width:area.width*xRatio,height:area.height*yRatio}));
}

function mountPresence() {
  waitingWindow.mount();
  document.addEventListener('keydown',commandKeys,true);
  document.querySelector('#gpt-portrait-button').addEventListener('click',()=>{
    chooseResident(selectedResident,true);
  });
  const webview=window.chrome?.webview;
  if(webview) {
    residentConversation.addEventListener('click',event=>{
      event.preventDefault();
      webview.postMessage(residentConversation.href);
    });
    webview.addEventListener('message',event=>{
      if(event.data==='codex-link-unavailable')residentConversation.textContent='系统未注册 Codex 会话链接';
    });
  }
  // Only local, stationary taps can control audio. Mirrored panel events
  // and scripted scene taps still use the original room interactions.
  let press;
  canvas.addEventListener('pointerdown',e=>{
    if(e.isTrusted&&e.isPrimary&&e.button===0)
      press={id:e.pointerId,x:e.clientX,y:e.clientY,jump:waitingWindow.press(e)};
  });
  canvas.addEventListener('pointercancel',()=>{press=null});
  canvas.addEventListener('pointerup',event=>{
    if(event.button!==0)return;
    const bounds=canvas.getBoundingClientRect();
    const localTap=event.isTrusted&&event.isPrimary&&press?.id===event.pointerId&&
      Math.hypot(event.clientX-press.x,event.clientY-press.y)<=10&&document.body.classList.contains('manjing')?event:null;
    const jump=press?.jump;
    press=null;
    if(jump){waitingWindow.release(jump,localTap);return}
    directTap((event.clientX-bounds.left)*WIDTH/bounds.width,(event.clientY-bounds.top)*HEIGHT/bounds.height,hitAreas,localTap);
  });
  canvas.addEventListener('pointermove',event=>{
    waitingWindow.hover(event);
    const bounds=canvas.getBoundingClientRect();
    const x=(event.clientX-bounds.left)*WIDTH/bounds.width,y=(event.clientY-bounds.top)*HEIGHT/bounds.height;
    canvas.style.cursor=picking?'crosshair':residentAt(x,y)||!directingResident()&&roomSoundAt(x,y)?'pointer':'';
  });
  if(socketsAvailable&&!previewOnly&&!directFeed)fetch('/studio/conversation').then(r=>r.ok?r.json():{}).then(data=>{
    if(/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(data.codex_thread||'')){
      codexThread=data.codex_thread;
      refreshPresence();
    }
  }).catch(()=>{});
}
