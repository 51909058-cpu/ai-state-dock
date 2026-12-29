const trialControls=document.querySelector('#test-actions');
const trialNote=document.querySelector('#test-action-note');
const trialOptions=[
  ['signature','专属日常'],['mail','交换手信'],['voyage','结伴领航'],['musicCircle','即兴合奏'],['stars','拼星图'],['coding','写代码'],['compact','压缩上下文'],['parallel','并行任务'],['rest','坐下休息'],
  ['pcgame','单人电脑游戏'],['coop','电脑联机'],['board','邀请打牌'],['watch','看电视'],
  ['console','主机双打'],['chat','沙发闲聊'],['discuss','讨论代码'],['tea','泡茶喝水'],
  ['rice','吃米饭'],['music','听唱片'],['pet','陪猫'],['story','围坐讲故事'],['stop','结束试演']
];
const groupTrials=new Set(['mail','voyage','musicCircle','stars','coop','board','console','chat','story','discuss']);
let previewTrial=null,pendingTrial=null,previewActionToSend=null;
const observedPreviewActions=new Set();
let realtimeTrial=false,realtimeTrialToggle=null,realtimeTrialPrevious=null,trialSequence=0;
const liveTrialAvailable=()=>!displayWorker&&(offlineStudio&&!baySeatMode||socketsAvailable&&(location.pathname==='/studio'||directFeed));

function setRealtimeTrial(enabled){
  if(enabled===realtimeTrial||!realtimeTrialToggle)return;
  if(enabled){
    deskContext.clear();
    realtimeTrialPrevious={pace:paceControl.value,demo:demoStart!==null,manual:new Map(slots.map(s=>[rosterKey(s),s.state]))};
    setDemo(false);
    realtimeTrial=true;
    if(!lifePreview){
      paceControl.value='test';
      // An already exhausted GPT must be available for this rehearsal.
      // Keep receiving real reports separately. A later new exhaustion
      // still takes priority until the user explicitly simulates recovery.
      if(codexQuota.empty)realtimeTrialPrevious.quotaOverride=false;
    }
    slots.forEach(slot=>setResidentState(slot,'idle'));
  }else{
    pendingTrial=null;previewActionToSend=null;
    finishPreviewTrial(activityClock,true);
    realtimeTrial=false;
    paceControl.value=realtimeTrialPrevious.pace;
    if(liveMode)syncLive();
    else {
      slots.forEach(slot=>setResidentState(slot,realtimeTrialPrevious.manual.get(rosterKey(slot))||'idle'));
      if(realtimeTrialPrevious.demo)setDemo(true);
    }
  }
  syncQuotaResidents();
  dailyJournal.observe();
  demoButton.disabled=liveButton.disabled=enabled;
  realtimeTrialToggle.setAttribute('aria-pressed',String(enabled));
  realtimeTrialToggle.textContent=enabled?'退出测试，恢复状态':'开启本页动作测试';
  setTrialNote(enabled?'本页正在试演；后台仍接收实时状态。':'测试只影响本页画面。');
  renderControls();
}

function mountTrialControls(){
  if(displayWorker||!previewOnly&&!liveTrialAvailable())return;
  if(liveTrialAvailable()){
    const standalone=previewOnly;
    realtimeTrialToggle=document.createElement('button');
    realtimeTrialToggle.hidden=standalone;
    realtimeTrialToggle.type='button';
    realtimeTrialToggle.id='realtime-test-toggle';
    realtimeTrialToggle.textContent='开启本页动作测试';
    realtimeTrialToggle.setAttribute('aria-pressed','false');
    realtimeTrialToggle.addEventListener('click',()=>setRealtimeTrial(!realtimeTrial));
    trialControls.querySelector('h2').after(realtimeTrialToggle);
    if(!standalone){trialNote.textContent='测试只影响本页画面。';trialNote.hidden=false}
  }
  const buttons=trialControls.querySelector('.test-action-grid');
  for(const [kind,label] of trialOptions){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.action=kind;
    button.textContent=label;
    button.addEventListener('click',()=>requestPreviewAction(kind));
    buttons.append(button);
  }
  paceControl.addEventListener('change',renderTrialControls);
}

