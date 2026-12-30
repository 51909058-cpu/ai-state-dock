// Only the event vocabulary below crosses the storage boundary. This module
// never receives a slot, a message, a custom source name or a display string.
function createLifeLedger(data,storage,wall=()=>Date.now()){
  const key='qiguang.life.v1',minute=60000;
  const ids=Object.keys(data.goals),known=id=>ids.includes(id);
  const events=['firstMet','visitDay','visitStreak','returnAfter','pat','praise','rpsWin','rpsLose',
    'gift','goalDone','photo','duet','prop','note'];
  const gifts=['tea','rice','pastry','snack','flower','warmer'];
  const tags=['tired','good','comfort','cheer','quiet','later'];
  const items=['private','pieces','match','seek'];
  const milestones=[3,7,30];
  const pad=n=>String(n).padStart(2,'0');
  const day=(d=new Date(wall()))=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  const date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))?v:'';
  const number=v=>Number.isSafeInteger(v)&&v>0?v:0;
  const count=v=>Math.min(number(v),999999);
  const pairKey=(a,b)=>[a,b].sort().join('|');
  const roll=(id,name)=>Math.floor(Date.parse(name)/86400000)+ids.indexOf(id);
  const goalFor=(id,name)=>data.goals[id][roll(id,name)%data.goals[id].length];
  function safeText(v,limit){
    if(typeof v!=='string')return '';
    const text=v.trim();
    // Reject common accidental pastes of paths, markup, credentials or URLs.
    return [...text].length<=limit&&!/[<>\u0000-\u001f\u007f\\/@%]|(?:sk-|api.?key|password|bearer\s|token\s*[=:])/i.test(text)?text:'';
  }
  function memory(id,row){
    if(!date(row?.day)||!events.includes(row.type)||!number(row.id))return null;
    const {type,detail}=row;
    const ok=type==='gift'?gifts.includes(detail):type==='note'?tags.includes(detail):
      type==='goalDone'?data.goals[id].some(g=>g.id===detail):type==='duet'?known(detail):false;
    return {id:row.id,day:row.day,type,detail:ok?detail:'',n:count(row.n),pinned:row.pinned===true};
  }
  function person(id,r={}){
    const p={firstMet:date(r?.firstMet),lastVisit:date(r?.lastVisit),date:date(r?.date),
      memories:(Array.isArray(r?.memories)?r.memories:[]).slice(0,30).map(m=>memory(id,m)).filter(Boolean),
      goalDone:r?.goalDone===true,note:safeText(r?.note,20),collection:{}};
    for(const k of ['visits','days','pat','praise','rpsWin','rpsLose','streak','best','playerStreak',
      'playerBest','gifts','reflections','goals','games','seq'])p[k]=count(r?.[k]);
    for(const k of ['recallAt','inviteAt','declinedAt','goalAt'])p[k]=number(r?.[k]);
    for(const k of items)p.collection[k]=count(r?.collection?.[k]);
    p.seq=Math.max(p.seq,...p.memories.map(m=>m.id));
    if(!p.memories.some(m=>m.type==='note'&&!m.detail))p.note='';
    return p;
  }
  function restore(){
    let src;
    try{src=JSON.parse(storage?.getItem(key)||'null')}catch{}
    if(src?.version!==1)src={};
    const v=src.profile;
    const profile={memoryOn:v?.memoryOn!==false,goalsOn:v?.goalsOn!==false,whispers:v?.whispers!==false,
      nickname:safeText(v?.nickname,8),quietUntil:number(v?.quietUntil),
      proactive:['normal','lively','quiet'].includes(v?.proactive)?v.proactive:'normal'};
    const residents={},pairs={};
    for(const id of ids){
      if(src.residents?.[id])residents[id]=person(id,src.residents[id]);
      for(const other of ids)if(id<other){
        const k=pairKey(id,other),p=src.pairs?.[k];
        if(p)pairs[k]={shared:count(p.shared),day:date(p.day),episodes:count(p.episodes)};
      }
    }
    return {version:1,profile,residents,pairs,lastInvite:number(src.lastInvite),
      lastSpeech:number(src.lastSpeech),lastWhisper:number(src.lastWhisper)};
  }
  const db=restore();
  let session={},feelings={},clocks={},revision=0,failed=false;
  const times=()=>profile.memoryOn?db:clocks;
  const profile=db.profile;
  const current=()=>profile.memoryOn?db.residents:session;
  function reload(){
    const next=restore();
    Object.assign(profile,next.profile);
    Object.assign(db,next,{profile});
    session={};clocks={};feelings={};failed=false;revision++;
  }
  function save(setting=false){
    revision++;
    // A failed write may just mean the origin is full. Retry subsequent
    // changes so deleting a note or clearing history can free space.
    if(storage&&(profile.memoryOn||setting)){
      try{storage.setItem(key,JSON.stringify(db));failed=false}catch{failed=true}
    }
  }
  function get(id){
    if(!known(id))throw new RangeError('Unknown resident');
    const p=current()[id]??=person(id),today=day();
    if(p.date!==today){
      p.date=today;p.goalDone=false;p.gifts=0;p.reflections=0;
      p.streak=p.playerStreak=0;delete feelings[id];
    }
    return p;
  }
  function remember(p,type,detail='',n=0){
    if(!profile.memoryOn||!events.includes(type))return;
    const m={id:++p.seq,type,day:p.date,detail,n,pinned:false};
    const index=p.memories.findLastIndex(row=>!row.pinned);
    if(p.memories.length>=30){
      const drop=p.memories.splice(index<0?p.memories.length-1:index,1)[0];
      if(drop.type==='note'&&!drop.detail)p.note='';
    }
    p.memories.unshift(m);
    return m;
  }
  function visit(id){
    const p=get(id),today=p.date;
    if(!profile.memoryOn||p.lastVisit===today)return false;
    const gap=(Date.parse(today)-Date.parse(p.lastVisit))/86400000;
    if(!p.firstMet){p.firstMet=today;remember(p,'firstMet')}
    p.days=gap===1?p.days+1:1;p.visits++;p.lastVisit=today;
    remember(p,'visitDay');
    if(gap>1)remember(p,'returnAfter','',Math.min(gap,9999));
    if(milestones.includes(p.days))remember(p,'visitStreak','',p.days);
    save();return true;
  }
  function together(people,kind='day'){
    if(!profile.memoryOn)return;
    const group=[...new Set(people.filter(known))],today=day();
    let changed=false;
    for(const a of group)for(const b of group)if(a<b){
      const p=db.pairs[pairKey(a,b)]??={day:'',shared:0,episodes:0};
      if(kind==='day'){
        if(p.day===today)continue;
        p.day=today;
      }else{
        if(kind==='duet')p.episodes++;
        for(const [one,other] of [[a,b],[b,a]]){
          const r=get(one);
          if(!r.memories.some(m=>m.type==='duet'&&m.detail===other&&m.day===today))remember(r,'duet',other);
        }
      }
      p.shared++;changed=true;
    }
    if(changed)save();
  }
  function pairs(id){
    if(!profile.memoryOn)return [];
    return ids.filter(b=>id!==b&&db.pairs[pairKey(id,b)]).map(other=>{
      const p=db.pairs[pairKey(id,other)];
      return {...p,other,stage:p.shared>=8?3:p.shared>=4?2:p.shared>=2?1:0};
    }).sort((a,b)=>b.shared-a.shared);
  }
  function feel(id,reason){
    const p=get(id),now=wall();
    let level=1;
    if(reason==='rpsLose'){
      if(p.playerStreak<3)return;
      level=-1;
    }else if(reason==='pat'||reason==='praise'){
      const f=feelings[id];
      if(f?.level>0&&now<f.until)level=2;
    }
    const timed=['pat','praise','gift'].includes(reason);
    feelings[id]={reason,level,until:now+(timed?20:30)*minute};
    revision++;
  }
  function mood(id,p){
    const f=feelings[id],now=wall(),hour=new Date(now).getHours();
    if(f&&now<f.until+Math.max(0,f.level-1)*30*minute)
      return {mood:f.level<0?'rainy':'sunny',reason:f.reason};
    if(hour>=23||hour<5)return {mood:'sleepy',reason:'late'};
    if(profile.goalsOn&&!p.goalDone&&roll(id,p.date)%5===Math.floor(hour/4)%5)
      return {mood:'hopeful',reason:'wish'};
    return {mood:'cloudy',reason:'ordinary'};
  }
  function snapshot(id){
    const p=get(id);
    const warmth=p.visits+Math.min(p.pat+p.praise,6)+p.goals+p.games+Math.min(5,p.rpsWin+p.rpsLose);
    const goal=goalFor(id,p.date);
    return {...p,...mood(id,p),bond:[2,6,14].filter(limit=>warmth>=limit).length,
      goal:{...goal,done:p.goalDone,enabled:profile.goalsOn},pairs:pairs(id)};
  }
  function record(id,type,detail='',persist=false){
    if(!known(id)||![...events,'draw','written','private','match','seek'].includes(type))return false;
    const p=get(id),now=wall();
    if(type==='gift'){
      if(!gifts.includes(detail)||p.gifts>=3)return false;
      p.gifts++;remember(p,type,detail);feel(id,type);
    }else if(type==='note'||type==='written'){
      if(type==='note'&&tags.includes(detail)){
        remember(p,type,detail);
        if(detail==='quiet')profile.quietUntil=now+120*minute;
      }else{
        if(!safeText(detail,20))return false;
        if(persist&&profile.memoryOn){
          p.memories=p.memories.filter(m=>m.type!=='note'||m.detail);
          p.note=safeText(detail,20);remember(p,'note');
        }
      }
    }else if(type==='pat'||type==='praise'){
      p[type]++;feel(id,type);remember(p,type,'',p[type]);
    }else if(['rpsWin','rpsLose','draw'].includes(type)){
      p.streak=type==='rpsWin'?p.streak+1:0;p.best=Math.max(p.streak,p.best);
      p.playerStreak=type==='rpsLose'?p.playerStreak+1:0;p.playerBest=Math.max(p.playerStreak,p.playerBest);
      if(type!=='draw'){
        p[type]++;remember(p,type,'',p.streak||p.playerStreak);feel(id,type);
      }
    }else if(type==='photo'||type==='prop')remember(p,type);
    else if(['private','match','seek'].includes(type))p.games++;
    else return false;
    const goal=goalFor(id,p.date);
    const condition=type==='gift'?'gift:'+detail:(type==='rpsWin'?'rps_win':type)+':1';
    const completed=profile.goalsOn&&!p.goalDone&&condition===goal.condition;
    let line='';
    if(completed){
      p.goalDone=true;p.goals++;remember(p,'goalDone',goal.id);feel(id,'goalDone');
      if(!p.goalAt||now-p.goalAt>=20*minute)line=goal.doneLines[p.goals%goal.doneLines.length];
      p.goalAt=now;
    }
    save();return {completed,line};
  }
  function collect(id,k,n=0){
    if(!items.includes(k)||!Number.isSafeInteger(n))return 0;
    const c=get(id).collection;
    if(n){c[k]=count(c[k]+n);save()}
    return c[k];
  }
  function edit(id,mid,pin=false){
    const p=get(id),m=p.memories.find(m=>m.id===mid);
    if(!m)return false;
    if(pin){
      if(!m.pinned&&p.memories.filter(row=>row.pinned).length>=3)return false;
      m.pinned=!m.pinned;
    }else{
      if(m.type==='note'&&!m.detail)p.note='';
      p.memories=p.memories.filter(row=>row!==m);
    }
    save();return true;
  }
  function clear(id){
    const remove=known(id)?[id]:ids;
    for(const i of remove){
      delete db.residents[i];delete session[i];delete feelings[i];
      for(const k of Object.keys(db.pairs))if(k.split('|').includes(i))delete db.pairs[k];
      for(const p of Object.values(db.residents))p.memories=p.memories.filter(m=>m.type!=='duet'||m.detail!==i);
    }
    if(!known(id)){profile.nickname='';db.lastInvite=db.lastSpeech=db.lastWhisper=0;clocks={}}
    save(true);
    if(failed&&!known(id)){
      try{storage.removeItem(key);failed=false}catch{}
    }
  }
  function setting(k,v){
    if(k==='nickname'){
      if(v&&!safeText(v,8)||!profile.memoryOn)return false;
      profile.nickname=safeText(v,8);
    }else if(k==='proactive'&&['quiet','normal','lively'].includes(v))profile[k]=v;
    else if(['memoryOn','whispers','goalsOn'].includes(k)&&typeof v==='boolean'){
      if(k==='memoryOn'&&v!==profile.memoryOn){session={};feelings={};clocks={}}
      profile[k]=v;
    }else if(k==='quietUntil'&&v===0)profile.quietUntil=0;
    else return false;
    save(true);return true;
  }
  const quiet=()=>profile.proactive==='quiet'||wall()<profile.quietUntil;
  function canInvite(id){
    const now=wall(),p=get(id);
    if(quiet()||(times().lastInvite&&now-times().lastInvite<90*minute)||
      (p.declinedAt&&now-p.declinedAt<240*minute))return false;
    const today=r=>r?.inviteAt&&day(new Date(r.inviteAt))===p.date;
    return !today(p)&&Object.values(current()).filter(today).length<(profile.proactive==='lively'?5:3);
  }
  function mark(id,kind){
    const p=get(id),now=wall();
    if(kind==='decline')p.declinedAt=now;
    else{
      if(kind==='invite')p.inviteAt=times().lastInvite=now;
      if(kind==='recall'){p.reflections++;p.recallAt=now}
      if(kind==='whisper')times().lastWhisper=now;
      times().lastSpeech=now;
    }
    save();
  }
  return {day,reload,record,visit,together,pairs,feel,snapshot,collect,edit,clear,setting,quiet,canInvite,mark,
    profile,ids,gifts,tags,get revision(){return revision},get failed(){return failed},
    get lastSpeech(){return times().lastSpeech||0},get lastWhisper(){return times().lastWhisper||0}};
}
