// Per-room, per-local-day aggregates. Only numbers and built-in character
// IDs can enter a row. No source key, account, message, image or event log.
const dailyJournal=(()=>{
  const key='qiguang.journal.v1';
  const counts=['rounds','pat','praise','orders','win','loss','draw','photos'];
  const durations=['busy','waiting','done'];
  // Keep focus totals out of the opt-in photo summary.
  const fields=[...durations,...counts,'run','best','full','rain','cranes','focusSessions','focusMinutes'];
  const books={};
  const pad=n=>String(n).padStart(2,'0');
  const dayKey=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  const midnight=(date,offset)=>new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset);
  const known=id=>typeof id==='string'&&(id==='dsh'||Object.hasOwn(CAST,id));
  const cast=()=>slots.filter(s=>s.id).map(deskPersona).filter(known);
  const stamp=()=>Date.now();
  let mounted=false,memoryOnly=true,paused=false,day='',cursor,previous,stored='';
  function row(input){
    const data={};
    for(const k of fields){
      const n=input?.[k];
      data[k]=Number.isSafeInteger(n)&&n>=0?n:0;
    }
    data.ids=Array.isArray(input?.ids)?[...new Set(input.ids.filter(known))]:[];
    return data;
  }
  function restore(date){
    if(memoryOnly||previewOnly)return;
    try{
      const raw=localStorage.getItem(key);
      const saved=JSON.parse(raw);
      for(let i=13;i>=0;i--){
        const name=dayKey(midnight(date,-i));
        if(saved?.[name])books[name]=row(saved[name]);
      }
      stored=raw;
    }catch{} // A damaged or inaccessible store never disables interactions.
  }
  function save(){
    if(!mounted||memoryOnly||previewOnly)return;
    const text=JSON.stringify(books);
    if(text===stored)return;
    try{localStorage.setItem(key,text);stored=text}catch{memoryOnly=true}
  }
  function attend(data,ids){
    for(const id of ids)if(!data.ids.includes(id))data.ids.push(id);
    if(ids.length===4)data.full=1;
  }
  function sample(){
    const active={ids:cast(),busy:0,waiting:0,done:0};
    for(const s of slots){
      if(!s.id)continue;
      if(WORK.has(s.state))active.busy++;
      else if(s.state==='waiting'||s.state==='done')active[s.state]++;
    }
    return active;
  }
  // A state change closes the previous interval at receipt time. Neither
  // presence history nor a reopened page can backfill unobserved hours.
  function advance(now){
    const date=new Date(now),name=dayKey(date);
    if(day!==name){
      const first=midnight(date,-13),cutoff=dayKey(first);
      for(const d of Object.keys(books))if(d<cutoff||d>name)delete books[d];
      if(cursor!=null)cursor=Math.max(cursor,first.getTime());
      day=name;
    }
    // Local midnights can be 23 or 25 hours apart.
    while(previous&&cursor<now){
      const from=new Date(cursor);
      const end=Math.min(now,midnight(from,1).getTime());
      const data=books[dayKey(from)]??=row();
      attend(data,previous.ids);
      for(const k of durations)data[k]+=(end-cursor)*previous[k];
      cursor=end;
    }
    cursor=now;
    const data=books[day]??=row();
    previous=paused||(!memoryOnly&&(realtimeTrial||replayServer||demoStart!==null))?null:sample();
    if(previous){
      attend(data,previous.ids);
      if(previous.ids.length&&skyControl.value==='rain'&&skyAtHour(date.getHours())==='night')data.rain=1;
      const cranes=livingPlus.todayCranes;
      if(cranes>data.cranes)data.cranes=cranes;
    }
    return data;
  }
  function observe(){
    if(!mounted||paused)return;
    advance(stamp());
    save();
  }
  function record(kind,now=stamp()){
    if(!mounted||paused||!counts.includes(kind))return;
    const data=advance(now);
    if(!previous)return;
    data[kind]++;
    if(kind==='win'){
      data.run++;
      data.best=Math.max(data.best,data.run);
    }else if(kind==='draw'||kind==='loss')data.run=0;
    save();
  }
  function completeFocus(minutes,deadline=stamp()){
    if(!mounted||paused||![15,25,45].includes(minutes))return;
    const now=stamp();
    // A background tab can wake after midnight. Advance the live cursor
    // only forwards, then credit the actual local day on which time ran out.
    if(!Number.isSafeInteger(deadline)||deadline>now||deadline<midnight(new Date(now),-13).getTime())return;
    advance(now);
    if(!previous)return;
    const data=books[dayKey(new Date(deadline))]??=row();
    data.focusSessions++;
    data.focusMinutes+=minutes;
    save();
  }
  function state(slot,enteredDone){
    if(!mounted||!slot.id||!slots.includes(slot))return;
    // A heartbeat, expired status or a replayed completion isn't a round.
    if(enteredDone&&slot.finishKind!=='past'&&(!slot.message||stamp()-slot.since<DONE_DISPLAY_MS))
      record('rounds');
    else observe();
  }
  function today(){
    return mounted?row(advance(stamp())):row();
  }
  function photo(image,date,sky){
    record('photos',date.getTime());
    const data=books[day]||row();
    return {image,date:dayKey(date),sky,ids:cast(),
      counts:Object.fromEntries(counts.map(k=>[k,data[k]]))};
  }
  let dialog,choose,drawIcon,portrait,interval;
  function duration(ms){
    const seconds=Math.floor(ms/1000);
    return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad).join(':');
  }
  function refresh(){
    if(!dialog.open)return;
    const current=today();
    const dates=Object.keys(books).sort().reverse();
    if(dates.join()!==choose.dataset.dates){
      const old=selectedDay();
      choose.replaceChildren(...dates.map(d=>new Option(d,d)));
      choose.dataset.dates=dates.join();
      if(dates.includes(old))choose.value=old;
    }
    const d=choose.value===day?current:books[choose.value];
    dialog.querySelector('h2').textContent=I18n.t(choose.value===day?'今日手账':'工作手账');
    const text=(id,value)=>{
      const node=dialog.querySelector('[data-stat="'+id+'"]');
      if(node.textContent!==String(value))node.textContent=value;
    };
    for(const k of counts)text(k,d[k]);
    text('focusSessions',d.focusSessions);
    text('focusMinutes',d.focusMinutes);
    for(const k of durations)text(k,duration(d[k]));
    const faces=dialog.querySelector('.journalFaces');
    if(faces.dataset.ids!==d.ids.join()){
      faces.dataset.ids=d.ids.join();
      faces.innerHTML=d.ids.map(id=>{
        const name=id==='dsh'?'DSH':CAST[id][0];
        return '<span title="'+name+'" role="img" aria-label="'+name+'">'+portrait({id})+'</span>';
      }).join('');
    }
    const awards=[];
    const badge=(glyph,label)=>awards.push('<span>'+drawIcon(glyph,15)+I18n.t(label)+'</span>');
    if(d.full)badge('quad','满员 4 人');
    if(d.best>=3)badge('rock','猜拳连胜 3 局');
    if(d.rain)badge('rain','雨夜陪伴');
    if(d.cranes>=2)badge('journal','连续打卡');
    const tray=dialog.querySelector('.journalStamps');
    const markup=awards.join('');
    if(tray.dataset.stamps!==markup){tray.dataset.stamps=markup;tray.innerHTML=markup}
    text('privacy',I18n.t(memoryOnly?'预览手账仅保留在本页':'仅在本机保留最近 14 天的摘要'));
  }
  function selectedDay(){
    const first=choose.options[0]?.value;
    return first===choose.value?null:choose.value;
  }
  function open(){
    if(!dialog)return;
    if(choose.options.length)choose.selectedIndex=0;
    dialog.showModal();refresh();
    interval=setInterval(refresh,1000);
  }
  function mount(icon,pic){
    if(mounted)return;
    mounted=true;memoryOnly=previewOnly;
    restore(new Date());observe();
    drawIcon=icon;portrait=pic;
    dialog=document.createElement('dialog');
    dialog.id='daily-journal';dialog.setAttribute('aria-labelledby','journal-heading');
    const stat=k=>'<b data-stat="'+k+'"></b>';
    const item=(glyph,label,k)=>'<div>'+icon(glyph,18)+'<span>'+label+'</span>'+stat(k)+'</div>';
    const time=(label,k)=>'<div><span>'+label+'</span>'+stat(k)+'</div>';
    dialog.innerHTML=`
      <div class="journalTop"><div>${icon('journal',21)}<h2 id="journal-heading">今日手账</h2></div>
        <select id="journal-day" aria-label="查看手账日期"></select>
        <button type="button" aria-label="关闭手账" id="journal-close">${icon('close',19)}</button>
      </div>
      <div class="journalPaper">
        <div class="journalLead"><div><span>完成轮次</span>${stat('rounds')}</div>
          <div><span>出勤住客</span><div class="journalFaces"></div></div></div>
        <div class="journalStamps"></div>
        <div class="journalTimes">${time('处理中','busy')}${time('等待确认','waiting')}${time('已完成','done')}</div>
        <p>时长按住客分别累计，同一时段可有多位住客工作。</p>
        <div class="journalCounts">${item('pat','摸头','pat')}${item('praise','夸夸','praise')}${item('pin','指派','orders')}${item('camera','拍照','photos')}</div>
        <div class="journalScore">${icon('timer',22)}<strong>专注陪跑</strong>
          ${time('完成次数','focusSessions')}${time('分钟','focusMinutes')}</div>
        <div class="journalScore">${icon('rps',22)}<strong>我的猜拳战绩</strong>
          ${time('胜','win')}${time('负','loss')}${time('平','draw')}</div>
        <small data-stat="privacy"></small>
      </div>`;
    document.body.append(dialog);
    choose=dialog.querySelector('select');
    choose.onchange=refresh;
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.onclose=()=>clearInterval(interval);
    dialog.onclick=e=>{if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    }};
    skyControl.addEventListener('change',observe);
    document.addEventListener('visibilitychange',observe);
    window.addEventListener('pagehide',()=>{observe();paused=true;previous=null});
    window.addEventListener('pageshow',()=>{paused=false;observe()});
    setInterval(observe,30000);
  }
  return {mount,open,today,observe,state,record,photo,completeFocus};
})();
