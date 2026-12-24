// Reuse the guild hall's original upholstery, walnut, brass and laptop sprites.
// All art, masks and contacts share the 1619 x 971 floor plan. Composite once.
const studySeats=ROOM_ANCHORS.rooms.quad.seats;
const studyLaptops=[
  [[1200,541],[1236,553],[1224,601],[1185,608],[1154,598],[1154,592],[1191,583]],
  [[1463,554],[1499,542],[1510,585],[1550,593],[1550,598],[1520,610],[1477,603]]
];
const studyScreens=[
  [[1203,545],[1232,557],[1221,594],[1191,584]],
  [[1467,556],[1497,545],[1508,585],[1479,595]]
];
function placeStudyLaptop(points,i){
  const [x,y]=studySeats['desk'+i].screen;
  return points.map(([u,v])=>[u+x-[1190,1467][i],v+y-[543,545][i]]);
}
// A compact writing table sits ahead of the two fixed wall desks. Geometry
// is shared between the painted furniture and the occlusion pass. Only props
// change scale here. Residents keep the same world-space scale throughout.
const studyTop=[[1125,602],[1132,589],[1160,578],[1203,569],[1275,564],[1448,564],[1524,571],[1566,584],[1572,600],
  [1566,618],[1554,629],[1511,635],[1466,637],[1206,637],[1154,627],[1133,619]];
const studyLegs=[
  [[1155,622],[1205,628],[1201,729],[1190,739],[1164,739],[1156,729]],
  [[1494,626],[1551,619],[1548,728],[1537,739],[1501,739],[1494,729]]
];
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
const studyTopMatrix=[.60,1,1307,584,1349,564];
const studyLegMatrix=i=>[.64,.92,i?1410:1205,645,i?1522:1180,622];
const studyFrontMatrix=i=>[.71,.86,...studyMeetingSeats[i].support,i?1446:1278,689];
function studyPlacement(points,[w,h,x,y,u,v]){
  return points.map(([a,b])=>[x+(a-u)*w,y+(b-v)*h]);
}
function studySidePlacement(i,points){
  const [x,y]=studyOuterSeats[i].support;
  return points.map(([a,b])=>[x+(i?-a:a),y+b]);
}
// The side support has its own depth. The low rail is drawn on the lap
// only after the knees have cleared it (the polygons live in anchors.json).
const studySideOutline=[[-95,-63],[-89,-76],[-74,-82],[-57,-81],[-41,-74],[-22,-52],[-7,-37],
  [16,-28],[29,-10],[29,20],[22,25],[28,75],[21,75],[11,28],[-9,27],[-5,82],[-14,82],[-22,27],
  [-61,25],[-70,82],[-78,81],[-73,24],[-85,0]];
const studySofaEnd=[[933,676],[944,660],[989,652],[1026,661],[1081,648],[1073,675],[1106,681],
  [1129,694],[1149,713],[1165,741],[1173,769],[1178,817],[928,814]];
