const invitationLines={board:'来打一局牌？',console:'要不要双打？'};
const sofaConversations=[['今天过得怎么样？','挺好，就想在这儿坐会儿。'],['给你留了杯茶。','正好，我想歇一会儿。']];
const codingLines=['一起看看这段？','我来核对一下。','先把这一段拆开。','好，我接着写。'];
const sharedActivityDurations={mail:15,voyage:16,stars:19,musicCircle:20,board:36,watch:31,console:31,chat:18,story:24,pcgame:36};
const residentStories={
  gpt:'刚才院子里，风把一片叶子送到窗台。',
  claude:'我夹了张书签，想把这页念给你们听。',
  deepseek:'我负责吃饭。洗碗能外包吗？',
  dsh:'我把最后一碗饭保温了，等晚归的人。',
  gemini:'我画了十版猫，最后一版跑了。',
  glm:'我把零食藏进尾巴里，谁又翻过了？',
  qwen:'今天茶行不收钱，讲个故事就行。',
  kimi:'唱片里有一小段，像下雨前的安静。',
  grok:'那局我又输了一回。好吧，是三回。',
  doubao:'我把软一点的那块点心留给你。',
  minimax:'别看镜头，我最想拍你们忘了镜头的时候。'
};
const storyReplies=['然后呢？我还想听。','这段我记住了。','下次也叫我一起。'];
const pcGameStageTime=12;
let socialLayout=null, gathering=null, nextActivity=0, nextInvitation=0;
let quietTurn=0, nextGame='board', nextPcGame=0, codingTogether=null, discussionReadyAt=null;

function seatedGuest(slot){
  return slot.directive?.mode!=='pick'&&movementArrived(slot.position)&&slot.position.sit>.64;
}

function releaseGuest(slot,slots,t){
  const actor=slot.position;
  actor.social=false;
  actor.socialLine='';
  actor.cardReach=0;
  if(actor.lastState!=='idle')return;
  if(movementArrived(actor)&&['watch','chat','story','board','console','stars','musicCircle','mail','voyage'].includes(actor.activity)){
    actor.activity='rest';
    actor.nextAt=t+8;
  }else setDestination(actor,...idleDestination(slot,slots,gathering.kind!=='pcgame'));
}

function boardRound(t,realTime=t){
  if(gathering?.kind!=='board'||gathering.phase!=='active')return null;
  const seated=gathering.members.filter(seatedGuest);
  if(seated.length<2)return null;
  const elapsed=realTime-gathering.realStarted;
  const turn=Math.floor(elapsed/6);
  const part=turn===gathering.turn?Math.min(1,(realTime-gathering.turnAt)/2):(elapsed%6)/6;
  if(gathering.cardTurn!==turn||(!seated.includes(gathering.cardPlayer)&&part<.19)){
    const player=seated[turn%seated.length];
    gathering.cardTurn=turn;
    gathering.cardPlayer=player;
    gathering.cardSeat=player.position.node;
  }
  return {player:gathering.cardPlayer,seat:gathering.cardSeat,turn,part};
}

function boardCardMotion(part){
  const ease=value=>{
    const t=Math.max(0,Math.min(1,value));
    return t*t*(3-2*t);
  };
  const extend=ease(part/.19);
  const retract=ease((part-.19)/.22);
  return {
    reach:extend*(1-retract),
    released:part>=.19,
    flight:ease((part-.19)/.23)
  };
}

function finishGathering(slots,t,delay){
  for(const slot of gathering.members){
    if(slots.includes(slot))releaseGuest(slot,slots,t);
  }
  gathering=null;
  nextActivity=t+delay;
}

function openSeats(seats,members,slots){
  const occupied=new Set(slots.filter(slot=>slot.id&&!members.includes(slot)).map(slot=>slot.position.goal));
  for(const slot of slots)if(slot.id&&!members.includes(slot)&&slot.position.sit>.001)occupied.add(slot.position.node);
  return seats.filter(seat=>!occupied.has(seat));
}

