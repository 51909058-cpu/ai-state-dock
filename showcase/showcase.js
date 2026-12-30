// Five scenes and ten resident visits. Reuse real room actions,
// never create a second clock or a network connection.
function mountShowcase(){
  const ui=document.getElementById('demoUI');
  if(!ui){document.querySelector('#arriving')?.remove();return;}
  const en=window.I18n?.lang==='en';
  const local=(cn,english)=>en?english:cn;
  const crew=['gpt','deepseek','claude','gemini'];
  const scenes={
    quota:{title:'GPT 额度用完',detail:'白龙回到沙发，今天歇业',ids:['gpt'],sky:'morning'},
    rice:{title:'DeepSeek 开饭',detail:'去鲸歌深海舱，蹭一碗白饭',ids:['deepseek'],sky:'morning',action:'signature'},
    mail:{title:'交换手信',detail:'两个人，在树梢邮局递纸条',ids:crew.slice(0,2),sky:'sunset',action:'mail'},
    stars:{title:'一起拼星图',detail:'四位住客，挤在一张沙发上',ids:crew,sky:'night',action:'stars'},
    waiting:{title:'等你确认',detail:'三个人在忙，谁在等你点头？',ids:crew,sky:'morning'}
  };
  if(en){
    const english={
      quota:['Out of quota','Watch GPT put up the off-duty sign'],
      rice:['Rice break','Join DeepSeek for a meal'],
      mail:['Passing notes','Two roommates at the treetop post office'],
      stars:['Stargazing','Four friends squeeze onto one sofa'],
      waiting:['Waiting for input','Who needs your reply?']
    };
    for(const [key,s] of Object.entries(scenes)) [s.title,s.detail]=english[key];
  }
  const visits=/* homes.json */[];
  const homes=Object.fromEntries(visits.map(visit=>[
    'home-'+visit.id,{ids:[visit.id],sky:visit.sky,action:'signature'}
  ]));
  const button=document.createElement('button');
  button.type='button';button.id='peek';button.textContent=local('看彩蛋','Scenes');button.setAttribute('aria-haspopup','dialog');
  ui.querySelector('.top nav').append(button);
  // A public download has no device bridge. The original panel is present
  // for developer builds, without advertising it as an offline capability.
  ui.querySelector('[data-do="tab-panel"]').hidden=true;
  const menu=document.createElement('dialog');
  menu.id='highlights';menu.setAttribute('aria-labelledby','shows-title');
  menu.innerHTML='<div class="heading"><h2 id="shows-title">今天去谁家？</h2><button type="button" aria-label="关闭">×</button></div>'+
    '<p>切换房间演示。所有状态均为模拟，不读取账号。</p><div class="shows"></div>';
  if(en){
    menu.querySelector('#shows-title').textContent='Pick a scene';
    menu.querySelector('.heading button').setAttribute('aria-label','Close');
    menu.querySelector('p').textContent='Simulated states only. No account is connected.';
  }
  document.body.append(menu);
  menu.querySelector('.heading button').onclick=()=>menu.close();
  menu.addEventListener('click',e=>{
    if(e.target!==menu)return;
    const r=menu.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)menu.close();
  });
  let held='';
  function finish(){
    if(held==='waiting')for(const s of slots)if(s.id)setResidentState(s,'idle');
    if(quotaDemo)quotaTrial.click();
    held='';delete ui.dataset.scene;stopLife();setDemo(false);
    button.textContent=local('看彩蛋','Scenes');button.setAttribute('aria-haspopup','dialog');
    refreshPresence();manJing.refresh(performance.now(),true);
  }
  function play(key){
    const scene=Object.hasOwn(homes,key)?homes[key]:scenes[key];if(!scene)return;
    menu.close();finish();
    if(location.hash!=='#'+key)history.replaceState(null,'','#'+key);
    if(paceControl.value==='test'){paceControl.value='medium';paceControl.dispatchEvent(new Event('change'))}
    ui.querySelector('[data-do="tab-room"]').click();
    skyControl.value=scene.sky;
    applyRoster(scene.ids,true);
    for(const s of slots)if(s.id)setResidentState(s,'idle');
    chooseResident('');
    if(key==='quota'){
      quotaTrial.click();held=key;button.textContent=local('模拟恢复','Restore');
    }else if(key==='waiting'){
      for(const s of slots)if(s.id)setResidentState(s,s.id==='claude'?'waiting':'coding');
      held=key;button.textContent=local('结束模拟','End scene');
    }else{
      lifeBar.querySelector('[data-life="'+scene.action+'"]').click();
    }
    if(held){ui.dataset.scene=held;button.removeAttribute('aria-haspopup')}
    renderControls();refreshPresence();manJing.refresh(performance.now(),true);
  }
  for(const [key,s] of Object.entries(scenes)){
    const item=document.createElement('button');
    item.type='button';item.dataset.scene=key;
    const title=document.createElement('strong'),desc=document.createElement('small');
    title.textContent=s.title;desc.textContent=s.detail;item.append(title,desc);
    item.onclick=()=>play(key);menu.querySelector('.shows').append(item);
  }
  const directory=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent=local('逛逛十间单人间','Visit ten private rooms');
  const rooms=document.createElement('div');rooms.className='visits';
  for(const visit of visits){
    const item=document.createElement('button'),description=document.createElement('small');
    const [name,title]=visit[en?'en':'cn'];
    item.type='button';item.dataset.scene='home-'+visit.id;item.textContent=name;
    description.textContent=title;item.append(description);
    item.onclick=()=>play(item.dataset.scene);
    rooms.append(item);
  }
  directory.append(summary,rooms);menu.append(directory);
  button.onclick=()=>{if(held||quotaDemo)finish();else menu.showModal()};
  const leave=()=>{if(held)finish()};
  ui.addEventListener('roomchange',leave);
  ui.addEventListener('click',e=>{
    const cmd=e.target.closest('[data-do]')?.dataset.do||'';
    if(/^(room\d|visit|earlier|later)/.test(cmd))leave();
  },true);
  document.getElementById('work-config').addEventListener('change',e=>{
    if(held&&(e.target===roomControl||e.target.closest('#slots'))){
      const field=e.target,value=field.value;leave();field.value=value;
    }
  },true);
  document.addEventListener('keydown',e=>{
    if(!document.querySelector('dialog[open]')&&held&&apartment==='solo'&&['ArrowLeft','ArrowRight'].includes(e.key))leave();
  },true);
  quotaTrial.addEventListener('click',()=>{
    if(held==='quota'&&!quotaDemo){held='';delete ui.dataset.scene;button.textContent=local('看彩蛋','Scenes');button.setAttribute('aria-haspopup','dialog')}
  });
  const go=()=>{
    const scene=location.hash.slice(1);
    if(scene==='together'){
      finish();
      if(paceControl.value==='test'){paceControl.value='medium';paceControl.dispatchEvent(new Event('change'))}
      ui.querySelector('[data-do="tab-room"]').click();
      if(!slots.some(s=>s.id))applyRoster(['deepseek'],true);
      for(const s of slots)if(s.id)setResidentState(s,'idle');
      manJing.refresh(performance.now(),true);
      document.getElementById('life-open')?.click();
    }else if(Object.hasOwn(scenes,scene)||Object.hasOwn(homes,scene))play(scene);
  };
  go();window.addEventListener('hashchange',go);
  document.getElementById('arriving')?.remove();
}
