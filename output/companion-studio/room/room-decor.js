// These wall patches stay clear of the painted furniture and leave plaster
// between the upper window frames and the television cabinets.
const windowLayouts={
  solo:{cut:[[285,55],[519,55],[519,152],[496,154],[487,144],[310,144],[308,152],[290,154],[290,88]],
    source:[311,70,169,55], frame:[307,57,185,68], wall:['#70503c','#a47153'], trim:'#916748'},
  duo:{cut:[[296,58],[536,58],[532,151],[512,153],[505,137],[329,137],[325,152],[302,152],[300,96]],
    source:[326,70,188,55], frame:[320,62,190,60], wall:['#855236','#a4684a'], trim:'#a07050'},
  quad:{cut:[[283,62],[459,62],[455,141],[434,141],[433,125],[297,125],[291,138],[286,138],[290,91]],
    source:[307,76,116,39], frame:[303,65,143,50], wall:['#74503a','#976348'], trim:'#946951'}
};
const roomPalettes={
  gpt:[[18,20,35],[139,130,147],[249,236,220]],
  claude:[[38,15,13],[168,89,61],[255,211,158]],
  deepseek:[[18,38,59],[87,140,169],[213,239,247]],
  dsh:[[22,25,32],[92,105,121],[218,225,234]],
  gemini:[[30,22,54],[130,105,171],[229,216,251]],
  glm:[[30,38,45],[111,134,139],[224,233,225]],
  qwen:[[24,43,33],[106,142,108],[229,236,205]],
  kimi:[[31,32,58],[115,126,180],[228,230,255]],
  grok:[[48,24,39],[155,92,123],[247,212,226]],
  doubao:[[43,37,26],[162,139,83],[252,237,189]],
  minimax:[[47,27,34],[156,87,89],[248,217,194]]
};
const decoratedRooms=new Map();
const DISPLAY_ART_WIDTH=800,DISPLAY_ART_HEIGHT=480;

function trace(ctx,vertices) {
  ctx.beginPath();
  for(const [i,[x,y]] of vertices.entries())i?ctx.lineTo(x,y):ctx.moveTo(x,y);
  ctx.closePath();
}

function paintWall(ctx,layout) {
  const [x,y,w,h]=layout.frame;
  const layer=document.createElement('canvas');
  layer.width=DISPLAY_ART_WIDTH;layer.height=DISPLAY_ART_HEIGHT;
  const wall=layer.getContext('2d');
  wall.save();wall.filter='blur(2px)';
  trace(wall,layout.cut);wall.fill();
  wall.restore();
  wall.globalCompositeOperation='source-in';
  const plaster=wall.createLinearGradient(0,y-8,0,y+h+28);
  plaster.addColorStop(0,layout.wall[0]);plaster.addColorStop(.8,layout.wall[1]);
  wall.fillStyle=plaster;
  wall.fillRect(0,0,layer.width,layer.height);
  wall.globalCompositeOperation='source-atop';
  // Soft plaster grain, fixed in world space.
  for(let i=0;i<1800;i++){
    const px=x-39+(i*197.19)%(w+78),py=y-9+(i*173.97)%(h+43);
    wall.fillStyle=i%2?'#fff9e309':'#2411110d';
    wall.fillRect(px,py,.85,.65);
  }
  ctx.drawImage(layer,0,0);
}

function paintHighWindow(ctx,base,layout,muted) {
  const [x,y,w,h]=layout.frame;
  ctx.save();
  ctx.shadowBlur=5;ctx.shadowOffsetY=3;ctx.shadowColor='#26180ca8';
  ctx.fillStyle='#3f2d27';ctx.fillRect(x-3,y-2,w+6,h+5);
  ctx.shadowColor='transparent';
  ctx.fillStyle=muted?'#a39a9b':layout.trim;ctx.fillRect(x,y,w,h);
  const [srcX,srcY,srcW,srcH]=layout.source;
  const rx=base.width/DISPLAY_ART_WIDTH,ry=base.height/DISPLAY_ART_HEIGHT;
  ctx.drawImage(base,srcX*rx,srcY*ry,srcW*rx,srcH*ry,x+4,y+5,w-8,h-12);
  ctx.fillStyle=muted?'#6b6268':'#674633';ctx.fillRect(x+w/2-2,y+3,4,h-8);
  ctx.fillStyle='#ffffff36';ctx.fillRect(x,y,w,1);
  ctx.fillStyle=muted?'#88808a':layout.trim;ctx.fillRect(x-7,y+h-5,w+14,5);
  ctx.fillStyle='#1f16164f';ctx.fillRect(x-6,y+h,w+12,3);
  ctx.restore();
}

function toneRoom(ctx,id) {
  const colors=roomPalettes[id];
  if(!colors)return;
  const frame=ctx.getImageData(0,0,DISPLAY_ART_WIDTH,DISPLAY_ART_HEIGHT);
  const pixels=frame.data;
  for(let y=33;y<465;y++){
    for(let x=13;x<788;x++){
      const i=(y*DISPLAY_ART_WIDTH+x)*4;
      const r=pixels[i], g=pixels[i+1], b=pixels[i+2];
      const light=.25*r+.62*g+.13*b;
      const middle=126;
      const segment=light<middle?0:1;
      const mix=segment?(light-middle)/(255-middle):light/middle;
      const outside=Math.min(x-13,788-x,y-33,465-y);
      const leaf=g>r*.99&&g>b*1.17;
      const lamp=r>208&&g>135&&r-b>46;
      const floor=y>330;
      const strength=Math.min(1,outside/5)*(leaf?.25:lamp?.33:floor?.72:.85);
      for(let channel=0;channel<3;channel++){
        const tint=lerp(colors[segment][channel],colors[segment+1][channel],mix);
        pixels[i+channel]=lerp(pixels[i+channel],tint,strength);
      }
    }
  }
  ctx.putImageData(frame,0,0);
}

function decoratedRoom(type,base,id) {
  const key=type==='solo'?'solo/'+(id||'empty'):type;
  if(decoratedRooms.has(key))return decoratedRooms.get(key);
  const plate=document.createElement('canvas');
  plate.width=DISPLAY_ART_WIDTH;plate.height=DISPLAY_ART_HEIGHT;
  const ctx=plate.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(base,0,0,plate.width,plate.height);
  const layout=windowLayouts[type];
  paintWall(ctx,layout);
  if(type==='solo'&&id!=='claude')toneRoom(ctx,id);
  paintHighWindow(ctx,base,layout,type==='solo'&&id!=='claude');
  decoratedRooms.set(key,plate);
  return plate;
}