function startQuietGathering(layout,guests,slots,t,mode,realTime,requested){
  const cycle=mode==='off'?['musicCircle','chat','story']:['chat','watch','stars','musicCircle','story'];
  if(layout.social.mail)cycle.unshift('mail');
  if(layout.social.voyage&&mode!=='off')cycle.unshift('voyage');
  const kind=requested||cycle[quietTurn++%cycle.length];
  const seats=openSeats(layout.social[kind==='stars'?(layout===sharedLayouts.quad?'watch':'board'):['story','musicCircle'].includes(kind)?'chat':kind],guests,slots);
  const members=guests.slice().sort((a,b)=>a.position.x-b.position.x).slice(0,seats.length);
  if(members.length<2){nextActivity=t+8;return;}
  members.forEach(slot=>{slot.position.social=true;});
  const vacant=seats.slice(),kept=new Map();
  for(const slot of members){
    const index=vacant.indexOf(slot.position.node);
    if(index>=0)kept.set(slot,vacant.splice(index,1)[0]);
  }
  const queue=members.map(slot=>({slot,seat:kept.get(slot)||vacant.shift()}))
    .sort((a,b)=>Number(b.slot.position.node===b.seat)-Number(a.slot.position.node===a.seat));
  const {slot,seat}=queue.shift();
  setDestination(slot.position,seat,kind);
  gathering={kind,members,queue,joinAt:realTime+1.8,phase:'joining'};
}

function startPcGame(layout,available,slots,t,testing){
  const members=available.filter(slot=>layout.monitors[slots.indexOf(slot)]);
  if(members.length<2)return false;
  for(const slot of members){
    slot.position.social=true;
    setDestination(slot.position,'desk'+slots.indexOf(slot),'pcgame');
  }
  gathering={kind:'pcgame',members,phase:'seating',workers:new Map()};
  nextPcGame=t+(testing?44:82);
  return true;
}

function pcGameMatch(slots,t,realTime=t){
  if(gathering?.kind!=='pcgame')return null;
  const started=gathering.phase==='active';
  const elapsed=started?realTime-gathering.realStarted:0;
  const players=started?gathering.members.filter(seatedGuest):gathering.members;
  return {members:gathering.members,players:players.map(slot=>slots.indexOf(slot)),started,elapsed,
    visualTime:started?realTime-gathering.realStarted:0,
    progress:elapsed%pcGameStageTime/pcGameStageTime,celebrating:Boolean(gathering.cheer)};
}

function initiateInvitation(layout,guests,slots,t,mode,testing,random,realTime,requested){
  const kind=requested||(layout.social.console&&['auto','game'].includes(mode)?nextGame:'board');
  const seats=layout.social[kind==='console'?'watch':'board'];
  const host=guests[Math.floor(random()*guests.length)];
  const others=guests.filter(slot=>slot!==host).sort((a,b)=>
    dist([a.position.x,a.position.y],[host.position.x,host.position.y])-
    dist([b.position.x,b.position.y],[host.position.x,host.position.y]));
  const near=others.find(guest=>{
    const approach=invitationPoint(host.position,guest.position,slots);
    return approach&&setDestination(host.position,approach,'invite',{avoidPoints:avoidFootprints(host.position,slots)});
  });
  if(!near){nextInvitation=t+12;return;}
  const ordered=[near,...others.filter(guest=>guest!==near)];
  const members=[host,...(kind==='board'?ordered:ordered.slice(0,seats.length-1))];
  for(const slot of members)slot.position.social=true;
  gathering={kind,host,members,seats,phase:'approach',cueUntil:realTime+37,trial:Boolean(requested)};
  if(kind==='board'){
    gathering.workers=new Map();
    gathering.arrivals=new Map();
  }
  nextGame=kind==='board'?'console':'board';
  nextInvitation=t+(testing?49:118)+random()*(testing?9:28);
}

function acceptInvitation(slots,realTime,random){
  const {host,members}=gathering;
  const candidates=[host,...members.slice(1).filter(()=>gathering.trial||random()<.76)];
  const seats=openSeats(gathering.seats,candidates,slots);
  const party=candidates.length>1&&seats.length>1?candidates.slice(0,seats.length):[];
  gathering.party=party.sort((a,b)=>a.position.x-b.position.x);
  for(const slot of members){
    if(slot!==host)slot.position.socialLine=party.includes(slot)?cueDefaults.accept:cueDefaults.pass;
  }
  host.position.socialLine=party.length?cueDefaults.saveSeat:cueDefaults.nextTime;
  gathering.phase='answer';
  gathering.cueUntil=realTime+2.8;
}

