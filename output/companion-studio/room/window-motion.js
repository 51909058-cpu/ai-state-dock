const glassClips=new WeakMap();

function glassClip(layout){
  if(glassClips.has(layout))return glassClips.get(layout);
  const p=new Path2D();
  if(layout.panes){
    for(const pane of layout.panes){
      const path=polygon(pane);
      p.addPath(path);
    }
  }else p.rect(...scaleRect(layout.window));
  glassClips.set(layout,p);
  return p;
}

function windowGlow(x,y,width,height,ink,opacity){
  if(opacity<=0)return;
  g.save();g.translate(x,y);g.scale(1,height/width);g.globalAlpha*=opacity;
  const mist=g.createRadialGradient(0,0,0,0,0,width);
  mist.addColorStop(0,ink);mist.addColorStop(1,'#ffffff00');
  g.fillStyle=mist;g.fillRect(-width,-width,width*2,width*2);
  g.restore();
}

function rainOnGlass(x,y,w,h,t){
  for(let i=0;i<48;i++){
    const rate=(h+26)*(2+i%4)/8, px=x+(i*61.73)%w;
    const py=y+(i*23.91+t*rate)%(h+26)-12;
    const length=5+i%7*1.55, slant=1.15+length*.18;
    line(g,px,py,px-slant,py+length,i%6===0?'#d9edfa9c':'#c3def36c',i%6===0?.95:.56);
  }
  for(let i=0;i<7;i++){
    const u=(t/8+i*.28)%1, px=x+((i*101.7+24)%w)+Math.sin(u*5)*1.4;
    const py=y+h*(.08+u*.89);
    windowGlow(px,py,1.15,2,'#e5f5ffa6',Math.sin(Math.PI*u)*.82);
  }
}

function eveningStars(x,y,w,h,t,vista){
  const rooftops=vista==='roofs', count=rooftops?37:18;
  for(let i=0;i<count;i++){
    const px=x+(i*49.12+13)%w, py=y+h*.03+(i*27.77+6)%(h*(rooftops?.56:.47));
    const pulse=.28+.25*Math.sin(t*(1+i%2)*Math.PI/4+i*1.82);
    const size=i%9===0?1.16:.62;
    windowGlow(px,py,size*1.65,size*1.65,i%3?'#e4edff':'#f9dfff',pulse);
    if(i%9===0&&pulse>.38){
      g.save();g.globalAlpha*=pulse;
      line(g,px-1.7,py,px+1.7,py,'#f1eaff9e',.55);
      line(g,px,py-2.2,px,py+2.2,'#f1eaff9e',.55);
      g.restore();
    }
  }
}

