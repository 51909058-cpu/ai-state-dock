let POINTS = {
  desk0:STATIONS[0], desk1:STATIONS[1], desk2:STATIONS[2], desk3:STATIONS[3],
  officeRear:[731,244], officeMiddle:[731,306], officeFront:[731,374],
  officeDoor:[567,304], officeSouth:[731,450],
  west:[278,277], middle:[458,275], window:[388,271], east:[567,447],
  seat0:[357,390], seat1:[428,390], seat2:[493,390],
  loungeLeft:[285,356], loungeRight:[554,356],
  cushion0:[357,356], cushion1:[428,356], cushion2:[493,356],
  lowerWest:[253,465], lowerEast:[665,510], south:[343,541], southEast:[676,540],
  water:[229,273]
};
const PATHS = [
  ['desk0','officeRear'],['desk1','officeRear'],['desk2','officeFront'],['desk3','officeFront'],
  ['officeRear','officeMiddle'],['officeFront','officeMiddle'],['officeMiddle','officeDoor'],
  ['officeFront','officeSouth'],['officeSouth','east'],['officeDoor','middle'],['officeDoor','east'],
  ['west','middle'],['middle','window'],['west','water'],
  ['lowerWest','loungeLeft'],['loungeLeft','west'],['east','loungeRight'],['loungeRight','officeDoor'],
  ['loungeLeft','cushion0'],['cushion0','cushion1'],['cushion1','cushion2'],['cushion2','loungeRight'],
  ['cushion0','seat0'],['cushion1','seat1'],['cushion2','seat2'],
  ['lowerWest','south'],['south','southEast'],['southEast','lowerEast'],['lowerEast','east']
];
let ADJACENT=Object.fromEntries(Object.keys(POINTS).map(key=>[key,[]]));
for(const [a,b] of PATHS){ ADJACENT[a].push(b); ADJACENT[b].push(a); }
const IDLE_ACTIVITIES=['watch','roam','water','roam','rest'];
const PREVIEW_IDLE_ACTIVITIES=[...IDLE_ACTIVITIES,'pcgame'];
const WORK=new Set(['coding','compact','parallel']);
let WANDER_PLACES=['window','lowerWest','south','middle','lowerEast','west','east'];
let initSpots=['window','west','east','lowerEast'];

function newPosition(index) {
  const node=initSpots[index];
  const [x,y]=POINTS[node];
  return {node,x,y,path:[],goal:null,activity:'',lastState:'',nextAt:0,facing:1,direction:'right',
    idleTurn:index, wanderTurn:index*2, visit:0, sit:0, walkDistance:0};
}

function dist(a,b) {
  return Math.hypot(a[0]-b[0],a[1]-b[1]);
}

function getPath(from,to) {
  const pending=new Set(Object.keys(POINTS));
  const costs={[from]:0}, previous={};
  while(pending.size){
    let current=null,cost=Infinity;
    for(const node of pending){
      if((costs[node]??Infinity)<cost){current=node;cost=costs[node];}
    }
    if(current===null) return [];
    pending.delete(current);
    if(current===to) {
      const result=[];
      while(current!==from){result.unshift(current);current=previous[current];}
      return result;
    }
    for(const edge of ADJACENT[current]){
      const next=cost+dist(POINTS[current],POINTS[edge]);
      if(next<(costs[edge]??Infinity)){costs[edge]=next;previous[edge]=current;}
    }
  }
  return [];
}


const NAV_WALK_SPEED=116, NAV_GAP=28, NAV_SEATED_GAP=19;
const navAt=step=>Array.isArray(step)?step:POINTS[step];
const navEqual=(a,b)=>a===b||Array.isArray(a)&&Array.isArray(b)&&dist(a,b)<.02;
const navOccupied=step=>typeof step==='string'&&Boolean(roomPlan()?.seating?.[step]||/^(?:seat|desk)\d+$/.test(step));
const navEdgeKey=(a,b)=>[a,b].sort().join('|');
const localRoutingCache=new WeakMap();

// Useful static edges (including the short hand-traced furniture entrances)
// are retained. Only public nodes within a traced floor region can use new
// visibility links. Seat markers never become transit shortcuts.
function localRouting(plan){
  let cached=localRoutingCache.get(plan);
  if(cached)return cached;
  const floor=movementSurface(plan);
  const names=Object.keys(POINTS);
  const points=names.map(key=>POINTS[key]);
  const stops=names.slice(),edges=names.map(()=>[]);
  const ids=new Map(names.map((key,i)=>[key,i]));
  const safe=names.map((key,i)=>!navOccupied(key)&&floor.at(points[i]));
  for(const [i,key] of names.entries()){
    for(const to of ADJACENT[key]||[]){
      const j=ids.get(to);
      edges[i].push({j,cost:dist(points[i],points[j]),manual:true});
    }
  }
  for(const p of floor.points){
    points.push(p);stops.push(p);edges.push([]);safe.push(true);
  }
  // A traced route may enter open floor before reaching its named end.
  // Register those overlap points, so a blocked end marker doesn't seal
  // off a physically usable escape to the adjacent open floor.
  for(let i=0;i<names.length;i++)for(const {j,cost,manual} of edges[i].slice()){
    if(!manual||j>=names.length||i>=j||safe[i]&&safe[j]||navOccupied(names[i])||navOccupied(names[j]))continue;
    for(const t of [.25,.5,.75]){
      const p=[lerp(points[i][0],points[j][0],t),lerp(points[i][1],points[j][1],t)];
      if(!floor.at(p))continue;
      const k=points.length;
      const a={j:i,cost:t*cost,manual:true},b={j,cost:(1-t)*cost,manual:true};
      points.push(p);stops.push(p);safe.push(true);edges.push([a,b]);
      edges[i].push({...a,j:k});edges[j].push({...b,j:k});
    }
  }
  for(let i=0;i<points.length;i++)if(safe[i])for(let j=i+1;j<points.length;j++){
    if(!safe[j]||!floor.clear(points[i],points[j])||edges[i].some(e=>e.j===j))continue;
    const cost=dist(points[i],points[j]);
    edges[i].push({j,cost,manual:false});edges[j].push({j:i,cost,manual:false});
  }
  cached={floor,names,points,stops,ids,edges,safe};
  localRoutingCache.set(plan,cached);
  return cached;
}

