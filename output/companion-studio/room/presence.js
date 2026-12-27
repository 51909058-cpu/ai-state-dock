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

function setResidentState(slot,state,message=null) {
  if(slot.state!==state||slot.message?.source!==message?.source||!slot.since) {
    slot.since=Number(message?.ts)||Date.now();
  }
  if(slot.state!==state||slot.message?.source!==message?.source)livingPlus.cancelCare(slot);
  slot.state=state;
  slot.message=message;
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

function residentAt(x,y,areas=hitAreas) {
  return [...areas].reverse().find(area=>x>=area.x&&x<=area.x+area.width
    &&y>=area.y&&y<=area.y+area.height)?.key||'';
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
  if(state==='waiting')return I18n.t('等你确认')+' · '+elapsed(since||Date.now());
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
    button.setAttribute('aria-pressed',String(selectedResident===key));
  });
  waitingEmpty.hidden=waiting.length>0;
  const emptyText=liveMode&&!connected?'正在等状态台连接…':'现在没人等你确认。';
  if(waitingEmpty.textContent!==emptyText)waitingEmpty.textContent=emptyText;

  const i=slots.findIndex(slot=>slot.id&&rosterKey(slot)===selectedResident);
  residentDetail.hidden=i<0;
  affection.card(slots[i]);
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
    const event=message[slot.message.source]?.events?.[0];
    if(event?.state===slot.message.state&&event.ts<=slot.message.ts)
      slot.since=event.ts;
  }
}

function touchHitMap() {
  const xRatio=canvas.width/WIDTH,yRatio=canvas.height/HEIGHT;
  return hitAreas.map(area=>({...area,x:area.x*xRatio,y:area.y*yRatio,
    width:area.width*xRatio,height:area.height*yRatio}));
}

function mountPresence() {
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
  canvas.addEventListener('pointerup',event=>{
    if(event.button!==0)return;
    const bounds=canvas.getBoundingClientRect();
    touchRoom((event.clientX-bounds.left)*WIDTH/bounds.width,(event.clientY-bounds.top)*HEIGHT/bounds.height);
  });
  canvas.addEventListener('pointermove',event=>{
    const bounds=canvas.getBoundingClientRect();
    canvas.style.cursor=picking?'crosshair':residentAt((event.clientX-bounds.left)*WIDTH/bounds.width,
      (event.clientY-bounds.top)*HEIGHT/bounds.height)?'pointer':'';
  });
  if(socketsAvailable&&!previewOnly&&!directFeed)fetch('/studio/conversation').then(r=>r.ok?r.json():{}).then(data=>{
    if(/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(data.codex_thread||'')){
      codexThread=data.codex_thread;
      refreshPresence();
    }
  }).catch(()=>{});
}
