// The Windows hosts install the one-use gesture check before any page script.
// Keep this path separate from resident interactions, P4 and conversation links.
const waitingWindow=(()=>{
  let bridge,pending,note,hideTimer,requestTimer;
  const notices={
    missing:'暂时没找到对应的 Codex 窗口',
    stale:'之前的窗口已关闭，请重新点按气泡',
    denied:'暂时无法切换到 Codex，请手动切换',
    unavailable:'暂时无法核实这次等待，请稍后再试',
    choose:'请选择要返回的 Codex 窗口'
  };
  function stamp(slot){
    if(!bridge||!liveMode||!connected||replayServer||previewOnly||displayWorker||rehearsalShell||
       realtimeTrial||previewTrial||demoStart!==null||picking||!slot?.id||slot.position.quota||
       socket?.readyState!==WebSocket.OPEN||performance.now()-lastSeen>26000)return 0;
    const m=slot.message;
    return slot.state==='waiting'&&m?.state==='waiting'&&m.source==='codex'&&
      Number.isSafeInteger(m.ts)&&m.ts>0&&messages.get('codex')===m&&liveSources().get(slot)==='codex'?m.ts:0;
  }
  function current(){
    return pending&&pending.slot.message===pending.message&&pending.socket===socket&&
      slots.includes(pending.slot)&&!document.hidden?stamp(pending.slot):0;
  }
  function finish(status){
    if(status!=='choose'){
      clearTimeout(requestTimer);
      pending=null;
    }
    clearTimeout(hideTimer);
    note.textContent=I18n.t(notices[status]||'');
    note.hidden=!note.textContent;
    if(!note.hidden)hideTimer=setTimeout(()=>{note.hidden=true},3200);
  }
  function mount(){
    if(window!==window.top||typeof window.__qgTakeTap!=='function'||!window.chrome?.webview||
       previewOnly||displayWorker||rehearsalShell||location.hash||
       !(location.href==='http://127.0.0.1:8765/studio'||directFeed&&location.search==='?live=1'))return;
    bridge=window.chrome.webview;
    note=document.createElement('div');
    note.id='waiting-window-note';note.hidden=true;note.setAttribute('role','status');
    document.body.append(note);
    Object.defineProperty(window,'__qgPendingJump',{value:current});
    bridge.addEventListener('message',({data})=>{
      if(data?.type!=='waiting-window-result'||!pending||data.ts!==pending.message.ts)return;
      const status=current()?data.status:'cancelled';
      if(status==='ok'||status==='cancelled'||Object.hasOwn(notices,status))finish(status);
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&pending)finish('cancelled')});
  }
  function at(e){
    if(!bridge||picking)return null;
    const b=canvas.getBoundingClientRect();
    const area=residentArea((e.clientX-b.left)*WIDTH/b.width,(e.clientY-b.top)*HEIGHT/b.height);
    if(!area?.jumpTs)return null;
    const slot=slots.find(s=>s.id&&rosterKey(s)===area.key);
    return stamp(slot)===area.jumpTs?slot:null;
  }
  function press(event){
    const slot=at(event);
    return slot?{slot,message:slot.message,socket}:null;
  }
  function release(start,event){
    if(!start||!event?.isTrusted||event.target!==canvas||start.slot!==at(event)||
       start.socket!==socket||start.message!==start.slot.message||pending)return;
    pending=start;
    requestTimer=setTimeout(()=>finish('unavailable'),18000);
    try{bridge.postMessage('waiting-window:codex:'+start.message.ts)}
    catch{finish('unavailable')}
  }
  function refresh(){
    if(!bridge)return;
    if(pending&&!current())finish('cancelled');
    const visible=hitAreas.some(a=>a.jumpTs);
    if(visible!==canvas.hasAttribute('aria-description')){
      if(visible)canvas.setAttribute('aria-description',I18n.t('返回 Codex 窗口，按住 Shift 点击可重新选择'));
      else{canvas.removeAttribute('aria-description');canvas.removeAttribute('title')}
    }
  }
  function hover(event){
    if(!bridge)return;
    if(at(event))canvas.title=I18n.t('返回 Codex 窗口，按住 Shift 点击可重新选择');
    else canvas.removeAttribute('title');
  }
  return {mount,stamp,press,release,refresh,hover};
})();
