// Coordinates are measured on the 1619 × 971 room paintings. Seats place the
// resident's hips on the cushion. Surfaces locate the furniture they reach for.
const soloLayouts={};
const soloPlates=new Map();
function soloPlate(layout) {
  const base=packImages.get(layout.art);
  return layout===soloLayouts.courtyard?pearlChairPlate(base,layout.anchors.seats.desk0):base;
}

function lightPool(x,y,radius,center,edge,spread=1) {
  g.save();g.translate(x,y);g.scale(1,spread);
  const glow=g.createRadialGradient(0,0,0,0,0,radius);
  glow.addColorStop(0,center);glow.addColorStop(.36,edge);glow.addColorStop(1,'#ffffff00');
  g.fillStyle=glow;g.fillRect(-radius,-radius,radius*2,radius*2);g.restore();
}

function paintHomeActivity([x,y],surface,slots,t) {
  if(surface==='music'){
    if(!slots.some(slot=>slot.id&&slot.position.activity==='music'&&atStation(slot.position)))return;
    g.save();
    g.font='14px "Segoe UI",sans-serif';g.textBaseline='middle';
    for(let i=0;i<2;i++){
      const phase=(t*.46+i*.45)%1;
      g.globalAlpha=.72*Math.sin(Math.PI*phase);
      g.fillStyle=i?'#ffdb95':'#ffefd1';
      g.fillText(i?'♪':'♫',sx(x)+8+phase*27,sy(y)-11-phase*30);
    }
    g.restore();
    return;
  }
  const atTea=slots.some(slot=>slot.id&&atStation(slot.position)&&
    (slot.position.activity==='tea'||hobbyLabel(slot,'idle')==='吃碗米饭'));
  if(atTea){
    g.save();
    for(let i=0;i<3;i++){
      const rise=(t*.66+i/3)%1;
      const px=sx(x)+(i-1)*2+Math.sin(rise*4+i)*2;
      g.globalAlpha=.38*Math.sin(Math.PI*rise);
      g.strokeStyle='#fff4e4';g.lineWidth=1;
      g.beginPath();g.moveTo(px,sy(y)-rise*12);g.quadraticCurveTo(px+3,sy(y)-rise*12-4,px+1,sy(y)-rise*12-7);g.stroke();
    }
    g.restore();
  }
}

