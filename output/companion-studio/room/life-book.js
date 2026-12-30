// Resident detail, the Tide shortcut and preferences all use the same ledger.
const lifeBook=(()=>{
  const t=key=>I18n.t(key);
  const tabs={today:'今天',memories:'它记得',friends:'搭子',play:'私藏与游戏'};
  const moods={sunny:'晴',cloudy:'多云',rainy:'小雨',sleepy:'困困',hopeful:'期待'};
  const weather={sunny:'sun',cloudy:'cloud',rainy:'rain',sleepy:'moon',hopeful:'praise'};
  const reasons={late:'夜深了',ordinary:'平平常常的一天',wish:'有件想做的小事',goalDone:'做完了今天的小事',
    gift:'收到了小礼物',pat:'被摸了摸头',praise:'听到一句夸奖',rpsWin:'赢了一局猜拳',rpsLose:'猜拳手气欠佳',relief:'终于忙完了'};
  const gifts={tea:'热茶',rice:'白饭',pastry:'桃酥',snack:'点心',flower:'小花',warmer:'暖手宝'};
  const tags={tired:'今天有点累',good:'今天挺顺',comfort:'摸摸你',cheer:'一起加油',quiet:'想安静一会儿',later:'晚点见'};
  const facts={firstMet:'初次见面',visitDay:'今天见过面',visitStreak:'连续相伴',returnAfter:'又见面了',pat:'摸了摸头',
    praise:'收下一句夸奖',rpsWin:'住客猜拳赢了',rpsLose:'你猜拳赢了',gift:'收到礼物',goalDone:'完成小事',
    photo:'一起拍了张合照',duet:'一起度过的时光',prop:'碰了碰房间摆件',note:'你说过'};
  const pairs=['新邻居','熟面孔','默契搭子','老搭档'];
  const actions={'pat:1':'摸摸头','praise:1':'夸夸','photo:1':'拍一张照片','rps_win:1':'住客赢一局猜拳'};
  const tastes={like:'很喜欢',neutral:'收下啦',tease:'嘴硬一下'};
  let ui,book,dialog,button,tip,sheet,callout,config,root,activeId='',page='today',unfold=false,selected=0;
  const make=(tag,cls,text)=>{
    const el=document.createElement(tag);if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  };
  function btn(label,run,cls=''){
    const b=make('button',cls,t(label));b.type='button';b.onclick=run;return b;
  }
  function symbol(k){
    const span=make('span','lbIcon');span.innerHTML=ui.icon(k,18);span.setAttribute('aria-hidden','true');return span;
  }
  function glyph(id){
    const face=make('span','lbFace');
    face.innerHTML=ui.pic(residentLife.slot(id)||{id:id==='dsh'?'deepseek':id});
    return face;
  }
  function close(){if(dialog?.open)dialog.close()}
  function condition(goal){
    const [kind,item]=goal.condition.split(':');
    return kind==='gift'?t('递东西')+' · '+t(gifts[item]):t(actions[goal.condition]);
  }
  function fact(id,m,p){
    let label=t(facts[m.type]);
    if(m.type==='visitDay'&&m.day!==book.day())label=t('见过面');
    if(m.type==='visitStreak')label+=' · '+m.n+' '+t('天');
    if(m.type==='gift'&&gifts[m.detail])label+=' · '+t(gifts[m.detail]);
    if(m.type==='goalDone'){
      const goal=LIFE_DATA.goals[id].find(g=>g.id===m.detail);
      if(goal)label+=' · '+t(goal.title);
    }
    if(m.type==='duet'&&m.detail)label+=' · '+residentLife.name(m.detail);
    if(m.type==='note')label+=' · '+(m.detail?t(tags[m.detail]):p.note);
    if(['pat','praise'].includes(m.type)&&m.n===1)label+=' · '+t('第一次');
    if(['rpsWin','rpsLose'].includes(m.type)&&m.n>1)label+=' · '+m.n+' '+t('连胜');
    return label;
  }
  function card(s){
    const el=document.querySelector('#resident-memory'),id=residentLife.resident(s);
    el.hidden=!id||!residentLife.permitted();
    if(el.hidden)return;
    const p=book.snapshot(id);
    const text=[t('心情')+' · '+t(moods[p.mood]),p.goal.enabled?t(p.goal.title):'',
      ...p.memories.slice(0,3).map(m=>fact(id,m,p))].filter(Boolean).join('\n');
    if(el.querySelector('p').textContent!==text)el.querySelector('p').textContent=text;
    el.querySelector('button').onclick=()=>open(id);
  }
  function heading(label,side){
    const h=make('div','lbHeading');h.append(make('h3','',t(label)));
    if(side)h.append(make('small','',side));return h;
  }
  function confirm(button,label,run){
    button.textContent=t(label);button.classList.add('lbConfirm');
    button.onclick=run;
    button.onblur=()=>{if(button.isConnected&&button.classList.contains('lbConfirm')){
      if(config.contains(button))preferences();else render();
    }};
  }
  function memories(p){
    if(!book.profile.memoryOn){sheet.append(make('p','lbEmpty',t('记忆已暂停，新的互动只留在本页。')));return}
    if(!p.memories.length){sheet.append(make('p','lbEmpty',t('留一页空白，等下次见面。')));return}
    const list=make('div','lbHistory');
    const rows=unfold?p.memories:p.memories.slice(0,3);
    sheet.append(heading('共同手账',t('最近的小事')+' · '+p.memories.length),list);
    for(const m of rows){
      const line=make('div','lbHistoryRow'+(m.id===selected?' isHere':''));
      line.dataset.memory=m.id;
      const text=make('div','');text.append(make('small','',m.day),make('p','',fact(activeId,m,p)));
      const pin=btn(m.pinned?'取消收藏':'留住',()=>{
        if(residentLife.edit(activeId,m.id,true))render();else pin.textContent=t('最多留住三条');
      });
      pin.setAttribute('aria-pressed',String(m.pinned));
      const remove=btn('删除',()=>{residentLife.edit(activeId,m.id);render()},'lbDelete');
      line.append(text,pin,remove);list.append(line);
    }
    const controls=make('div','lbRow');
    if(p.memories.length>3)controls.append(btn(unfold?'收起':'查看全部',()=>{unfold=!unfold;selected=0;render()}));
    const wipe=btn('清除此住客的记忆',()=>confirm(wipe,'确认清除记忆与私藏',()=>{
      residentLife.clear(activeId);render();
    }),'lbDelete');
    controls.append(wipe);sheet.append(controls);
    if(selected)list.querySelector('.isHere')?.scrollIntoView({block:'nearest'});
  }
  function friends(p){
    sheet.append(heading('今天的搭子'));
    if(!p.pairs.length)sheet.append(make('p','lbEmpty',t('同住或一起做件小事，这里就会留下名字。')));
    const list=make('div','lbPairs');
    for(const pair of p.pairs){
      const r=make('div','lbPair');
      const name=make('div','');
      name.append(make('b','',residentLife.name(pair.other)),make('small','',t(pairs[pair.stage])));
      r.append(glyph(pair.other),name);
      if(pair.stage>=2)r.append(make('span','lbSeal',t('续篇已解锁')));
      list.append(r);
    }
    sheet.append(list,heading('小秘密便签'));
    LIFE_DATA.lines[activeId].secrets.forEach((text,i)=>{
      const el=make('p','lbSecret'+(i>=p.bond?' locked':''),i<p.bond?text:t('留给以后的一页'));
      el.prepend(make('b','',String(i+1).padStart(2,'0')));sheet.append(el);
    });
  }
  function today(p){
    if(p.goal.enabled){
      const card=make('div','lbGoal'+(p.goal.done?' done':''));
      const copy=make('div','');
      copy.append(make('small','',t('今天的小事')),make('b','',t(p.goal.title)));
      card.append(copy,make('span','lbSeal',p.goal.done?'✓ '+t('已完成'):condition(p.goal)));
      sheet.append(card);
    }
    const reply=make('div','lbReply');
    reply.setAttribute('role','status');reply.hidden=true;
    const answer=(type,key,save=false)=>{
      const event=residentLife.talk(activeId,type,key,save);
      reply.hidden=false;reply.replaceChildren();
      if(!event){reply.textContent=t(type!=='gift'?'请写 1～20 个字，不含链接、路径或密钥。':'今天的礼物都送到了');return false}
      const {taste,text,line}=event;
      if(taste)reply.append(make('small','',t(tastes[taste])));
      const addressed=book.profile.memoryOn&&book.profile.nickname?book.profile.nickname+'，':'';
      reply.append(make('p','',addressed+text));
      if(line)reply.append(make('p','lbDone','✦ '+line));
      if(save)reply.append(make('small','',t(residentLife.transient?'仅保存在本页':'已留在本机，可在「它记得」里删除')));
      const snap=book.snapshot(activeId);
      if(snap.goal.done&&sheet.querySelector('.lbGoal')){
        sheet.querySelector('.lbGoal').classList.add('done');
        sheet.querySelector('.lbGoal .lbSeal').textContent='✓ '+t('已完成');
      }
      if(type==='gift')giftCount(snap);
      refresh(activeId);
      return true;
    };
    sheet.append(heading('说一句'));
    const labels=make('div','lbTags');
    for(const [key,title] of Object.entries(tags)){
      const b=btn(title,()=>{
        if(answer('note',key)&&key==='quiet')reply.append(make('small','',t('全屋安静两小时，可在相处偏好中提前结束。')));
      });
      b.dataset.tag=key;labels.append(b);
    }
    const custom=make('form','lbCustom');
    const input=make('input','');input.type='text';input.placeholder=t('写给住客的短句，最多 20 字');
    input.setAttribute('aria-label',input.placeholder);input.autocomplete='off';input.spellcheck=false;
    input.maxLength=40;
    const save=make('input','');save.type='checkbox';save.id='life-keep';save.disabled=!book.profile.memoryOn;
    const consent=make('label','lbConsent');consent.append(save,t('只在本机留最后一句'));
    const send=btn('送出');send.type='submit';
    custom.append(input,send,consent);
    custom.onsubmit=e=>{
      e.preventDefault();
      if(answer('written',input.value,save.checked)){input.value='';save.checked=false}
    };
    sheet.append(labels,custom,reply);
    const giftTitle=heading('递东西',' '),tray=make('div','lbTray');
    for(const [key,title] of Object.entries(gifts)){
      const b=btn(title,()=>answer('gift',key));b.dataset.gift=key;
      const c=make('canvas','');c.width=96;c.height=82;c.setAttribute('aria-hidden','true');
      const ctx=c.getContext('2d');ctx.translate(48,60);ctx.scale(2.4,2.4);lifeKeepsakes.draw(ctx,key);
      b.prepend(c);tray.append(b);
    }
    function giftCount(snap){
      giftTitle.querySelector('small').textContent=snap.gifts>=3?t('今天的礼物都送到了'):t('今天还可递出')+' '+(3-snap.gifts);
      for(const b of tray.children)b.disabled=snap.gifts>=3;
    }
    giftCount(p);sheet.append(giftTitle,tray);
    lifeClips.context(sheet,activeId,p);
  }
  function render(){
    if(!dialog?.open||!activeId)return;
    if(!residentLife.slot(activeId)){close();return}
    arrivalVoice.stopClip();
    lifeCollection.unmount();sheet.replaceChildren();tip.replaceChildren();
    const p=book.snapshot(activeId);
    const stamp=make('div','lbStamp');
    stamp.append(symbol(weather[p.mood]),t(moods[p.mood]));
    const label=make('div','lbTitle');
    const h=make('h2','',residentLife.name(activeId));h.id='lbName';
    label.append(h,make('span','',t(reasons[p.reason])));
    tip.append(glyph(activeId),label,stamp);
    for(const b of dialog.querySelectorAll('[data-life-tab]'))b.setAttribute('aria-pressed',String(b.dataset.lifeTab===page));
    if(page==='today')today(p);
    if(page==='memories')memories(p);
    if(page==='friends')friends(p);
    if(page==='play')lifeCollection.mount(sheet,activeId);
    if(!selected)sheet.scrollTop=0;
    if(book.failed)sheet.prepend(make('p','lbEmpty',t('存储不可用，变更只在本页生效，旧记录可能仍在。')));
    footer();
  }
  function restoreDraft(){
    // Midnight and another window may update a wish while a note is being written.
    const field=sheet.querySelector('.lbCustom input[type=text]');
    const draft=field?.value,save=sheet.querySelector('#life-keep')?.checked;
    const focused=document.activeElement===field;
    render();
    if(field&&dialog.open){
      const next=sheet.querySelector('.lbCustom input[type=text]');
      next.value=draft;sheet.querySelector('#life-keep').checked=save&&book.profile.memoryOn;
      if(focused)next.focus();
    }
  }
  function footer(){
    dialog.dataset.day=book.day();
    dialog.querySelector('.lbFoot small').textContent=t(residentLife.transient?'仅保存在本页':
      !book.profile.memoryOn?'记忆已暂停':'本机记忆')+'  ·  '+book.day();
  }
  function open(id,tab='today',memoryId=0){
    if(!dialog||!residentLife.permitted()||!residentLife.slot(id))return;
    activeId=id;selected=memoryId;unfold=!!selected;page=tab;
    if(!dialog.open)dialog.showModal();
    render();
  }
  function refresh(id){
    if(!button)return;
    button.hidden=!id||!residentLife.permitted();
    if(button.hidden){close();return}
    if(dialog.open&&dialog.dataset.day!==book.day()){
      if(page==='play')footer();else restoreDraft();
    }
    const p=book.snapshot(id);
    button.replaceChildren(symbol(weather[p.mood]),make('span','',t('相处')+' · '+t(moods[p.mood])));
    if(dialog.open){
      if(!residentLife.slot(activeId))close();
      else{
        const state=book.snapshot(activeId);
        tip.querySelector('.lbStamp')?.replaceChildren(symbol(weather[state.mood]),t(moods[state.mood]));
        const why=tip.querySelector('.lbTitle span');
        if(why)why.textContent=t(reasons[state.reason]);
      }
    }
  }
  function invite(offer){
    if(!callout)return;
    callout.hidden=!offer;callout.replaceChildren();
    if(!offer)return;
    const yes={water:'喝口水',window:'看窗外',rps:'猜拳',photo:'合照',quad:'当裁判'};
    const action=(title,key)=>btn(title,()=>residentLife.respond(key));
    callout.append(action(yes[offer.kind],offer.kind==='quad'?'judge':'yes'));
    if(offer.kind==='quad')callout.append(action('当摄影','photo'));
    callout.append(action('下次吧','later'));
  }
  function preferences(){
    if(!config)return;
    const p=book.profile;
    config.replaceChildren(make('h3','',t('相处偏好')));
    if(book.failed)config.append(make('p','',t('存储不可用，变更只在本页生效，旧记录可能仍在。')));
    for(const [key,label] of [['memoryOn','记住我'],['goalsOn','今天的小事'],['whispers','心情低语']]){
      const line=make('label','toggle');
      const input=make('input','');input.type='checkbox';input.checked=p[key];input.id='life-'+key;
      input.onchange=()=>{residentLife.setting(key,input.checked);preferences()};
      line.append(input,t(label));config.append(line);
    }
    const line=make('label','lbPref'),select=make('select','');
    for(const [key,title] of [['quiet','安静'],['normal','正常'],['lively','活泼']])select.add(new Option(t(title),key));
    select.value=p.proactive;select.id='life-rate';select.onchange=()=>residentLife.setting('proactive',select.value);
    line.append(t('主动频率'),select);config.append(line,make('p','',t('正常档空闲 8 分钟才邀请，全屋每天最多 3 次，间隔 90 分钟。活泼档最多 5 次。')));
    if(p.quietUntil>Date.now())config.append(btn('提前结束安静时段',()=>{residentLife.setting('quietUntil',0);preferences()}));
    const input=make('input','');input.type='text';input.maxLength=16;input.autocomplete='off';input.id='life-name';
    input.placeholder=t('可选称呼，最多 8 字');input.setAttribute('aria-label',input.placeholder);
    input.disabled=!p.memoryOn;input.value=p.memoryOn?p.nickname:'';
    const row=make('div','lbPref');
    const save=btn('保存称呼',()=>{
      const ok=residentLife.setting('nickname',input.value);
      save.textContent=t(ok?'已保存':'请检查称呼');
    });
    save.disabled=!p.memoryOn;row.append(input,save);
    const wipe=btn('清除全部相处记忆',()=>confirm(wipe,'确认清除全部记忆与私藏',()=>{
      residentLife.clear();preferences();
    }),'lbDelete');
    config.append(row,make('p','',t('只记录房间小事。手写短句须另行勾选。关闭记忆会暂停记录和回想，旧记录可清除。')),
      make('p','',t('清除包括住客记忆、称呼、关系与私藏。工作手账、录音和收藏合照单独保留。')),wipe);
  }
  function mount(opts,ledger){
    ui=opts;book=ledger;config=opts.config;root=opts.host;
    root.classList.add('lbRoot');button=btn('相处',()=>open(residentLife.resident(ui.selection())),'lbOpen');
    button.id='life-open';button.setAttribute('aria-label',t('打开相处手账'));button.setAttribute('aria-haspopup','dialog');
    root.append(button);
    callout=make('div','lbInvite');callout.hidden=true;callout.setAttribute('role','group');
    callout.setAttribute('aria-label',t('住客的邀请'));root.append(callout);
    dialog=make('dialog','');dialog.id='life-book';dialog.setAttribute('aria-labelledby','lbName');
    const top=make('div','lbTop');tip=make('div','lbTip');
    const x=btn('关闭',close,'lbClose');x.setAttribute('aria-label',t('关闭相处手账'));x.replaceChildren(symbol('close'));
    top.append(tip,x);
    const nav=make('nav','lbTabs');
    for(const [key,title] of Object.entries(tabs)){
      const b=btn(title,()=>open(activeId,key));b.dataset.lifeTab=key;nav.append(b);
    }
    sheet=make('section','lbSheet');
    const foot=make('div','lbFoot');
    foot.append(make('small',''),btn('相处偏好',()=>{close();ui.settings()}));
    dialog.append(top,nav,sheet,foot);document.body.append(dialog);
    dialog.onclose=()=>{if(dialog.open)return;lifeCollection.unmount();sheet.replaceChildren();activeId=''};
    dialog.onclick=e=>{
      if(e.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)close();
    };
    const journal=document.querySelector('#daily-journal');
    if(journal){
      const link=btn('共同手账',()=>{journal.close();open(residentLife.resident(ui.selection()),'memories')},'lbJournal');
      journal.querySelector('.journalPaper')?.append(link);
    }
    preferences();refresh(residentLife.resident(ui.selection()));
  }
  function externalChange(){
    if(dialog.open)restoreDraft();
    if(config.closest('dialog')?.open&&!config.hidden)preferences();
    refresh(residentLife.resident(ui.selection()));
  }
  return {mount,open,close,card,preferences,refresh,invite,externalChange};
})();