function floorRouteFrom(actor,to,{closedEdges,onlyGraph=false,avoidNodes,avoidPoints,projectGoal=false}={}){
  const nav=localRouting(roomPlan()),{floor,names,ids}=nav;
  const points=nav.points.slice(),stops=nav.stops.slice(),edges=nav.edges.map(list=>list.slice()),safe=nav.safe.slice();
  const start=[actor.x,actor.y];
  if(!start.every(Number.isFinite)||!navAt(to)?.every(Number.isFinite))return null;
  const fromKey=actor.node,fromId=ids.get(fromKey),exact=fromId!==undefined&&dist(start,points[fromId])<.02;
  const pointGoal=Array.isArray(to);
  const edgesUnder=p=>{
    const rows=[];
    for(let i=0;i<names.length;i++)for(const e of edges[i]){
      if(e.manual&&i<e.j&&floorGeometry.project(p,points[i],points[e.j]).d<=.055)rows.push([i,e.j]);
    }
    return rows;
  };
  const startEdges=edgesUnder(start);
  if(equalPoint(start,navAt(to))&&!(pointGoal&&!floor.at(to)&&!startEdges.length))
    return {path:[],length:0,goal:to};
  const segmentOK=(a,b)=>!avoidPoints?.some(({p,gap})=>{
    const hit=floorGeometry.project(p,a,b);
    // Moving away from an already too-close neighbour is safe, not blocked.
    return hit.d<gap && !(hit.t<.001&&dist(b,p)>dist(a,p));
  });
  const allowed=(stop)=>!avoidNodes?.has(stop)||navEqual(stop,to);
  // An occupied point in an open floor area is a temporary circular hole.
  // Local tangent waypoints let residents use the real space around it.
  if(!onlyGraph)for(const {p,gap} of avoidPoints||[]){
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,r=gap+7;
      const q=[p[0]+Math.cos(angle)*r,p[1]+Math.sin(angle)*r];
      if(!floor.at(q))continue;
      const j=points.length;points.push(q);stops.push(q);edges.push([]);safe.push(true);
      for(let k=0;k<j;k++){
        if(!safe[k]||!floor.clear(points[k],q)||!segmentOK(points[k],q))continue;
        const cost=dist(points[k],q);
        edges[j].push({j:k,cost,manual:false});edges[k].push({j,cost,manual:false});
      }
    }
  }
  const connectors=[];
  function attach(j,d){if(allowed(stops[j])&&!connectors.some(link=>link.j===j))connectors.push({j,d});}
  if(exact)attach(fromId,0);
  else{
    // An off-node foot may be mid-edge, including a protected seat approach.
    // Connect to endpoints of the actual safe edge, never jump to a marker.
    for(const [i,j] of startEdges){attach(i,dist(start,points[i]));attach(j,dist(start,points[j]));}
    // An actor may have paused within a few pixels of its last traced
    // floor marker (e.g. at an active junction). Do not invent a long
    // recovery leg or cross a registered footprint.
    if(fromId!==undefined&&dist(start,points[fromId])<=13&&floorGeometry.routeClear([start,points[fromId]],floor.holes).ok)
      attach(fromId,dist(start,points[fromId]));
    if(onlyGraph&&floor.at(start))for(let i=0;i<names.length;i++)
      if(safe[i]&&floor.clear(start,points[i]))attach(i,dist(start,points[i]));
  }
  if(!onlyGraph&&floor.at(start)&&!(exact&&navOccupied(fromKey))&&actor.sit<=.001){
    for(let i=0;i<points.length;i++)if(safe[i]&&floor.clear(start,points[i]))
      attach(i,dist(start,points[i]));
  }
  if(!connectors.length)return null;
  const costs=points.map(()=>Infinity),prev=points.map(()=>-1),visited=new Set();
  for(const {j,d} of connectors)if(d<.02||segmentOK(start,points[j]))costs[j]=d;
  let want=pointGoal?undefined:ids.get(to);
  while(visited.size<points.length){
    let i=-1,best=Infinity;
    for(let j=0;j<points.length;j++)if(!visited.has(j)&&costs[j]<best){best=costs[j];i=j;}
    if(i===-1)break;
    visited.add(i);
    if(i===want)break;
    if(navOccupied(stops[i])&&i!==fromId)continue;
    for(const {j,cost,manual} of edges[i]){
      if((onlyGraph&&!manual)||visited.has(j)||!allowed(stops[j])||
        closedEdges?.has(navEdgeKey(stops[i],stops[j]))||!segmentOK(points[i],points[j]))continue;
      if(costs[i]+cost<costs[j]){costs[j]=costs[i]+cost;prev[j]=i;}
    }
  }
  let target=to, tail=0;
  if(pointGoal){
    const choices=[];
    if(floor.at(to)||edgesUnder(to).length)choices.push(to);
    else if(projectGoal){
      for(const poly of floor.regions)for(let i=0;i<poly.length;i++){
        const q=floorGeometry.project(to,poly[i],poly[(i+1)%poly.length]).q;
        if(floor.at(q))choices.push(q);
      }
      for(const p of floor.points)if(floor.at(p))choices.push(p);
      choices.sort((a,b)=>dist(a,to)-dist(b,to));
    }
    want=undefined;
    for(const q of choices){
      const approaches=edgesUnder(q);
      const alongTrack=startEdges.some(([a,b])=>approaches.some(([c,d])=>a===c&&b===d));
      const canDirect=(alongTrack||floor.clear(start,q)&&!navOccupied(fromKey))&&segmentOK(start,q);
      let best=canDirect?dist(start,q):Infinity,j;
      for(let i=0;i<points.length;i++){
        const d=dist(points[i],q);
        const track=approaches.some(edge=>edge.includes(i));
        if(costs[i]+d>=best||!(track||safe[i]&&floor.clear(points[i],q))||!segmentOK(points[i],q))continue;
        best=costs[i]+d;j=i;tail=d;
      }
      if(best===Infinity)continue;
      if(j===undefined)return {path:best>.02?[q]:[],length:best,goal:q};
      want=j;target=q;break;
    }
  }
  if(want===undefined||costs[want]===Infinity)return null;
  const path=[];
  for(let i=want;i!==-1;i=prev[i]){
    if(!equalPoint(points[i],start))path.unshift(stops[i]);
  }
  if(pointGoal&&tail>.02)path.push(target);
  return {path,length:costs[want]+tail,goal:target};
}
const equalPoint=(a,b)=>dist(a,b)<.02;

// The person on a seat and the next person approaching it can differ.
// Reserve the destination once. Let someone walk toward a vacating seat,
// but still require the former owner to stand and leave before contact.
function departingSeat(a,n){
  return a.node===n&&((a.pendingGoal&&a.pendingGoal.to!==n)||
    (a.goal!=null&&a.goal!==n&&a.path.length>0));
}
function reservedForOther(actor,to,actors){
  if(!navOccupied(to))return false;
  return actors.some(({id,position:a})=>id&&a!==actor&&(
    (a.node===to&&!departingSeat(a,to)&&(a.sit>.001||!a.path.length&&a.goal===to))||
    a.goal===to&&(a.path.length>0||a.courtesy)));
}

