// This module is mounted by the desktop shell only. P4 capture pages and test harnesses
// have their own lifecycle and never own an audio player.
const arrivalVoice=(()=>{
  const key='qiguang.hello.v1', bankKey='qiguang.local-greeting.bank.13';
  const hasBreeze=STUDIO_GREETINGS!==STUDIO_ORIGINAL;
  let pack=STUDIO_GREETINGS, bankNote, temporaryClips=true;
  const seen=new Set(), unresolved=new Set(), pending=[];
  let mode='off', lastMode='once', memoryOnly=true, visible, toggle, quick, chooser, say, preview, restore, note, caption;
  let volume=.7, active=null, blocked=false, timer=0, lastRoom='', lastMembers='';
  const allowed=()=>mode!=='off'&&ambientAudio.voiceAllowed();
  const recorded=id=>overrides.has(id)||!!pack[id]?.src;
  const members=()=>slots.filter(s=>s.id&&recorded(deskPersona(s)));
  const available=s=>!s.position.quota&&!['waiting','error','expired'].includes(tapState(s))&&
    (tapState(s)!=='unknown'||localClients.only(s));
  // Standalone HTML keeps imported clips but starts with sound off on each visit.
  const temporary=k=>k.startsWith(key+'.custom.')?temporaryClips:memoryOnly;
  const get=k=>{if(!temporary(k))try{return localStorage.getItem(k)}catch{}};
  function save(k,v){
    if(!temporary(k))try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}
  }
  function read(){
    try{
      const saved=JSON.parse(get(key)||'null');
      return ['off','click','once'].includes(saved?.mode)?saved.mode:saved?.enabled===true?'once':'off';
    }catch{return 'off'}
  }
  function message(text){note.textContent=I18n.t(text)}
  // Only a local, explicitly chosen finished recording may override an event.
  // Only open the clip database on import, playback or removal.
  let db;
  const flag=id=>key+'.custom.'+id;
  const overrides=new Set(), trialClips=new Map();
  function store(id,value){
    if(id.includes('/')?residentLife.transient:temporaryClips){
      if(value===null)trialClips.delete(id);
      else if(value!==undefined)trialClips.set(id,value);
      return Promise.resolve(trialClips.get(id));
    }
    db??=new Promise((resolve,reject)=>{
      const open=indexedDB.open('qiguang.arrival-clips',1);
      open.onupgradeneeded=()=>open.result.createObjectStore('hello');
      open.onerror=()=>reject(open.error);
      open.onsuccess=()=>resolve(open.result);
    });
    return db.then(conn=>new Promise((resolve,reject)=>{
      const tx=conn.transaction('hello',value===undefined?'readonly':'readwrite');
      const files=tx.objectStore('hello');
      const op=value===undefined?files.get(id):value===null?files.delete(id):files.put(value,id);
      tx.oncomplete=()=>resolve(op.result);
      tx.onabort=()=>reject(tx.error);
    }));
  }
  function describe(){
    const id=chooser.value,local=overrides.has(id);
    caption.textContent=local?I18n.t('使用本机录音'):pack[id]?.caption||I18n.t('请先为这位住客导入录音');
    const bankLabel=local||pack===STUDIO_ORIGINAL?'仅保存在本机 · 最长 10 秒，最大 2 MB':
      id==='dsh'?'Breeze · DeepSeek 预设 · 仅限非商用':id==='doubao'?'Breeze · Seed 预设 · 仅限非商用':'AI 酱预设 · Breeze 合成 · 仅限非商用';
    bankNote.textContent=I18n.t(bankLabel);
    restore.disabled=!local;
    preview.disabled=mode==='off'||!recorded(id);
    preview.textContent=I18n.t(active?.preview?'停止试听':'试听');
  }
  function paint(){
    const enabled=mode!=='off';
    quick.setAttribute('aria-pressed',String(enabled));
    quick.dataset.blocked=String(blocked);
    quick.title=I18n.t(enabled?'关闭入房语音':'开启入房语音');
    quick.setAttribute('aria-label',quick.title);
    toggle.value=mode;say.hidden=mode!=='click';
    describe();
  }
  function release(){
    const old=active;
    active=null;
    if(!old)return;
    clearTimeout(old.watchdog);
    const a=old.audio;
    if(a){
      a.onended=a.onerror=a.onplaying=null;
      a.pause();a.removeAttribute('src');a.load();
    }
    if(old.url)URL.revokeObjectURL(old.url);
    if(old.preview)describe();
    old.complete?.();
  }
  function reset(){
    clearTimeout(timer);timer=0;
    pending.length=0;
    release();
    if(blocked){blocked=false;paint()}
  }
  function suspend(){
    // Keep unheard arrivals if the room is hidden during the settling delay or
    // autoplay prompt. Never restart a line that has already begun.
    for(const job of pending)if(!job.preview&&!job.manual)unresolved.add(job.id);
    if(active&&!active.preview&&!active.manual&&!active.started)unresolved.add(active.id);
    reset();
  }
  function schedule(ms){
    if(!active&&!blocked&&!timer&&pending.length)
      timer=setTimeout(()=>{timer=0;next()},ms);
  }
  const here=id=>members().some(s=>deskPersona(s)===id&&available(s));
  function valid(job){
    if(job.clip)return ambientAudio.voiceAllowed()&&residentLife.permitted();
    return allowed()&&recorded(job.id)&&(job.preview||visible()&&here(job.id));
  }
  function next(){
    if(!allowed()||active||blocked||timer)return;
    while(pending.length){
      const job=pending.shift();
      if(valid(job)){play(job);return}
    }
  }
  async function play(job){
    active=job;
    const {id}=job;
    function finish(error){
      if(active!==job)return;
      release();
      if(job.clip){
        if(error)job.error();
        schedule(200);return;
      }
      if(error?.name==='NotAllowedError'&&valid(job)){
        // Keep the request until the first gesture. No timer polling, no silent autoplay trick.
        pending.unshift({id,preview:job.preview,manual:job.manual});blocked=true;paint();
        message('轻点页面即可开始播放');
        return;
      }
      if(error)message('这段声音暂时无法播放');
      schedule(200);
    }
    try{
      let src=pack[id]?.src;
      if(job.clip)src=job.url=URL.createObjectURL(job.clip);
      else if(overrides.has(id)){
        const blob=await store(id);
        if(active!==job)return;
        if(!(blob instanceof Blob)){
          overrides.delete(id);save(flag(id),null);describe();
          message('请先为这位住客导入录音');finish();return;
        }
        src=job.url=URL.createObjectURL(blob);
      }
      if(!src||!valid(job)){finish();return}
      const a=job.audio=new Audio();
      a.volume=volume*ambientAudio.voiceGain();
      a.onended=()=>finish();
      a.onerror=()=>finish(a.error||new Error('audio'));
      a.onplaying=()=>{
        if(active!==job)return;
        if(!valid(job)){finish();return}
        job.started=true;
        if(!job.preview&&!job.clip)seen.add(id);
        clearTimeout(job.watchdog);
        job.watchdog=setTimeout(()=>finish(),12000);
      };
      job.watchdog=setTimeout(()=>finish(new Error('timeout')),6000);
      if(job.preview)describe();
      a.src=src;
      await a.play();
    }catch(error){finish(error)}
  }
  function resume(e){
    if(!blocked||!e.isTrusted||e.repeat||!allowed())return;
    blocked=false;paint();message('');next();
  }
  function syncAudio(){
    if(!quick)return;
    sync();
    if(active?.audio)active.audio.volume=volume*ambientAudio.voiceGain();
    if(allowed()&&note.textContent===I18n.t('请先解除静音'))message('');
  }
  function sync(){
    if(active?.clip){
      if(valid(active))return;
      release();
    }
    if(!allowed()){
      if(active||pending.length)suspend();
      return;
    }
    if(!visible()){
      if(active&&!active.preview||pending.length&&!pending[0].preview)suspend();
      return;
    }
    if(mode==='click'){
      if(active&&!valid(active))release();
      return;
    }
    const cast=members(),ids=[...new Set(cast.map(deskPersona))];
    // In live mode the first snapshot often arrives after the shell. A placeholder
    // station should not speak before its source has actually turned up.
    const signature=ids.join('|');
    const changed=lastRoom!==apartment||signature!==lastMembers;
    const solo=apartment==='solo';
    const enterSolo=solo&&changed;
    lastRoom=apartment;lastMembers=signature;
    if(enterSolo)reset();
    if(changed)unresolved.clear();
    if(active&&!valid(active))release();
    for(let i=pending.length-1;i>=0;i--)if(!valid(pending[i]))pending.splice(i,1);
    if(!pending.length&&blocked){blocked=false;paint();message('')}
    if(changed||unresolved.size){
      for(const id of ids){
        if(!changed&&!unresolved.has(id))continue;
        if(seen.has(id)){unresolved.delete(id);continue}
        if(liveMode&&!here(id)&&cast.some(s=>deskPersona(s)===id&&tapState(s)==='unknown')){
          unresolved.add(id);continue;
        }
        unresolved.delete(id);
        if(here(id)&&active?.id!==id&&!pending.some(j=>j.id===id))
          pending.push({id});
      }
    }
    // A short settling period prevents the dial from reciting everyone it passes.
    schedule(320);
  }
  function set(value,persist){
    mode=value;
    if(mode!=='off')lastMode=mode;
    if(persist)save(key,JSON.stringify({mode}));
    reset();unresolved.clear();lastRoom=lastMembers='';paint();message('');
    if(mode==='once'){sync();clearTimeout(timer);timer=0;next()}
  }
  function greet(s){
    if(mode!=='click'||!allowed()||!visible()||!s||!members().includes(s)||!available(s))return false;
    const id=deskPersona(s);
    if(active?.id===id&&!active.preview)return true;
    reset();message('');play({id,manual:true});
    return true;
  }
  function focus(s){
    if(!chooser)return;
    if(s?.id&&Object.hasOwn(ROOM_VOICES,deskPersona(s)))chooser.value=deskPersona(s);
    describe();
  }
  async function importClip(file,id){
    if(!file)return;
    const fail='请选择 10 秒以内、2 MB 以下的本地音频';
    if(file.size>2*1024*1024||!file.size||!/^audio\//.test(file.type)){message(fail);return}
    // Store the bytes without a filename, directory or last-modified metadata.
    const blob=file.slice(0,file.size,file.type),url=URL.createObjectURL(blob);
    const test=new Audio();
    try{
      const duration=await new Promise(resolve=>{
        const timeout=setTimeout(()=>resolve(0),4000);
        const done=n=>{clearTimeout(timeout);resolve(n)};
        test.onloadedmetadata=()=>done(test.duration);test.onerror=()=>done(0);
        test.preload='metadata';test.src=url;
      });
      if(!(duration>0&&duration<=10)){message(fail);return}
      await store(id,blob);save(flag(id),'1');overrides.add(id);
      if(active?.id===id)reset();
      describe();message(temporaryClips?'录音仅在本页可用':'已保存到本机');
    }catch{message('浏览器未能保存这段录音')}
    finally{test.removeAttribute('src');test.load();URL.revokeObjectURL(url)}
  }
  function mount(panel,bar,visibleRoom,names){
    visible=visibleRoom;memoryOnly=previewOnly||rehearsalShell;
    temporaryClips=rehearsalShell||location.pathname==='/studio/preview'||displayWorker;
    try{if(!localStorage)temporaryClips=true}catch{temporaryClips=true}
    quick=document.createElement('button');
    quick.className='tk arrivalToggle';quick.type='button';
    quick.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 18H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 4v-4H5"/><path d="M6.5 10v2M10 8v6M14 7v8M17.5 10v2"/><path class="arrivalSlash" d="m3 2 18 19"/></svg>';
    bar.prepend(quick);
    const group=document.createElement('div');group.className='arrivalVoice';
    group.innerHTML=`<h3>入房语音</h3>
      <div class="arrivalPower"><label for="greeting-mode">问候方式</label>
        <select id="greeting-mode"><option value="off">关闭</option><option value="click">仅点击打招呼</option><option value="once">首次入住各说一次</option></select>
        <button type="button" id="greeting-say" hidden>打招呼</button></div>
      <label class="arrivalVolume">问候音量<input type="range" id="greeting-level" min="1" max="100"><output></output></label>
      ${hasBreeze?'<label class="arrivalBank"><span>音色包</span><select id="greeting-bank"><option value="breeze">AI 酱 · Breeze</option><option value="original">仅自选录音</option></select></label>':''}
      <div class="arrivalClip"><div><select id="greeting-persona" aria-label="选择声音"></select><button type="button" id="greeting-listen"></button></div>
      <blockquote></blockquote><div><button type="button" id="greeting-import">导入问候录音</button>
      <button type="button" id="greeting-reset">删除问候录音</button></div>
      <input id="greeting-file" type="file" accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/webm" hidden>
      <small id="bank-note"></small></div>
      <p role="status"></p>`;
    panel.append(group);
    const find=s=>group.querySelector(s);
    bankNote=find('#bank-note');
    if(hasBreeze){
      const bank=find('#greeting-bank');
      if(get(bankKey)==='original')bank.value='original';
      const selected=()=>bank.value==='original'?STUDIO_ORIGINAL:STUDIO_GREETINGS;
      pack=selected();
      bank.onchange=()=>{
        reset();message('');pack=selected();describe();
        save(bankKey,bank.value);
      };
    }
    toggle=find('#greeting-mode');say=find('#greeting-say');
    chooser=find('#greeting-persona');preview=find('#greeting-listen');
    restore=find('#greeting-reset');caption=find('blockquote');note=find('[role=status]');
    for(const id of Object.keys(ROOM_VOICES)){
      chooser.add(new Option(id==='dsh'?'DSH':names[id]||id,id));
      if(get(flag(id))==='1')overrides.add(id);
    }
    const level=find('#greeting-level');
    const value=Number(get(key+'.volume'));if(value>0&&value<=1)volume=value;
    level.value=Math.round(volume*100);find('output').textContent=level.value+'%';
    level.oninput=()=>{
      volume=Number(level.value)/100;find('output').textContent=level.value+'%';
      if(active?.audio)active.audio.volume=volume*ambientAudio.voiceGain();
    };
    level.onchange=()=>save(key+'.volume',String(volume));
    mode=read();if(mode!=='off')lastMode=mode;paint();
    quick.onclick=()=>set(mode==='off'?lastMode:'off',true);
    toggle.onchange=()=>set(toggle.value,true);
    say.onclick=()=>{
      if(!allowed()){message('请先解除静音');return}
      if(!recorded(chooser.value)){message('请先为这位住客导入录音');return}
      if(!greet(members().find(s=>deskPersona(s)===chooser.value)))message('这位住客暂时无法问好');
    };
    chooser.onchange=()=>{if(active?.preview)reset();describe();message('')};
    preview.onclick=()=>{
      const stop=active?.preview;reset();message('');
      if(!allowed()){message('请先解除静音');return}
      if(!stop)play({id:chooser.value,preview:true});
    };
    const file=find('#greeting-file');
    find('#greeting-import').onclick=()=>file.click();
    file.onchange=()=>{importClip(file.files[0],chooser.value);file.value=''};
    restore.onclick=async()=>{
      const id=chooser.value;
      try{
        await store(id,null);save(flag(id),null);overrides.delete(id);
        if(active?.id===id)reset();
        describe();message('已删除问候录音');
      }catch{message('浏览器未能保存这段录音')}
    };
    if(!temporaryClips)window.addEventListener('storage',e=>{
      if(!memoryOnly&&e.key===key&&mode!==read())set(read(),false);
      for(const id of Object.keys(ROOM_VOICES)){
        if(e.key!==flag(id)&&e.key!==null)continue;
        if(get(flag(id))==='1')overrides.add(id);
        else overrides.delete(id);
        if(active?.id===id)reset();
      }
      describe();
    });
    window.addEventListener('click',resume);
    window.addEventListener('keydown',resume);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else sync()});
    window.addEventListener('pagehide',suspend);
  }
  // All locally chosen event clips share this one player. They can only be
  // requested by an explicit play button and never enter the arrival queue.
  function listen(id,clip,complete,error){
    if(!ambientAudio.voiceAllowed()||!residentLife.permitted())return false;
    reset();play({id,clip,complete,error,manual:true});return true;
  }
  function stopClip(){if(active?.clip)release()}
  return {mount,focus,sync,syncAudio,greet,store,listen,stopClip};
})();
