// Four original paintings on one embedded atlas. Animated details live in
// screen space, so the same frame can be sampled by all four angled monitors.
const screenArt=(()=>{
  const atlas=new Image();
  atlas.src=SCREEN_SCENES;
  const ready=()=>atlas.complete&&atlas.naturalWidth>0;
  const W=384,H=216,cache=new Map(),scenery=[];
  const phase=x=>x-Math.floor(x);
  const pulse=t=>.5+.5*Math.sin(t);
  function shape(c,ink,...p){
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    c.closePath();c.fillStyle=ink;c.fill();
  }
  function sparkle(c,x,y,r,color){
    shape(c,color,x-r,y,x-r*.18,y-r*.2,x,y-r*1.35,x+r*.18,y-r*.2,
      x+r,y,x+r*.18,y+r*.2,x,y+r*1.35,x-r*.18,y+r*.2);
  }
  function halo(c,x,y,r,color){
    const light=c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=light;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function backdrop(c,index){
    if(!ready()){
      c.fillStyle=['#183d66','#58b8d3','#165554','#25154b'][index];
      c.fillRect(0,0,W,H);return;
    }
    if(!scenery[index]){
      const tile=styleMakeCanvas(W*2,H*2),d=tile.getContext('2d');
      const w=atlas.naturalWidth/2,h=atlas.naturalHeight/2;
      d.imageSmoothingQuality='high';
      d.drawImage(atlas,index%2*w+4,Math.floor(index/2)*h+4,w-8,h-8,0,0,tile.width,tile.height);
      scenery[index]=tile;
    }
    c.drawImage(scenery[index],0,0,W,H);
  }
  // The cutter rides the swell. Its reflection, wake and deck are tied to
  // the waterline while the pennant is free to flutter above the mast.
  function coast(c,t){
    backdrop(c,0);
    const beam=pulse(1.72*t);
    c.save();c.translate(55,32);c.rotate(.34*Math.sin(t*1.72));
    const ray=c.createLinearGradient(0,0,193,0);
    ray.addColorStop(0,'#fffcd5b0');ray.addColorStop(1,'#ffdf9900');
    shape(c,ray,0,-3,195,-21,195,16,0,3);c.restore();
    halo(c,55,32,18+beam*18,'#fff8c4ec');
    for(let i=0;i<30;i++){
      const x=163+(i*137)%215,y=3+(i*59)%55;
      sparkle(c,x,y,2.5*pulse(i+t*2)**5,'#fffeec');
    }
    for(let i=0;i<65;i++){
      const x=phase(i*.371+t*.018)*W,y=170+46*phase(i*.73);
      const s=pulse(t*3.2+i*13);
      line(c,x,y,x+1+s*9,y,'#ffeac8a2',.4+s*.85);
      if(i%5===0)sparkle(c,x,y,3*s,'#fff3ce');
    }
    const x=-35+38*t,y=190+2*Math.sin(t*2.4);
    for(let i=0;i<21;i++){
      const a=phase(t*.8+i*.613);
      ellipse(c,x-14-70*a,y+Math.sin(i*12)*(1+a*7),5-a*3,1-a*.6,'#cbfaffac');
      ellipse(c,x+Math.sin(i*5+t)*(18-a*11),y+2+a*24,6-a*5,1,'#ffc58288');
    }
    c.save();c.translate(x,y);c.rotate(Math.sin(t*2.4+.5)*.046);
    shape(c,'#251e37',-26,-9,30,-10,19,0,-17,0);
    line(c,-24,-8,29,-10,'#ffc978',2);
    line(c,-3,-8,-3,-65,'#432c36',2);
    shape(c,'#ffceb1',-5,-59,-5,-14,-30,-14);
    shape(c,'#fff3ce',0,-59,25,-16,0,-13);
    shape(c,'#ef815a',1,-48,21,-18,15,-19);
    shape(c,'#fc6341',-3,-65,-20,-64+Math.sin(6*t)*3,-3,-59);
    rect(c,-16,-13,13,5,1,'#6a3952');
    for(const u of [-14,-9,-4,16])ellipse(c,u,-10,1.6,1.5,'#fff8a1');
    halo(c,16,-10,8,'#ffba5ec1');c.restore();
  }
  function isles(c,t){
    backdrop(c,1);
    // The flock banks at different rates and passes behind the gondola.
    for(let i=0;i<8;i++){
      const x=430-t*43+i*15,y=93+Math.sin(.8*t+i*.5)*9+Math.abs(i-3)*5;
      const dy=Math.sin(t*7+i)*4;
      for(const s of [-1,1])line(c,x,y,x+s*5,y+dy-1,'#254968',1.5);
    }
    const x=-48+t*41,y=53+8*Math.sin(1.2*t);
    c.save();c.translate(x,y);c.rotate(.055*Math.sin(t*1.8));
    for(const i of [-1,1]){
      line(c,28*i,8,13*i,28,'#5d3f42',1.3);
      line(c,10*i,11,5*i,28,'#5d3f42',1.1);
    }
    shape(c,'#8f3832',-33,-6,-52,-21,-48,-4,-54,12,-31,5);
    const silk=c.createLinearGradient(0,-21,0,20);
    for(const [p,color] of [[0,'#ffe6b0'],[.23,'#ff9662'],[.64,'#d53c34'],[1,'#742e41']])silk.addColorStop(p,color);
    disc(c,0,0,43,20,silk,'#813c31',1.4);
    for(const i of [-1,1]){
      c.beginPath();c.moveTo(i*11,-19);c.bezierCurveTo(i*24,-13,i*23,12,i*12,18);
      c.strokeStyle='#fff0ba';c.lineWidth=6;c.stroke();
    }
    for(const i of [-1,1])line(c,i*42,3,0,9,'#ffc366',1.5);
    sparkle(c,0,-2,8,'#ffed96');
    rect(c,-11,20,22,9,3,'#723b38');
    for(let i=-1;i<=1;i++)ellipse(c,i*7,24,2.2,2.2,'#ffdf8c');
    shape(c,'#482a34',-17,27,19,26,11,34,-11,34);
    line(c,-18,27,18,26,'#ffb755',2);
    line(c,-15,29,-25,29,'#693f33',2);
    ellipse(c,-25,29,1.5,Math.abs(Math.sin(t*22))*9,'#61393c');
    c.restore();
    for(let i=0;i<12;i++){
      const u=W*(1-phase(t*.13+i*.381)),v=100+110*phase(i*.61)+6*Math.sin(t*3+i);
      ellipse(c,u,v,i%2?2:3,1.3,i%3?'#fff3c4':'#ffcb47');
    }
  }
  function film(c,t){
    const segment=Math.floor(t/12),a=t-12*segment,draw=segment%2?isles:coast;
    draw(c,a);
    if(a>11){
      c.save();c.globalAlpha=seatEase(a-11);
      (segment%2?coast:isles)(c,a-12);c.restore();
    }
  }
  function courier(c,x,y,air,second,t){
    const fur=second?'#7cdaff':'#ffab57',ink='#172543',scarf=second?'#1464a2':'#b82545';
    c.save();c.translate(x,y);
    ellipse(c,-16,-11,10,6,ink);ellipse(c,-16,-12,9,5,fur);
    ellipse(c,-22,-12,4,4,'#fff5cf');
    const step=air>0?5:Math.sin(22*t)*4;
    for(const s of [-1,1])disc(c,s*(6+step),-2,5,3.5,'#fff7d8',ink,2);
    disc(c,0,-11,11,10,fur,ink,2.2);
    ellipse(c,4,-10,5,7,'#fff7d8');
    for(const i of [-1,1]){
      const u=i*10;
      shape(c,ink,u-6,-31,u+i*4,-43,u+7,-27);
      shape(c,fur,u-3,-29,u+i*3,-39,u+5,-28);
    }
    disc(c,1,-24,15,12,fur,ink,2.1);
    ellipse(c,6,-20,10,6,'#fff7d8');
    for(const i of [2,12])ellipse(c,i,-25,1.7,2.7,ink);
    ellipse(c,8,-21,2,1.5,ink);
    shape(c,scarf,-9,-15,-28,-20+Math.sin(17*t)*4,-22,-13,-27,-9,-7,-11);
    rect(c,-11,-16,22,5,2,scarf);
    line(c,-7,-15,6,-15,'#fff4aa',1);c.restore();
  }
  // Share the take-off phase with the corresponding controller hand.
  const stride=116,scrollSpeed=104,lanes=[94,185];
  function jumpPress(t,player){
    const phaseAtHand=phase((t*scrollSpeed+lanes[player])/stride);
    return Math.exp(-(((phaseAtHand-.155)/.06)**2));
  }
  function forest(c,t){
    backdrop(c,2);
    const travel=t*scrollSpeed,level=i=>164+Math.sin(i*Math.PI/2)*12;
    for(let i=0;i<36;i++){
      const x=W*(1-phase(i*.376+t*.068)),y=(i*53)%H+7*Math.sin(i+t*2);
      ellipse(c,x,y,1+pulse(t+i)*1.5,1.6,'#e8fface0');
    }
    for(let i=Math.floor(travel/stride);i<=Math.ceil((travel+W)/stride);i++){
      const x=i*stride-travel,y=level(i);
      shape(c,'#102e3a',x-46,y,x+46,y,x+40,y+24,x+27,y+49,x+11,y+40,x-15,y+56,x-41,y+30);
      for(let j=-2;j<=2;j++){
        const u=x+17*j,v=12+9*Math.cos(i+j);
        rect(c,u-8,y+2,16,v+15,4,j%2?'#26505a':'#356067');
        line(c,u-7,y+7,u-7,y+v+10,'#4f807e',2);
        ellipse(c,u,y+5,13,5+j%2*2,'#29875a');
      }
      rect(c,x-48,y-4,96,9,4,'#92ce50');line(c,x-44,y-3,x+44,y-3,'#edff96',3);
      for(const j of [-40,35,39])ellipse(c,x+j,y-6+Math.sin(i+j),2.5,2.6,'#ffd668');
      const u=x+stride/2,v=(y+level(i+1))/2-67;
      if(u>lanes[1]){
        const r=5+4*Math.abs(Math.sin(t*4+i));
        halo(c,u,v,22,'#ffd556fb');
        shape(c,'#ffa335',u-r,v,u,v-13,u+r,v,u,v+13);
        shape(c,'#fffcb6',u-r,v,u,v-13,u+1,v,u,v+6);
        sparkle(c,u+4,v-7,4,'#ffffff');
      }else if(u>lanes[1]-52){
        const k=(lanes[1]-u)/52;
        for(let a=0;a<6;a++)sparkle(c,u+22*k*Math.cos(a*1.047),v+24*k*Math.sin(a*1.047),5*(1-k),'#fff6a1');
      }
    }
    for(const [j,x] of lanes.entries()){
      const q=(travel+x)/stride,i=Math.floor(q),f=phase(q);
      const u=Math.min(1,Math.max(0,(f-.18)/.64)),air=4*u*(1-u);
      const y=lerp(level(i),level(i+1),u);
      ellipse(c,x,y-2,17*(1-air),3,'#1d443998');
      courier(c,x,y-4-47*air,air,!!j,t+j);
    }
    for(let i=0;i<22;i++){
      const x=phase(i*.317-t*.43)*W;
      ellipse(c,x,222+9*Math.sin(i),10,15+10*Math.cos(i),'#082332');
    }
    rect(c,11,10,78,24,12,'#0a1d32b0');
    for(const x of [27,50,73]){
      ellipse(c,x-3.5,19,5,5,'#ff6265');ellipse(c,x+3.5,19,5,5,'#ff6265');
      shape(c,'#ff6265',x-8,21,x+8,21,x,29);ellipse(c,x-4,18,2,1,'#fff8d4');
    }
    rect(c,256,15,108,8,4,'#10203ba6');
    rect(c,257,16,10+95*phase(t/24),6,3,'#ffd86d');
    sparkle(c,267+95*phase(t/24),19,7,'#fffbef');
  }
  const hulls=['#ff9eff','#69e6ff','#ffba51','#8bfd99'];
  function fighter(c,x,y,color,t){
    c.save();c.translate(x,y);
    const thrust=23+9*pulse(28*t);
    halo(c,-16,0,23,color+'9f');
    shape(c,color,-11,-5,-thrust-13,0,-11,5);
    shape(c,'#fffeea',-10,-2,-thrust,0,-10,2);
    for(const s of [-1,1]){
      shape(c,'#151c43',-20,s*17,-13,0,25,0,0,s*12);
      shape(c,color,-17,s*15,-10,0,22,0,-1,s*9);
      shape(c,'#325076',-14,s*12,-8,s*6,6,s*5);
      line(c,-17,s*9,-4,s*9,'#fff8d2',2);
    }
    shape(c,'#fbfaff',-12,-6,0,-7,25,0,0,7,-12,6,-5,0);
    disc(c,5,0,8,4,'#214679','#7395c6',1);
    ellipse(c,7,-1,4,1.6,'#b9f9ff');c.restore();
  }
  function galaxy(c,t,game){
    backdrop(c,3);
    for(let i=1;i<=52;i++){
      const x=W*(1-phase(i*.786+t*(.04+.037*(i%5)))),y=i*113%H;
      line(c,x,y,x+i%6,y,'#e0ebffb3',1+.5*(i%2));
    }
    const players=game?.players??[0],win=game?.celebrating;
    const bx=307+12*Math.cos(t*1.6),by=116+45*Math.sin(t*1.7);
    if(!win){
      c.save();c.translate(bx,by);
      halo(c,0,0,54,'#ff6695a8');
      for(const s of [-1,1]){
        shape(c,'#ff7268',-26,s*40,14,s*29,32,s*7,4,s*10);
        shape(c,'#522862',-15,s*36,14,s*26,29,s*10,6,s*13);
        line(c,-18,s*34,7,s*19,'#ffcf88',3);
      }
      disc(c,0,0,23,23,'#34204b','#ffbd6d',3);
      disc(c,0,0,14,14,'#d63d76','#ff7297',2);
      sparkle(c,0,0,10+pulse(t*8)*4,'#fff4cc');c.restore();
    }
    for(const [j,id] of players.entries()){
      const x=57+j%2*41+8*Math.sin(t*2+id),y=119+(j-(players.length-1)/2)*42+Math.sin(t*3+id)*(players.length===1?43:8);
      const color=hulls[id]||hulls[0];
      fighter(c,x,y,color,t);
      if(!win&&(!game||game.started)){
        const a=phase(t*1.65+j*.34);
        const px=lerp(x+19,bx-18,a),py=lerp(y,by,a);
        line(c,px,py,px+19,py+(by-y)*.08,color,5);
        line(c,px,py,px+19,py+(by-y)*.08,'#fffbd8',2);
        if(a>.79)sparkle(c,bx-17,by,17*(a-.79)/.21,'#fffbd3');
      }
      rect(c,16+23*j,13,17,7,3,color);
    }
    rect(c,230,13,139,7,3,'#1d2043','#eed6ff');
    rect(c,231,14,137*(win?1:game?.progress??phase(t/14)),5,2,win?'#ffe9a4':'#7debff');
    if(win)for(let i=0;i<48;i++){
      const u=phase(t*1.4+i*.24),a=i*2.4;
      sparkle(c,280+120*u*Math.cos(a),111+97*u*Math.sin(a),10*(1-u),i%2?'#ffe985':'#fffaf3');
    }
  }
  function paint(kind,c,x,y,w,h,t,match){
    const frame=Math.floor(t*24);
    const key=[frame,ready(),match?.players?.join(),match?.started,match?.celebrating,match?.progress].join('/');
    let item=cache.get(kind);
    if(!item){
      const surface=styleMakeCanvas(W*2,H*2);
      item={surface,d:surface.getContext('2d')};cache.set(kind,item);
    }
    if(item.key!==key){
      const d=item.d;
      d.setTransform(2,0,0,2,0,0);
      d.lineCap='round';
      kind(d,frame/24,match);
      item.key=key;
    }
    c.drawImage(item.surface,x,y,w,h);
  }
  return {ready,film,forest,galaxy,paint,jumpPress};
})();
function arcadeDemo(g,x,y,width,height,t){
  screenArt.paint(screenArt.forest,g,x,y,width,height,t);
}
function pcGameScreen(g,[x,y,width,height],t,match){
  screenArt.paint(screenArt.galaxy,g,x,y,width,height,t,match);
}