function setDestination(actor,to,activity,{projectGoal=false,avoidPoints}={}){
  if(Array.isArray(to)){
    const dock=Object.keys(POINTS).find(key=>navOccupied(key)&&equalPoint(POINTS[key],to));
    if(dock)to=dock;
  }
  const p=navAt(to);
  if(!p){actor.routeIssue='unknown-target';return false;}
  if(navEqual(actor.goal,to)&&(actor.path.length||actor.courtesy||equalPoint([actor.x,actor.y],p))){
    actor.activity=activity;actor.pendingGoal=null;return true;
  }
  if(typeof slots!=='undefined'&&reservedForOther(actor,to,slots)){
    actor.routeIssue='seat-reserved';
    actor.pendingGoal={to,activity,delay:.35};
    // Don't continue an unrelated journey while waiting. Finish only the
    // next public portion of a current leg if safe to do so.
    actor.path=actor.path.slice(0,1).filter(step=>!navOccupied(step));
    actor.goal=null;actor.courtesy=null;
    return false;
  }
  // Leave verified seat/desk choreography on the authored graph. New
  // walkable shortcuts are available for arbitrary starts and targets.
  const onlyGraph=typeof to==='string'&&actor.node!=='@floor';
  const route=floorRouteFrom(actor,to,{projectGoal,avoidPoints,onlyGraph})||
    (onlyGraph&&floorRouteFrom(actor,to,{projectGoal,avoidPoints}));
  if(!route){
    actor.routeIssue='unreachable';
    if(activity==='work'||activity==='quota')actor.pendingGoal={to,activity,delay:.25};
    return false;
  }
  if(!actor.path.length&&route.path.length&&actor.sit<=.001&&
      (['water','tea','pet','music','signature'].includes(actor.activity)||actor.reactingOnFloor))
    actor.actionLead=.18;
  actor.goal=route.goal;actor.path=route.path;actor.activity=activity;
  actor.nextAt=0;actor.courtesy=null;actor.pendingGoal=null;actor.routeIssue=null;actor.blockedFor=0;
  return true;
}


function movementArrived(actor){
  if(actor.path.length||actor.pendingGoal||actor.courtesy||actor.routeIssue)return false;
  return !actor.goal||Boolean(navAt(actor.goal)&&equalPoint([actor.x,actor.y],navAt(actor.goal)));
}

function invitationPoint(host,guest,actors){
  // Approach the invited resident from the near side, not via the
  // neighbour beyond their standing position. Stand outside seating.
  const dest=navAt(guest.goal)?guest.goal:navAt(guest.node)?guest.node:[guest.x,guest.y];
  const others=avoidFootprints(host,actors);
  const start=[host.x,host.y];
  const oldApproach=typeof dest==='string'?(ADJACENT[dest]||[]).filter(n=>!navOccupied(n))
    .sort((a,b)=>dist(POINTS[a],POINTS[dest])-dist(POINTS[b],POINTS[dest])):[];
  for(const point of oldApproach){
    // An invitation must not reserve the guest's own next junction.
    if(actors.some(s=>s.id&&s.position!==host&&s.position.path.includes(point)))continue;
    if(!others.some(({p,gap})=>dist(p,POINTS[point])<gap+2)&&
        floorRouteFrom(host,point,{avoidPoints:others,onlyGraph:true}))return point;
  }
  for(const target of [dest,guest.node,[guest.x,guest.y]]){
    if(!navAt(target))continue;
    const ideal=floorRouteFrom(host,target);
    if(!ideal)continue;
    const trail=[start,...ideal.path.map(navAt)];
    for(const gap of [43,55,68,82,100]){
    let left=gap,q=start;
    for(let i=trail.length-1;i>0;i--){
      const end=trail[i],before=trail[i-1],d=dist(end,before);
      if(d>=left){q=[lerp(end[0],before[0],left/d),lerp(end[1],before[1],left/d)];break;}
      left-=d;
    }
      if(others.some(({p,gap:d})=>dist(p,q)<d+2))continue;
      if(floorRouteFrom(host,q,{avoidPoints:others}))return q;
    }
  }
  if(dist(start,[guest.x,guest.y])<=105)return navAt(host.node)&&equalPoint(start,navAt(host.node))?host.node:start;
  return null;
}

function freeSeat(actor,occupied,stay=false,choices=Object.keys(POINTS)) {
  return choices.find(point=>/^seat\d+$/.test(point)&&POINTS[point]&&
    (stay||point!==actor.node)&&!occupied.has(point));
}

function occupiedGoals(slot,slots) {
  const occupied=new Set(slots.filter(other=>other!==slot&&other.id).map(other=>other.position.goal));
  for(const other of slots)if(other!==slot&&other.id&&other.position.sit>.001)occupied.add(other.position.node);
  for(const [desk,seat] of Object.entries(currentSharedLayout()?.sharedSeats||{})){
    if(occupied.has(desk))occupied.add(seat);
  }
  return occupied;
}

function idleDestination(slot,slots,allowPcGame=true) {
  const actor=slot.position;
  const occupied=occupiedGoals(slot,slots);
  const leisure=(currentSharedLayout()||currentSoloLayout())?.leisure;
  if(focusMode.quiet){
    const seat=leisure?.sofa?.includes(actor.node)&&!occupied.has(actor.node)?actor.node:
      freeSeat(actor,occupied,true,leisure?.sofa);
    if(seat)return [seat,'rest'];
    // No free cushion. Finish the current step without starting a game.
    return [actor.path[0]||[actor.x,actor.y],'pause'];
  }
  const cycle=apartment==='solo'?['signature','rest','tea','roam','pcgame',...(leisure?.order||['water','rest'])]:
    [...(leisure?.order||IDLE_ACTIVITIES),'signature','tea'];
  for(let attempt=0;attempt<cycle.length;attempt++){
    const next=cycle[actor.idleTurn++%cycle.length];
    if(next==='signature'){
      const target=routineTarget(slot);
      if(!occupied.has(target[0])&&actor.node!==target[0])return target;
      continue;
    }
    const activity=next==='watch'&&!geometry().tv?'roam':next;
    if(activity==='watch'||activity==='rest') {
      let seat=activity==='rest'&&leisure?.sofa?.includes(actor.node)&&!occupied.has(actor.node)?actor.node:
        freeSeat(actor,occupied,false,activity==='rest'?leisure?.sofa:undefined);
      // After an explicit stop at the desk, rest in the nearest available
      // sofa position rather than requesting a trip across the whole aisle.
      if(seat&&activity==='rest'&&actor.nearbyRest&&currentSharedLayout()){
        let best=Infinity;
        for(const place of leisure.sofa){
          if(occupied.has(place))continue;
          const route=floorRouteFrom(actor,place,{onlyGraph:true});
          if(route&&route.length<best){best=route.length;seat=place;}
        }
      }
      if(seat){if(activity==='rest')actor.visit++;return [seat,activity];}
    } else if(activity==='pcgame'){
      const index=slots.indexOf(slot);
      const desk='desk'+index;
      if(allowPcGame&&POINTS[desk]&&geometry().monitors[index]&&!occupied.has(desk))return [desk,activity];
    } else if(activity==='hobby'){
      const spot=slot.id==='gemini'?'pet':slot.id==='kimi'?'music':'water';
      const action={pet:'pet',music:'music',water:['deepseek','dsh'].includes(slot.id)?'water':'tea'}[spot];
      if(POINTS[spot]&&actor.node!==spot&&!occupied.has(spot))return [spot,action];
    } else if(activity==='water'||activity==='tea'||activity==='music') {
      const action=activity==='water'&&['qwen','doubao'].includes(slot.id)?'tea':activity;
      const point=stationFor(action);
      if(point&&!occupied.has(point)&&actor.node!==point) return [point,action];
    } else {
      if(slot.id==='gemini'&&POINTS.pet&&actor.node!=='pet'&&!occupied.has('pet'))return ['pet','pet'];
      for(let i=0;i<WANDER_PLACES.length;i++) {
        const point=WANDER_PLACES[actor.wanderTurn++%WANDER_PLACES.length];
        if(point!==actor.node&&!occupied.has(point)) return [point,'roam'];
      }
    }
  }
  return [navAt(actor.node)?actor.node:[actor.x,actor.y],'roam'];
}