function roomAllowsTrial(kind){
  const plan=roomPlan(),social=currentSharedLayout()?.social;
  const available=slots.filter(s=>s.id&&!s.position.quota);
  if(!available.length)return kind==='stop';
  if((groupTrials.has(kind)||kind==='watch'&&social)&&available.length<2)return false;
  switch(kind){
    case 'stars':return Boolean(social?.board);
    case 'musicCircle':return Boolean(social?.chat);
    case 'coop':return Boolean(social&&plan.monitors.length>=2);
    case 'mail':case 'voyage':case 'board':case 'chat':return Boolean(social?.[kind]);
    case 'story':return Boolean(social?.chat);
    case 'console':return Boolean(social?.console&&plan.tv);
    case 'watch':return Boolean(plan?.tv);
    case 'discuss':return Boolean(social?.discussion&&available.length===4);
    case 'pcgame':return Boolean(geometry().monitors.some(Boolean));
    case 'music':return Boolean(POINTS.music);
    case 'pet':return Boolean(POINTS.pet&&slots.some(slot=>slot.id==='gemini'));
    case 'rice':return Boolean(POINTS.water&&slots.some(slot=>slot.id==='deepseek'||slot.id==='dsh'));
    default:return true;
  }
}

function renderTrialControls(){
  const liveControls=!previewOnly&&liveTrialAvailable();
  trialControls.hidden=displayWorker||!liveControls&&(!previewOnly||paceControl.value!=='test');
  if(trialControls.hidden)return;
  for(const button of trialControls.querySelectorAll('[data-action]')){
    const {action}=button.dataset;
    button.hidden=!roomAllowsTrial(action);
    button.disabled=(liveControls&&!realtimeTrial)||(action==='stop'&&!previewTrial&&!pendingTrial);
  }
}

function setTrialNote(message){
  trialNote.textContent=message;
  trialNote.hidden=!message;
  renderTrialControls();
}

function trialEnabled(){
  return paceControl.value==='test'||Boolean(lifePreview);
}
function receivePreviewAction(action){
  if(!action||!trialEnabled()||observedPreviewActions.has(action.id))return;
  observedPreviewActions.add(action.id);
  if(observedPreviewActions.size>48)observedPreviewActions.delete(observedPreviewActions.values().next().value);
  pendingTrial=action.kind;
}

function requestPreviewAction(kind){
  if(!previewOnly&&!realtimeTrial)return;
  const action={id:crypto.randomUUID?.()??'local-'+Date.now()+'-'+(++trialSequence),kind};
  if(previewOnly)previewActionToSend=action;
  receivePreviewAction(action);
}

function finishPreviewTrial(t,stopRequested=false){
  if(!previewTrial)return;
  const {members,group,kind}=previewTrial;
  if(group&&gathering===group)finishGathering(slots,t,12);
  if(kind==='discuss'){codingTogether=null;discussionReadyAt=null;}
  for(const slot of members){
    if(!slots.includes(slot))continue;
    slot.position.testingActivity=false;
    if(stopRequested&&WORK.has(kind)&&!slot.position.path.length&&slot.position.node.startsWith('desk'))
      slot.position.nearbyRest=true;
    slot.position.lastState='';
  }
  previewTrial=null;
}

