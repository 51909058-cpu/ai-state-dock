// Reuse the guild hall's original upholstery, walnut and brass.
// All art, masks and contacts share the 1619 x 971 floor plan.
const studySeats=ROOM_ANCHORS.rooms.quad.seats;
// Local hinge coordinates. The lid, screen, keyboard and deck have one
// placement on each side. Reflect the geometry, never the screen lettering.
function studyHinge(i){
  const [x,y]=studySeats['desk'+i].surface;
  return [x+(i?-25:25),y-21];
}
const studyLid=[[26,-53],[89,-32],[75,24],[12,3]];
const studyGlass=[[30,-48],[84,-30],[72,16],[18,-2]];
const studyDeckTransform=[75/100,24/100,-66/80,23/80,0,0];
const studyKey=(row,col)=>[5+col*7.55,7+row*12.3,row===4&&col===3?36.5:6.3,8.6];
const studyLaptops=[0,1].map(()=>[...studyLid.slice(0,3),[75,28],[9,51],[-66,27],[-66,23],[0,0]]);
const studyScreens=[studyGlass,[studyGlass[1],studyGlass[0],studyGlass[3],studyGlass[2]]];
function placeStudyLaptop(points,i){
  const [x,y]=studyHinge(i);
  return points.map(([u,v])=>[x+(i?-u:u),y+v]);
}
// A compact writing table sits ahead of the two fixed wall desks. Geometry
// is shared between the painted furniture and the occlusion pass. Only props
// change scale here. Residents keep the same world-space scale throughout.
const studyTop=[[1125,602],[1132,589],[1160,578],[1203,569],[1275,564],[1448,564],[1524,572],[1557,583],[1572,600],
  [1566,618],[1554,618],[1511,615],[1466,620],[1206,620],[1154,616],[1133,619]];
const studyApron=[[1099,642],[1166,653],[1292,653],[1418,653],[1485,642],[1484,657],[1464,668],[1420,671],
  [1164,671],[1120,668],[1100,657]];
// The left foot is a reflection of the intact right foot on the source plate.
// Use that same reflection for the mask, including the three-row offset.
const studyLeg=[[1494,626],[1551,619],[1548,728],[1537,739],[1501,739],[1494,729]];
const studyFront=[
  [[1210,657],[1221,651],[1224,637],[1235,628],[1253,624],[1306,624],[1325,628],[1338,641],[1338,651],
   [1347,660],[1342,672],[1332,727],[1336,776],[1329,779],[1322,771],[1316,732],[1246,732],[1241,778],
   [1233,779],[1231,774],[1235,729],[1222,670]],
  [[1377,658],[1385,644],[1398,631],[1414,624],[1477,624],[1499,632],[1507,645],[1509,657],[1515,664],
   [1510,677],[1500,724],[1504,777],[1497,778],[1490,772],[1485,733],[1412,733],[1404,776],[1396,778],
   [1394,773],[1399,726],[1389,684],[1389,671]]
];
const studyMeetingSeats=[studySeats.meetLeftSeat,studySeats.meetRightSeat];
const studyOuterSeats=[studySeats.desk0,studySeats.desk1];
const studyTopMatrix=[.97,1.47,1292,579,1349,564];
const studyLegMatrix=i=>[i?.64:-.64,.92,i?1410:1205,645,1522,i?622:619];
const studyFrontMatrix=i=>[.71,.86,...studyMeetingSeats[i].support,i?1446:1278,689];
function studyPlacement(points,[w,h,x,y,u,v]){
  return points.map(([a,b])=>[x+(a-u)*w,y+(b-v)*h]);
}
function studySidePlacement(i,points){
  const [x,y]=studyOuterSeats[i].support;
  return points.map(([a,b])=>[x+(i?-a:a),y+b]);
}
// Follow the near arm down into the chair's seat rail. The inner contour
// winds in reverse so the live skirt remains visible through the opening.
const studyArms=studyOuterSeats.map(({backrest,support:[x,y]},i)=>{
  const arm=new Path2D(),sign=i?-1:1;
  for(const path of backrest){
    for(const [j,[u,v]] of path.entries()){
      if(j)arm.lineTo((u-x)*sign,v-y);else arm.moveTo((u-x)*sign,v-y);
    }
    arm.closePath();
  }
  return arm;
});
// Paint the same arm on both passes. Sampling the finished room here
// would also pick up the sofa cushions in front of the unoccupied chair.
function paintStudyArm(d,i){
  const studyArm=studyArms[i];
  d.save();d.translate(...studyOuterSeats[i].support);if(i)d.scale(-1,1);
  const grain=d.createLinearGradient(0,-26,0,37);
  ['#e9a35d','#82411e','#431f0e','#87421d','#6a3315','#a7592b','#401e0c'].forEach((c,j)=>grain.addColorStop(j/6,c));
  d.lineJoin='round';
  d.save();d.translate(.4,1.25);d.fillStyle='#38140948';d.fill(studyArm);d.restore();
  d.fillStyle=grain;d.fill(studyArm);d.strokeStyle='#582610';d.lineWidth=1.25;d.stroke(studyArm);
  d.clip(studyArm);
  for(let j=0;j<4;j++){
    d.beginPath();d.moveTo(-84,-25+3*j);d.quadraticCurveTo(-63,-20+3*j,-4,-16+3*j);
    d.strokeStyle=j%2?'#5f200a60':'#ffcd84b0';d.lineWidth=j===0?2.5:1;d.stroke();
  }
  d.beginPath();d.moveTo(-12,-6);d.quadraticCurveTo(-8,5,-12,24);
  d.moveTo(-75,-15);d.lineTo(-72,22);d.moveTo(-72,26);d.quadraticCurveTo(-46,32,-5,30);
  d.strokeStyle='#e5994a';d.lineWidth=1.5;d.stroke();
  for(const y of [-12,31]){
    const pin=d.createLinearGradient(0,y-3,0,y+3);
    pin.addColorStop(0,'#ffe2a0');pin.addColorStop(.5,'#c38842');pin.addColorStop(1,'#793715');
    d.beginPath();d.arc(-11,y,3.5,0,Math.PI*2);d.fillStyle=pin;d.fill();d.strokeStyle='#542308';d.stroke();
  }
  d.restore();
}
const studySideOutline=[[-95,-63],[-89,-76],[-74,-82],[-57,-81],[-41,-74],[-22,-52],[-7,-37],
  [16,-28],[29,-10],[29,20],[22,25],[28,75],[21,75],[11,28],[-9,27],[-5,82],[-14,82],[-22,27],
  [-61,25],[-70,82],[-78,81],[-73,24],[-85,0]];
