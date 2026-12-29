// Session state belongs to this page. Rehearsal speed and animation frames
// have no bearing on the deadline. Only completed sessions enter the journal.
const focusMode=(()=>{
  const choices=[15,25,45];
  let state='idle',minutes=25,left=0,deadline=0,timer,reset;
  let strip,toggle,cancelButton,clock,announcement,dialog;
  const remaining=()=>state==='running'?Math.max(0,Math.min(left,deadline-Date.now())):left;
  const pad=n=>String(n).padStart(2,'0');

  function display(){
    const seconds=Math.ceil(left/1000);
    const text=pad(Math.floor(seconds/60))+':'+pad(seconds%60);
    if(clock.textContent===text)return;
    clock.textContent=text;
    strip.style.setProperty('--remaining',left/(minutes*60000));
  }
  function change(next,notice){
    state=next;
    clearInterval(timer);
    clearTimeout(reset);
    if(state==='running')timer=setInterval(tick,500);
    strip.dataset.state=state;
    const idle=state==='idle';
    clock.hidden=cancelButton.hidden=idle;
    const action=idle?'专注陪跑':state==='running'?'暂停专注':'继续专注';
    toggle.title=I18n.t(action);
    toggle.setAttribute('aria-label',toggle.title);
    if(idle){
      toggle.setAttribute('aria-haspopup','dialog');
      toggle.removeAttribute('aria-describedby');
    }else{
      toggle.removeAttribute('aria-haspopup');
      toggle.setAttribute('aria-describedby','focus-time');
    }
    announcement.textContent=I18n.t(notice);
    display();
  }
  function start(value=25){
    if(!strip||state!=='idle'||!choices.includes(value))return false;
    minutes=value;
    left=minutes*60000;
    deadline=Date.now()+left;
    change('running','专注已开始');
    return true;
  }
  function pause(){
    if(state!=='running')return;
    tick();
    if(state==='running')change('paused','专注已暂停');
  }
  function resume(){
    if(state!=='paused')return;
    deadline=Date.now()+left;
    change('running','专注已继续');
  }
  function cancel(){
    if(state==='idle')return;
    tick();
    if(state==='idle')return;
    left=0;
    change('idle','已取消本次专注');
    toggle.focus({preventScroll:true});
  }

  // Use the authored tea route and cup animation. Never inject a task
  // completion, steal a seat, or interrupt a user action to take a break.
  function teaBreak(){
    if(previewTrial||demoStart!==null||picking||slots.some(s=>s.id&&
      (s.state==='waiting'||s.state==='error')))return;
    const target=stationFor('tea');
    if(!target)return;
    const free=slots.filter(s=>s.id&&s.state==='idle'&&!s.directive&&!s.reaction&&
      !s.position.quota&&!s.position.social&&!s.position.courtesy&&!s.position.pendingGoal&&
      s.position.lastState==='idle'&&livingPlus.current?.s!==s&&!targetTaken(s,target));
    const guest=free.find(s=>rosterKey(s)===selectedResident)||free[0];
    if(guest&&setDestination(guest.position,target,'tea'))guest.position.nextAt=0;
  }
  function tick(){
    if(state!=='running')return;
    left=remaining();
    if(left>0){display();return}
    // Disarm before invoking any hook. Visibility, pageshow and the interval
    // can all arrive together when a background tab is restored.
    change('idle','专注完成，休息一下吧');
    strip.dataset.state='tea';
    reset=setTimeout(()=>{strip.dataset.state='idle'},4600);
    dailyJournal.completeFocus(minutes,deadline);
    teaBreak();
  }
  function paintLight(){
    if(state!=='running')return;
    const layout=photoLayout();
    if(!layout?.window)return;
    const [x,y,w,h]=scaleRect(layout.window);
    const progress=1-left/(minutes*60000);
    g.save();
    g.clip(glassClip(layout),'evenodd');
    g.globalCompositeOperation='screen';
    // A warm patch of light moves across the actual glazing, below actors
    // and status labels. No timer pixels are added to the shared photo.
    windowGlow(x+w*progress,y+h*.74,w*.68,h*.9,'#ffd394',.12+.11*progress);
    g.restore();
  }
  function mount(brand,icon){
    if(strip||!brand)return;
    const group=document.createElement('div');
    group.className='focusGroup';
    brand.before(group);
    strip=document.createElement('div');
    strip.id='focus-strip';
    strip.dataset.state='idle';
    strip.innerHTML=`
      <button id="focus-toggle" type="button" title="专注陪跑" aria-label="专注陪跑" aria-haspopup="dialog">
        ${icon('timer')}${icon('pause')}${icon('play')}${icon('cup')}
        <span class="focusLabel">专注</span><span class="teaLabel">歇一歇</span>
        <span id="focus-time" role="timer" hidden></span>
      </button>
      <button type="button" id="focus-cancel" aria-label="取消本次专注" title="取消本次专注" hidden>${icon('close')}</button>
      <span class="focusNotice" role="status"></span>`;
    group.append(brand,strip);
    toggle=strip.querySelector('#focus-toggle');
    cancelButton=strip.querySelector('#focus-cancel');
    clock=strip.querySelector('#focus-time');
    announcement=strip.querySelector('.focusNotice');
    dialog=document.createElement('dialog');
    dialog.id='focus-dialog';
    dialog.setAttribute('aria-labelledby','focus-heading');
    dialog.innerHTML=`
      <form method="dialog">
        <div class="focusHead">${icon('timer',23)}<h2 id="focus-heading">专注陪跑</h2>
          <button type="button" aria-label="关闭专注设置">${icon('close',18)}</button>
        </div>
        <p>住客安静陪伴，等待确认和出错仍会提醒。</p>
        <fieldset><legend>专注时长</legend>
          ${choices.map(n=>`<label><input type="radio" name="minutes" value="${n}" ${n===25?'checked':''}><span>${n} 分钟</span></label>`).join('')}
        </fieldset>
        <button type="submit" id="focus-start">${icon('play',16)}开始专注</button>
      </form>`;
    document.body.append(dialog);
    const form=dialog.querySelector('form');
    form.onsubmit=event=>{
      event.preventDefault();
      if(start(Number(form.elements.minutes.value)))dialog.close();
    };
    form.querySelector('.focusHead button').onclick=()=>dialog.close();
    toggle.onclick=()=>{
      if(state==='running')pause();
      else if(state==='paused')resume();
      else{form.reset();dialog.showModal()}
    };
    cancelButton.onclick=cancel;
    document.addEventListener('visibilitychange',tick);
    window.addEventListener('pagehide',tick,true);
    window.addEventListener('pageshow',tick);
  }
  return {mount,start,pause,resume,cancel,tick,paintLight,
    get state(){return state},get quiet(){return state==='running'},get remainingMs(){return remaining()}};
})();