function joinAfterWork(layout,slots,states,t,random){
  const {kind,workers,arrivals,members,seats,phase,until}=gathering;
  for(const [i,slot] of slots.entries()){
    if(!slot.id||slot.directive)continue;
    const state=states[i], previous=workers.get(slot);
    if(WORK.has(state))workers.set(slot,'working');
    else if(state==='done'&&previous==='working')workers.set(slot,'finished');
    else if(state==='idle'&&(previous==='finished'||(kind==='pcgame'&&previous==='working'))){
      if(phase!=='active')continue;
      workers.delete(slot);
      if(members.includes(slot)||until-t<(kind==='pcgame'?10:8))continue;
      const destination=kind==='board'?openSeats(seats,[slot],slots)[0]:layout.monitors[i]&&'desk'+i;
      if(!destination||random()>=.6)continue;
      slot.position.social=true;
      setDestination(slot.position,destination,kind);
      members.push(slot);
      arrivals?.set(slot,null);
    }else if(state!=='done')workers.delete(slot);
  }
}

function advancePcCelebration(t,random,realTime){
  if(gathering.cheer&&realTime>=gathering.cheer.until)gathering.cheer=null;
  if(gathering.phase!=='active'||gathering.checkedCelebration||realTime-gathering.realStarted<2*pcGameStageTime)return;
  gathering.checkedCelebration=true;
  if(random()<.38){
    const speaker=gathering.members.find(slot=>!slot.position.path.length);
    gathering.cheer={speaker,started:realTime,until:realTime+2};
  }
}

function pcGameCheer(slot,t){
  if(!gathering?.cheer||!gathering.members.includes(slot)||slot.position.path.length)return 0;
  const {started,until}=gathering.cheer;
  const progress=(t-started)/(until-started);
  return Math.sin(progress*Math.PI)*Math.abs(Math.sin(progress*3*Math.PI));
}

