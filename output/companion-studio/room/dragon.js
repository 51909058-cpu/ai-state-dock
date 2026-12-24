const dragonSheets = new Map();

// Pairs are elapsed seconds and the index in a nine-frame strip. Repeated
// indices leave a held pose intact instead of oscillating constantly.
const dragonMotion = {
  idle:[[0,0],[2.1,0],[2.22,4],[2.30,8],[2.39,8],[2.54,0],[4.8,0]],
  rest:[[0,0],[.85,5],[1.45,8],[4.9,8],[5.65,5],[6.25,0],[6.65,0]],
  waiting:[[0,0],[.65,0],[1.08,4],[1.90,4],[2.60,8],[3.32,8],[3.65,0]],
  water:[[0,0],[.28,0],[.72,4],[1.18,8],[2.02,8],[2.39,5],[2.88,0],[3.6,0]],
  coding:[[0,0],[.12,4],[.23,8],[.37,4],[.47,0],[.60,4],[.72,8],[.92,8],[1.06,0]],
  compact:[[0,0],[.40,0],[.85,4],[1.14,7],[1.24,8],[1.60,8],[2.35,0]],
  parallel:[[0,0],[.55,0],[.90,4],[1.32,8],[1.97,8],[2.25,4],[2.55,0]],
  watch:[[0,0],[1.8,0],[2.60,4],[4.00,4],[5.15,8],[6.00,8],[6.9,3],[7.50,0]]
};

function heldFrame(t, keys) {
  t %= keys[keys.length-1][0];
  for(let i=1;i<keys.length;i++) {
    const [end,b]=keys[i];
    if(t>end) continue;
    const [start,a]=keys[i-1];
    const u=(t-start)/(end-start);
    return Math.round(a+(b-a)*u*u*(3-2*u));
  }
  return 0;
}

function dragonAction(actor,state) {
  if(actor.path.length) {
    return ['right','left'].includes(actor.direction)?'side':actor.direction;
  }
  if(state==='idle') {
    if(actor.activity==='tea')return 'water';
    return ['watch','rest','water'].includes(actor.activity)?actor.activity:'idle';
  }
  return Object.hasOwn(dragonMotion,state)?state:null;
}

function drawDragon(g,slot,state,height,t,greeting=false) {
  const actor=slot.position;
  const action=greeting?'waiting':dragonAction(actor,state);
  if(!action) {
    slot.dragonAction=null;
    return false;
  }
  const walking=!greeting&&actor.path.length>0;
  const sheet=(walking&&dragonSheets.get('walk-'+action))||dragonSheets.get(action==='rest'?'idle':action);
  if(!sheet) return false;
  if(slot.dragonAction!==action) {
    slot.dragonAction=action;
    slot.dragonStart=t;
  }
  const elapsed=Math.max(0,t-slot.dragonStart);
  const cell=sheet.height;
  const frames=sheet.width/cell;
  const stride=62*height/135;
  const frame=walking ? Math.floor(actor.walkDistance/stride*frames)%frames :
    heldFrame(elapsed,dragonMotion[action]);
  const phase=actor.walkDistance/stride*2*Math.PI;
  // One full distance-based gait cycle contains both left and right footfalls.
  const expressive=!walking&&['idle','waiting','rest'].includes(action);
  const bob=walking ? -.52*(1-Math.cos(phase*2)) : 0;
  const mirror=walking && actor.direction==='right'?-1:1;
  g.save();
  g.translate(0,bob);
  g.scale(mirror,1);
  fitSprite(sheet,frame,height,action==='side'?.43:.5,1,expressive?slot.upperBody:null);
  g.restore();
  return true;
}

// Retain full walking-frame registration, including the dragon's tail.
function dragonDeskBack(height,seat,sit,tap){
 const art=dragonSheets.get('walk-away');
 g.save();g.translate(0,tap*.62);
 const result=fitSprite(art,0,height,.5,seatVerticalAnchor(seat),null,rearSeatCel(art,sit));
 g.restore();return result;
}