const studyCuts=[
  ...studyOuterSeats.map((_,i)=>[654,studySidePlacement(i,studySideOutline)]),
  [646,studyPlacement(studyTop,studyTopMatrix)],
  [646,[[1194,641],[1416,641],[1416,658],[1194,658]]],
  ...studyLegs.map((p,i)=>[646,studyPlacement(p,studyLegMatrix(i))]),
  ...studyOuterSeats.map(({surface:[x,y,w]})=>[646,[[x-w-5,y-10],[x+w+5,y-10],[x+w+5,y+10],[x-w-5,y+10]]]),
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
  placedPiece(studyLegs[1],studyLegMatrix(1));
  // Restore the little brass foot on the left. In the original plate the
  // sofa overlapped this side of the leg.
  d.save();d.translate(1205,0);d.scale(-1,1);
  placedPiece(studyLegs[1],[.64,.92,0,645,1522,619]);d.restore();
  placedPiece(studyTop,studyTopMatrix);
  // A continuous walnut apron replaces the strip of old chair upholstery
  // baked into the front edge of the original tabletop.
  const apron=new Path2D();
  apron.roundRect(1193,641,224,18,7);
  panel(apron,shade(641,18,['#d78b48','#814118','#532611','#4c210d','#9d5723']),'#58240d',1.4);
  for(let j=0;j<4;j++){
    d.beginPath();d.moveTo(1202,645+3*j);d.quadraticCurveTo(1306,649+2*j,1410,645+3*j);
    d.strokeStyle=j%2?'#b9683275':'#411f146c';d.lineWidth=1;d.stroke();
  }
  oval(1307,649,9,5,'#753514','#edbd72',1.1);oval(1307,649,3,2,'#ffdd8d');
  for(const x of [1204,1248,1364,1408])oval(x,649,1.8,1.8,'#ffe0a6','#713715',.7);
  // Brass compass rose between laptop mats, still on the original walnut.
  d.save();d.beginPath();d.ellipse(1306,610,53,24,0,0,Math.PI*2);
  d.clip();d.drawImage(base,1262,562,172,54,1251,586,110,49);d.restore();
  for(const [i,seat]of studyOuterSeats.entries()){
    const [x,y]=placeStudyLaptop(studyLaptops[i],i)[0], [u,v]=studyLaptops[i][0];
    const mat=shape(i?[[1340,593],[1412,596],[1440,617],[1415,631],[1354,634],[1334,619]]:
      [[1183,610],[1195,598],[1261,591],[1274,617],[1257,635],[1207,634],[1173,623]]);
    panel(mat,shade(592,44,['#182528','#334b43','#182b2c']),'#5c2c1a',2);
    d.save();d.clip(mat);
    for(let j=0;j<480;j++){
      d.fillStyle=j%2?'#F5CB9812':'#130B0955';
      d.fillRect((i?1332:1171)+j*53%111,592+j*23%46,1+(j%3),.8);
    }
    d.restore();
    const mid=i?1385:1220;
    d.save();d.setLineDash([3,2]);d.translate(mid,613);d.scale(.94,.87);d.translate(-mid,-613);
    d.lineWidth=1;d.strokeStyle='#eab475';d.stroke(mat);d.restore();
    piece(studyLaptops[i],x-u,y-v);
  }
  // Two slide-out key trays bridge the extra space. The laptops sit farther
  // back and cannot cover fingers, even in the largest tapping cel.
  for(const {surface:[x,y,w]}of studyOuterSeats){
    const sign=x<1300?1:-1;
    d.save();d.translate(x,y);d.scale(sign,1);
    panel(shape([[0,-9],[57,-7],[62,4],[56,13],[-4,10]]),
        shade(-8,23,['#dfa468','#743315','#371807']),'#492410',1.8);
    d.transform(1,.095,-.48,1,0,0);
    const tray=new Path2D();tray.roundRect(-w-4,-9,2*w+8,21,4);
    panel(tray,shade(-9,21,['#d9a16d','#6e3316','#47230f']),'#53250e',1);
    const keys=new Path2D();keys.roundRect(-w,-8,2*w,15,2);
    panel(keys,shade(-8,15,['#202121','#3e3736','#262021']),'#e4b579',1);
    for(let r=0;r<3;r++)for(let k=0;k<13;k++){
      d.fillStyle=r===0?'#887767':'#afa392';
      d.fillRect(-w+2+k*(2*w-3)/13,-6+r*4,3.8,2.4);
    }
    d.restore();
  }
  for(const [i,points]of studyFront.entries()){
    const [cx,cy]=studyMeetingSeats[i].support;
    castShadow(cx,cy+74,71,12);
    placedPiece(points,studyFrontMatrix(i));
  }
  // Only this low rail and its support cross the lap. The tall upholstered
  // pad always remains behind the shoulders, including when turning.
  for(const seat of [studySeats.desk0,studySeats.desk1]){
    const [rail,post]=seat.backrest;
    panel(shape(post),shade(642,30,['#301309','#91431e','#47200d']),'#482210',1.4);
    panel(shape(rail),shade(620,25,['#793813','#edb273','#863e19','#4e1e0b']),'#4e220c',1.4);
    d.save();d.clip(shape(rail));
    const [startX,startY]=rail[0], [x,y]=rail[3];
    for(let j=0;j<5;j++){
      d.beginPath();d.moveTo(startX,startY+3+j*2);d.quadraticCurveTo(rail[1][0],startY+10+j*2,x,y-2+j*2);
      d.strokeStyle=j%2?'#5c230f55':'#ffd69680';d.lineWidth=j===0?1.6:.6;d.stroke();
    }
    d.restore();
    d.beginPath();d.arc(x+(x<1300?-7:7),y+3,2.2,0,Math.PI*2);d.fillStyle='#e9b468';d.fill();
  }
  // The sofa in the foreground always wins against the left chair's feet.
  piece(studySofaEnd);
  studyPlates.set(base,c);return c;
}
