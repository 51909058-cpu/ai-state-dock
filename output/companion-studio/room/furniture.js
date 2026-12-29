function drawOccluder(g,room,index) {
  g.drawImage(room[index],...ROOM_GEOMETRY.cuts[index]);
}

function propFade(slot,kind,t){
  if(slot.seatProp?.kind!==kind||t<slot.seatProp.since)slot.seatProp={kind,since:t};
  return seatEase((t-slot.seatProp.since)/.2);
}

// World coordinates, relative to the seat support and the felt. Never use
// the rectangle around hair or clothes to infer the position of a hand.
function tableGrip(node,reach,slot){
  const plan=roomPlan(),[view,cx,cy]=plan.seating[node],edge=plan.surfaces[node];
  const x=sx(cx),y=sy(cy),h=standardCharacterHeight(slot);
  const side=view==='right'||view==='left',rear=view==='back';
  const sign=side?(view==='right'?1:-1):(cx<plan.cardTable[0]?-1:1);
  const rootX=x+sign*h*(side?.102:rear?.18:.118);
  const rootY=y-h*(side?.052:rear?.21:.088);
  // The left stool is next to the canvas edge. Allow for the two tilted
  // outer cards as well as the centre card when the fan is open.
  const restX=Math.max(10.5,x+sign*h*(side?.134:rear?.297:.16));
  const restY=y-h*(side?.094:rear?.312:.111);
  // A rear hand reaches around the hair, then forward over the table.
  const endX=rear?x+sign*h*.247:side?sx(edge[0]):x+sign*h*.235;
  const endY=rear?sy(edge[1])-h*.078:side?sy(edge[1])-h*.068:y+h*.018;
  return {rootX,rootY,sign,side,rear,x:lerp(restX,endX,reach),
    y:lerp(restY,endY,reach)-h*.03*Math.sin(reach*Math.PI)};
}
// The two round stools have no back. Their front piping sits below the
// support centre. Leave the overhanging sides of a skirt and tail free.
const cardSeatPins={dsh:[4,5],glm:[-6,0],doubao:[-12,19],minimax:[0,12]};
function cardStoolFace(){
  const face=new Path2D();
  face.moveTo(-sx(46),sy(2));
  face.bezierCurveTo(-sx(43),sy(17),sx(43),sy(17),sx(46),sy(2));
  face.lineTo(sx(46),sy(62));face.lineTo(-sx(46),sy(62));face.closePath();
  return face;
}
function cardStoolFootwork(slot,height,p,sole){
  const [x,y]=roomPlan().anchors.seats[slot.position.node].support;
  const dx=sx(x)-slot.drawnX,dy=sy(y)-slot.drawnBottom+height*.18*(1-seatEase((p-.30)/.23));
  // Tuck the shoes behind the piping before painting the skirt. The
  // temporary clearance retraces the same arc when standing back up.
  g.save();g.translate(dx,dy);
  const feet=cardStoolFace();
  feet.rect(-height,-height,2*height,2*height);
  g.clip(feet,'evenodd');g.translate(-dx,-dy);
  rearFootwork(slot,height,p,0,sole);
  g.restore();
}
function cardStoolLayers(plan,layers){
  for(const node of plan.cardBackSeats){
    const slot=slots.find(s=>s.id&&s.position.node===node&&s.position.sit>.3);
    if(!slot)continue;
    const a=slot.position,[x,y]=plan.anchors.seats[node].support;
    const weight=seatEase((a.sit-.38)/.5);
    layers.push([a.y-.1,()=>{
      g.save();g.translate(sx(x),sy(y));g.clip(cardStoolFace());
      contactShade(0,sy(15),sx(57),sy(14),weight*.7);
      g.restore();
    }]);
  }
}
function playingCard(g,x,y,rotation,flat,red){
  g.save();g.translate(x,y);g.rotate(rotation);g.scale(1,flat);
  const paper=g.createLinearGradient(-2,-5,2,5.5);
  paper.addColorStop(0,'#fffdf3');paper.addColorStop(.57,'#faebd5');paper.addColorStop(1,'#c6977f');
  rect(g,-4,-5.7,8,11.4,1.1,paper);
  g.lineWidth=.62;g.strokeStyle='#68443f';g.stroke();
  const ink=red?'#b54e44':'#355575';
  g.fillStyle=ink;g.fillRect(-2.8,-4.3,1.45,1.5);
  g.rotate(Math.PI/4);g.fillRect(-1.4,-1.4,2.8,2.8);g.restore();
}
// Centres of the extended cards on the clean 192px cels. The entire
// forearm is part of the exposure. Repaint just the part over the felt
// with the very same transform instead of drawing another limb.
// [card centre x/y, exposed sleeve outline]. The lower contours exclude
// hair, knees and skirts that have to stay below the table edge.
const dealScale={dsh:.983,qwen:.935,kimi:.945,grok:.944,doubao:.915,minimax:.925};
const dealPins={
  gpt:[39,109,'M16 95H79V119L67 139L58 142L54 138L55 118L16 122Z'],
  deepseek:[28,109,'M8 95H82V118L56 124L46 119L8 124Z'],
  dsh:[22,107,'M5 91L43 94L79 107V124L59 125L41 121H5Z'],
  claude:[30,99,'M9 86H56L82 93V111L57 126L51 122L47 106L9 114Z'],
  gemini:[35,103,'M15 90H55L77 98V112L65 122L55 120L51 115H15Z'],
  glm:[28,117,'M11 98H76V119L55 124L50 116H40L34 131H11Z'],
  qwen:[18,115,'M3 96H76V126L47 137L44 114L33 111L27 127H3Z'],
  kimi:[18,115,'M3 97H77V120L52 124L39 114L31 111L25 127H3Z'],
  grok:[26,114,'M9 98H82V118L56 126L50 114L38 111L32 125H9Z'],
  doubao:[18,108,'M3 94H37L56 104L80 105V123L53 128L34 119L3 122Z'],
  minimax:[39,111,'M24 97H48L60 110H82V130L64 129L57 122H24Z']
};
function registerDeal(slot,art,f,[left,top,w,h],turn){
  const [px,py,outline]=dealPins[outfitKey(slot)];
  const u=w/(f.right-f.left),v=h/(f.bottom-f.top);
  const matrix=g.getTransform().translate(left-f.left*u,top-f.top*v).scale(u,v);
  const p=matrix.transformPoint({x:px,y:py});
  slot.seatProp={kind:'deal',turn,art,matrix,outline,start:f.start,
    x:p.x*WIDTH/g.canvas.width,y:p.y*HEIGHT/g.canvas.height};
}
function paintTableHand(slot,round,t){
  const active=slot===round.player,motion=active&&boardCardMotion(round.part);
  const reach=motion?.reach||0;
  const {rootX,rootY,sign,side,rear,x,y}=tableGrip(slot.position.node,reach,slot);
  const [,,,,,,,cloth,ink,trim]=cups[outfitKey(slot)]||dragonFront;
  const hx=x+sign*(side?-2:2),hy=y+4;
  const dealt=side&&residentPoseImage(slot,'cards');
  if(dealt){
    const hold=slot.seatProp;
    if(active&&!motion.released&&hold?.kind==='deal'&&hold.turn===round.turn){
      contactShade(hold.x,hold.y+7,12,4,.57);
      g.save();g.setTransform(hold.matrix);g.clip(new Path2D(hold.outline));
      g.drawImage(hold.art,hold.start,80,84,64,0,80,84,64);
      g.restore();
    }
    return;
  }
  g.save();g.globalAlpha*=propFade(slot,'cards',t);
  g.lineCap='round';
  contactShade(hx,hy+3,11,4,.65);
  const elbowX=lerp(rootX,hx,.43),elbowY=Math.max(rootY,hy)+(side?3:1);
  const shade=g.createLinearGradient(rootX,hy-5,rootX,hy+6);
  shade.addColorStop(0,'#ffefd9');shade.addColorStop(.36,cloth);shade.addColorStop(1,ink);
  for(const [color,width] of [[ink,8.3],[shade,7.2]]){
    g.beginPath();g.moveTo(rootX,rootY);g.quadraticCurveTo(elbowX,elbowY,hx,hy);
    g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  g.save();g.translate(hx,hy);g.rotate(Math.atan2(elbowY-hy,elbowX-hx));
  line(g,5,-3.5,5,3.5,trim,2.4);line(g,3.6,-3.7,3.6,3.7,'#fff2d9',1.7);
  disc(g,5,-1.2,.85,.85,'#ffd88e');g.restore();
  disc(g,hx,hy,3.8,3.25,'#ffdec5',ink,.85);
  if(!active||motion.released&&reach<.35){
    g.save();if(active)g.globalAlpha*=seatEase(1-reach/.35);
    for(const i of [-1,0,1])playingCard(g,x+i*3.7,y+Math.abs(i)*.8,i*.34,.98,i!==0);
    g.restore();
  }else if(!motion.released)playingCard(g,x,y,0,1,round.turn%2===1);
  // Fingers in front, cuff and the rest of the palm behind the card.
  g.translate(hx,hy);g.scale(sign*.71,.71);servingHand(0,-.7,side?-1:1,ink);
  g.restore();
}
function drawTableCards(g,x,y,{turn,part,seat,player}) {
  const {released,flight}=boardCardMotion(part);
  const hand=player?.seatProp;
  const start=hand?.kind==='deal'&&hand.turn===turn?hand:tableGrip(seat,1,player);
  for(let i=Math.max(0,turn-5);i<=turn;i++){
    const fresh=i===turn;
    if(fresh&&!released)continue;
    const u=fresh?flight:1,arc=Math.sin(u*Math.PI);
    const cx=lerp(start.x,x+(i%6-2)*4,u),cy=lerp(start.y,y+i%2*2.6,u);
    contactShade(cx,cy+2,6.8,4.8,.64-.36*arc);
    g.save();g.translate(cx,cy-7*arc);
    if(start.kind==='deal')g.scale(1+.82*(1-u),1+.39*(1-u));
    playingCard(g,0,0,((i%3-1)*.18)*u+.22*arc,1-.34*u,i%2===1);
    g.restore();
  }
}

function drawKeyboardTray(g,x,y,width,mount=0){
  if(mount){
    const rise=y-mount;
    const inset=width*.41;
    for(const sign of [-1,1]){
      const side=x+sign*inset;
      line(g,side,rise,side-sign*1.5,y-3,'#443127b8',2.5);
      line(g,side+.5,rise,side-sign*1.5+.5,y-4,'#be90664a',.65);
    }
  }
  g.save();g.translate(x,y);g.scale(width/44,width/44);
  g.beginPath();g.moveTo(-19,-8);g.lineTo(20,-8);g.lineTo(23,2);g.lineTo(-22,2);g.closePath();
  g.fillStyle='#81573d';g.fill();
  line(g,-22,2,23,2,'#503827',1.6);
  rect(g,-17,-5,34,6,1,'#343239','#9d968d',.55);
  for(let i=0;i<11;i++){
    const keyX=-14+i*2.7;
    rect(g,keyX,-4,1.6,1.05,.22,'#a69c99');
    rect(g,keyX,-2.3,1.6,1.1,.22,'#8e8584');
  }
  g.restore();
}

function deskKeyX(x,span,playing,hand){
  return x+span*(playing?(hand===0?-.65:.92):hand===0?-.52:.40);
}

function drawDeskTouch(g,x,y,span,state,playing,t,index){
  for(let i=0;i<2;i++){
    const tap=deskKeystroke(t,index,state,playing,i);
    const keyX=deskKeyX(x,span,playing,i);
    g.save();g.globalAlpha*=tap;
    ellipse(g,keyX,y,Math.max(1.8,span*.17),1.25,playing?'#bda8faab':'#e1cf9faf');
    if(playing&&i===1)ellipse(g,keyX,y+1,1.7,1.2,'#8296aed4');
    g.restore();
  }
}

// Each controller has a matching space on the shelf. Cover it with the
// adjoining strip of clear wood only while that player actually has it.
const emptyShelves=new WeakMap();
function consoleShelf(g,plate,t){
  let wood=emptyShelves.get(plate);
  if(!wood){
    wood=styleMakeCanvas(228,76);
    const d=wood.getContext('2d');
    d.setTransform(2,0,0,2,-276,-1078);
    d.drawImage(plate,plate.width*242/1619,plate.height*539/971,
      plate.width*93/1619,plate.height*38/971,138,539,114,38);
    d.globalCompositeOperation='destination-in';
    for(const [axis,fade] of [[[138,0,252,0],.105],[[0,539,0,577],.20]]){
      const alpha=d.createLinearGradient(...axis);
      for(const [k,a] of [[0,0],[fade,1],[1-fade,1],[1,0]])alpha.addColorStop(k,'rgba(0,0,0,'+a+')');
      d.fillStyle=alpha;d.fillRect(138,539,114,38);
    }
    emptyShelves.set(plate,wood);
  }
  for(const s of slots){
    if(!s.id||!playingAtSeat(s,'console'))continue;
    const left=s.position.node==='seat3';
    g.save();
    g.globalAlpha*=propFade(s,'console',t);
    const u=left?0:56,w=left?56:58;
    g.drawImage(wood,u*2,0,w*2,76,sx(138+u),sy(539),sx(w),sy(38));
    g.restore();
  }
}

function paintConsoleHands(slot,height,t,ready){
  const sign=slot.position.node==='seat3'?-1:1;
  const [,,,,,,,cloth,ink,trim]=cups[outfitKey(slot)]||dragonFront;
  const tap=screenArt.jumpPress(t,sign===1?1:0);
  g.save();g.globalAlpha*=ready*propFade(slot,'console',t);
  // Lift into view next to the outer sleeve, leaving the inner grip
  // occluded by the near shoulder and hair.
  const reach=({glm:32,qwen:34,kimi:32,minimax:30,doubao:sign<0?41:35})[slot.id]??38;
  g.scale(sign*height/124,height/124);g.translate(reach,-35+.85*tap);g.rotate(-.25+.08*tap);
  g.lineCap='round';
  const sleeve=g.createLinearGradient(0,3,0,15);
  sleeve.addColorStop(0,'#ffebd8');sleeve.addColorStop(.34,cloth);sleeve.addColorStop(1,ink);
  for(const d of [-1,1]){
    for(const [color,size] of [[ink,10],[sleeve,8.8]]){
      g.beginPath();g.moveTo(-18,7);g.quadraticCurveTo(7*d,10,9*d,2);
      g.strokeStyle=color;g.lineWidth=size;g.stroke();
    }
    line(g,3*d,5,9*d,7.2,trim,2.7);
    line(g,4*d,3.5,10*d,5.7,'#ffeedb',2.3);
    disc(g,8*d,1,4,4,'#ffddc6',ink,.7);
  }
  const shell=g.createLinearGradient(0,-5,0,4);
  shell.addColorStop(0,'#fffaf0');shell.addColorStop(.54,'#ede4d5');shell.addColorStop(1,'#978b92');
  rect(g,-10,-5.2,20,10,4.5,shell,'#35283a');
  rect(g,-3,-4.6,6,4.7,1.6,'#332f40');
  line(g,-7,-1,-3.5,-1,'#362c3b',1.1);line(g,-5.3,-2.8,-5.3,.7,'#362c3b',1.1);
  ellipse(g,4,-1,1.2,1,tap>.25?'#ec7021':'#136383');ellipse(g,6,-2.6,1,1,'#a33a52');
  for(const d of [-1,1])disc(g,d*3,1.4,1.4,1.1,'#27203a','#524f64',.5);
  for(const d of [-1,1]){
    g.save();g.scale(d,1);g.translate(9,2);g.scale(.7,.68);
    servingHand(0,0,1,ink);g.restore();
    disc(g,7*d,.3+tap*d,2.2,1.6,'#ffe3cf','#965d58',.52);
  }
  g.restore();
}

function television(g,video,powered,playingGame,t) {
  // The light from the TV also falls on the cleared shelf.
  if(apartment==='duo'&&gathering?.kind==='console')consoleShelf(g,packImages.get(sharedLayouts.duo.art),t);
  if(!powered||!geometry().tv) return;
  const [x,y,width,height]=geometry().tv;
  g.save();
  g.beginPath();g.roundRect(x,y,width,height,1.75);g.clip();
  rect(g,x,y,width,height,0,'#465c7d');
  if(playingGame)arcadeDemo(g,x,y,width,height,t);
  else if(!videoObjectURL&&screenArt.ready())screenArt.paint(screenArt.film,g,x,y,width,height,t);
  else if(video.readyState>=2&&video.videoWidth)g.drawImage(video,x,y,width,height);
  g.restore();
  const glow=g.createRadialGradient(x+width/2,y+height+10,1,x+width/2,y+height+10,width*.65);
  const tint=playingGame?'#76ffdf':videoObjectURL?'#aacfff':Math.floor(t/12)%2?'#90dfff':'#ffb878';
  glow.addColorStop(0,tint+'42');glow.addColorStop(1,tint+'00');
  g.save();
  g.globalAlpha*=.85+.12*Math.sin(t*(playingGame?5.6:1.7));
  g.beginPath();g.rect(x-width*.20,y+height,width*1.4,41);g.clip();
  g.fillStyle=glow;g.fillRect(x-width*.20,y+height,width*1.4,41);
  g.restore();
}

function portableComputer(g,[x,y,width,height],activity,accent,t) {
  const hinge=y+height*.75;
  const [left,right]=[x+width*.09,x+width*.91];
  rect(g,left,y,right-left,hinge-y+1,2,'#232733','#747b82');
  rect(g,left+2,y+2,right-left-4,hinge-y-4,1,'#2e4a63');
  for(let i=0;i<4;i++){
    const length=(i*3+Math.floor(t*(activity==='coding'?6:2)))%9+5;
    const row=y+4+i*(hinge-y-7)/3;
    line(g,left+4,row,left+4+length,row,i%2?accent:'#caeee2',.8);
  }
  g.beginPath();g.moveTo(left,hinge);g.lineTo(right,hinge);
  g.lineTo(x+width,y+height);g.lineTo(x,y+height);g.closePath();
  g.fillStyle='#a39c92';g.fill();
  line(g,left+1,hinge+2,right-1,hinge+2,'#51515a',1);
  line(g,x+width*.4,y+height-1.6,x+width*.6,y+height-1.6,'#53515e',.85);
}

function deskScreen(g,index,activity,accent,t,screen=geometry().monitors[index]) {
  if(!activity||!screen) return;
  const [x,y,width,height]=screen;
  rect(g,x,y,width,height,1,'#294761');
  for(let i=0;i<5;i++){
    const size=activity==='compact'?5+Math.floor((t%1.7)*9):(i*7+Math.floor(t*6)*2)%20+5;
    const lineY=y+3+i*(height-6)/4;
    line(g,x+3,lineY,x+3+size,lineY,i%2?accent:'#c0ebd8',.9);
  }
  if(activity==='parallel'||activity==='compact'){
    const count=activity==='parallel'?3:2;
    for(let i=0;i<count;i++){
      const px=x+(index%2?-10:width-7)+(i%2)*7, py=y-8-i*8.5+Math.sin(t*4+i)*1.1;
      rect(g,px,py,15,9,2,'#39435b',accent);
      ellipse(g,px+4,py+4.5,1.2,1.2,'#c4ecd4');
      line(g,px+7,py+4.5,px+12,py+4.5,'#dbe4f1');
    }
  }
}
