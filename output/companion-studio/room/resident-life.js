// A single short cue feeds the room's normal painter. Cooldowns use local
// wall time, while cue lifetimes follow the room's animation clock.
const residentLife=(()=>{
  const enabled=livingEnabled&&!rehearsalShell&&new URLSearchParams(location.search).get('life')!=='0'
    &&location.pathname!=='/studio/preview'&&!document.querySelector('#lab,#care-lab,#p4');
  const minute=60000,turns=new Map();
  let book,started=0,lastInput=0,checkAt=0,header='',visitKey='',selection,visible,notice;
  let active=null,offer=null,queue=[],away=0,revisit='',lastDay='',hasStorage=false,seenRoster='';
  const valid=id=>typeof id==='string'&&Object.hasOwn(LIFE_DATA.goals,id);
  const resident=s=>s?.id&&valid(deskPersona(s))?deskPersona(s):'';
  const roster=()=>slots.filter(s=>resident(s));
  const slot=id=>{
    const s=selection?.();
    return s&&resident(s)===id?s:roster().find(other=>resident(other)===id);
  };
  const name=id=>id==='dsh'?'DSH':CAST[id][0].split(' ')[0];
  const current=()=>resident(selection?.())||resident(roster()[0]);
  const permitted=()=>!!book&&!replayServer&&!baySeatMode&&!realtimeTrial&&!previewTrial&&!pendingTrial&&!lifePreview&&
    !(previewOnly&&paceControl.value==='test')&&demoStart===null;
  const snapshot=id=>book.snapshot(id);
  const quiet=()=>permitted()&&book.quiet();
  const idling=s=>s&&slots.includes(s)&&s.state==='idle'&&s.eggState==='idle'&&!s.position.quota&&!s.position.riseFromQuota;
  const clearFloor=s=>idling(s)&&!s.directive&&!s.reaction&&!s.after&&!s.moment&&!responseFor(s,'idle')&&
    !sharedActivityCue(s)&&!(tapSession?.slot===s&&tapSession.interact&&performance.now()-tapSession.at<2750);
  const ready=()=>permitted()&&!document.hidden&&visible()&&!picking&&!focusMode.quiet&&!livingPlus.current&&
    !living.duet&&!living.prop&&!slots.some(s=>s.id&&['waiting','error','unknown','expired'].includes(s.state));
  function choose(key,lines){
    const index=turns.get(key)||0;turns.set(key,index+1);
    return lines[index%lines.length];
  }
  function dismiss(ignored=false){
    if(ignored&&offer)book.mark(offer.id,'decline');
    if(offer)lifeBook.invite(null);
    active=offer=null;
  }
  function reset(){
    dismiss();queue=[];revisit='';checkAt=0;header='';
    lifeKeepsakes.reset();
  }
  function setting(k,v){
    if(!book.setting(k,v))return false;
    if(k==='memoryOn')visitKey='';
    reset();return true;
  }
  function edit(id,mid,pin=false){
    const ok=book.edit(id,mid,pin);
    if(ok)reset();
    return ok;
  }
  function clear(id){
    book.clear(id);reset();
    lastInput=started=Date.now();
    // Don't immediately recreate a deleted visit on the next animation frame.
    visitKey=roster().map(resident).join('|');
  }
  function say(id,text,kind='reply'){
    if(!text||!idling(slot(id)))return;
    const now=performance.now();
    if(kind==='reply'){
      dismiss();queue=queue.filter(row=>row.kind!=='reply');
    }
    queue.push({id,owner:slot(id),text,kind,until:now+14500});
    if(queue.length>5)queue.shift();
  }
  function signal(id,type,detail='',persist=false){
    if(!permitted()||!valid(id)||!slot(id))return false;
    const event=book.record(id,type,detail,persist);
    if(!event)return false;
    if(type==='note'&&detail==='quiet')reset();
    if(event.completed){
      lifeKeepsakes.celebrate(id);
      say(id,event.line,'goal');
    }
    if(type==='pat'||type==='praise'||type==='rpsWin'||type==='rpsLose')revisit=id;
    return event;
  }
  function talk(id,type,value,persist=false){
    const event=signal(id,type,value,persist);
    if(!event)return false;
    const content=LIFE_DATA.lines[id];
    const gift=type==='gift'?content.gift[value]:null;
    const label=gift?value:type==='note'&&book.tags.includes(value)?value:'note';
    const text=choose(id+'/'+label,gift?gift.lines:content.reply[label]);
    // The response is also visible in the open book. Never replay private input.
    say(id,text);
    return {...event,text,taste:gift?.taste};
  }
  function photo(ids){
    for(const id of new Set(ids))signal(id,'photo');
  }
  function together(group,kind){
    if(!permitted()||document.hidden||!visible()||focusMode.quiet||group.length<2)return;
    if(group.every(idling))book.together(group.map(resident),kind);
  }
  function sequels(people){
    if(!permitted()||book.quiet()||!book.profile.memoryOn||document.hidden||!visible()||
       !people.every(idling)||people.length<2)return [];
    const result=[];
    for(const a of people){
      const id=resident(a);
      for(const pair of book.pairs(id)){
        const b=people.find(s=>resident(s)===pair.other);
        if(!b||id>=pair.other||pair.stage<2)continue;
        const [one,two]=pair.episodes%2?[b,a]:[a,b];
        const lineA=LIFE_DATA.lines[resident(one)].duet[0].replace('{who}',name(resident(two)));
        result.push({a:one.id,b:two.id,one,two,lineA,lineB:LIFE_DATA.lines[resident(two)].duet[1]});
      }
    }
    return result;
  }
  function mount(opts){
    if(!enabled||displayWorker||baySeatMode)return;
    ({selection,visible,notice}=opts);
    let store;
    try{store=localStorage;hasStorage=true}catch{}
    book=createLifeLedger(LIFE_DATA,store);
    lastInput=started=Date.now();
    lifeBook.mount(opts,book);
    if(store)window.addEventListener('storage',e=>{
      if(e.storageArea!==store||e.key!==null&&e.key!=='qiguang.life.v1')return;
      // Clearing a note in another window must also remove pending recalls.
      book.reload();reset();started=lastInput=Date.now();
      lifeBook.externalChange();
    });
    const touch=()=>{lastInput=Date.now()};
    for(const type of ['pointerdown','keydown','wheel'])document.addEventListener(type,touch,{capture:true,passive:true});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){away=Date.now();dismiss(true);queue=[]}
      else{
        if(away&&Date.now()-away>=3*minute)revisit=current();
        away=0;touch();
      }
    });
  }
  function attendance(people){
    const ids=people.map(resident),key=ids.join('|'),day=book.day();
    if(lastDay!==day){lastDay=day;visitKey='';reset()}
    if(visitKey===key)return;
    visitKey=key;
    for(const id of new Set(ids)){
      const before=snapshot(id).lastVisit;
      if(book.visit(id)&&before&&before!==day)revisit=id;
    }
    book.together(ids);
  }
  function invite(id,kind,now,t){
    offer={id,kind,owner:slot(id)};
    book.mark(id,'invite');
    active={id,owner:offer.owner,kind:'invite',text:kind==='quad'?'人到齐了！你来当裁判，还是帮忙拍一张？':LIFE_DATA.lines[id].invite[kind],until:t+18000};
    lifeBook.invite(offer);
  }
  function respond(action){
    if(!offer)return false;
    const {id,kind,owner:s}=offer;
    const can=ready()&&resident(s)===id&&clearFloor(s)&&roster().every(idling)&&!quiet();
    dismiss(action==='later');lastInput=Date.now();
    if(!can||action==='later')return false;
    if(action==='photo'||kind==='photo'&&action==='yes'){lifePhoto.take();return true}
    if(kind==='rps'&&action==='yes'){
      if(livingPlus.perform(s,'rps'))return true;
      notice(I18n.t('等住客站稳再猜拳吧'));return false;
    }
    if(action==='judge'){
      const layout=currentSharedLayout(),people=roster();
      if(!gathering&&people.length===4&&layout?.social?.board&&people.every(clearFloor)){
        initiateInvitation(layout,people,slots,activityClock,'off',false,Math.random,(performance.now()-start)/1000);
        if(gathering?.kind==='board'){
          say(id,'裁判就位，全员上桌！');return true;
        }
      }
      say(id,'裁判先坐，我去找找那副牌。');
      return false;
    }
    const tea=kind==='water',target=tea?stationFor('tea'):POINTS.window?'window':null;
    if(target&&!s.position.social&&!targetTaken(s,target)&&setDestination(s.position,target,tea?'tea':'roam'))s.position.nextAt=0;
    say(id,tea?'碰一下杯，慢慢喝。':'看那束光，刚刚又挪了一点。');
    return true;
  }
  function background(people,now,t){
    if(!people.length||book.quiet()||document.querySelector('dialog[open]')||
       !people.every(clearFloor)||people.some(s=>s.position.social)||now-book.lastSpeech<20*minute)return;
    if(now-lastInput>=8*minute){
      const s=people.find(s=>book.canInvite(resident(s)));
      if(s){
        const id=resident(s);
        const kinds=['water','window','rps','photo'];
        let kind=kinds[(Math.floor(Date.parse(lastDay)/86400000)+book.ids.indexOf(id))%4];
        if(people.length===4)kind='quad';
        else if(kind==='rps'&&!livingPlus.available(s,'rps'))kind='water';
        invite(id,kind,now,t);return;
      }
    }
    if(now-lastInput<6500||now-started<12000)return;
    const id=revisit&&people.some(s=>resident(s)===revisit)?revisit:resident(people[0]);
    const p=snapshot(id),lines=LIFE_DATA.lines[id];
    if(book.profile.memoryOn&&p.reflections<2&&now-p.recallAt>=20*minute){
      let text;
      if(people.length===1&&p.pairs.some(r=>r.stage>=2)&&now-started>=30*minute&&now-book.lastSpeech>=30*minute){
        const friend=p.pairs.find(r=>r.stage>=2);
        text=lines.mention.replace('{who}',name(friend.other));
      }else if(revisit===id){
        const past=p.memories.find(m=>lines.recall[m.type]&&
          (m.day!==lastDay||['visitStreak','returnAfter'].includes(m.type)||m.n>1));
        if(past)text=lines.recall[past.type];
      }
      if(text){
        revisit='';book.mark(id,'recall');
        active={id,owner:slot(id),kind:'recall',text,until:t+4300};return;
      }
    }
    if(book.profile.whispers&&now-Math.max(started,book.lastWhisper)>=50*minute){
      book.mark(id,'whisper');
      active={id,owner:slot(id),kind:'whisper',text:choose(id+'/'+p.mood,lines.mood[p.mood]),until:t+3800};
    }
  }
  function frame(t){
    if(!book)return;
    const now=Date.now();
    if(!permitted()||document.hidden||!visible()){
      if(active||queue.length){dismiss(permitted());queue=[]}
      if(!permitted()&&header){lifeBook.refresh('');header=''}
      return;
    }
    // The end of a long focus session is not an invitation to speak.
    if(focusMode.quiet)lastInput=now;
    const people=roster();
    const signature=people.map(resident).join('|');
    const tick=!header||now>=checkAt||signature!==seenRoster||now<checkAt-1000;
    seenRoster=signature;
    if(tick){
      checkAt=now+1000;
      // Don't turn a pending confirmation left open overnight into a new
      // visit. The calendar rolls the next time the room is available.
      if(!focusMode.quiet&&!people.some(s=>s.state==='waiting'||s.state==='error'))attendance(people);
      const id=current(),mark=id+'|'+book.revision+'|'+Math.floor(now/minute);
      if(mark!==header){header=mark;lifeBook.refresh(id)}
    }
    if(active&&(t>=active.until||!ready()||resident(active.owner)!==active.id||!clearFloor(active.owner)||
       offer&&(book.quiet()||!people.every(idling))))dismiss(!!offer);
    if(queue.length&&(!people.every(s=>!['waiting','error','expired','unknown'].includes(s.state))||
        focusMode.quiet))queue=[];
    if(active||!ready())return;
    if(queue.length){
      queue=queue.filter(r=>r.until>t&&resident(r.owner)===r.id&&idling(r.owner));
      const index=queue.findIndex(r=>clearFloor(r.owner));
      if(index!==-1){
        active=queue.splice(index,1)[0];active.until=t+3700;return;
      }
    }
    if(tick)background(people,now,t);
  }
  function line(s){
    return active&&active.owner===s&&active.id===resident(s)&&s.state==='idle'&&!s.directive?active.text:null;
  }
  return {enabled,mount,frame,signal,line,photo,slot,valid,roster,resident,name,snapshot,talk,clear,edit,
    respond,setting,together,sequels,quiet,permitted,day:()=>book?.day(),close:()=>lifeBook.close(),
    card:s=>{if(book)lifeBook.card(s)},collect:(id,k,n)=>permitted()?book.collect(id,k,n):0,
    recovered:s=>{if(permitted()&&resident(s))book.feel(resident(s),'relief')},
    get transient(){return !book||!hasStorage||book.failed||!permitted()},
    get speaking(){return !!active},get invitation(){return offer},get revision(){return book?.revision}};
})();
