// Controls live outside the 800 × 480 device canvas.
const lifeBar=document.getElementById('life-bar');
let lifePreview=false,lifeStamp=-Infinity;
function lifeActor(){
 return slots.find(s=>s.id&&!s.position.quota&&rosterKey(s)===selectedResident)||slots.find(s=>s.id&&!s.position.quota)||slots.find(s=>s.id);
}
function stopLife(){
 pendingTrial=null;finishPreviewTrial(activityClock,true);
 const before=lifePreview;lifePreview=false;
 if(realtimeTrial)setRealtimeTrial(false);
 if(before&&previewOnly){
   if(!offlineStudio&&paceControl.value==='test')paceControl.value=before.pace;
   if(before.demo&&demoStart===null)setDemo(true);
   renderControls();
 }
 renderTrialControls();
}
function mountLife(){
 const direct=document.querySelector('#feed-link');
 if(location.protocol==='file:'){
   direct.hidden=false;
   direct.textContent=directFeed?'返回离线版':'连接本机 AI';
   direct.href=location.pathname.split('/').pop()+(directFeed?'':'?live=1');
   document.querySelector('#back').hidden=true;
 }
 const focus=document.querySelector('#cinema');
 function toggle(){
   const on=document.body.classList.toggle('cinema');
   focus.textContent=on?'退出纯画面':'纯画面';
   focus.setAttribute('aria-pressed',String(on));
 }
 focus.onclick=toggle;
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('cinema'))toggle()});
 lifeBar.addEventListener('click',e=>{
   const kind=e.target.closest('button')?.dataset.life;
   if(!kind)return;
   if(kind==='stop'){stopLife();return;}
   if(!roomAllowsTrial(kind))return;
   if(!lifePreview&&(previewOnly||!realtimeTrial))lifePreview={pace:paceControl.value,demo:demoStart!==null};
   if(!previewOnly&&!realtimeTrial)setRealtimeTrial(true);
   if(previewOnly&&!offlineStudio&&paceControl.value!=='test'){
     paceControl.value='test';
   }
   if(demoStart!==null)setDemo(false);

   requestPreviewAction(kind);
 });
 paceControl.addEventListener('change',()=>{
   if(!lifePreview)return;
   if(previewOnly&&!offlineStudio){stopLife();return;}
   lifePreview.pace=paceControl.value;
   if(realtimeTrialPrevious)realtimeTrialPrevious.pace=paceControl.value;
 });
}
function updateLife(now,states){
 if(displayWorker||now-lifeStamp<180)return;lifeStamp=now;
 if(lifePreview&&!pendingTrial&&!previewTrial)stopLife();
 const resident=lifeActor(),plan=roomPlan();
 const set=(id,text)=>{const el=document.getElementById(id);if(el.textContent!==text)el.textContent=text};
 set('life-title',plan?.name||'枫窗装帧阁');
 const active=liveMode&&!realtimeTrial;
 const badge=document.getElementById('life-mode');
 badge.dataset.status=active?(connected?'live':'lost'):'local';
 set('life-mode',realtimeTrial?'本页试演':active?(connected?(replayServer?'模拟回放':'实时状态'):localClients.ready?'本机进程检测':'等待本机状态台'):previewTrial?'动作试演':demoStart!==null?'状态演示':'自由生活');
 for(const b of lifeBar.querySelectorAll('[data-life]')){
   const kind=b.dataset.life;
   if(kind==='stop'){
     b.hidden=!(realtimeTrial||previewTrial||pendingTrial);
     b.textContent=realtimeTrial?'恢复状态':'结束试演';
   }else{
     b.hidden=!resident||!roomAllowsTrial(kind);
     if(kind==='signature'&&resident)b.textContent=routines[resident.id][0];
     b.setAttribute('aria-pressed',String(previewTrial?.kind===kind));
   }
 }
 if(!resident){set('life-detail','选择一位住客开始生活');return;}
 const a=resident.position,i=slots.indexOf(resident);
 const state=states[i];
 const act=localClients.only(resident)?localClients.label(resident):resident.directive?.mode==='pick'?(testHints()?'等你安排 · 点空地取消':'等你安排'):riceVisit(resident)?(a.path.length?'去盛饭':'吃白饭'):a.quota?quotaStatus(resident):state==='idle'?(hobbyLabel(resident,state)||activityText(a,state)||'休息片刻'):modes[state]?.[0];
 set('life-detail',nameOf(resident)+' · '+act);
}