function updatePosition(slot,index,state,slots,time,dt) {
  const actor=slot.position;
  if(actor.riseFromQuota&&(actor.sit<=.001||actor.node!==actor.riseFromQuota))actor.riseFromQuota=null;
  if(actor.quota){
    state='rest';
    if(quotaSeated(actor))return actor;
    if(actor.lastState!=='quota'||(!actor.pendingGoal&&actor.activity!=='quota'&&(actor.quotaRetry-=dt)<=0)){
      actor.lastState='quota';actor.quotaRetry=.25;
      seekQuotaSofa(slot,slots);
    }
  }
  const seatTaken=currentSharedLayout()?.sharedSeats&&/^seat\d+$/.test(actor.goal)
    &&occupiedGoals(slot,slots).has(actor.goal);
  const settle=focusMode.quiet&&state==='idle'&&!actor.social&&!actor.testingActivity&&
    ['pcgame','watch','pet','music','signature'].includes(actor.activity);
  if(!slot.directive&&!actor.quota&&(actor.lastState!==state||settle||(seatTaken&&(state==='idle'||state==='rest')))){
    actor.lastState=state;
    actor.pendingGoal=null;
    if(WORK.has(state)){
      if(actor.goal!=='desk'+index) setDestination(actor,'desk'+index,'work');
      else actor.activity='work';
    } else if(state==='idle') {
      const next=idleDestination(slot,slots);
      actor.nearbyRest=false;
      setDestination(actor,...next);
    } else if(state==='rest'){
      const seat=freeSeat(actor,occupiedGoals(slot,slots),true,currentSharedLayout()?.leisure.sofa);
      if(seat)actor.visit++;
      setDestination(actor,seat||actor.path[0]||(navAt(actor.node)?actor.node:[actor.x,actor.y]),seat?'rest':'pause');
    } else {
      // A character leaving a seat finishes the current walking segment.
      // Waiting at a desk keeps the chair occupied so the figure does not jump.
      const onCushion=/^seat\d+$/.test(actor.node)&&equalPoint([actor.x,actor.y],POINTS[actor.node]);
      const stop=onCushion?actor.node:actor.path[0]||(navAt(actor.node)?actor.node:[actor.x,actor.y]);
      const seated=actor.node==='desk'+index&&actor.sit>0&&!actor.path.length;
      setDestination(actor,stop,seated?'deskWait':onCushion?'rest':'pause');
    }
  }
  if(actor.pendingGoal){
    actor.pendingGoal.delay-=dt;
    actor.pendingGoal.wait=(actor.pendingGoal.wait||0)+dt;
    if(actor.pendingGoal.delay<=0){
      const {to,activity}=actor.pendingGoal;
      if(!reservedForOther(actor,to,slots)&&pathClearOfPeers(actor,to,slots))setDestination(actor,to,activity);
      else if(actor.pendingGoal.wait>1.6&&!slot.directive&&!previewTrial&&!actor.social&&!actor.testingActivity&&
          ['rest','watch','chat','roam','board','story','console','music','pcgame'].includes(activity)){
        // The seat this resident was waiting for is now reserved by someone
        // else. Waiting in the aisle for it would block that very person;
        // pick a different free idle destination instead.
        const next=idleDestination(slot,slots);
        if(!navEqual(next[0],to)){actor.pendingGoal=null;setDestination(actor,...next);}
        else actor.pendingGoal.delay=.35;
      }else actor.pendingGoal.delay=.35;
    }
  }
  resumeAfterCourtesy(actor,slots,dt);
  if(!slot.directive&&state==='idle'&&!actor.pendingGoal&&!actor.courtesy&&!actor.social&&!actor.testingActivity&&!actor.path.length&&actor.nextAt&&time>=actor.nextAt&&
      !(focusMode.quiet&&actor.activity==='rest')){
    setDestination(actor,...idleDestination(slot,slots));
  }

  // At a fitted piece of furniture the resident must reach the floor marker
  // again before navigation is allowed to move their feet away.
  // Keep the source seat reserved until the support point is back on the floor.
  const docking=roomPlan()?.seating?.[actor.node];
  // Grok's longer stride already lowers his step frequency; keep ground speed
  // in step with the rest of the cast so he does not lag behind the group.
  const walkSpeed=NAV_WALK_SPEED;
  let budget=actor.path.length&&actor.sit>(docking ? .001 : .22)?0:dt*walkSpeed;
  if(actor.actionLead>0){
    if(!actor.path.length||actor.sit>.001)actor.actionLead=0;
    else{
      const consumed=Math.min(actor.actionLead,dt);
      actor.actionLead-=consumed;
      budget=Math.max(0,budget-consumed*walkSpeed);
    }
  }
  let collisionWait=false;
  const formerX=actor.x,formerY=actor.y;
  if(yieldAtJunction(actor,index,slots,dt))budget=0;
  while(actor.path.length&&budget>0){
    const goal=actor.path[0], next=navAt(goal);
    const [x,y]=next;
    if(navOccupied(goal)&&slots.some((s,i)=>i!==index&&s.id&&s.position.node===goal&&s.position.sit>.001))break;
    const dx=x-actor.x,dy=y-actor.y, remaining=Math.hypot(dx,dy);
    // Slow the last stride when approaching a chair; parking the feet is
    // visible before the pivot/seat clock begins. This never adds waypoints.
    if(actor.path.length===1&&roomPlan()?.seating?.[goal]&&remaining<23)
      budget=Math.min(budget,dt*walkSpeed*(.54+.46*remaining/23));
    const intended=Math.min(budget,remaining);
    const q=remaining>0?[actor.x+dx*intended/remaining,actor.y+dy*intended/remaining]:next;
    const safe=safeStepLength(actor,index,slots,[actor.x,actor.y],q);
    if(safe+.00001<intended){collisionWait=true;budget=safe;}
    if(remaining>.00001&&budget<=0)break;
    actor.walkDistance+=Math.min(budget,remaining);
    if(budget>=remaining) {
      actor.x=x;actor.y=y;actor.node=Array.isArray(goal)?'@floor':goal;actor.path.shift();
      budget-=remaining;
    } else {
      actor.x+=dx*budget/remaining;actor.y+=dy*budget/remaining;
      budget=0;
    }
  }
  const vx=actor.x-formerX,vy=actor.y-formerY;
  if(Math.hypot(vx,vy)>.001){
    // Face the step actually taken, never a queued waypoint or old turn.
    if(Math.abs(vx)>.014)actor.facing=vx<0?-1:1;
    actor.direction=vy<0&&Math.abs(vx)<-vy*.64?'away':
      vy>0&&Math.abs(vx)<vy*.62?'toward':actor.facing<0?'left':'right';
    if(!actor.path.length&&roomPlan()?.seating?.[actor.node])actor.approachView=actor.direction;
  }
  if(!actor.path.length){
    if(actor.activity==='watch'||actor.activity==='rest') actor.facing=1;
    if(['water','tea','music','board'].includes(actor.activity)) actor.facing=1;
    if(!slot.directive&&state==='idle'&&!actor.nextAt){
      const duration=riceVisit(slot)?RICE_MEAL_SECONDS:['water','tea'].includes(actor.activity)?4.5:actor.activity==='signature'?6:({watch:8.2,water:4.5,pet:7.2,roam:3.8,rest:currentSharedLayout()?19:7.2,music:8.8,tea:4.2,pcgame:24}[actor.activity]||3.8);
      const fullCycle=['tea','water','signature'].includes(actor.activity);
      actor.nextAt=time+(fullCycle?completeCycle(duration):duration)+index*.31;
    }
  }
  actor.collisionWait=collisionWait?(actor.collisionWait||0)+dt:0;
  if(actor.collisionWait>=.85&&actor.courtesy&&navAt(actor.goal)){
    // A route to a refuge can itself become blocked by a newly arriving
    // resident. Recompute from the actual footpoint; never wait forever
    // expecting another actor to displace itself.
    const retry=floorRouteFrom(actor,actor.goal,{avoidPoints:avoidFootprints(actor,slots)});
    if(retry?.path.length&&!navEqual(retry.path[0],actor.path[0])){
      actor.path=retry.path;actor.courtesy=null;actor.trafficAction='detour';
    }
    actor.collisionWait=0;
  }
  if(actor.collisionWait>=.85&&!actor.courtesy&&navAt(actor.goal)){
    const retry=floorRouteFrom(actor,actor.goal,{avoidPoints:avoidFootprints(actor,slots)});
    if(retry?.path.length&&!navEqual(retry.path[0],actor.path[0])){
      actor.path=retry.path;actor.trafficAction='detour';
    }else{
      const peer=slots.find((s,i)=>{
        if(!s.id||i===index||s.position.sit>.001)return false;
        const b=s.position;
        if(headOn(actor,b))return true;
        const endpoint=navAt(actor.path[0]);
        const atSharedMouth=(narrowTraffic[roomPlan()?.art]||[]).some(lane=>
          lane.includes(actor.node)&&lane.includes(actor.path[0])&&
          (lane.includes(b.node)||lane.includes(b.path[0])));
        return atSharedMouth&&b.path.length&&endpoint&&
          dist([actor.x,actor.y],[b.x,b.y])<NAV_GAP+2&&
          floorGeometry.project([b.x,b.y],[actor.x,actor.y],endpoint).d<NAV_GAP;
      });
      if(peer){
        const j=slots.indexOf(peer);
        if(winsTraffic(actor,index,peer.position,j)){
          if(!passAtFork(peer.position,slots[index],j,slots))passAtFork(actor,peer,index,slots);
        }else passAtFork(actor,peer,index,slots);
      }
    }
    actor.collisionWait=0;
  }
  // A tight junction may have three contenders and no head-on pair.
  // Let one resident take a traced side branch, retaining the original goal.
  if(actor.path.length&&actor.sit<=.001&&Math.hypot(vx,vy)<.001){
    actor.stillTime=(actor.stillTime||0)+dt;
    if(actor.stillTime>3.2&&currentSharedLayout()){
      actor.stillTime=0;
      retreatToBranch(actor,slots);
    }
  }else actor.stillTime=0;
  actor.held=actor.path.length&&actor.sit<=.001&&Math.hypot(vx,vy)<.001?(actor.held||0)+dt:0;
  // If a second actor enters a crossing after a sofa exit has begun, step
  // straight back into the spur. Keeping just the tip of a foot in the aisle
  // otherwise prevents travel in either direction indefinitely.
  if(actor.held>.36&&/^seat[0-3]$/.test(actor.node)&&
     actor.path[0]==='sofaAisle'+actor.node.slice(4)&&!actor.courtesy){
    const here=[actor.x,actor.y],seat=navAt(actor.node),junction=navAt(actor.path[0]);
    const peer=slots.findIndex(s=>s.id&&s!==slot&&s.position.sit<.001&&
      dist([s.position.x,s.position.y],junction)<NAV_GAP+16);
    if(peer>=0&&!equalPoint(here,seat)&&floorGeometry.project(here,seat,junction).d<.1&&
       safeStepLength(actor,index,slots,here,seat)>=dist(here,seat)-.001){
      actor.path=[actor.node];actor.courtesy={peer,waited:0};actor.held=0;
      actor.trafficAction='backtrack';actor.collisionWait=0;
    }
  }
  // A group called back from the sofa can share the same desk aisle.
  // Let the worker ahead finish a full exit before negotiating a new path.
  const patience=actor.activity==='work'?1.45:.68;
  if(actor.held>=patience&&currentSharedLayout()){
    actor.held=0;
    const here=[actor.x,actor.y],next=navAt(actor.path[0]);
    if(actor.activity==='pause'&&!navOccupied(actor.node)){
      actor.path=[];actor.goal=here;actor.courtesy=null;
      if(!navAt(actor.node)||!equalPoint(here,navAt(actor.node)))actor.node='@floor';
    }
    const peer=slots.filter(s=>s.id&&s!==slot&&s.position.sit<=.001)
      .map(s=>({s,p:[s.position.x,s.position.y]}))
      .filter(({p})=>floorGeometry.project(p,here,next).d<NAV_GAP+3||dist(p,here)<NAV_GAP+3)
      .sort((a,b)=>dist(a.p,here)-dist(b.p,here))[0]?.s;
    if(peer&&actor.path.length){
      // Keep the return ticket until an alternative actually exists.
      // Discarding it while still walking to a refuge strands the actor there.
      if(actor.courtesy&&actor.trafficAction==='refuge')actor.courtesy.blocked=true;
      const bypass=navAt(actor.goal)&&floorRouteFrom(actor,actor.goal,{avoidPoints:avoidFootprints(actor,slots)});
      if(bypass?.path.length&&!navEqual(bypass.path[0],actor.path[0])){
        actor.path=bypass.path;actor.courtesy=null;actor.trafficAction='bypass';
      }else{
      const b=peer.position,j=slots.indexOf(peer);
      if(peer.directive?.mode==='pick'){actor.collisionWait=0;}
      else if(!b.path.length&&!b.courtesy&&!navOccupied(b.node)&&(!b.goal||b.activity==='pause')){
        const option=Object.keys(POINTS).filter(k=>!navOccupied(k)&&
          dist(POINTS[k],here)>NAV_GAP+6&&!actor.path.slice(0,3).includes(k))
          .map(k=>floorRouteFrom(b,k,{onlyGraph:true,avoidPoints:avoidFootprints(b,slots)}))
          .filter(r=>r?.path.length&&r.length<180).sort((a,b)=>a.length-b.length)[0];
        if(option){b.path=option.path;b.goal=option.goal;}
      }else if(!b.path.length||winsTraffic(actor,index,b,j)){
        if(!passAtFork(b,slot,j,slots)&&b.path.length)passAtFork(actor,peer,index,slots);
      }else if(!passAtFork(actor,peer,index,slots))passAtFork(b,slot,j,slots);
      }
    }
  }
  const dock=roomPlan()?.seating?.[actor.node];
  // A reservation or a diversion can end on an unnamed point. An action
  // string alone must never raise the sitting clock in the aisle.
  const seated=Boolean(dock&&!actor.courtesy&&!actor.path.length&&actor.goal===actor.node&&
    equalPoint([actor.x,actor.y],POINTS[actor.node])&&
    (/^seat\d+$/.test(actor.node)||['work','deskWait','discuss','pcgame'].includes(actor.activity)));
  if(dock){
    const stool=currentSoloLayout()?.docks?.[actor.node]==='stool';
    const armchair=['bay-chair','pearl-chair'].includes(currentSoloLayout()?.docks?.[actor.node]);
    const SIT_IN=armchair?1.58:stool?.88:1.08, SIT_OUT=armchair?1.26:stool?.72:.75;
    const progress=actor.sit+dt*(seated?1/SIT_IN:-1/SIT_OUT);
    const sit=Math.max(0,Math.min(1,progress));
    if(!currentSharedLayout()||sit===actor.sit||clearRise(actor,slots,sit))actor.sit=sit;
  }else actor.sit=0;
  actor.phase=actor.path.length?(actor.sit>0?'standing':'walking'):
    seated?(actor.sit>=.999?'seated':'sitting'):'idle';
  return actor;
}

