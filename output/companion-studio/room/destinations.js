// Coordinates are authored on the room master. The support and the
// clickable part of an object are different (e.g. a pot on a counter).
const sofaBounds={
 courtyard:[254,456,593,265],bay:[625,425,731,238],gemini:[1211,444,389,263],
 attic:[986,475,461,262],glm:[165,562,340,245],qwen:[166,461,362,255],
 kimi:[1130,440,373,241],grok:[171,363,395,266],doubao:[136,411,364,244],minimax:[834,419,438,241]
};
const recordPlayerBox=(x,y)=>[x-102,y-79,204,143];
function roomTargets(slot){
  const plan=roomPlan(),{seats,stations}=plan.anchors,targets=[];
  const add=(node,action,label,box,pin,show=true)=>{
    const [x,y,w,h]=scaleRect(box),[cx,cy]=pin||[box[0]+box[2]/2,box[1]+box[3]/2];
    const blocked=targetTaken(slot,node);
    targets.push({node,action,label,x,y,w,h,cx:sx(cx),cy:sy(cy),blocked,show});
  };
  const shared=currentSharedLayout();
  for(const [node,site] of Object.entries(seats)){
    const [x,y]=site.support;
    if(node==='desk'+slots.indexOf(slot)){
      add(node,'pcgame','玩电脑',site.screen);
      add(node,'pcgame','玩电脑',[x-92,y-75,184,149],null,false);
    }else if(site.actions.includes('rest')){
      const sofa=!shared||plan.anchors.restSeats.includes(node);
      const box=sofaBounds[plan.stationKey]||[x-(sofa?95:68),y-(sofa?135:74),sofa?190:136,sofa?212:149];
      add(node,'rest',sofa?'坐沙发':'坐下',box,[x,y-18]);
    }
  }
  if(plan.tv){
    const seats=Object.keys(plan.anchors.seats).filter(n=>plan.anchors.seats[n].actions.includes('watch'));
    if(seats.length)add(seats.find(k=>!targetTaken(slot,k))||seats[0],'watch','看电视',plan.tv);
  }
  for(const [key,site]of Object.entries(stations)){
    const [x,y]=site.surface||site.floor;
    if(key==='water'){
      const rice=slot.id==='deepseek';
      if(rice){
        add(key,'water','吃白饭',[x-98,y-116,196,158],[x,y-54]);
        add(key,'tea','喝茶',[x-92,y+43,184,78],[x,y+82]);
      }else add(key,'tea','喝茶',[x-108,y-130,216,183],[x,y-43]);
    }else if(key==='music')add(key,'music','听唱片',recordPlayerBox(x,y));
    else if(key==='pet'&&slot.id==='gemini')add(key,'pet','陪猫',[x-78,y-85,156,137]);
    else if(site.actions.includes('signature')&&routineTarget(slot)[0]===key)
      add(key,'signature',routines[slot.id][0],[x-68,y-46,136,92]);
  }
  for(const p of targets){
    // The current chair is underneath its occupant. Keep the affordance
    // below the seat instead of hiding eyes or the reaction symbol.
    if(testHints()&&p.show&&slot.position.node===p.node&&slot.position.sit>.1&&roomPlan().seating[p.node]){
      p.cx=slot.drawnX;p.cy=slot.drawnBottom+45;
    }
    p.pillWidth=Math.max(76,p.label.length*16+32);
    p.cx=Math.max(p.pillWidth/2+5,Math.min(WIDTH-p.pillWidth/2-5,p.cx));
    p.cy=Math.max(65,Math.min(HEIGHT-22,p.cy));
  }
  return targets;
}
function furnitureAt(targets,x,y){
  const near=testHints()?targets.filter(p=>p.show&&Math.abs(x-p.cx)<=p.pillWidth/2+3&&Math.abs(y-p.cy)<=18):[];
  const fits=near.length?near:targets.filter(p=>x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=p.y+p.h);
  return fits.sort((a,b)=>Math.hypot(a.cx-x,a.cy-y)-Math.hypot(b.cx-x,b.cy-y))[0];
}
function directingResident(){
  return picking||slots.find(r=>r.id&&r.directive?.mode==='go'&&rosterKey(r)===selectedResident&&!r.directive.arrived);
}
function roomSoundAt(x,y){
  const layout=photoLayout();
  if(!layout||!document.body.classList.contains('manjing')||livingPlus.current?.round)return false;
  const player=layout.surfaces.music;
  if(player){
    const [left,top,w,h]=scaleRect(recordPlayerBox(...player));
    if(x>=left&&x<=left+w&&y>=top&&y<=top+h)return true;
  }
  // Match the weather mask, including gaps between panes. isPointInPath
  // takes canvas pixels even though glassClip is drawn in world units.
  return layout.window&&g.isPointInPath(glassClip(layout),x*canvas.width/WIDTH,y*canvas.height/HEIGHT,'evenodd');
}
function directTap(x,y,areas,localTap=null){
  if(areas!==hitAreas){
    areas=areas.map(r=>({...r,x:r.x*WIDTH/canvas.width,y:r.y*HEIGHT/canvas.height,width:r.width*WIDTH/canvas.width,height:r.height*HEIGHT/canvas.height}));
    x=x*WIDTH/canvas.width;y=y*HEIGHT/canvas.height;
  }
  if(x<0||y<0||x>=WIDTH||y>=HEIGHT)return;
  const key=residentAt(x,y,areas);
  const s=directingResident();
  if(s&&freeToDirect(s)){
    if(testHints()&&y<52&&x>WIDTH-112){
      if(picking)cancelDirection();else endDirection(s);
      refreshPresence();return;
    }
    const target=furnitureAt(roomTargets(s),x,y);
    if(target&&(picking||!key||key===rosterKey(s)&&target.node!==s.directive.target)){
      if(picking&&key&&key!==rosterKey(s)&&target.blocked&&
          Math.abs(y-target.cy)>30){chooseResident(key,true);return;}
      issueOrder(s,target.node,target.action);return;
    }
    if(!key){
      if(picking){cancelDirection();refreshPresence();}
      else issueOrder(s,[x,y],'roam');
      return;
    }
  }
  if(localTap&&!s&&!key&&lifeCollection.tap(x,y))return;
  if(localTap&&!s&&!key&&lifeKeepsakes.touch(x,y))return;
  if(!key&&!picking&&living.touch(x,y))return;
  if(localTap&&!key&&!s&&roomSoundAt(x,y)&&ambientAudio.shortcut(localTap))return;
  chooseResident(key,true);
  if(localTap&&key&&!s&&tapSession?.count===1&&tapSession.slot)arrivalVoice.greet(tapSession.slot);
}
function drawNavOverlay(){
  const floor=movementSurface(roomPlan());
  g.save();g.lineWidth=1;
  for(const [polys,color] of [[floor.regions,'#59ffe4'],[floor.holes,'#ff6c6c']]){
    for(const poly of polys){
      g.beginPath();for(const p of poly)g.lineTo(...p);g.closePath();
      g.strokeStyle=color;g.stroke();g.fillStyle=color+'32';g.fill();
    }
  }
  for(const [name,[x,y]] of Object.entries(POINTS)){
    ellipse(g,x,y,3,3,'#fff6ab');
    const p=roomPlan().anchors.seats[name]?.support;
    if(p)line(g,x,y,sx(p[0]),sy(p[1]),'#ffaa62',2);
  }
  for(const s of slots)if(s.id){
    const a=s.position;
    g.beginPath();g.moveTo(a.x,a.y);for(const k of a.path)g.lineTo(...navAt(k));
    g.strokeStyle='#fff';g.lineWidth=2;g.stroke();
    ellipse(g,...trafficFoot(a).p,4,4,'#53f4f9');
  }
  g.restore();
}
// The glow shares its hit geometry with the order, including the two distinct
// controls at DeepSeek's counter. Keep the cast in front of the light.
function paintFurnitureGlow(now){
  if(!picking||!glowChoice.checked||testHints())return;
  const pulse=.92+.08*Math.cos(now*.0028);
  g.save();
  for(const area of hitAreas){
    g.beginPath();g.rect(0,0,WIDTH,HEIGHT);
    g.rect(area.x,area.y,area.width,area.height);g.clip('evenodd');
  }
  g.globalCompositeOperation='screen';
  for(const p of roomTargets(picking)){
    if(!p.show||p.blocked)continue;
    const x=p.x+p.w/2,y=p.y+p.h*.51;
    g.save();g.translate(x,y);g.scale(p.w*.68,p.h*.72);
    const light=g.createRadialGradient(0,0,0,0,0,1);
    light.addColorStop(0,'#ffe69461');light.addColorStop(.58,'#ffd06a43');light.addColorStop(1,'#ffb45300');
    g.globalAlpha=pulse;g.fillStyle=light;g.fillRect(-1,-1,2,2);g.restore();
    g.save();g.translate(x+p.w*.25,y-p.h*.26);g.scale(pulse,pulse);
    g.shadowBlur=7;g.shadowColor='#ffcc61';g.fillStyle='#fff7c7';
    g.beginPath();g.moveTo(0,-6);
    for(let i=0;i<4;i++){g.quadraticCurveTo(.65,-.65,6,0);g.rotate(Math.PI/2);}
    g.fill();g.restore();
  }
  g.restore();
}
function paintTapGuide(now){
  if(navOverlay)drawNavOverlay();
  if(!testHints())return;
  const sel=slots.find(s=>s.id&&rosterKey(s)===selectedResident);
  const moving=sel?.directive?.mode==='go'&&!sel.directive.arrived;
  if(!sel||(!picking&&!moving&&(!tapSession||!tapSession.interact||now-tapSession.at>3150)))return;
  const state=tapState(sel),a=sel.position;
  const active=picking||moving;
  const status=riceVisit(sel)?(a.path.length?'去盛饭':'吃白饭'):a.quota?quotaStatus(sel):freeToDirect(sel)?(hobbyLabel(sel,'idle')||activityText(a,'idle')||'休息中'):modes[state][0];
  const hint=picking?'点家具安排，点空地继续原活动':moving?'正在前往  ·  可点别处改道':
    freeToDirect(sel)?(tapSession.warning?'再点一次，退出本局':gameCue(sel)?'正在游戏中':'再点一次可选地点'):'';
  const text=nameOf(sel)+'   ·   '+(picking?'等你安排':status)+(hint?'     '+hint:'');
  g.save();g.font='600 15px "Microsoft YaHei UI",sans-serif';g.textAlign='center';g.textBaseline='middle';
  const w=Math.min(720,g.measureText(text).width+44);
  const chip=(x,y,width,title,ink='#ffe4aa',fill='#162c2af5')=>{
    rect(g,x-width/2,y-16,width,32,16,fill,ink,1.25);
    g.fillStyle=ink;g.fillText(title,x,y+.3,width-12);
  };
  chip(WIDTH/2,30,w,text);
  if(active)chip(WIDTH-58,30,90,'取消  ×','#fff2d9');
  if(picking){
    for(const p of roomTargets(picking))if(p.show){
      const fg=p.blocked?'#c7c5ba':'#fff0c3';
      g.shadowColor='#210f07aa';g.shadowBlur=5;
      chip(p.cx,p.cy,p.pillWidth,p.blocked?'已占用':p.label,fg,p.blocked?'#423737eb':'#16433ef5');
      g.shadowBlur=0;
      if(!p.blocked)ellipse(g,p.cx,p.cy+20,3.7,3.7,'#ffe0a1');
    }
  }
  g.restore();
}
function commandKeys(event){
  if(event.target.closest?.('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]'))return;
  if(event.code==='KeyN'&&event.shiftKey&&!event.repeat)navOverlay=!navOverlay;
  if(event.key==='Escape'){
    const s=picking||slots.find(r=>r.directive&&rosterKey(r)===selectedResident);
    if(s){if(picking)cancelDirection();else endDirection(s);refreshPresence();event.stopImmediatePropagation();}
  }
}