function advanceGathering(slots,available,t,mode,random,realTime){
  const {kind,host,members,phase,until}=gathering;
  if(kind==='board'&&phase==='approach'){
    for(const slot of available){
      if(members.includes(slot))continue;
      slot.position.social=true;
      members.push(slot);
    }
  }
  // Keep the spot open until the choice is committed. Larger groups keep playing.
  const held=members.find(s=>s.directive?.mode==='pick');
  const remaining=members.filter(slot=>available.includes(slot));
  if(held&&remaining.length===members.length-1&&(phase!=='active'||remaining.length<2)){
    const step=t-(gathering.pauseAt??t);
    const seconds=realTime-(gathering.pauseSeconds??realTime);
    gathering.pauseAt=t;gathering.pauseSeconds=realTime;
    if(gathering.until!=null)gathering.until+=step;
    for(const field of ['cueUntil','joinAt','waitSince','realStarted','turnAt']){
      if(gathering[field]!=null)gathering[field]+=seconds;
    }
    return;
  }
  gathering.pauseAt=null;gathering.pauseSeconds=null;
  const playing=kind==='pcgame'&&phase==='active'?remaining.filter(seatedGuest):remaining;
  if((['watch','voyage'].includes(kind)&&mode==='off')||(kind==='console'&&['off','on'].includes(mode))||
      playing.length<2||(!['active','seating','joining'].includes(phase)&&
        (!remaining.includes(host)||(kind!=='board'&&remaining.length!==members.length)))){
    finishGathering(slots,t,9);
    return;
  }
  for(const slot of members){
    if(slot!==held&&!remaining.includes(slot)&&slots.includes(slot)){
      releaseGuest(slot,slots,t);
      gathering.arrivals?.delete(slot);
    }
  }
  gathering.members=held?members.filter(s=>s===held||remaining.includes(s)):remaining;
  if(phase==='joining'){
    if(realTime<gathering.joinAt)return;
    for(const {slot,seat} of gathering.queue){
      if(remaining.includes(slot))setDestination(slot.position,seat,kind);
    }
    gathering.phase='seating';
    return;
  }
  if(phase==='approach'){
    const guest=remaining.find(s=>s!==host);
    // Talk across a doorway instead of occupying the guest's approach marker.
    const nearby=dist(trafficFoot(host.position).p,trafficFoot(guest.position).p)<78;
    if(movementArrived(host.position)&&(movementArrived(guest.position)||nearby)){
      host.position.socialLine=kind==='board'&&remaining.length>2?cueDefaults.inviteAll:invitationLines[kind];
      gathering.phase='offer'; gathering.cueUntil=realTime+3.2;
    }else if(realTime>=gathering.cueUntil)finishGathering(slots,t,9);
    return;
  }
  if(phase==='seating'){
    if(remaining.every(s=>seatedGuest(s)&&s.position.sit>.995&&s.position.activity===kind)){
      gathering.phase='active'; gathering.started=t;
      gathering.realStarted=realTime;
      gathering.until=t+sharedActivityDurations[kind];
    }
    return;
  }
  if(phase==='active'){
    const elapsed=realTime-gathering.realStarted;
    if(t>=until&&(!['musicCircle','stars','mail','voyage'].includes(kind)||elapsed>=14)&&(kind==='story'?elapsed>=12:kind!=='chat'||elapsed>=9)){
      if(!gathering.trial)residentLife.together(remaining,'activity');
      finishGathering(slots,t,11);return;
    }
    if(kind==='board'){
      const turn=Math.floor(elapsed/6);
      if(turn!==gathering.turn){gathering.turn=turn;gathering.turnAt=realTime;}
      const round=boardRound(t,realTime);
      const firstPlayers=remaining.filter(slot=>!slot.position.path.length);
      const speaker=elapsed<2.5?firstPlayers[0]:elapsed>=3&&elapsed<5.5?firstPlayers[1]:null;
      for(const slot of remaining){
        slot.position.cardReach=slot===round?.player?boardCardMotion(round.part).reach:0;
        slot.position.socialLine=slot===speaker?(elapsed<2.5?cueDefaults.play:cueDefaults.follow):'';
      }
      for(const [guest,arrivedAt] of gathering.arrivals){
        if(guest.position.path.length)continue;
        if(arrivedAt===null){
          gathering.arrivals.set(guest,realTime);
          gathering.until=Math.max(gathering.until,t+7);
        }else if(realTime-arrivedAt>=5){
          gathering.arrivals.delete(guest);
          continue;
        }
        const sinceArrival=realTime-(arrivedAt??realTime);
        const companion=remaining.find(slot=>slot!==guest&&!slot.position.path.length);
        if(sinceArrival<2.7)guest.position.socialLine=cueDefaults.join;
        else if(companion)companion.position.socialLine=cueDefaults.deal;
      }
    }else if(kind==='mail'||kind==='voyage'){
      commonPerformance(remaining,kind,elapsed);
    }else if(kind==='musicCircle'||kind==='stars'){
      groupPerformance(remaining,kind,elapsed);
    }else if(kind==='story'){
      const turn=Math.floor((elapsed-.7)/3.2);
      const storyteller=remaining.find(slot=>slot===gathering.storyteller)||remaining[quietTurn%remaining.length];
      gathering.storyteller=storyteller;
      const speakers=[storyteller,...remaining.filter(slot=>slot!==storyteller)];
      for(const slot of remaining){
        slot.position.socialLine=slot!==speakers[turn]?'':turn===0?residentStories[outfitKey(slot)]||residentStories[slot.id]:storyReplies[turn-1];
      }
    }else if(kind==='chat'){
      const turn=Math.floor((elapsed-1)/4);
      const lines=sofaConversations[Math.floor(quietTurn/2)%sofaConversations.length];
      for(const [i,slot] of remaining.entries())slot.position.socialLine=
        turn>=0&&turn<lines.length&&i===turn?lines[turn]:'';
    }
    return;
  }
  if(realTime<gathering.cueUntil)return;
  if(phase==='offer'){acceptInvitation(slots,realTime,random);return;}
  const party=gathering.party.filter(slot=>remaining.includes(slot));
  const seats=openSeats(gathering.seats,party,slots);
  if(party.length<2||seats.length<party.length){finishGathering(slots,t,12);return;}
  for(const [i,slot] of party.entries()){
    slot.position.socialLine='';
    setDestination(slot.position,seats[i],kind);
  }
  for(const slot of members){if(!party.includes(slot))releaseGuest(slot,slots,t);}
  gathering.members=party;
  gathering.phase='seating';
}