function activityText(actor,state) {
  if(state==='coding'&&actor.activity==='discuss')return actor.path.length?'走去讨论':'讨论代码';
  if(state==='idle'){
    if(actor.activity==='pcgame'){
      if(actor.path.length)return actor.social?'回工位联机':'走去玩电脑';
      if(actor.social)return gathering?.phase==='seating'?'等同伴上线':'电脑联机';
      return '打电脑游戏';
    }
    const homeLabels={music:'听唱片',board:'玩桌游',watch:'一起看电视',console:'一起打游戏',chat:'坐着聊会儿',story:'听住客讲故事',tea:'泡杯茶',pet:'陪猫玩'};
    if(actor.activity==='invite')return actor.path.length?'走去找同伴':'等同伴回应';
    const label=homeLabels[actor.activity];
    if(label&&actor.social)return actor.path.length?'走去入座':gathering?.phase==='seating'?'等大家落座':label;
    if(label&&['music','tea'].includes(actor.activity))return actor.path.length?'去'+label:label;
  }
  if(actor.path.length) {
    if(actor.activity==='pet')return '去找小猫';
    if(actor.activity==='work') return '走去工位';
    if(actor.activity==='watch'||actor.activity==='rest') return '走去坐下';
    if(actor.activity==='water') return '走去接水';
    return state==='idle'?'散步':modes[state][0];
  }
  if(state==='idle'){
    if(actor.activity==='watch') return '看电视';
    if(actor.activity==='water') return '喝水';
    if(actor.activity==='rest') return photoLayout()?'坐着陪你':'打盹';
  }
  return modes[state][0];
}

