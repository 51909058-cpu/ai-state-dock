// Anchor records own walking geometry and contact pixels. Lighting and glass
// are authored on an 800 x 480 proof, then projected onto the same master.
function atelierPlate(key,art,lamp,box,vista,panes,order){
  const [x,y,w,h]=box;
  const layout={art:'atelier-'+art,lamp:surveyPoint(lamp),window:[...surveyPoint([x,y]),...surveyPoint([w,h])],
    panes:panes.map(p=>p.map(surveyPoint)),vista};
  if(order)layout.leisure={order};
  const room=ROOM_ANCHORS.rooms[key];
  if(room.ground){
    layout.obstacles=room.blocks;
    walkableGround[layout.art]=[room.ground];
  }
  return layout;
}
soloLayouts.courtyard=atelierPlate('courtyard','gpt',[672,199],[132,87,279,175],'town',[
  [[135,257],[132,213],[144,175],[160,147],[191,118],[219,102],[249,92],[285,89],[324,99],[358,119],
   [388,151],[405,188],[413,217],[408,259],[385,262],[327,245],[301,244],[287,230],[270,226],[245,242],[196,251]]
]);
soloLayouts.bay=atelierPlate('bay','deepseek',[76,178],[325,11,371,202],'sea',[
  [[328,122],[336,84],[352,58],[384,30],[416,19],[442,18],[442,207],[373,206],[343,198],[331,176]],
  [[454,16],[593,16],[593,209],[454,209]],
  [[606,19],[640,30],[669,50],[688,79],[695,107],[694,151],[684,181],[659,204],[607,209]]
],['rest','hobby','pcgame','roam']);
soloLayouts.attic=atelierPlate('attic','claude',[125,231],[336,4,152,250],'town',[
  [[339,219],[339,81],[351,39],[373,15],[396,5],[429,5],[455,20],[477,50],[486,83],[485,207],
    [461,212],[450,228],[449,247],[376,247],[368,225]]
],['watch','rest','pcgame','roam']);
// The leather wing and its rolled rim are in front of the TV viewer.
soloLayouts.attic.foreground=[[765,[[1089,602],[1095,587],[1115,576],[1149,568],[1216,565],[1261,566],[1293,572],
  [1313,583],[1321,600],[1317,620],[1308,638],[1303,711],[1291,727],[1141,728],[1106,715],[1102,660],[1102,631]]]];
soloLayouts.gemini=atelierPlate('gemini','gemini',[48,212],[175,0,413,221],'roofs',[
  [[181,139],[191,99],[174,93],[206,50],[282,2],[363,3],[391,13],[394,26],[370,52],[368,77],[395,106],
    [391,152],[335,153],[295,147],[243,148],[194,133]],
  [[407,7],[493,2],[485,46],[483,69],[519,74],[551,109],[566,137],[552,186],[509,190],[478,208],[407,216],
    [404,147],[405,107],[427,80],[428,53],[409,28]]
],['rest','pet','pcgame','water','roam']);
soloLayouts.gemini.monitorMasks=[[[140,407],[295,407],[295,503],[140,503],[140,439],[151,432],[140,420]]];

