// Personal gestures belong to their own activity. An ordinary sit never
// spawns anything in the resident's hands or beside their body.
 function personalBeat(t,a,b,edge=.25){
   return seatEase((t-a)/edge)*seatEase((b-t)/edge);
 }
 function personalAge(slot,t){
   const activity=slot.position.activity;
   if(slot.microDetail?.activity!==activity||slot.microDetail.since>t)
     slot.microDetail={activity,since:t};
   return Math.max(0,t-slot.microDetail.since);
 }
 function personalReaction(slot,state,activity,age,phase){
   if(activity==='walk'||slot.position.path.length)return 0;
   // Same silhouette, two physically plausible motions (head/upper-body
   // tilt and breathing), with role-dependent cadence and amplitude.
   if(state==='idle'&&['water','tea'].includes(activity)){
     if(riceVisit(slot)){
       // Positive lean tips the profile toward the bowl on the right; the
       // munch bob rides on top of the spoon-travel lean instead of a
       // sub-degree drift the eye cannot read.
       const k=riceMealPose(age);
       return (slot.id==='dsh'?.27:.31)*k.lift+.055*k.chew-.018*k.scoop;
     }
     // A sip tips the head slightly back; keep the cup and the face on the
     // same rigid rotation because the prop is drawn inside this transform.
     const tilt=drinkBeat(age).tilt;
     return -(slot.id==='qwen'?.20:slot.id==='doubao'?.17:.14)*tilt;
   }
   if(state==='idle'){
     if(activity==='mail'&&playingAtSeat(slot,activity)){
       const angle=slot.position.node==='seat0'?.044:-.044;
       return angle*personalBeat((gathering.actionTime||0)%7.3,1.85,4,.55);
     }
     if(activity==='voyage'&&playingAtSeat(slot,activity)){
       return slot===gathering.beat?.active ? .032*Math.sin((gathering.actionTime||0)*3) : 0;
     }
     switch(slot.id){
       case 'gpt':return activity==='watch'?-.025*personalBeat(age%5.3,1.75,2.9,.31):0;
       case 'claude':return activity==='rest'?.035*personalBeat(age%6.2,1.5,3.2,.48):0;
       case 'gemini':return activity==='pet'?.058*personalBeat(age%4.5,.5,2.23,.46):0;
       case 'glm':return activity==='rest'?-.035*personalBeat(age%7.4,2.7,4.15,.68):0;
       case 'kimi':return activity==='music'?.022*Math.sin(age*4.3)*personalBeat(age%5,0,5,.58):0;
       case 'grok':return activity==='pcgame'?.016*Math.sin(age*8)*personalBeat(age%3.8,1.1,2.5,.42):0;
       case 'minimax':return activity==='watch'?-.033*personalBeat(age%6.1,1.65,2.22,.18):0;
     }
   }
   return 0;
 }
 function stagePersonal(slot,x,y,height,ready,fn){
   // Critical geometry is calculated by the actor renderer. Props take
   // that hand/surface coordinate and add only their own local motion.
   g.save();
   try{
     g.translate(x,y);
     const scale=height/124;
     g.scale(scale,scale);
     g.globalAlpha*=ready;
     fn();
   }finally{g.restore();}
 }
 function paintPersonalFloor(slot,state,height,t){
   const a=slot.position;
   if(state!=='idle'||!atStation(a)){slot.microDetail=null;return;}
   const age=personalAge(slot,t),enter=seatEase((age-.24)/.32),side=a.facing<0?-1:1;
   if(slot.id==='kimi'&&a.activity==='music'){
     stagePersonal(slot,height*.30,-height*.83,height,enter,()=>{
       // Notes rise and dissolve near the listener without attaching to
       // the avatar or placing an overlay on the window/room.
       for(let i=0;i<2;i++){
         const q=((age*.46+i*.42)%1),alpha=Math.sin(Math.PI*q)**1.4;
         g.save();g.globalAlpha*=alpha*.74;g.translate(i*8+Math.sin(q*3)*3,-q*21);
         ellipse(g,0,0,2.25,1.7,'#dddaff','#615b89',.65);line(g,2,0,2,-9,'#cfc6fc',1.1);
         line(g,2,-9,6,-7,'#cfc6fc',1.1);g.restore();
       }
     });
   }
 }
 function personalBook(g,q,cover){
   rect(g,-12,-5,24,12,2,cover,'#d7b793',.95);
   rect(g,-10,-8,20,12,1,'#f4dfbc','#bca27a',.8);
   line(g,0,-8,0,4,'#8d655e',.85);
   line(g,-8,-4,-2,-4,'#a89379',.55);
   line(g,2,-4,8,-4,'#a89379',.55);
   line(g,-8,-1,-2,-1,'#a89379',.55);
   line(g,2,-1,8,-1,'#a89379',.55);
   if(q>0&&q<1){
     // Page rotates around its spine; the book and hand remain anchored.
     const x=10*Math.cos(Math.PI*q),y=-8*Math.sin(Math.PI*q);
     g.beginPath();g.moveTo(0,-8);g.lineTo(x,-8+y);g.lineTo(x,3+y);g.lineTo(0,4);g.closePath();
     g.fillStyle='#fff0d2';g.fill();g.strokeStyle='#c1a17a';g.lineWidth=.65;g.stroke();
   }
 }