function advanceCodingDiscussion(layout,slots,states,t){
  const seats=layout.social.discussion;
  if(!seats)return;
  const coders=slots.flatMap((slot,i)=>slot.id&&!slot.position.quota&&states[i]==='coding'?[{slot,index:i}]:[]);
  if(!codingTogether){
    if(coders.length<4||coders.some(({slot,index})=>slot.position.path.length||slot.position.node!=='desk'+index)){
      discussionReadyAt=null;
      return;
    }
    discussionReadyAt??=t+4;
    if(t<discussionReadyAt)return;
    codingTogether={members:[],started:null,speaker:null};
  }
  for(const slot of codingTogether.members){
    if(slots.includes(slot)&&slot.position.lastState==='done')setDestination(slot.position,...idleDestination(slot,slots));
  }
  if(coders.length<3){
    for(const {slot,index} of coders){
      const actor=slot.position;
      if(actor.goal==='desk'+index)actor.activity='work';
      else setDestination(actor,'desk'+index,'work');
    }
    codingTogether=null;
    discussionReadyAt=null;
    return;
  }
  for(const {slot,index} of coders){
    if(codingTogether.members.includes(slot))continue;
    const actor=slot.position;
    if(actor.node===seats[index]&&!actor.path.length)actor.activity='discuss';
    else setDestination(actor,seats[index],'discuss');
  }
  codingTogether.members=coders.map(({slot})=>slot);
  if(codingTogether.members.some(slot=>!movementArrived(slot.position))){
    codingTogether.speaker=null;
    return;
  }
  codingTogether.started??=t;
  const elapsed=(t-codingTogether.started)%29;
  const turn=Math.floor((elapsed-1)/4);
  codingTogether.speaker=turn>=0&&turn<codingTogether.members.length?codingTogether.members[turn]:null;
  codingTogether.line=codingLines[turn];
}

function updateSharedActivities(layout,slots,states,t,mode,testing=false,random=Math.random,realTime=t,autoplay=true){
  if(socialLayout!==layout){
    socialLayout=layout; gathering=null; codingTogether=null; discussionReadyAt=null;
    quietTurn=0; nextGame='board'; nextActivity=t+8; nextInvitation=t+(testing?31:49); nextPcGame=t;
  }
  if(!layout?.social)return;
  // Release autonomous groups through the usual seat/route controller.
  // Keep explicit rehearsals and user orders under their own controllers.
  if((focusMode.quiet||residentLife.quiet())&&!previewTrial){
    if(gathering)finishGathering(slots,t,8);
    if(codingTogether){
      for(const s of codingTogether.members){
        const i=slots.indexOf(s);
        if(i>=0&&states[i]==='coding'&&!s.directive)setDestination(s.position,'desk'+i,'work');
      }
      codingTogether=null;
    }
    discussionReadyAt=null;
    nextActivity=Math.max(nextActivity,t+completeCycle(12));
    return;
  }
  advanceCodingDiscussion(layout,slots,states,realTime);
  const available=slots.filter((slot,i)=>slot.id&&!slot.directive&&!slot.position.quota&&states[i]==='idle');
  if(gathering&&gathering.phase!=='active'){
    gathering.waitSince??=realTime;
    if(realTime-gathering.waitSince>52){finishGathering(slots,t,5);return;}
  }
  if(gathering){
    if(gathering.kind==='board')joinAfterWork(layout,slots,states,t,random);
    advanceGathering(slots,available,t,mode,random,realTime);
    if(gathering?.kind==='pcgame'){
      joinAfterWork(layout,slots,states,t,random);
      advancePcCelebration(t,random,realTime);
    }
  }
  else if(!autoplay)return;
  else if(available.length<2)nextActivity=Math.max(nextActivity,t+4);
  else if(t>=nextActivity){
    if(t>=nextInvitation)initiateInvitation(layout,available,slots,t,mode,testing,random,realTime);
    else if(!(t>=nextPcGame&&random()>=.68&&startPcGame(layout,available,slots,t,testing))){
      startQuietGathering(layout,available,slots,t,mode,realTime);
    }
  }
}

function sharedMedia(){
  if(slots.some(s=>s.directive?.action==='watch'&&seatedFor(s,'watch')))return 'watch';
  return gathering?.phase==='active'&&['watch','console'].includes(gathering.kind)?gathering.kind:null;
}

function sharedActivityCue(slot){
  if(focusMode.quiet||residentLife.quiet())return '';
  if(slot.position.socialLine)return slot.position.socialLine;
  if(gathering?.cheer?.speaker===slot&&gathering.members.includes(slot))return cueDefaults.cheer;
  return codingTogether?.speaker===slot?codingTogether.line:'';
}