// An ivory, jade and brass Windsor chair. The same surveyed slats are used
// for the empty chair and the foreground of an occupied chair. Transparent
// intervals between spindles therefore reveal hair rather than desk pixels.
function pearlChairPlate(base,site){
  if(soloPlates.has(base))return soloPlates.get(base);
  const [w,h]=ROOM_ANCHORS.master,c=styleMakeCanvas(w,h),d=c.getContext('2d');
  d.drawImage(base,0,0,w,h);
  d.lineJoin='round';d.lineCap='round';
  const material=(x,y,u,v,...inks)=>{
    const fill=d.createLinearGradient(x,y,u,v);
    inks.forEach((ink,i)=>fill.addColorStop(i/(inks.length-1),ink));return fill;
  };
  const ivory=(x,y,u,v)=>material(x,y,u,v,'#794e28','#d7b572','#fffbda','#fffff2','#e3c79a','#966833');
  const shape=(points,fill,ink='#866338',stroke=1.25)=>{
    d.beginPath();for(const [x,y] of points)d.lineTo(x,y);d.closePath();
    d.fillStyle=fill;d.fill();d.lineWidth=stroke;d.strokeStyle=ink;d.stroke();
  };
  // Keep the original screen stand, but lift the active area above the
  // horns and leave code visible at both sides of the seated silhouette.
  const [mx,my,mw,mh]=site.screen;
  rect(d,mx-6,my-6,mw+12,mh+14,4,material(mx-6,my-6,mx+mw,my+mh,'#12151f','#403a36','#201b1a'),'#91784e',1.8);
  rect(d,mx-2,my-2,mw+4,mh+4,2,'#121421');
  rect(d,mx,my,mw,mh,1,material(mx,my,mx+mw,my+mh,'#102130','#1b2434','#0d1720'));
  line(d,mx+2,my-4,mx+mw-2,my-4,'#907c645c',1.2);
  ellipse(d,mx+mw/2,my+mh+4,3.2,1,'#c6e7d6');
  d.save();d.translate(site.support[0]-1206,site.support[1]-623);
  d.save();d.translate(1206,756);d.scale(1,.225);
  const shade=d.createRadialGradient(0,0,1,0,0,146);
  shade.addColorStop(0,'#68412270');shade.addColorStop(1,'#693d2200');d.fillStyle=shade;
  d.fillRect(-146,-146,292,292);d.restore();
  function foot(x,y,u,v,r){
    const slope=(u-x)/(v-y);
    const base=ivory(x-r,y,x+r,y-2*r*slope);
    ellipse(d,u+1,v+2,r*1.48,3,'#57361b65');
    shape([[x-r,y],[x+r,y],[x+r*.83+18*slope,y+18],[u+r*.56-12*slope,v-12],[u+r*.72,v-4],
       [u+r*.54,v],[u-r*.54,v],[u-r*.72,v-4],[u-r*.56-12*slope,v-12],[x-r*.83+18*slope,y+18]],base);
    for(const j of [21,27,v-y-10])ellipse(d,x+j*slope,y+j,r*(j>27?.69:.94),2.7,'#90642c');
    for(const j of [20,26,v-y-11])ellipse(d,x+j*slope,y+j,r*(j>27?.69:.94),1.55,'#f4cc74');
    line(d,x+30*slope,y+30,u-15*slope,v-15,'#fff4cf',1.75);
  }
  foot(1134,599,1124,730,7.2);foot(1278,599,1288,730,7.2);
  foot(1121,648,1108,773,8.8);foot(1291,648,1304,773,8.8);
  shape([[1110,620],[1116,604],[1129,588],[1144,582],[1268,582],[1283,588],[1296,604],[1302,620],
    [1299,640],[1282,647],[1206,649],[1130,647],[1113,640]],
    material(1206,582,1206,647,'#d9edc8','#fdffed','#e1f0d2','#bed2a7','#96aa78','#697d50'),'#88744b');
  ellipse(d,1206,621,73,14,'#5a694820');d.restore();
  for(const [i,p] of site.backrest.entries()){
    const [x,y]=p[0],[u,v]=p[1],[ex,ey]=p[p.length-1];
    if(!i){
      shape(p,ivory(1206,492,1206,519),'#846232');
      // A narrow gilded crest and the inlaid jade match the garden chair.
      d.beginPath();d.moveTo(1113,511);d.quadraticCurveTo(1206,486,1299,511);
      d.strokeStyle='#c79643';d.lineWidth=1.8;d.stroke();
      ellipse(d,1206,500,14,8,'#ffefd2','#a17538',1.5);
      ellipse(d,1206,500,9,6,material(1206,494,1206,507,'#fffde8','#a2cda9','#629879'),'#cda35d');
      ellipse(d,1203,498,3,1.2,'#f5fff1');
    }else if(i===site.backrest.length-1){
      shape(p,material(1206,627,1206,662,'#749267','#bfd8ac','#f7ffdf','#c6b27d','#fff3c7','#a17538'),'#806237');
      d.beginPath();d.moveTo(1117,641);d.quadraticCurveTo(1206,654,1295,641);
      d.strokeStyle='#bb8944';d.lineWidth=2;d.stroke();
      for(const x of [1121,1291]){
        ellipse(d,x,637,3.7,3.7,'#b68b44','#875528');
        ellipse(d,x-1,636,1.4,1.4,'#fff5d7');
      }
    }else{
      const slope=(ex-x)/(ey-y);
      shape(p,ivory(x,y,u,y-(u-x)*slope),'#8c6536',.75);
      line(d,x+(u-x)*.53,y+2,ex+(u-x)*.55,ey-2,'#fff8d7c9',.85);
      for(const py of [y+12,y+16,ey-28]){
        const px=(x+u)/2+(py-y)*slope;
        line(d,px-(u-x)*.43,py,px+(u-x)*.43,py,'#bd8b48',1.6);
      }
    }
  }
  soloPlates.set(base,c);
  return c;
}