// Traffic reservations use slot identity, not costume. A blocked path never
// becomes legal just because a timer elapsed; timeout asks for a detour.
function movingVector(a){
  const to=navAt(a.path[0]);
  if(!to||a.sit>.001)return [0,0];
  const len=dist([a.x,a.y],to);
  return len>.01?[(to[0]-a.x)/len,(to[1]-a.y)/len]:[0,0];
}
function headOn(a,b){
  if(!a.path.length||!b.path.length||a.sit>.001||b.sit>.001||a.courtesy||b.courtesy)return false;
  if(a.node===b.path[0]&&b.node===a.path[0])return true;
  const u=movingVector(a),v=movingVector(b);
  if(u[0]*v[0]+u[1]*v[1]>-.67)return false;
  const dx=b.x-a.x,dy=b.y-a.y;
  const rx=u[0]-v[0],ry=u[1]-v[1],t=(dx*rx+dy*ry)/(rx*rx+ry*ry);
  const horizon=Math.min(95,dist([a.x,a.y],navAt(a.path[0])),dist([b.x,b.y],navAt(b.path[0])));
  return t>0&&t<=horizon&&Math.hypot(dx-rx*t,dy-ry*t)<NAV_GAP;
}
function winsTraffic(a,i,b,j){
  if((a.activity==='work')!==(b.activity==='work'))return a.activity==='work';
  return i<j;
}
// The route may be legal but leave no room at its next junction.
// Backtrack along real floor edges to a free branch before trying again.
function retreatToBranch(actor,actors){
  if(!navAt(actor.goal))return;
  const here=[actor.x,actor.y],others=actors.filter(s=>s.id&&s.position!==actor);
  const near=others.sort((a,b)=>dist(here,trafficFoot(a.position).p)-dist(here,trafficFoot(b.position).p))[0];
  if(!near||dist(here,trafficFoot(near.position).p)>105)return;
  const avoidPoints=avoidFootprints(actor,actors);
  const choices=Object.keys(POINTS).filter(k=>!navOccupied(k)&&dist(here,POINTS[k])>36&&dist(here,POINTS[k])<180&&
    !others.some(s=>s.position.path.slice(0,2).includes(k))&&
    avoidPoints.every(q=>dist(q.p,POINTS[k])>NAV_GAP+12));
  const best=choices.map(k=>floorRouteFrom(actor,k,{onlyGraph:true,avoidPoints}))
    .filter(r=>r?.path.length&&r.length<=240&&!navEqual(r.path[0],actor.path[0]))
    .sort((a,b)=>a.length-b.length)[0];
  if(!best)return;
  actor.path=best.path;actor.trafficAction='backtrack';actor.held=0;
  actor.courtesy={peer:actors.indexOf(near),waited:0};
}
function clearRise(actor,actors,sit){
  const from=trafficFoot(actor).p,to=trafficFoot(actor,sit).p;
  return !avoidFootprints(actor,actors).some(({p})=>{
    const near=floorGeometry.project(p,from,to);
    return near.d<NAV_SEATED_GAP&&!(near.t<.001&&dist(p,to)>dist(p,from));
  });
}
function trafficFoot(b,progress=b.sit){
  const seat=quotaSeatView(b,roomPlan()?.seating?.[b.node]),t=progress;
  if(!seat||t<=.001)return {p:[b.x,b.y],gap:NAV_GAP};
  // The navigation marker is where approach/exit begins; it is not the
  // rendered lower-body position after the resident moves onto the seat.
  const height=standardCharacterHeight(typeof slots==='undefined'?null:slots.find(s=>s.position===b),b.y);
  const feet=sy(seat[2])+height*(1-seatVerticalAnchor(seat));
  return {p:[lerp(b.x,sx(seat[1]),t),lerp(b.y,feet,t)],gap:lerp(NAV_GAP,NAV_SEATED_GAP,t)};
}
function avoidFootprints(actor,actors){
  return actors.filter(s=>s.id&&s.position!==actor).map(({position:b})=>trafficFoot(b));
}
function passAtFork(actor,peer,index,actors){
  if((actor.courtesy&&!actor.courtesy.blocked)||actor.sit>.001||!navAt(actor.goal))return false;
  const b=peer.position,start=[actor.x,actor.y],avoidPoints=avoidFootprints(actor,actors);
  const closedEdges=new Set([navEdgeKey(actor.node,actor.path[0]),navEdgeKey(b.node,b.path[0])]);
  const route=floorRouteFrom(actor,actor.goal,{closedEdges,onlyGraph:true,
    avoidPoints:actors.filter(a=>a.id&&a.position!==actor&&a!==peer&&!a.position.path.length)
      .map(a=>trafficFoot(a.position))});
  const newFocus=route?.path[0],target=navAt(newFocus),peerAt=[b.x,b.y];
  const immediate=target&&floorGeometry.project(peerAt,start,target);
  const separates=immediate&&(immediate.d>=NAV_GAP-.25||
    immediate.t<.001&&dist(peerAt,target)>dist(peerAt,start));
  if(route?.path.length&&!navEqual(newFocus,actor.path[0])&&separates){
    actor.path=route.path;actor.courtesy=null;actor.blockedFor=0;actor.trafficAction='detour';return true;
  }
  // No loop in this aisle. A resident can briefly wait off to the side only
  // if the entire path to that refuge is in a verified public floor area or
  // follows an already-traced branch. Don't step on a neighbouring seat.
  const floor=movementSurface(roomPlan()),step=movingVector(actor);
  const threat=[[b.x,b.y],...b.path.slice(0,4).map(navAt).filter(Boolean)];
  const clearForPeer=p=>threat.slice(1).every((q,i)=>floorGeometry.project(p,threat[i],q).d>=NAV_GAP+3);
  const possible=[];
  if(floor.at(start))for(const side of [1,-1]){
    for(const back of [0,20]){
      const point=[actor.x-39*step[1]*side-back*step[0],actor.y+39*step[0]*side-back*step[1]];
      if(floor.clear(start,point))possible.push(point);
    }
  }
  possible.push(...Object.keys(POINTS).filter(n=>!navOccupied(n)&&!navEqual(n,actor.path[0])));
  possible.sort((a,b)=>dist(start,navAt(a))-dist(start,navAt(b)));
  // Leave enough distance to reach the first free junction beyond all
  // occupied seat spurs. The cinema corridor alone is about 286 units.
  const range=(narrowTraffic[roomPlan()?.art]||[]).some(lane=>laneIntent(actor,lane)?.inside)?NAV_WALK_SPEED*2.6:230;
  for(const spot of possible){
    const p=navAt(spot),d=dist(start,p);
    // Reserve the end of a courtesy route as well as the permanent seat.
    // Otherwise two traffic streams can pick the same empty lay-by.
    if(actors.some(s=>s.id&&s.position!==actor&&s.position.courtesy&&s.position.path.length&&
       dist(navAt(s.position.path.at(-1)),p)<NAV_GAP+4))continue;
    if(d<10||d>range||!clearForPeer(p)||avoidPoints.some(q=>dist(q.p,p)<q.gap+4))continue;
    const route=floorRouteFrom(actor,spot,{closedEdges,avoidPoints});
    if(!route?.path.length||route.length>range)continue;
    actor.path=route.path;
    actor.courtesy={peer:actors.indexOf(peer),waited:0};
    actor.blockedFor=0;actor.trafficAction='refuge';return true;
  }
  return false;
}
function resumeAfterCourtesy(actor,actors,dt){
  if(!actor.courtesy||actor.path.length)return;
  const courtesy=actor.courtesy,other=actors[courtesy.peer];
  courtesy.waited+=dt;
  if(other?.id&&other.position.path.length&&courtesy.waited<1.6)return;
  if(other?.id&&courtesy.waited<3){
    // Rejoin behind the moving character, only after enough room is clear.
    const b=other.position,p=navAt(actor.goal);
    if(!p)return;
    const bHeading=movingVector(b);
    if(dist([actor.x,actor.y],[b.x,b.y])<NAV_GAP*2&&
       (actor.x-b.x)*bHeading[0]+(actor.y-b.y)*bHeading[1]>0)return;
  }
  const route=floorRouteFrom(actor,actor.goal,{avoidPoints:avoidFootprints(actor,actors)});
  if(!route){
    // A waiting spot can itself become the next person's exit.
    // Re-enter normal traffic negotiation while preserving swept clearance.
    if(courtesy.waited<2.6)return;
    const retry=floorRouteFrom(actor,actor.goal,{onlyGraph:true})||floorRouteFrom(actor,actor.goal);
    if(!retry)return;
    actor.path=retry.path;
  }else actor.path=route.path;
  actor.courtesy=null;actor.trafficAction=null;
}