// Three complete bites. The standing base cel and bowl stay put.
function riceMealPose(age){
  const phase=Math.max(0,age-.34)%3.3,active=age>=.34&&age<10.24;
  const lift=!active?0:phase<.54?0:phase<1.28?seatEase((phase-.54)/.74):phase<2.07?1:phase<2.69?1-seatEase((phase-2.07)/.62):0;
  const scoop=active&&phase<.54?Math.sin(Math.PI*phase/.54):0;
  const chew=active&&phase>=1.28&&phase<2.07?Math.sin((phase-1.28)*Math.PI*7)**2:0;
  return {phase,active,lift,scoop,chew,bite:Math.min(3,Math.max(1,1+Math.floor((age-.34)/3.3)))};
}
// Arm rendering is local to the forward sleeve. The body/face are unchanged.
const mealColours={
  // DeepSeek / DSH wear dark sleeves; a light sleeve across the chest reads as
  // a bib. Their cuffs stay white and the hands stay skin, so the raised arm
  // still separates from the dress.
  deepseek:['#3f527e','#26304a','#f6d0b8'],dsh:['#3d3c47','#23222b','#edd1c7'],
  qwen:['#d3d4ee','#7278a3','#f4cdbd'],doubao:['#d5e8f1','#6383a2','#f0c6b7'],
  gpt:['#e4d9eb','#8d789d','#efd5d1'],claude:['#e5c4a5','#946849','#efc4a4'],
  gemini:['#ccc2f4','#8273b7','#f0c8bd'],glm:['#c9d1de','#64728f','#ebc2b3'],
  kimi:['#c4c9e1','#656a8e','#f2c8be'],grok:['#bbb3c2','#61545f','#f1c4a2'],
  minimax:['#bdafb8','#635767','#edc5b4']
};
// Mouth / shoulder / prop anchors are measured on the standing (frame 4) cel
// of each walk sheet, as fractions of that frame's opaque bounds. Outfits have
// their own face layout, so key on outfitKey(). The old table covered only
// four roles and pointed 6-7 logical px behind the open mouth on the rest:
// invisible with a 3px spoon tip, but it would clip a readable bowl or cup.
const mouthLandmarks={
  deepseek:[.15,.485],'deepseek-amber':[.15,.43],dsh:[.13,.48],
  qwen:[.16,.46],doubao:[.15,.46],claude:[.115,.44],
  gemini:[.145,.49],'gemini-starlight':[.26,.46],
  glm:[.135,.448],kimi:[.135,.45],grok:[.135,.463],minimax:[.17,.465]
};
const mealFurniture={
  shoulder:[.50,.57],  // near arm root on the standing cel
  lap:[.42,.71],       // where a bowl / cup is held against the apron
  hand:[.54,.72]       // the baked hand the support arm grows from
};
const ricePalettes={
  deepseek:{bowl:'#f4eee1',band:'#4f62a0',inner:'#e8dcc4',outline:'#39323f',rice:'#fffcf1',grain:'#e0d2b4',shadow:'#decfa9',steam:'#fff8ea'},
  'deepseek-amber':{bowl:'#f6e7d2',band:'#bd6f3f',inner:'#eedcc0',outline:'#4a362e',rice:'#fffbf0',grain:'#e6d3b2',shadow:'#e2c69c',steam:'#fff8ea'},
  dsh:{bowl:'#ece8f1',band:'#5c5877',inner:'#ded8e6',outline:'#342f3d',rice:'#fffcf4',grain:'#dcd2e0',shadow:'#d3c9dd',steam:'#fff8ea'}
};
const teaPalettes={
  qwen:{porcelain:'#f3f2fb',band:'#5b6fae',steam:'#fff6e6'},
  doubao:{porcelain:'#f0f8f3',band:'#4f8f96',steam:'#fff7e8'},
  gpt:{porcelain:'#f4f0fb',band:'#7a6fa8',steam:'#fff6e6'},
  claude:{porcelain:'#fbf1e6',band:'#b5714a',steam:'#fff6e6'},
  gemini:{porcelain:'#f5f0fb',band:'#7b62b0',steam:'#fff6e6'},
  glm:{porcelain:'#eef2fb',band:'#4f6488',steam:'#fff6e6'},
  kimi:{porcelain:'#f2f4fc',band:'#636c9e',steam:'#fff6e6'},
  grok:{porcelain:'#f8eff1',band:'#8a5a64',steam:'#fff6e6'},
  minimax:{porcelain:'#fbf0ef',band:'#a65f64',steam:'#fff6e6'}
};
const drinkInk={outline:'#3c4652',glass:'#dcf1f5',water:'#6fc3dc',waterLight:'#c3eef5'};
// room.js's ellipse() only fills; its extra stroke arguments are dropped.
// The detail layer needs real outlines, so keep a local stroked disc helper.
function disc(g,x,y,rx,ry,fill,stroke,width){
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width||.8;g.stroke();}
}
function mealAnchors(slot,[l,top,w,h]){
  const key=outfitKey(slot.id),[fx,fy]=mouthLandmarks[key]||mouthLandmarks[slot.id]||[.15,.48];
  return {key,mouth:[l+w*fx,top+h*fy],
    shoulder:[l+w*mealFurniture.shoulder[0],top+h*mealFurniture.shoulder[1]],
    lap:[l+w*mealFurniture.lap[0],top+h*mealFurniture.lap[1]],
    hand:[l+w*mealFurniture.hand[0],top+h*mealFurniture.hand[1]],
    skin:mealColours[slot.id]||mealColours.gpt};
}
function mealArm(p,hand,t,pixel){
  const [fabric,trim]=p.skin,[x,y]=p.shoulder,[hx,hy]=hand;
  const ex=lerp(x,hx,.42)+pixel*2.4,ey=Math.max(y+pixel*5.5,lerp(y,hy,.46)+pixel*6.5);
  g.save();g.lineCap='round';g.lineJoin='round';
  const stroke=(w,color)=>{g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(ex,ey,hx,hy);
    g.lineWidth=w*pixel;g.strokeStyle=color;g.stroke();};
  stroke(8.8,trim);stroke(6.6,fabric);
  g.restore();
}
function mealHand(p,hand,pixel){
  const [,trim,skin]=p.skin,[hx,hy]=hand;
  // ruffled cuff behind the fingers, then the hand with a thumb hint
  disc(g,hx+pixel*2.2,hy+pixel*1.1,3.35*pixel,2.8*pixel,'#f8f3ea',trim,.8*pixel);
  disc(g,hx,hy,2.85*pixel,2.45*pixel,skin,trim,.78*pixel);
  disc(g,hx-pixel*1.1,hy-pixel*1.45,1.3*pixel,1.05*pixel,skin,trim,.55*pixel);
}
function drinkBeat(age){
  // A five-second audition must not cut into a second raised cup.
  const phase=Math.max(0,age-.14);
  const lift=seatEase((phase-.26)/.76)*(1-seatEase((phase-1.93)/.65));
  const tilt=seatEase((phase-1.08)/.37)*(1-seatEase((phase-1.68)/.28));
  return {lift,tilt,phase};
}
function drinkSteam(age,pal,strength){
  if(strength<=.03)return;
  for(let i=0;i<3;i++){
    const q=((age*.48+i*.34)%1),a=(Math.sin(Math.PI*q)**1.15)*strength;
    if(a<.03)continue;
    const sx=(i-1)*3.4, sy=-2.2-q*13;
    g.save();g.globalAlpha*=a;g.lineCap='round';
    g.beginPath();g.moveTo(sx,sy+4.6);g.bezierCurveTo(sx+2.1,sy+2.1,sx-2.0,sy-1.5,sx+.6,sy-4.2);
    g.strokeStyle='rgba(96,84,70,.32)';g.lineWidth=2.7;g.stroke();
    g.strokeStyle=pal.steam;g.lineWidth=1.5;g.stroke();
    g.restore();
  }
}
// Tumbler of water: clear glass, visible water line, rising bubbles and a
// droplet when tipped. Distinct from the porcelain tea cup.
function drawWaterGlass(age,k){
  const C=drinkInk, glass=()=>{
    g.moveTo(-7.0,0);g.lineTo(-6.1,12.2);g.quadraticCurveTo(-5.8,14.7,-3.0,14.7);
    g.lineTo(3.0,14.7);g.quadraticCurveTo(5.8,14.7,6.1,12.2);g.lineTo(7.0,0);g.closePath();
  };
  g.beginPath();glass();g.fillStyle=C.glass;g.fill();
  g.save();g.beginPath();glass();g.clip();
  g.fillStyle=C.water;g.fillRect(-8,4.6,16,12);
  for(let i=0;i<3;i++){
    const q=((age*.62+i*.37)%1),by=5.6+q*7.8,bx=(i-1)*2.6+Math.sin(q*7+i)*1.0;
    disc(g,bx,by,1.05-i*.16,.95-i*.14,'#f2fdff','#7fb8c6',.32);
  }
  g.restore();
  // water surface seen inside the glass
  disc(g,0,4.6,6.0,1.85,C.waterLight,C.outline,.55);
  g.beginPath();glass();g.strokeStyle=C.outline;g.lineWidth=1.2;g.stroke();
  // sheen
  g.save();g.globalAlpha*=.7;g.strokeStyle='#ffffff';g.lineWidth=1.5;g.lineCap='round';
  g.beginPath();g.moveTo(-4.5,2.0);g.lineTo(-3.9,10.4);g.stroke();
  g.beginPath();g.moveTo(-2.8,2.6);g.lineTo(-2.5,5.6);g.stroke();g.restore();
  // rim opening
  disc(g,0,0,7.0,2.7,'#eef9fb',C.outline,1.15);
  disc(g,0,.4,5.6,1.9,C.waterLight,C.outline,.55);
  disc(g,-1.8,.05,2.2,.7,'#ffffff');
  // Do not spill water from the far rim while drinking.
}
// Porcelain tea cup: handle, glaze band, amber tea and steam that fades as
// the rim reaches the lips.
function drawTeaCup(age,k,pal){
  const o='#3b3540',body=()=>{
    g.moveTo(-7.5,0);g.quadraticCurveTo(-8.4,7.6,-4.4,12.0);
    g.quadraticCurveTo(-3.6,13.7,-2.2,13.7);g.lineTo(2.2,13.7);
    g.quadraticCurveTo(3.6,13.7,4.4,12.0);g.quadraticCurveTo(8.4,7.6,7.5,0);g.closePath();
  };
  // handle on the body side, drawn behind the cup
  g.save();g.lineCap='round';
  g.beginPath();g.arc(7.0,6.4,4.2,-1.35,1.35);g.strokeStyle=o;g.lineWidth=3.3;g.stroke();
  g.beginPath();g.arc(7.0,6.4,4.2,-1.35,1.35);g.strokeStyle=pal.porcelain;g.lineWidth=1.8;g.stroke();
  g.restore();
  g.beginPath();body();g.fillStyle=pal.porcelain;g.fill();
  g.save();g.beginPath();body();g.clip();
  g.beginPath();g.moveTo(-11,4.2);g.quadraticCurveTo(0,8.9,11,4.2);g.lineTo(11,7.4);
  g.quadraticCurveTo(0,12.1,-11,7.4);g.closePath();g.fillStyle=pal.band;g.globalAlpha*=.94;g.fill();
  g.restore();
  g.beginPath();body();g.strokeStyle=o;g.lineWidth=1.25;g.stroke();
  line(g,-3.4,12.6,3.4,12.6,'rgba(59,53,64,.45)',.8);
  // rim and amber tea surface
  disc(g,0,0,7.6,2.9,'#faf5ea',o,1.15);
  disc(g,0,.55,6.25,2.0,pal.tea||'#b07a3e',o,.75);
  g.save();g.globalAlpha*=.38;disc(g,-2.1,.25,2.3,.62,'#ffffff');g.restore();
  g.save();g.globalAlpha*=.65;g.strokeStyle='#ffffff';g.lineWidth=1.3;g.lineCap='round';
  g.beginPath();g.moveTo(-5.2,2.2);g.lineTo(-4.6,9.2);g.stroke();g.restore();
  drinkSteam(age,pal,1-.72*k.lift);
}
// Re-use the original far fingers and cuff, never add a second arm over an
// intact standing cel. Pixel coordinates below are local to the opaque box
// of frame 4: [palm X/Y, cuff X/Y, inner seam top/middle/bottom X]. The
// seam follows the dress edge; the near hand and the rest of the art stay
// untouched. Each cached pair is only one 192px cel, not a second atlas.
const sipCut=Object.freeze({
  deepseek:[12,116,23,105,23,18,15],
  'deepseek-amber':[18,107,29,102,24,24,15],
  dsh:[19,118,26,108,28,23,19],
  qwen:[21,120,29,109,28,25,21],
  doubao:[21,115,27,104,28,24,21],
  claude:[19,118,27,107,26,24,19],
  gemini:[13,118,23,108,23,18,14],
  'gemini-starlight':[26,124,34,115,29,29,25],
  glm:[22,122,32,112,31,27,22],
  kimi:[18,113,28,105,27,24,19],
  grok:[20,120,27,110,27,25,19],
  minimax:[18,116,25,105,25,21,18]
});
// Cuff swatches are tiny fully opaque samples of the matching outfit's
// forward sleeve on stride key 0; they bridge the moving fabric (not skin).
const sipCuff=Object.freeze({
  deepseek:[23,114],'deepseek-amber':[32,107],dsh:[23,113],qwen:[27,111],
  doubao:[22,104],claude:[24,111],gemini:[21,114],'gemini-starlight':[30,109],
  glm:[23,114],kimi:[23,109],grok:[21,113],minimax:[22,106]
});
function sipArtwork(id){
  const key=outfitKey(id),walk=residentPoseImage(id,'walk');
  if(!walk||!sipCut[key])return null;
  return styleCache(walk,'sip-forearm',()=>{
    const m=spriteMetrics.get(walk),f=m?.frames[4];
    if(!f||m.cell!==192||walk.height!==192)return null;
    const [hx,hy,elbowX,elbowY,top,mid,bottom]=sipCut[key],boxW=f.right-f.left,boxH=f.bottom-f.top;
    const base=styleMakeCanvas(m.cell,walk.height),b=base.getContext('2d');
    b.drawImage(walk,f.start,0,m.cell,walk.height,0,0,m.cell,walk.height);
    const hand=styleMakeCanvas(boxW,boxH),p=hand.getContext('2d');
    const seam=new Path2D();
    const left=key==='gemini-starlight'?19:Math.max(0,hx-11);
    const up=key==='deepseek-amber'?hy-7:key==='gemini-starlight'?hy-6:hy-11;
    const low=key==='deepseek-amber'?hy+5:key==='gemini-starlight'?hy+5:hy+7;
    seam.moveTo(left,up);seam.lineTo(top,up);
    seam.quadraticCurveTo(mid+1,hy-3,mid,hy);
    seam.quadraticCurveTo(mid-1,low-2,bottom,low);
    seam.lineTo(left,low);seam.closePath();
    p.clip(seam);p.drawImage(base,-f.left,-f.top);
    b.translate(f.left,f.top);b.globalCompositeOperation='destination-out';b.fill(seam);
    // Keep exactly the same registration as frame 4. Removing a fingertip
    // must never affect sprite sizing or the established face anchor.
    spriteMetrics.set(base,{...m,frames:[{...f,start:0}]});
    standardArtTag(base,key+'-walk');
    const [cx,cy]=sipCuff[key],swatch=styleMakeCanvas(7,9),source=m.frames[0];
    swatch.getContext('2d').drawImage(walk,source.start+source.left+cx-3,source.top+cy-4,7,9,0,0,7,9);
    return {base,hand,swatch,hx,hy,elbowX,elbowY,boxW,boxH};
  });
}
function paintResidentDrink(slot,height,age,bounds,activity){
  const p=mealAnchors(slot,bounds),u=height/124,k=drinkBeat(age);
  const [mx,my]=p.mouth,tea=activity==='tea';
  const pal=tea?teaPalettes[p.key]||teaPalettes[slot.id]||teaPalettes.qwen:null;
  const [l,top,w,h]=bounds,patch=sipArtwork(slot.id);
  const [gripX,gripY]=tea?[8.1,6.4]:[5.5,7.4];
  const s=patch?w/patch.boxW:1;
  const restX=patch?l+s*patch.hx:l+.16*w,restY=patch?top+s*patch.hy:top+.69*h;
  // The source profile looks left: +X is the near lip. Rotate around that
  // lip (not the centre of the opening); mirroring the actor mirrors it all.
  const radius=tea?7.6:7,angle=.42*k.tilt,reach=Math.sin(Math.PI*k.lift);
  const rimX=lerp(restX-u*gripX,mx+u*(.60-radius*Math.cos(angle)),k.lift)-reach*3*u;
  const rimY=lerp(restY-u*gripY,my+u*(.55-radius*Math.sin(angle)),k.lift)-reach*1.1*u;
  const hx=rimX+u*(gripX*Math.cos(angle)-gripY*Math.sin(angle));
  const hy=rimY+u*(gripX*Math.sin(angle)+gripY*Math.cos(angle));
  if(patch){
    const tx=l+patch.elbowX*s,ty=top+patch.elbowY*s;
    const turn=Math.atan2(ty-hy,tx-hx)-Math.atan2(ty-restY,tx-restX);
    // The forearm shortens in projection when it swings upward. Only bridge
    // the opening in the sleeve, anchored to the existing garment and palm.
    // The original front hand was taken out of this specific base cel above.
    if(k.lift>0){
      const reach=Math.hypot(tx-hx,ty-hy);
      g.save();g.translate(hx,hy);g.rotate(Math.atan2(ty-hy,tx-hx));
      g.globalAlpha*=seatEase(k.lift/.12);
      g.beginPath();g.roundRect(-s,-5*s,reach+4*s,10*s,4*s);
      g.strokeStyle='#41374b';g.lineWidth=1.9*s;g.stroke();g.clip();
      g.drawImage(patch.swatch,-s,-5*s,reach+4*s,10*s);g.restore();
    }
    // One unscaled transfer of the actual hand to the handle; its cuff
    // pivots toward the actor's sleeve. No detached synthetic hand or arm.
    g.save();g.translate(hx,hy);g.rotate(turn);g.scale(s,s);
    g.drawImage(patch.hand,-patch.hx,-patch.hy);g.restore();
  }
  g.save();
  g.globalAlpha*=seatEase(age/.24)*(1-seatEase((age-3.12)/.34));
  g.translate(rimX,rimY);g.rotate(angle);g.scale(u,u);
  if(tea)drawTeaCup(age,k,pal);else drawWaterGlass(age,k);
  g.restore();
}
function drawRiceMeal(slot,height,dir,age,bounds){
  const p=mealAnchors(slot,bounds),u=height/124;
  const k=riceMealPose(age),pal=ricePalettes[p.key]||ricePalettes.deepseek;
  const [mx,my]=p.mouth,[lx,ly]=p.lap;
  const chewWin=k.active&&k.phase>=1.28&&k.phase<2.69?Math.sin(Math.PI*(k.phase-1.28)/1.41):0;
  const bx=lx,by=ly+1.7*u*chewWin;      // bowl settles while chewing
  const eaten=age>=10.24?3:Math.max(0,k.bite-1)+seatEase((k.phase-1.3)/.4);
  const steamStrength=(age>.2?1:seatEase(age/.2))*(1-.6*k.lift);
  const restTipX=bx-4.6*u,restTipY=by-5.0*u+3.0*u*k.scoop;
  // The spoon stops at the lower lip so the open mouth stays visible above it.
  const mouthTipX=mx-1.7*u,mouthTipY=my+3.0*u+.55*u*k.chew;
  const tipX=lerp(restTipX,mouthTipX,k.lift),tipY=lerp(restTipY,mouthTipY,k.lift);
  const handX=lerp(restTipX+8.8*u,mouthTipX+7.6*u,k.lift);
  const handY=lerp(restTipY+1.9*u,mouthTipY+9.6*u,k.lift);
  // The rice clump appears on the scoop and disappears into the mouth.
  const carry=k.active?seatEase((k.phase-.34)/.22)*(1-seatEase((k.phase-1.72)/.28)):0;
  g.save();g.globalAlpha*=seatEase(age/.25);
  // --- steam rises from the rice; drawn first so rice and spoon stay in front
  if(steamStrength>.03){
    for(let i=0;i<4;i++){
      const q=((age*.46+i*.27)%1),a=(Math.sin(Math.PI*q)**1.05)*steamStrength;
      if(a<.03)continue;
      const sx=bx+(i-1.5)*3.2*u,sy=by-5.6*u-q*17*u;
      g.save();g.globalAlpha*=Math.min(1,a*1.05);g.lineCap='round';
      g.beginPath();g.moveTo(sx,sy+5.2*u);g.bezierCurveTo(sx+2.5*u,sy+2.4*u,sx-2.4*u,sy-1.7*u,sx+.8*u,sy-5.0*u);
      g.strokeStyle='rgba(92,80,66,.34)';g.lineWidth=2.9*u;g.stroke();
      g.strokeStyle=pal.steam;g.lineWidth=1.65*u;g.stroke();
      g.restore();
    }
  }
  // --- support arm grows from the baked hand to grip the bowl from below
  const handBase=p.hand,supX=bx+4.6*u,supY=by+8.9*u;
  g.save();g.lineCap='round';
  g.beginPath();g.moveTo(handBase[0],handBase[1]);
  g.quadraticCurveTo(lerp(handBase[0],supX,.52)+2.0*u,lerp(handBase[1],supY,.52)+2.4*u,supX,supY);
  g.strokeStyle=p.skin[1];g.lineWidth=9.2*u;g.stroke();
  g.strokeStyle=p.skin[0];g.lineWidth=7.0*u;g.stroke();
  g.restore();
  // --- bowl, glaze band, rim, rice
  const body=()=>{
    g.moveTo(bx-11.0*u,by);
    g.quadraticCurveTo(bx-10.5*u,by+7.3*u,bx-4.7*u,by+9.4*u);
    g.quadraticCurveTo(bx,by+10.3*u,bx+4.7*u,by+9.4*u);
    g.quadraticCurveTo(bx+10.5*u,by+7.3*u,bx+11.0*u,by);
    g.closePath();
  };
  g.beginPath();body();g.fillStyle=pal.bowl;g.fill();g.strokeStyle=pal.outline;g.lineWidth=1.3*u;g.stroke();
  disc(g,bx,by+9.75*u,5.0*u,1.7*u,pal.band,pal.outline,.78*u);
  g.save();g.beginPath();body();g.clip();
  g.beginPath();g.moveTo(bx-11.6*u,by+3.7*u);g.quadraticCurveTo(bx,by+8.7*u,bx+11.6*u,by+3.7*u);
  g.strokeStyle=pal.band;g.lineWidth=2.75*u;g.stroke();g.restore();
  disc(g,bx,by,11.0*u,4.3*u,pal.inner,pal.outline,1.2*u);
  const left=Math.min(3,eaten),riceRx=(8.8-2.15*left)*u,riceRy=(3.5-.52*left)*u;
  disc(g,bx-.6*u*left,by-1.65*u,riceRx,riceRy,pal.rice,'#c9b892',.58*u);
  disc(g,bx-.95*u*left-1.4*u,by-2.65*u,riceRx*.5,riceRy*.42,'#fffdf6');
  if(riceRx>2.4*u){
    const grains=[[-4.4,-1.0],[-1.9,.65],[1.1,-1.9],[3.6,-.4],[.2,1.3],[-3.2,1.6]];
    for(const [gx,gy] of grains)disc(g,bx+gx*u*Math.min(1,riceRx/(8.4*u))-.4*left*u,by+gy*u-.55*u,.65*u,.42*u,pal.grain);
  }
  // fingers wrapping the bowl's lower front edge
  disc(g,bx+4.5*u,by+9.7*u,3.6*u,2.4*u,p.skin[2],p.skin[1],.72*u);
  line(g,bx+3.0*u,by+9.9*u,bx+5.0*u,by+10.4*u,p.skin[1],.55*u);
  line(g,bx+4.6*u,by+9.0*u,bx+6.1*u,by+9.7*u,p.skin[1],.55*u);
  // --- spoon arm reaches from the same shoulder; spoon dips, carries rice,
  // meets the lips and returns
  mealArm(p,[handX,handY],k.lift,u);
  const ang=Math.atan2(tipY-handY,tipX-handX);
  const neckX=tipX-Math.cos(ang)*2.4*u,neckY=tipY-Math.sin(ang)*2.4*u;
  line(g,handX,handY,neckX,neckY,pal.outline,2.7*u);
  line(g,handX,handY,neckX,neckY,'#d2a86f',1.5*u);
  g.save();g.translate(tipX,tipY);g.rotate(ang);
  disc(g,0,0,3.6*u,2.25*u,'#d8ad74',pal.outline,.9*u);
  disc(g,-.65*u,.22*u,2.0*u,1.05*u,'#bd9160');
  g.restore();
  if(carry>.05){
    disc(g,tipX-Math.cos(ang)*.5*u,tipY-Math.sin(ang)*.5*u-.9*u,2.15*u*carry,1.25*u*carry,pal.rice,'#c9b892',.5*u);
    disc(g,tipX-Math.cos(ang)*.85*u,tipY-Math.sin(ang)*.85*u-1.35*u,1.05*u*carry,.6*u*carry,'#fffdf6');
  }
  mealHand(p,[handX,handY],u);
  g.restore();
}
// Use all twelve original cels for each of the three bites. The contact
// hold shares the meal clock with the pose logic. Each passing cel lasts
// at least 180 ms so a 6 fps sampler sees it too.
function paintRiceSheet(slot,height,age){
  const art=residentPoseImage(slot.id,'rice');
  if(!art)return false;
  const {phase,active}=riceMealPose(age);
  const frame=!active?0:phase<1.28?Math.min(7,1+Math.floor(phase*7/1.28)):
    phase<2.07?8:phase<2.67?Math.min(11,9+Math.floor((phase-2.07)*5)):0;
  fitSprite(art,frame,height,.45);
  return true;
}
// GPT has a dedicated 9-frame front-facing water cycle (lift, eyes closed,
// sip, lower) in the night art pack. Play it instead of pinning a glass onto
// the mid-stride walk cel; it reads as drinking at any display size.
function paintDragonDrink(slot,height,age,time){
  if(slot.id!=='gpt'||!dragonSheets.get('water'))return false;
  slot.dragonAction='water';
  // Hold the lowered original cel once the first sip has finished.
  slot.dragonStart=time-Math.min(age,3.4);
  drawDragon(g,slot,'idle',height,time);
  return true;
}

// The score pips remain readable even if the front of the chair hides
// the hand at the keyboard; these marks are inside the existing screen mask.
function paintGrokGameFeedback([x,y,w,h],time){
  const step=Math.floor(time*2)%4;
  g.save();g.translate(x+w*.61,y+h*.13);g.scale(w,h);
  for(let i=0;i<3;i++){
    g.fillStyle=i<step?'#ffca78':'#443c58';
    g.fillRect(i*.1,0,.058,.075);
  }
  g.restore();
}
