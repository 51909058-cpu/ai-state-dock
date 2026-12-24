function seatEase(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}
function walkView(a){
  if(a.direction==='away'||a.direction==='toward')return a.direction;
  return a.facing<0?'left':'right';
}
function seatHandsAge(slot,mode,t){
  const node=slot.position.node;
  if(slot.handsPerformance?.mode!==mode||slot.handsPerformance?.node!==node||slot.handsPerformance.since>t)
    slot.handsPerformance={mode,node,since:t};
  return Math.max(0,t-slot.handsPerformance.since);
}
function stableArtOffset(c,image,x,y){
  const m=g.getTransform(),det=m.a*m.d-m.b*m.c;
  if(Math.abs(det)<.000001)return [0,0];
  const slot=c.slot,time=c.timeline.t,motion=c.timeline.world;
  const point=[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f],view=det<0?-1:1;
  let mem=slot.anchorMemory;
  if(!mem||mem.who!==c.key||time<mem.time||time-mem.time>.22)
    mem=slot.anchorMemory={who:c.key,image,view,offset:[0,0],since:time};
  else if(image!==mem.image||view!==mem.view){
    const x0=mem.point[0]+motion[0]-mem.world[0]-point[0],y0=mem.point[1]+motion[1]-mem.world[1]-point[1];
    const cap=Math.hypot(m.a,m.b)*16;
    mem.offset=[x0,y0].map(v=>Math.max(-cap,Math.min(cap,v)));
    mem.since=time;mem.image=image;mem.view=view;
  }
  const fade=1-seatEase((time-mem.since)/.29);
  const [dx,dy]=mem.offset.map(v=>v*fade);
  mem.point=[point[0]+dx,point[1]+dy];mem.world=motion;mem.time=time;
  return [(m.d*dx-m.c*dy)/det,(-m.b*dx+m.a*dy)/det];
}