function startPreviewTrial(kind,t,realTime){
  if(!roomAllowsTrial(kind)){setTrialNote('这个房间还没有对应的活动位置。');return;}
  const layout=currentSharedLayout();
  const room=roomPlan();
  const residents=slots.filter(slot=>slot.id&&!slot.position.quota);
  const guests=previewOnly&&lifePreview?residents:residents.filter(slot=>['idle','rest'].includes(slot.state));
  const multiplayer=groupTrials.has(kind)||(kind==='watch'&&layout);
  if(multiplayer&&kind!=='discuss'&&guests.length<2){
    setTrialNote('需要至少两位空闲住客。');
    return;
  }
  if(gathering)finishGathering(slots,t,12);
  if(socialLayout!==layout)
    updateSharedActivities(layout,slots,slots.map(slot=>slot.state),t,'auto',true,Math.random,realTime,false);
  let members,state='idle',group=null;
  if(multiplayer&&kind!=='discuss'){
    if(kind==='coop')startPcGame(layout,guests,slots,t,true);
    else if(kind==='board'||kind==='console')initiateInvitation(layout,guests,slots,t,'auto',true,Math.random,realTime,kind);
    else startQuietGathering(layout,guests,slots,t,'auto',realTime,kind);
    group=gathering;
    if(!group){setTrialNote('现在没有空位，换个动作再试。');return;}
    members=group.members;
    for(const slot of members)slot.position.lastState='idle';
  }else if(kind==='discuss'){
    members=residents;
    state='coding';
    for(const [i,slot] of slots.entries()){
      slot.position.lastState=state;
      setDestination(slot.position,'desk'+i,'work');
    }
  }else{
    const eligible=residents.filter(slot=>{
      if(kind==='pet')return slot.id==='gemini';
      if(kind==='rice')return slot.id==='deepseek'||slot.id==='dsh';
      if(kind==='pcgame')return Boolean(geometry().monitors[slots.indexOf(slot)]);
      return true;
    });
    const slot=eligible.find(item=>rosterKey(item)===selectedResident)||eligible[0];
    if(!slot){setTrialNote('没有可用的工位。');return;}
    const desk='desk'+slots.indexOf(slot), actor=slot.position;
    let node=desk,activity=kind;
    if(kind==='signature'){[node,activity]=routineTarget(slot);}
    else if(WORK.has(kind)){state=kind;activity='work';}
    else if(kind==='rest'||kind==='watch'){
      node=freeSeat(actor,occupiedGoals(slot,slots),true,
        kind==='rest'?room.leisure?.sofa:undefined);
      if(!node){setTrialNote('现在没有空的座位。');return;}
      if(kind==='rest')actor.visit++;
    }else if(kind==='tea'||kind==='rice'){node=stationFor(kind);activity=kind==='rice'?'water':'tea';}
    else if(kind==='pet'||kind==='music')node=stationFor(kind);
    members=[slot];
    actor.lastState=state;
    actor.testingActivity=true;
    setDestination(actor,node,activity);
  }
  previewTrial={kind,room,members,state,group,deadline:realTime+55,holdUntil:null};
  setTrialNote('正在试演 · '+trialOptions.find(([key])=>key===kind)[1]);
}

function updatePreviewTrial(t,realTime){
  if(previewTrial){
    const {kind,group,members,room,deadline}=previewTrial;
    if(picking?.directive?.trial===previewTrial&&!pendingTrial&&trialEnabled()){
      const dt=Math.max(0,realTime-(previewTrial.lastTime??realTime));
      if(previewTrial.holdUntil!=null)previewTrial.holdUntil+=t-previewTrial.lastClock;
      previewTrial.lastClock=t;
      previewTrial.deadline+=dt;previewTrial.lastTime=realTime;
      return;
    }
    previewTrial.lastTime=realTime;previewTrial.lastClock=t;
    const arrived=kind==='discuss'?codingTogether?.started!=null:members.every(slot=>movementArrived(slot.position));
    if(!group&&arrived)previewTrial.holdUntil??=t+completeCycle(kind==='rice'||kind==='signature'&&riceVisit(members[0])?RICE_MEAL_SECONDS:kind==='signature'?6:kind==='discuss'?10:5);
    const finished=group?gathering!==group:previewTrial.holdUntil!==null&&t>=previewTrial.holdUntil;
    if(finished||(!arrived&&realTime>=deadline)||room!==roomPlan()||!members.every(slot=>slots.includes(slot))||!trialEnabled()){
      finishPreviewTrial(t);
      setTrialNote('试演结束。');
    }
  }
  const kind=pendingTrial;
  if(!kind)return;
  pendingTrial=null;
  resetDirections();
  finishPreviewTrial(t,kind==='stop');
  if(kind==='stop'||!trialEnabled()){setTrialNote('试演结束。');return;}
  startPreviewTrial(kind,t,realTime);
}