const studySofaEnd=[[933,676],[944,660],[989,652],[1026,661],[1081,648],[1073,675],[1106,681],
  [1129,694],[1149,713],[1165,741],[1173,769],[1178,817],[928,814]];
const studyLegs=studyOuterSeats.map((_,i)=>studyPlacement(studyLeg,studyLegMatrix(i)));
const studyCuts=[
  ...studyOuterSeats.map((_,i)=>[654,studySidePlacement(i,studySideOutline)]),
  [646,studyPlacement(studyTop,studyTopMatrix)],
  [646,studyApron],
  ...studyLegs.map(p=>[646,p]),
  ...studyFront.map((p,i)=>[studyMeetingSeats[i].floor[1]+2,studyPlacement(p,studyFrontMatrix(i))])
];
const studyPlates=new WeakMap();
function quadStudyPlate(base){
  if(!base)return base;
  if(studyPlates.has(base))return studyPlates.get(base);
  const c=styleMakeCanvas(1619,971),d=c.getContext('2d');
  d.drawImage(base,0,0,c.width,c.height);
  function shape(points){
    const p=new Path2D();
    points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));
    p.closePath();return p;
  }
  function piece(points,dx=0,dy=0){
    d.save();d.translate(dx,dy);d.clip(shape(points));d.drawImage(base,0,0,1619,971);d.restore();
  }
  function shade(y,h,colors){
    const grad=d.createLinearGradient(0,y,0,y+h);
    colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));
    return grad;
  }
  function panel(p,paint,edge,width){
    d.fillStyle=paint;d.fill(p);
    if(edge){d.lineWidth=width;d.strokeStyle=edge;d.stroke(p)}
  }
  function placedPiece(points,[w,h,x,y,u,v]){
    d.save();d.translate(x,y);d.scale(w,h);d.translate(-u,-v);piece(points);d.restore();
  }
  function oval(x,y,rx,ry,paint,edge,width){
    const p=new Path2D();p.ellipse(x,y,rx,ry,0,0,Math.PI*2);panel(p,paint,edge,width);
  }
  function castShadow(x,y,rx,ry,ink='#240e07a8'){
    d.save();d.translate(x,y);d.scale(rx,ry);
    const ambient=d.createRadialGradient(0,0,0,0,0,1);
    ambient.addColorStop(0,ink);ambient.addColorStop(.7,'#25120856');ambient.addColorStop(1,'#1d080600');
    d.fillStyle=ambient;d.fillRect(-1,-1,2,2);d.restore();
  }
  // Extend the same parquet and matching cabinet trim into the space
  // vacated by the original table. Keep the tall reading lamp undisturbed.
  const floor=styleMakeCanvas(1619,971),f=floor.getContext('2d');
  // Continue the parquet as a run of alternating planks, fading back into
  // the original sunlit boards below the old chair feet. No horizontal seam.
  for(let i=0;i<4;i++){
    f.save();f.translate(1054+191*(i+(i%2)),564);if(i%2)f.scale(-1,1);
    for(let j=0;j<2;j++){
      f.save();f.translate(0,j?300:0);if(j)f.scale(1,-1);
      f.drawImage(base,0,821,191,150,0,0,191,150);f.restore();
    }
    f.restore();
  }
  const edge=f.createLinearGradient(0,777,0,841);
  edge.addColorStop(0,'#ffffff');edge.addColorStop(1,'#ffffff00');
  f.globalCompositeOperation='destination-in';f.fillStyle=edge;f.fillRect(0,0,1619,971);
  const leftMask=f.createLinearGradient(1054,0,1078,0);
  leftMask.addColorStop(0,'#ffffff00');leftMask.addColorStop(1,'#ffffff');
  f.fillStyle=leftMask;f.fillRect(0,0,1619,971);f.globalCompositeOperation='source-atop';
  f.fillStyle=shade(557,226,['#29130ad9','#34170a6e','#45210833','#200b0c18','#2d131600']);
  f.fillRect(1050,563,570,226);
  // The window's reflected streaks fall on the same planks as the cast shadow.
  const sun=f.createLinearGradient(1260,0,1600,0);
  sun.addColorStop(0,'#ffd57500');sun.addColorStop(.8,'#ffc3766b');sun.addColorStop(1,'#ffcf8a98');
  f.fillStyle=sun;
  for(let j=0;j<5;j++)for(let i=0;i<6;i++){
    const x=1140+83*i+32*j,y=610+j*44-8*i;
    f.fill(shape([[x,y],[x+55,y-6],[x+82,y+27],[x+27,y+33]]));
  }
  d.drawImage(floor,0,0);
  d.drawImage(base,1070,508,16,34,1070,538,16,37);
  d.drawImage(base,1602,508,17,34,1602,538,17,37);
  for(const [left,right] of [[1086,1197],[1484,1603]]){
    d.drawImage(base,left,508,right-left,36,left,533,right-left,36);
    d.fillStyle=shade(561,14,['#795126','#241808','#b67f41','#6f4221','#331908']);
    d.fillRect(left-1,561,right-left+2,14);
  }
  castShadow(1348,577,292,18,'#16080790');
  // Open leg well between the two original drawer units.
  for(let x=1195;x<1486;x+=32)d.drawImage(base,1319,475,32,89,x,475,Math.min(32,1486-x),99);
  for(const [i,origin] of [1271,1413].entries()){
    const [cx,cy]=studySeats['desk'+(i+2)].support;
    const dx=cx-origin,dy=cy-505;
    d.save();d.beginPath();d.rect(1187,475,300,100);d.clip();
    for(const leg of [-1,1]){
      d.drawImage(base,origin+leg*33-5,550,10,12,cx+leg*33-5,563,10,12);
      piece([[origin+leg*26-5,500],[origin+leg*26+5,500],[origin+leg*33+6,563],[origin+leg*33-6,563]],dx,dy);
    }
    for(const y of [532,542])d.drawImage(base,origin-28,y,56,5,cx-28,y+dy,56,5);
    piece([[origin-40,493],[origin-37,485],[origin-22,480],[origin,478],[origin+23,480],[origin+39,487],
      [origin+40,503],[origin+32,510],[origin+4,512],[origin-26,511],[origin-40,505]],dx,dy);
    d.restore();
  }
  // Two freestanding side armchairs. Upholstery and cushion rolls come from
  // the original guild chairs. Their legs have separate contact shadows.
  for(const [i,seat]of studyOuterSeats.entries()){
    const [x,y]=seat.support;
    castShadow(x+(i?28:-28),y+72,88,17);
    d.save();d.translate(x,y);if(i)d.scale(-1,1);
    for(const [u,v,a,b]of [[-66,12,-75,81],[-22,9,-19,65],[17,13,24,75],[-14,17,-10,82]]){
      const leg=shape([[u-6,v],[u+6,v],[a+3,b],[a-3,b]]);
      panel(leg,shade(v,b-v,['#c17b39','#63310e','#4b210d','#ae6935']),'#421d0e',2);
      oval(a,b-2,3.5,1.5,'#f6b456');
    }
    panel(shape([[-69,-27],[19,-25],[27,-20],[22,20],[-65,15]]),shade(-27,47,
      ['#bc7834','#693316','#41200f','#2c140a']),'#411b0b',1.5);
    // Match the oak rims and ochre fabric of the two near chairs. The
    // back pad is a continuous silhouette, even around the removed tabletop.
    const pad=new Path2D();
    pad.moveTo(-72,14);pad.lineTo(-94,-58);
    pad.bezierCurveTo(-100,-82,-67,-91,-45,-76);
    pad.bezierCurveTo(-32,-67,-27,-22,-22,9);
    pad.quadraticCurveTo(-48,13,-72,14);pad.closePath();
    panel(pad,'#cc8a53','#4a1a07',5);
    d.save();d.clip(pad);
    d.drawImage(base,1241,676,78,43,-98,-85,84,101);
    d.fillStyle=shade(-82,91,['#ffeabd9b','#fde5cb1d','#66250055','#2e1209a9']);
    d.fillRect(-99,-85,88,109);
    d.restore();
    d.lineWidth=2.4;d.strokeStyle='#ffe0ae';d.stroke(pad);
    d.beginPath();d.moveTo(-68,0);d.lineTo(-84,-55);d.bezierCurveTo(-89,-70,-72,-79,-60,-76);
    d.strokeStyle='#f2b17b';d.lineWidth=1.8;d.stroke();
    for(let j=0;j<4;j++)oval(-80+3*j,-58+11*j,1.4,1.4,'#e9c590','#8d4524',.8);
    panel(shape([[-82,15],[-69,11],[18,10],[30,18],[27,26],[-66,26],[-81,21]]),
      shade(9,17,['#994e28','#3b1c0d','#7b381c']),'#4a210d',1.2);
    const seatPad=new Path2D();seatPad.roundRect(-68,-9,97,31,11);
    panel(seatPad,shade(-9,32,['#ffe3af','#f7c08d','#dc9a60','#834119','#4d200a']),'#46200d',1.9);
    d.save();d.clip(seatPad);
    d.drawImage(base,1252,626,53,22,-65,-11,95,20);
    d.restore();
    oval(-17,10,46,3,'#ac603a88');
    d.restore();
  }
  castShadow(1307,745,178,27);
  castShadow(1205,751,31,8);castShadow(1410,751,31,8);
  for(const i of [0,1])placedPiece(studyLeg,studyLegMatrix(i));
  placedPiece(studyTop,studyTopMatrix);
  // A continuous walnut apron replaces the strip of old chair upholstery
  // baked into the front edge of the original tabletop.
  const apron=shape(studyApron);
  panel(apron,shade(643,28,['#d78b48','#814118','#63290f','#4c210d','#9d5723']),'#58240d',1.2);
  d.save();d.clip(apron);
  for(let j=0;j<5;j++){
    d.beginPath();d.moveTo(1099,642+3*j);
    d.bezierCurveTo(1170,658+3*j,1414,658+3*j,1485,642+3*j);
    d.strokeStyle=j===0?'#ffdc99':j%2?'#b9683275':'#411f146c';d.lineWidth=j===0?2:1;d.stroke();
  }
  d.restore();
  for(const x of [1125,1459]){
    oval(x,657,12,5,'#9b5122','#e6a349',1.3);
    oval(x,657,6,6,shade(651,12,['#fff0bd','#edae51','#81441f']),'#69340d',1.3);
    oval(x-1,654,2,1.4,'#ffefbf');
  }
  oval(1292,661,9,5,'#753514','#edbd72',1.1);oval(1292,661,3,2,'#ffdd8d');
  for(const x of [1220,1257,1327,1364])oval(x,660,1.8,1.8,'#ffe0a6','#713715',.7);
  // Original brass compass rose in a continuous walnut surround.
  d.save();d.beginPath();d.ellipse(1292,616,97,36,0,0,Math.PI*2);
  d.clip();d.drawImage(base,1257,562,185,55,1195,580,194,72);d.restore();
  for(const i of [0,1]){
    const [x,y]=studyHinge(i);
    d.save();d.translate(x,y);if(i)d.scale(-1,1);
    const mat=shape([[-68,8],[-32,-22],[36,-30],[82,4],[85,23],[19,48],[-11,45],[-68,28]]);
    panel(mat,shade(-30,74,['#36504c','#29483f','#1d3130']),'#5c2c1a',1.5);
    d.save();d.clip(mat);
    for(let j=0;j<460;j++){
      d.fillStyle=j%2?'#ffe4b311':'#0f1a1960';
      d.fillRect(-65+j*53%102,-24+j*43%63,1+j%3,.65);
    }
    castShadow(17,2,60,23,'#100b087c');
    d.restore();
    d.save();d.setLineDash([2,2]);d.translate(.3,.8);d.scale(.95,.91);
    d.lineWidth=.8;d.strokeStyle='#d8a369';d.stroke(mat);d.restore();

    // Single brushed-metal chassis with a thin reflected edge.
    castShadow(0,33,80,21,'#160904c8');
    const rim=shape([[-66,23],[9,47],[75,24],[75,28],[9,51],[-66,27]]);
    panel(rim,shade(20,31,['#6c5143','#261918','#936553','#46312d']),'#241510',1.3);
    const deck=shape([[0,0],[75,24],[9,47],[-66,23]]);
    panel(deck,shade(0,48,['#674e45','#ab8d7b','#e8d4bf','#ad8c76']),'#e8c8a7',.8);
    d.save();d.transform(...studyDeckTransform);
    const keywell=new Path2D();keywell.roundRect(3,5,94,64,3);
    panel(keywell,'#251e20','#ebcaae',1.2);
    for(let r=0;r<5;r++)for(let k=0;k<12;k++){
      if(r===4&&k>3&&k<8)continue;
      const [left,top,w,h]=studyKey(r,k);
      d.fillStyle=r%2?'#51494a':'#474244';d.fillRect(left,top,w,h);
      d.fillStyle='#94857a';d.fillRect(left,top,w,1.6);
      d.fillStyle='#c6b6a0';d.fillRect(left+w*.38,top+4,w>12?0:1.8,1.4);
    }
    const pad=new Path2D();pad.roundRect(36,70,28,8,2);
    panel(pad,'#c6af9f','#705146',1);
    d.restore();
    const lid=shape(studyLid);
    panel(lid,shade(-59,78,['#ffd09d','#aa8362','#382b27','#2c1b19']),'#3e2b21',1.6);
    panel(shape([[27.5,-51],[87,-31],[74,22],[14,2]]),'#241c1d');
    panel(shape(studyGlass),shade(-48,60,['#25313b','#151720','#100e16']),'#100e12',.65);
    oval(57,-40,.95,.94,'#867e7a');
    d.restore();
  }
  for(const [i,points]of studyFront.entries()){
    const [cx,cy]=studyMeetingSeats[i].support;
    castShadow(cx,cy+74,71,12);
    placedPiece(points,studyFrontMatrix(i));
  }
  for(const i of [0,1])paintStudyArm(d,i);
  // The sofa in the foreground always wins against the left chair's feet.
  piece(studySofaEnd);
  studyPlates.set(base,c);return c;
}

function paintStudyContact(i,sit){
  const [x,y,w]=studyOuterSeats[i].surface;
  contactShade(sx(x),sy(y+6),sx(w*.81),sy(6),.62*seatEase((sit-.45)/.18));
}

// Project each press back onto its keycap. This layer stays below both arms.
function paintStudyKeys(i,state,playing,t){
  const [x,y]=studyHinge(i);
  g.save();g.translate(sx(x),sy(y));g.scale(sx(i?-1:1),sy(1));
  g.transform(...studyDeckTransform);
  g.fillStyle=playing?'#bda8fabc':'#edc57cba';
  for(const hand of [0,1]){
    const tap=deskKeystroke(t,i,state,playing,hand);
    if(!tap)continue;
    g.save();g.globalAlpha*=tap;
    g.fillRect(...studyKey(hand?4:3,hand?3:1));g.restore();
  }
  g.restore();
}