// Authored single-width traffic strips. A follower can use the same
// direction, but cannot enter against an established direction. At a spur,
// a waiting actor remains at its own doorway instead of blocking the strip.
const narrowTraffic = {
  'atelier-quad': [
    ['sofaLeft','sofaAisle0','sofaAisle1','sofaAisle2','sofaAisle3','sofaRight']
  ],
  'atelier-duo': [
    ['movieLeft','movieLane','movieRight','movieDoor','west'],
    ['window','sideRight','sofaRight','backAisle','deskDoor0','deskDoor1']
  ]
};
function laneIntent(actor,lane){
  if(actor.path.length===0||actor.sit>.001)return null;
  const route=[actor.node,...actor.path.slice(0,4)];
  for(let i=1;i+1<route.length;i++){
    const k=lane.indexOf(route[i]),n=lane.indexOf(route[i+1]);
    if(k>=0&&n>=0&&Math.abs(k-n)===1){
      if(lane.includes(actor.node)&&lane.includes(route[1]))break;
      return {dir:Math.sign(n-k),ready:i===1,inside:false};
    }
  }
  const a=lane.indexOf(actor.node),b=lane.indexOf(actor.path[0]);
  return a>=0&&b>=0&&Math.abs(a-b)===1?{dir:Math.sign(b-a),ready:true,inside:true}:null;
}
function opposingLane(actor,index,actors){
  for(const lane of narrowTraffic[roomPlan()?.art]||[]){
    const mine=laneIntent(actor,lane);
    if(!mine?.ready||mine.inside)continue;
    const mineAt=lanePosition([actor.x,actor.y],lane);
    for(let j=0;j<actors.length;j++){
      if(j===index||!actors[j].id)continue;
      const other=actors[j].position, theirs=laneIntent(other,lane);
      if(!theirs?.ready||theirs.dir===mine.dir)continue;
      // Opposite directions only conflict when both residents are actually
      // moving toward each other. Someone leaving the sofa to the right does
      // not block a resident on her left who is leaving to the left.
      const theirsAt=lanePosition([other.x,other.y],lane);
      const theyAreAhead=mine.dir>0?theirsAt>mineAt+2:theirsAt<mineAt-2;
      const iAmAhead=theirs.dir>0?mineAt>theirsAt+2:mineAt<theirsAt-2;
      if(!theyAreAhead||!iAmAhead)continue;
      if(theirs.inside||winsTraffic(other,j,actor,index))return lane;
    }
  }
  return null;
}
function lanePosition(point,lane){
  let best=Infinity,at=0,acc=0;
  for(let i=0;i+1<lane.length;i++){
    const a=navAt(lane[i]),b=navAt(lane[i+1]);
    if(!a||!b)continue;
    const seg=dist(a,b);
    if(seg<=0)continue;
    const hit=floorGeometry.project(point,a,b);
    if(hit.d<best){best=hit.d;at=acc+hit.t*seg;}
    acc+=seg;
  }
  return at;
}
function yieldAtJunction(actor,index,actors,dt){
  if(!actor.path.length||actor.sit>.001||actor.courtesy&&actor.trafficAction==='backtrack'||!currentSharedLayout()||dt<=0){
    actor.blockedFor=0;return false;
  }
  const target=actor.path[0],p=navAt(target),remaining=dist([actor.x,actor.y],p);
  const peers=actors.filter((s,i)=>s.id&&i!==index);
  const occupied=peers.find(({position:b})=>b.node===target&&b.sit>.001);
  const lane=opposingLane(actor,index,actors);
  // Keep the spur clear for traffic already in the single-file aisle.
  // A resident can wait just outside it, but not halfway across its mouth.
  const spur=/^sofaAisle/.test(target)&&/^seat\d+$/.test(actor.node)&&
    equalPoint([actor.x,actor.y],POINTS[actor.node]);
  const crossing=spur&&peers.some(({position:b})=>{
    if(!b.path.length||b.sit>.001||!/^sofa/.test(b.node))return false;
    const toward=movingVector(b),v=[p[0]-b.x,p[1]-b.y];
    return Math.hypot(...v)<NAV_GAP+39&&v[0]*toward[0]+v[1]*toward[1]>-1;
  });
  let incoming=null, blocked=Boolean(occupied||lane||crossing);
  for(const other of peers){
    const b=other.position,i=actors.indexOf(other);
    if(!winsTraffic(actor,index,b,i)&&headOn(actor,b)){incoming=other;blocked=true;break;}
    if(navEqual(b.path[0],target)){
      const d=dist([b.x,b.y],p);
      if(Math.min(remaining,d)>90)continue;
      // The resident already leaving a lane owns the shared exit. The
      // outside resident waiting to enter can't also win the exit node.
      const held=opposingLane(b,i,actors);
      if(held&&laneIntent(actor,held)?.inside)continue;
      const u=movingVector(actor),v=movingVector(b);
      const along=u[0]*v[0]+u[1]*v[1]>.76;
      const lateral=Math.abs((b.x-actor.x)*u[1]-(b.y-actor.y)*u[0]);
      if(along&&lateral<NAV_GAP){
        // In a single file, the resident ahead must move, even when the
        // trailing one is working. A higher priority is not permission
        // to immobilize the very person who needs to clear the lane.
        if(d<remaining-.01)blocked=true;
      }else if((actor.activity==='work')!==(b.activity==='work'))blocked||=b.activity==='work';
      else blocked||=d<remaining-.01||Math.abs(d-remaining)<=.01&&i<index;
    }
  }
  actor.blockedFor=blocked?(actor.blockedFor||0)+dt:0;
  if(incoming&&passAtFork(actor,incoming,index,actors))return false;
  if(lane&&actor.blockedFor>1.2&&navAt(actor.goal)){
    const closedEdges=new Set(lane.slice(1).map((k,i)=>navEdgeKey(k,lane[i])));
    const alternative=floorRouteFrom(actor,actor.goal,{closedEdges,onlyGraph:true});
    if(alternative?.path.length&&!navEqual(alternative.path[0],actor.path[0])){
      actor.path=alternative.path;actor.blockedFor=0;actor.trafficAction='lane-detour';
      return false;
    }
  }
  if(blocked&&actor.blockedFor>1.6&&navOccupied(target)&&actor.activity!=='work'&&actor.activity!=='quota'&&!actor.social&&!actor.testingActivity){
    const alternative=idleDestination(actors[index],actors,false);
    if(!navEqual(alternative[0],actor.goal)&&setDestination(actor,...alternative))actor.trafficAction='new-seat';
  }
  // Deadlock breaker: a resident who has already stood up from a desk or
  // seat but cannot get past someone blocking the aisle sits back down and
  // waits. Seated bodies use a smaller footprint, so the other person can
  // pass; the original goal is retried once the aisle is clear.
  if(blocked&&actor.blockedFor>1.5&&actor.sit<.98&&navOccupied(actor.node)&&equalPoint([actor.x,actor.y],navAt(actor.node))&&actor.goal!==actor.node){
    const node=actor.node,desk=/^desk/.test(node);
    actor.pendingGoal={to:actor.goal,activity:actor.activity,delay:.5};
    actor.path=[];actor.goal=node;actor.activity=desk?'deskWait':'rest';
    actor.courtesy=null;actor.blockedFor=0;actor.trafficAction='reseat';
    return false;
  }
  return blocked;
}

