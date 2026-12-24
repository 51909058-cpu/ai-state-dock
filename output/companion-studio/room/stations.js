// The painting is the reference space. Navigation, sprite support, surfaces
// and diagnostics use the same record. Only sx/sy convert into world units.
function installStations(plan,key){
  const layout=ROOM_ANCHORS.rooms[key];
  plan.stationKey=key;plan.anchors=layout;
  plan.name=layout.name;
  plan.points={};plan.surfaces={};plan.seating={};plan.docks={};
  plan.paths=layout.paths;
  plan.monitors=[];plan.backCuts=new Map();
  for(const [id,s] of Object.entries({...layout.seats,...layout.stations})){
    plan.points[id]=s.floor;
    if(s.support)plan.seating[id]=[s.view,...s.support,s.pivot];
    if(s.surface)plan.surfaces[id]=s.surface;
    if(s.dock)plan.docks[id]=s.dock;
    if(s.backCut!==undefined)plan.backCuts.set(s.backCut,id);
    if(s.screen)plan.monitors[Number(id.slice(4))]=s.screen;
    if(s.tray)plan.keyboardTray=[s.surface[0],s.surface[1]+5,...s.tray];
  }
  Object.assign(plan.points,layout.waypoints);
  Object.assign(plan,layout.targets);
  if(layout.groups){
    plan.social=layout.groups;
    plan.leisure.sofa=layout.restSeats;
  }
  return plan;
}
function stationFor(activity,plan=roomPlan()){
  const all=plan.anchors?.stations;
  return all&&Object.keys(all).find(id=>all[id].actions.includes(activity));
}
function atStation(a,activity=a.activity){
  const row=roomPlan()?.anchors?.stations[a.node];
  return !!row&&row.actions.includes(activity)&&a.sit<=.001&&a.goal===a.node&&
    !a.path.length&&!a.pendingGoal&&!a.courtesy&&equalPoint([a.x,a.y],POINTS[a.node]);
}
function seatedFor(slot,action){
  const a=slot.position;
  const s=roomPlan()?.anchors?.seats[a.node];
  return !!s&&s.actions.includes(action)&&a.activity===action&&a.sit>=.995&&
    a.goal===a.node&&movementArrived(a);
}
function playingAtSeat(slot,action){
  return gathering?.kind===action&&gathering.phase==='active'&&
    gathering.members.includes(slot)&&seatedFor(slot,action);
}
