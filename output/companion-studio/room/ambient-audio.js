// One gesture-gated Web Audio graph per desktop room. No URLs, decoders or
// generated samples are stored. The existing greeting player keeps its clips.
const ambientAudio=(()=>{
  const key='qiguang.sound.v1';
  const scenes={rain:'细雨',waves:'海浪',study:'轻翻书与木桌底噪',keys:'机械键盘 · 仅忙碌时'};
  const options={muted:false,ambient:false,scene:'rain',ambientLevel:32,
    effects:false,effectLevel:36,quiet:false,start:22,end:8};
  let panel,display,notice,memoryOnly=true,unlocked=false,away=false;
  let context,master,bed,fx,buffer,current,clock,unavailable=false;
  let volume=4,lastWait=-Infinity;
  function restore(){
    if(memoryOnly)return;
    let saved;
    try{saved=JSON.parse(localStorage.getItem(key))}catch{return}
    if(!saved)return;
    for(const [name,value] of Object.entries(options)){
      const v=saved[name];
      if(typeof value==='boolean'?typeof v==='boolean':
         name==='scene'?typeof v==='string'&&Object.hasOwn(scenes,v):
         Number.isInteger(v)&&v>=0&&v<=(name.endsWith('Level')?100:23))options[name]=v;
    }
  }
  function save(){
    if(!memoryOnly&&!previewOnly)try{localStorage.setItem(key,JSON.stringify(options))}catch{}
  }
  function quiet(){
    if(!options.quiet)return false;
    const {start,end}=options,hour=new Date().getHours();
    // Local time, start inclusive, end exclusive. Equal hours mean all day.
    return start<end?hour>=start&&hour<end:hour>=start||hour<end;
  }
  const voiceAllowed=()=>unlocked&&!away&&!document.hidden&&volume>0&&!options.muted&&!quiet();
  const voiceGain=()=>voiceAllowed()?volume/7:0;
  function gain(output,value){
    const node=context.createGain();
    node.gain.value=value;
    node.connect(output);
    return node;
  }
  function activate(event){
    // Neither timers, synthetic dispatch nor a stored preference may create
    // or resume a context. Capture the first real gesture before room actions.
    if(!event?.isTrusted||event.repeat||document.hidden||away||!unlocked&&event.type==='change')return;
    unlocked=true;
    // Prepare a silent graph on a real gesture even during quiet hours.
    // The clock can then open the gain at the end without calling resume.
    if(!(options.ambient||options.effects))return;
    try{
      if(!context||context.state==='closed'){
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio){unavailable=true;return}
        context=new Audio();
        master=gain(context.destination,0);
        bed=gain(master,0);fx=gain(master,0);
        buffer=null;
      }
      if(context.state==='suspended'||context.state==='interrupted'){
        const ac=context;
        ac.resume().then(()=>{if(ac===context)sync()},()=>{if(ac===context){unavailable=true;paint()}});
      }
      unavailable=false;
    }catch{unavailable=true}
  }
  function noise(output,offset=0){
    if(!buffer){
      buffer=context.createBuffer(1,context.sampleRate*5,context.sampleRate);
      const samples=buffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    const source=context.createBufferSource();
    source.buffer=buffer;source.loop=true;source.connect(output);
    source.start(context.currentTime,offset);
    return source;
  }
  function filter(output,type,hz,q=.55){
    const node=context.createBiquadFilter();
    node.type=type;node.frequency.value=hz;node.Q.value=q;node.connect(output);
    return node;
  }
  function stopScene(){
    if(!current)return;
    const {mix,sources,timer}=current;
    current=null;clearTimeout(timer);
    const t=context.currentTime;
    mix.gain.setTargetAtTime(0,t,.045);
    for(const source of sources)source.stop(t+.28);
  }
  function startScene(name){
    const mix=gain(bed,0),sources=[];
    const scene=current={name,mix,sources};
    // Layer differently filtered portions of one mono white-noise buffer.
    function layer(offset,level,low,high,period,depth){
      const out=gain(mix,level);
      const band=filter(filter(out,'lowpass',high),'highpass',low);
      sources.push(noise(band,offset));
      if(!period)return;
      const mod=context.createOscillator();
      mod.frequency.value=1/period;
      mod.connect(gain(out.gain,level*depth));mod.start();sources.push(mod);
    }
    if(name==='rain'){
      layer(0,.25,180,3300,10.7,.10);
      layer(1.8,.067,2400,6600,4.3,.15);
    }else if(name==='waves'){
      layer(.3,.47,75,940,8.7,.60);
      layer(2,.13,540,3500,8.2,.87);
    }else if(name==='keys'){
      // A single short, filtered transient per key. Never queue a whole
      // phrase ahead of time: a change out of busy stops the rhythm.
      const key=gain(filter(mix,'bandpass',980,.95),0);
      sources.push(noise(key,1.6));
      let remaining=0;
      function tick(){
        if(current!==scene)return;
        const busy=slots.some(s=>s.id&&!s.position.quota&&
          (s.state==='busy'||WORK.has(s.state)&&s.message?.state==='busy'));
        if(!busy||!voiceAllowed()||context.state!=='running'){
          remaining=0;scene.timer=setTimeout(tick,600);return;
        }
        if(!remaining)remaining=2+Math.floor(Math.random()*4);
        const t=context.currentTime;
        key.gain.setValueAtTime(0,t);
        key.gain.linearRampToValueAtTime(.11+Math.random()*.06,t+.002);
        key.gain.exponentialRampToValueAtTime(.0001,t+.036);
        key.gain.setValueAtTime(0,t+.04);
        scene.timer=setTimeout(tick,--remaining?95+Math.random()*95:1600+Math.random()*2600);
      }
      scene.timer=setTimeout(tick,300);
    }else{
      layer(0,.22,82,490,9.2,.08);
      const page=gain(filter(mix,'bandpass',1900,.64),0);
      sources.push(noise(page,2.8));
      function rustle(){
        if(scene!==current)return;
        const t=context.currentTime;
        // The paper lifts, slides and settles back onto the desk.
        for(const [time,level] of [[0,0],[.07,.058],[.14,.018],[.32,.105],[.43,.057],[.74,0]])
          page.gain.linearRampToValueAtTime(level,t+time);
        scene.timer=setTimeout(rustle,12000+Math.random()*17000);
      }
      scene.timer=setTimeout(rustle,2100);
    }
    mix.gain.setTargetAtTime(1,context.currentTime,.24);
  }
  function effect(kind,hz=580,shape='sine'){
    if(!voiceAllowed()||!options.effects||!options.effectLevel||!fx||
       context.state!=='running')return false;
    const [pitch,length,peak,wave]={
      pat:[620,.16,.092,'sine'],knock:[224,.115,.19,'triangle'],
      shutter:[338,.068,.115,'triangle'],waiting:[740,.53,.09,'sine']
    }[kind]||[hz,.092,.074,shape];
    const tone=context.createOscillator(),envelope=gain(fx,0);
    const t=context.currentTime;
    tone.type=wave;tone.frequency.value=pitch;
    if(kind!=='waiting')tone.frequency.exponentialRampToValueAtTime(pitch*.74,t+length);
    envelope.gain.setValueAtTime(0,t);
    envelope.gain.linearRampToValueAtTime(peak,t+(kind==='waiting'?.032:.006));
    envelope.gain.exponentialRampToValueAtTime(.0001,t+length);
    tone.connect(envelope);tone.start(t);tone.stop(t+length+.01);
    return true;
  }
  function waiting(since){
    const age=Date.now()-since,now=performance.now();
    if(age<0||age>5000||now-lastWait<30000)return;
    if(effect('waiting'))lastWait=now;
  }
  const find=id=>panel.querySelector('#'+id);
  function paint(){
    const q=quiet();
    display(options.muted,q||!volume);
    find('sound-muted').checked=options.muted;
    find('ambient-enabled').checked=options.ambient;
    find('ambient-scene').value=options.ambient?options.scene:'off';
    find('effects-enabled').checked=options.effects;
    find('quiet-enabled').checked=options.quiet;
    find('quiet-times').hidden=!options.quiet;
    find('quiet-start').value=options.start;
    find('quiet-end').value=options.end;
    for(const [id,value] of [['ambient-level',options.ambientLevel],['effects-level',options.effectLevel]]){
      const control=find(id);
      control.value=value;control.nextElementSibling.value=value+'%';
    }
    const hint=options.quiet&&options.start===options.end?'起止相同，全天静音':
      q?'安静时段内，声音已暂停':!volume?'掌机音量为零':unavailable?'当前浏览器暂时无法合成声音':'';
    find('sound-hint').textContent=I18n.t(hint);
  }
  function sync(){
    if(!panel)return;
    if(master){
      const t=context.currentTime;
      master.gain.setTargetAtTime(voiceGain(),t,.009);
      fx.gain.setTargetAtTime(options.effects?options.effectLevel/100:0,t,.01);
      bed.gain.setTargetAtTime(options.ambientLevel/100,t,.07);
      const scene=voiceAllowed()&&options.ambient&&options.ambientLevel&&!unavailable?options.scene:null;
      if(scene!==current?.name){
        stopScene();
        if(scene)startScene(scene);
      }
    }
    arrivalVoice.syncAudio();paint();
    clearTimeout(clock);
    if(options.quiet&&!away&&!document.hidden)
      clock=setTimeout(sync,60000-Date.now()%60000+30);
  }
  function commit(event){
    save();activate(event);sync();
  }
  function toggleMute(event){
    options.muted=!options.muted;commit(event);
    notice(I18n.t(options.muted?'已全部静音':quiet()?'安静时段内，声音已暂停':'已取消全部静音'));
  }
  function shortcut(event){
    if(!panel||!event?.isTrusted)return false;
    const order=['off',...Object.keys(scenes)];
    const next=order[(order.indexOf(options.ambient?options.scene:'off')+1)%order.length];
    options.ambient=next!=='off';
    if(options.ambient)options.scene=next;
    commit(event);
    const label=I18n.t('环境白噪音')+' · '+I18n.t(scenes[next]||'关闭');
    notice(label+(options.ambient&&!voiceAllowed()?' · '+I18n.t('静音'):''));
    return true;
  }
  function mount(host,updateButton,toast){
    panel=host;display=updateButton;notice=toast;memoryOnly=previewOnly;
    restore();
    const toggle=(id,label)=>`<label class="soundSwitch"><span>${label}</span><input id="${id}" type="checkbox" role="switch" aria-label="${label}"></label>`;
    const slider=(id,label)=>`<label class="arrivalVolume">${label}<input type="range" id="${id}" min="0" max="100" aria-label="${label}"><output></output></label>`;
    const hours=Array.from({length:24},(_,i)=>`<option value="${i}">${String(i).padStart(2,'0')}:00</option>`).join('');
    panel.innerHTML=`<div class="soundMain">
        ${toggle('sound-muted','全部静音')}
        ${toggle('quiet-enabled','安静时段自动静音')}
        <div id="quiet-times" hidden><label>开始<select id="quiet-start" aria-label="安静时段开始">${hours}</select></label>
        <label>结束<select id="quiet-end" aria-label="安静时段结束">${hours}</select></label></div>
        <small id="sound-hint" aria-live="polite"></small></div>
      <div class="soundChannel">
        <div class="soundChoice">${toggle('ambient-enabled','环境白噪音')}
          <select id="ambient-scene" aria-label="环境音场景"><option value="off">关闭</option>
          ${Object.entries(scenes).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></div>
        ${slider('ambient-level','环境音量')}
        <small>轻点窗景或留声机可切换环境音。</small>
      </div>
      <div class="soundChannel">
        ${toggle('effects-enabled','交互轻音效')}
        ${slider('effects-level','音效音量')}
        <small>敲门、摸头、快门和等待提醒</small>
      </div>`;
    for(const [id,name] of [['sound-muted','muted'],['quiet-enabled','quiet'],['ambient-enabled','ambient'],['effects-enabled','effects']]){
      find(id).onchange=e=>{
        options[name]=e.target.checked;commit(e);
        if(name==='effects'&&options.effects)effect('button');
      };
    }
    find('ambient-scene').onchange=e=>{
      options.ambient=e.target.value!=='off';
      if(options.ambient)options.scene=e.target.value;
      commit(e);
    };
    for(const name of ['start','end'])find('quiet-'+name).onchange=e=>{
      options[name]=Number(e.target.value);commit(e);
    };
    for(const [id,name] of [['ambient-level','ambientLevel'],['effects-level','effectLevel']]){
      const slider=find(id);
      slider.oninput=()=>{options[name]=slider.valueAsNumber;sync()};
      slider.onchange=()=>{save();if(name==='effectLevel')effect('button')};
    }
    function gesture(e){
      if(!e.isTrusted||e.repeat||e.ctrlKey||e.altKey||e.metaKey||
         e.type==='pointerdown'&&e.pointerType!=='mouse'||e.button>0)return;
      if(unlocked&&(!(options.effects||options.ambient)||context?.state==='running'))return;
      activate(e);sync();
    }
    for(const type of ['pointerdown','pointerup','click','keydown'])window.addEventListener(type,gesture,true);
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('pagehide',()=>{away=true;sync()});
    window.addEventListener('pageshow',()=>{away=false;sync()});
    sync();
  }
  function setVolume(level){volume=level;sync()}
  return {mount,sync,toggleMute,shortcut,setVolume,effect,waiting,voiceGain,voiceAllowed};
})();