// Keep the original rear walking cel for the entire turn and seated hold.
// The skirt settles onto the cushion. Its front rim hides the shoes, while
// the gaps between the spindles show the unaltered hair, wings and tail.
function paintPearlChairActor(slot,site,state,t){
  const a=slot.position,step=a.sit,H=residentStandardContext.nominal;
  const x0=sx(site.support[0]),y0=sy(site.support[1]);
  const reach=seatEase((step-.02)/.36),cross=seatEase((step-.23)/.61);
  const plant=seatEase((step-.62)/.35);
  const x=lerp(lerp(a.x,sx(site.entry[0]),reach),x0,cross);
  const seatedSole=y0+H*(1-site.pivot);
  const foot=lerp(lerp(a.y,sy(site.entry[1]),reach),seatedSole,cross)
    -4*Math.sin(Math.PI*cross)+1.25*Math.sin(Math.PI*plant);
  const game=a.activity==='pcgame';
  const active=step>.995&&!a.path.length&&(WORK.has(state)||game);
  const beat=i=>active?deskKeystroke(t,0,state,game,i):0;
  const tap=beat(0)*.48+beat(1)*.35;
  const bottom=foot+tap,top=bottom-H;
  slot.seatProp=null;slot.bayStoolTrace=null;slot.anchorMemory=null;
  slot.drawnX=x;slot.drawnTop=top;slot.drawnBottom=bottom;slot.drawnHeight=H;
  const bendPose=seatedProjection(slot,'back',true,H);
  projectSeatBounds(slot,bendPose);
  slot.deskTrace={key:outfitKey(slot),frame:0,at:[x,foot-H*(1-site.pivot)],support:[x0,y0],
    hand:[deskKeyX(sx(site.surface[0]),sx(site.surface[2]),game,0),sy(site.surface[1])+beat(0)],
    sole:bottom,step};
  hitAreas.push({key:rosterKey(slot),x:x-H*.46,y:slot.drawnTop,width:H*.92,height:(bendPose?slot.drawnHeight:H)+10});
  contactShade(x,a.y,H*.30,6,.60*(1-reach));
  contactShade(x0,y0,H*.39,5,.77*plant);
  g.save();
  if(state==='unknown'||state==='expired')g.globalAlpha=state==='expired'?.56:.70;
  g.translate(x,bottom);
  if(reach<1){
    const stride=52*H/120,phase=a.walkDistance/stride;
    const pace=lerp(phase,Math.ceil(phase+.3),reach);
    drawResidentWalk(slot,H,null,false,(1-reach)*.70,{view:step<.08?a.approachView||walkView(a):'away',gait:true,phase:pace});
  }else{
    residentStandardContext.seatBend=bendPose;
    const art=dragonSheets.get('walk-away');
    fitSprite(art,0,H,.5,1,null,rearSeatCel(art,step,.38,.79));
  }
  g.restore();
}

// The cursor and colored runs advance together, leaving the upper two
// lines readable above the hair on the enlarged solo desk.
function pearlCodeScreen(ctx,screen,accent,t){
  const [x,y,w,h]=screen;
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.fillStyle='#162c3f';ctx.fillRect(x,y,w,h);
  ctx.fillStyle='#22384c';ctx.fillRect(x,y,10,h);
  ctx.fillStyle='#324959';ctx.fillRect(x+w-3,y+2,1.6,h-4);
  const ink=['#84d6c7','#f6d493',accent,'#b9d9ff','#d39ede'];
  const frame=Math.floor(t*8),lineCount=10;
  for(let i=0;i<lineCount;i++){
    const row=(Math.floor(frame/25)+i)%16;
    const yy=y+5+i*(h-8)/lineCount;
    let xpos=x+14+(row%3)*3;
    const active=i===1;
    let remaining=active?(frame%25)*3.35+2:w-20;
    line(ctx,x+4,yy,x+7,yy,'#6c889e',1.3);
    for(let j=0;j<5;j++){
      const len=Math.min(remaining,6+((row+3)*(j+2)*7)%16);
      if(len<1||xpos+len>=x+w-5)break;
      line(ctx,xpos,yy,xpos+len,yy,ink[(row+j*2)%ink.length],2);
      xpos+=len+3;remaining-=len+3;
    }
    if(active&&frame%7<5)line(ctx,xpos,yy-2.6,xpos,yy+2.6,'#fff3d4',1.2);
  }
  ctx.restore();
}
