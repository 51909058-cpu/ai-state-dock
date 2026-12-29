// A click can direct leisure, never a task. Positions, seat claims and
// collision handling stay with the ordinary movement controller.
let tapSession=null, picking=null, navOverlay=false;
const tapLines={
 hello:['等你开口呢。','怎么啦？我听着。','要一起做点什么？'],
 busy:['我还在忙呢，稍等一下。','手上这段还没写完。','等我把这行敲完，好吗？'],
 compact:['正在整理思路，先别打岔呀。','让我把重点记下来。','还差最后几行笔记。'],
 parallel:['我这边好几件事一起跑呢。','两边都在等我，稍等呀。','再给我一双手就好啦。'],
 waiting:['有一步想请你确认。','看一下刚才那条提示？','等你点头，我再继续。'],
 done:['刚收工，正好你来了。','这一份完成啦。','忙完了，来歇一会儿？'],
 error:['这里有点不对劲。','能帮我看看报错吗？','有一步没过去。'],
 expired:['上次的消息有点久了。','还在等新的状态。','信号好像慢了一拍。'],
 unknown:['这边还没连上呢。','收到消息就告诉你。','暂时不知道那边的情况。'],
 boardStop:['我正打牌呢，轮到我了！','这手牌还没出完呢。','先等我出完这一轮嘛。'],
 gameStop:['我在打游戏呀，先别碰我。','等一下，马上就过关了！','这局还不能暂停呢。'],
 teamStop:['我正联机呢，队友在等我！','现在走，队友怎么办呀？','等打完这波，好不好？'],
 vexed:['哼，就差一点点！去哪儿？','好啦好啦，听你的。','下次等我打完嘛！'],
 quiet:['别戳啦，这行还没写完。','第三次了……让我专心一会儿。','等我忙完再陪你吧。'],
 taken:['那里有人啦，换个位置吧。','那个位置已经有人预订啦。','这儿坐不下了，换个地方？'],
 accepted:['好，这就去。','嗯，出发！','知道啦，等我一下。'],
 blocked:['这里走不过去，换个地方？','前面挡住啦，再选一个吧。','那儿没有落脚的地方。'],
 turn:['咦，你在叫我吗？','刚才没看见你呢。','我听到啦。']
};
const tapTitles={hello:'招呼',busy:'工作中',compact:'压缩上下文',parallel:'并行任务',waiting:'等确认',done:'完成',error:'出错',expired:'状态过期',unknown:'未连接',boardStop:'牌局中',gameStop:'游戏中',teamStop:'联机中',vexed:'被打断',quiet:'工作被打扰',taken:'位置被占',accepted:'接受指派',blocked:'无法到达',turn:'听到呼唤'};
function tapLine(slot,code,includeDefault=false){
  const series=tapLines[code]||tapLines.hello;
  const counts=slot.lineTurns??={};
  const n=counts[code]||0;counts[code]=n+1;
  if(includeDefault&&cueDefaults[code]){
    const i=n%(series.length+1);
    return i===0?cueDefaults[code]:series[i-1];
  }
  return series[n%series.length];
}
function tapState(s){
  if(previewTrial?.members.includes(s))return previewTrial.state;
  if(demoStart!==null&&!liveMode)return s.visualState||s.state;
  return s.state;
}
function freeToDirect(s,state=tapState(s)){
  return !s.position.quota&&(state==='idle'||state==='rest'||
    (state==='done'&&s.visualState==='done'&&renderAt.previous-s.visualSince>=DONE_DISPLAY_MS));
}
function gameCue(s){
  const a=s.position;
  if(a.path.length||a.sit<.6)return null;
  if(a.activity==='board')return 'boardStop';
  if(a.activity==='pcgame')return a.social?'teamStop':'gameStop';
  return ['console','voyage','stars'].includes(a.activity)?'teamStop':null;
}
// A pending choice borrows the actor's pose, never its seat or destination.
// Cancel restores the route and the remaining duration, including manual orders.
function endDirection(s,resume=true){
  const job=s?.directive;
  if(!job)return;
  if(picking===s)picking=null;
  s.directive=null;
  const a=s.position;
  if(job.mode==='pick'){
    s.reaction=null;
    const valid=resume&&roomPlan()===job.room&&freeToDirect(s)&&
      (!job.team||gathering===job.team&&job.team.members.includes(s))&&
      (!job.trial||job.trial===previewTrial);
    if(valid){
      const elapsed=Math.max(0,(renderAt.previous??performance.now())-job.since);
      const delta=activityClock-job.clock;
      Object.assign(a,job.previous);
      if(a.nextAt)a.nextAt+=delta;
      for(const [key,track] of Object.entries(job.tracks)){
        s[key]=track&&{...track,since:track.since+elapsed/1000};
      }
      s.seatProp=job.prop;
      s.directive=job.order;
      if(s.directive){
        s.directive.since+=elapsed;
        if(s.directive.arrived!=null)s.directive.arrived+=delta;
      }
      return;
    }
    a.social=false;a.testingActivity=false;
  }
  a.lastState='';a.nextAt=0;
}
function cancelDirection(){
  if(picking)endDirection(picking);
  tapSession=null;reply=null;
}
function resetDirections(){
  rps.reset();
  cancelDirection();
  for(const s of slots){endDirection(s);s.reaction=null;}
}
function tell(s,line,now=performance.now(),ttl=2500){
  reply={key:rosterKey(s),state:tapState(s),message:line,until:now+ttl};
}
function releaseForPick(s){
  const a=s.position;
  if(gathering?.members.includes(s)){
    const team=gathering;
    team.members=team.members.filter(other=>other!==s);
    team.arrivals?.delete(s);team.workers?.delete(s);
    if(team.cardPlayer===s){team.cardPlayer=null;team.cardTurn=null;team.cardSeat=null;}
    if(team.members.length<2||team.phase!=='active')finishGathering(slots,activityClock,9);
    else if(team.host===s)team.host=team.members[0];
  }
  if(previewTrial?.members.includes(s)){
    if(previewTrial.group&&previewTrial.group===gathering)previewTrial.members=gathering.members;
    else finishPreviewTrial(activityClock);
    a.testingActivity=false;
  }
  a.social=false;a.socialLine='';a.cardReach=0;s.seatProp=null;
  a.pendingGoal=null;a.courtesy=null;a.routeIssue=null;
}
function holdForPick(s){
  const a=s.position;
  s.directive.held=true;
  if(!POINTS[a.node]||!equalPoint([a.x,a.y],POINTS[a.node]))a.node='@floor';
  Object.assign(a,{path:[],pendingGoal:null,courtesy:null,routeIssue:null,
    activity:a.sit>.001?(a.node.startsWith('desk')?'deskWait':'rest'):'pause',
    social:false,socialLine:'',cardReach:0,nextAt:0});
  s.seatProp=null;
}
function waitForPick(s,now,angry){
  if(!freeToDirect(s))return;
  const a=s.position;
  const team=gathering?.members.includes(s)?gathering:null;
  const trial=previewTrial?.members.includes(s)?previewTrial:null;
  const previous={};
  for(const key of ['node','goal','path','activity','nextAt','social','socialLine','cardReach',
    'pendingGoal','courtesy','routeIssue','testingActivity','lastState'])previous[key]=a[key];
  s.directive={mode:'pick',since:now,clock:activityClock,room:roomPlan(),team,trial,
    previous,order:s.directive||null,prop:s.seatProp,
    tracks:{performance:s.performance,microDetail:s.microDetail,handsPerformance:s.handsPerformance}};
  picking=s;
  if(angry){
    s.reaction={kind:'angry',start:now,duration:2600};
    tell(s,tapLine(s,'vexed'),now);
  }else{
    s.reaction=null;tell(s,tapLine(s,'hello',true),now,1850);
  }
}
function tapResident(s,interact){
  const now=performance.now(),key=s&&rosterKey(s);
  if(picking&&picking!==s)endDirection(picking);
  const state=s&&tapState(s);
  const again=interact&&s&&selectedResident===key&&tapSession?.slot===s&&
    tapSession.state===state&&now-tapSession.at<3200;
  selectedResident=key||'';reply=null;
  if(!s){tapSession=null;return;}
  const count=again?tapSession.count+1:1;
  const previous=tapSession;
  tapSession={slot:s,state,at:now,count,interact};
  if(!interact){if(picking)endDirection(picking);return;}
  if(s.position.quota)return;
  const a=s.position,work=WORK.has(state);
  const back=a.sit>.6&&seatFor(a)?.[0]==='back'||a.direction==='away'&&a.path.length;
  if(livingEnabled&&livingPlus.tap(s,count,now))return;
  if(count===1){
    if(work||back){
      const focused=work||!!gameCue(s);
      tapSession.line=work&&!['compact','parallel'].includes(state)
        ?tapLines.busy[(s.busyCalls=(s.busyCalls??-1)+1)%tapLines.busy.length]
        :tapLine(s,work?state:focused?gameCue(s):'turn');
    }
    return;
  }
  if(work&&count>=3){
    if(!s.reaction?.onTask){
      s.reaction={kind:'angry',onTask:true,start:now,duration:2600,line:tapLine(s,'quiet')};
    }
    tell(s,s.reaction.line,now,2600);return;
  }
  if(!freeToDirect(s,state)){
    const code=work?'busy':state;
    const first=again&&!previous.interact;
    tell(s,first?cueDefaults[code]:tapLine(s,code,true),now);
    return;
  }
  if(picking===s){tell(s,previous.interact?tapLine(s,'hello',true):cueDefaults.hello,now);return;}
  const game=gameCue(s);
  if(game&&count===2){
    tapSession.warning=game;
    tell(s,tapLine(s,game),now,3150);
    return;
  }
  waitForPick(s,now,!!game);
  if(!previous.interact&&reply)reply.message=cueDefaults.hello;
}
function updateDirections(states,now){
  for(const [i,s] of slots.entries()){
    if(!s.id)continue;
    const a=s.position,job=s.directive,fx=s.reaction;
    if(fx&&(a.quota||!!fx.onTask!==WORK.has(states[i])||now>=fx.start+fx.duration))s.reaction=null;
    if(!job)continue;
    if(!freeToDirect(s,states[i])||job.room!==roomPlan()){
      endDirection(s,false);if(tapSession?.slot===s){tapSession=null;reply=null;}continue;
    }
    if(job.mode==='pick'){
      if(now-job.since>=30000)cancelDirection();
      else if(!job.held)holdForPick(s);
      continue;
    }
    if(job.arrived==null&&now-job.since>60000){endDirection(s);continue;}
    if(movementArrived(a)&&navEqual(a.goal,job.target)&&(!roomPlan().seating[a.node]||a.sit>=.995)){
      job.arrived??=activityClock;
      if(activityClock-job.arrived>=job.hold)endDirection(s);
    }
  }
}
function targetTaken(s,target){
  return occupiedGoals(s,slots).has(target)||reservedForOther(s.position,target,slots)
    ||slots.some(r=>r!==s&&r.id&&r.position.pendingGoal?.to===target);
}
function issueOrder(s,target,action,now=performance.now()){
  if(!s||!freeToDirect(s)||!s.directive||s.directive.room!==roomPlan())return false;
  const a=s.position;
  const denied=code=>{tell(s,tapLine(s,code),now);return false;};
  if(typeof target==='string'&&targetTaken(s,target))return denied('taken');
  if(Array.isArray(target)&&(!movementSurface(roomPlan()).at(target)||
    avoidFootprints(a,slots).some(v=>dist(v.p,target)<v.gap+2)))return denied('blocked');
  // Plan against a disposable copy. An invalid tap must not mutate any
  // existing route, reservation, courtesy ticket or partial sitting pose.
  const draft={...a,routeIssue:null,courtesy:null,pendingGoal:null};
  if(navEqual(target,a.goal)&&!a.path.length&&equalPoint([a.x,a.y],navAt(target)))draft.activity=action;
  else if(!setDestination(draft,target,action))return denied('blocked');
  const hold={water:11.1,tea:5.1,roam:2.2,pcgame:24}[action]??14.5;
  if(picking===s)releaseForPick(s);
  Object.assign(a,draft,{social:false,socialLine:'',testingActivity:false,cardReach:0,nextAt:0,lastState:tapState(s)==='rest'?'rest':'idle'});
  s.directive={mode:'go',since:now,room:roomPlan(),target,action,hold:completeCycle(hold)};
  dailyJournal.record('orders');
  picking=null;tapSession=null;s.performance=null;
  if(s.reaction?.kind!=='angry')tell(s,tapLine(s,'accepted'),now,1400);
  else s.reaction.duration=Math.min(s.reaction.duration,Math.max(200,now-s.reaction.start+340));
  return true;
}