// True when the destination marker is clear of standing/moving residents.
// A seated neighbour does not block the marker (its footprint is elsewhere).
function pathClearOfPeers(actor,to,actors){
  const p=navAt(to);
  if(!p)return false;
  return !actors.some(({id,position:b})=>id&&b!==actor&&!departingSeat(b,to)&&b.sit<=.001&&
    (b.path.length||b.node===to)&&dist([b.x,b.y],p)<NAV_GAP+12);
}

function safeStepLength(actor,index,actors,from,to){
  if(!currentSharedLayout())return dist(from,to);
  // Continuous clearance for each substep. Handles crossing approaches,
  // a previous leader that suddenly stops, and large throttled frames.
  const length=dist(from,to);
  let safe=length;
  for(let i=0;i<actors.length;i++){
    if(i===index||!actors[i].id)continue;
    const other=actors[i].position, {p,gap:bodyGap}=trafficFoot(other);
    // Give the resident stepping aside for us enough space to finish
    // the crossing. Otherwise both can stop one foot radius apart.
    if(other.courtesy?.peer===index&&other.trafficAction==='refuge'&&other.path.length){
      const end=navAt(other.path[0]);
      if(floorGeometry.project(from,p,end).d>=bodyGap&&
         floorGeometry.project(to,p,end).d<bodyGap)return 0;
    }
    // Every authored doorway now allows the full swept foot radius.
    const gap=bodyGap;
    const nearest=floorGeometry.project(p,from,to);
    if(nearest.d>=gap||nearest.t<.001&&dist(p,to)>dist(p,from))continue;
    if(nearest.t<.001||dist(p,from)<gap+.02)return 0;
    const closest=length*nearest.t,delta=Math.sqrt(Math.max(0,gap*gap-nearest.d*nearest.d));
    safe=Math.min(safe,Math.max(0,closest-delta-.08));
  }
  return safe;
}
