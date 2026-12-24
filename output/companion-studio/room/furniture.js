function drawOccluder(g,room,index) {
  g.drawImage(room[index],...ROOM_GEOMETRY.cuts[index]);
}

function arcadeDemo(g,x,y,width,height,t) {
  g.save();g.translate(x,y);g.scale(width/120,height/64);
  g.fillStyle='#253555';g.fillRect(0,0,120,64);
  g.fillStyle='#e8ac88';g.fillRect(91,8,14,14);
  g.fillStyle='#465774';
  for(let i=0;i<8;i++)g.fillRect(i*17,34-i%3*6,18,30);
  g.fillStyle='#1f2941';g.fillRect(0,53,120,11);
  g.fillStyle='#84dbc4';g.fillRect(0,52,120,2);g.fillRect(35,43,18,3);g.fillRect(72,40,21,3);
  g.fillStyle='#ffe4a3';
  for(let i=0;i<7;i++)g.fillRect(11+i*16,29+i%3*3,2,3);
  for(const [index,color] of ['#fa916a','#75d8ef'].entries()){
    const step=(t*.34+index*.14)%1, jump=Math.abs(Math.sin(step*4*Math.PI+index*.65));
    const heroX=5+step*110, heroY=46-Math.floor(jump*16);
    g.fillStyle=color;g.fillRect(heroX,heroY,6,6);
    g.fillStyle='#fff3be';g.fillRect(heroX+3,heroY+1,2,2);
  }
  g.restore();
}

const shipColors=['#f2a9ff','#79f0fb','#ffd18b','#adf7a4'];

function pixelShip(g,x,y,color,t){
  g.fillStyle=color;g.fillRect(x,y,9,4);g.fillRect(x+3,y-2,3,8);
  g.fillStyle='#e4fcff';g.fillRect(x+8,y+1,3,2);
  g.fillStyle='#ffd18b';g.fillRect(x-4-Math.floor(t*12)%3,y+1,4,2);
}

function pcGameScreen(g,[x,y,width,height],t,match){
  g.save();g.translate(x,y);g.scale(width/64,height/36);
  g.fillStyle=match?'#222451':'#251944';g.fillRect(0,0,64,36);
  g.fillStyle=match?'#5367a7':'#7863b9';g.fillRect(0,28,64,8);
  g.fillStyle='#c7b2ff';
  for(let i=0;i<12;i++)g.fillRect(((i*17-t*7)%64+64)%64,(i*13)%26,1,i%4===0?2:1);
  if(match){
    for(const player of match.players){
      const color=shipColors[player];
      g.fillStyle=color;g.fillRect(3+player*7,2,5,3);
      const shipX=9+player%2*13;
      const shipY=10+player*5+Math.round(Math.sin(t*3+player)*2);
      pixelShip(g,shipX,shipY,color,t);
      if(match.started){
        g.fillStyle=color;
        g.fillRect(36+(t*23+player*8)%20,shipY+1,3,1.5);
      }
    }
    g.fillStyle='#c2d7ff';g.fillRect(40,3,20,2);
    g.fillStyle=match.celebrating?'#fff4ab':match.started?'#82e8ff':'#8f9bc6';
    g.fillRect(40,3,match.celebrating?20:4+16*match.progress,2);
    if(match.celebrating){
      for(let i=0;i<7;i++){
        const px=30+i*5,py=9+(i*11+Math.floor(t*6))%21;
        g.fillRect(px-1,py,4,1);g.fillRect(px,py-1,2,3);
      }
    }
  }else pixelShip(g,15,17+Math.round(Math.sin(t*2.8)*7),'#e8a5f8',t);
  const marble=62-(t*19)%55;
  g.fillStyle='#ffd18b';
  g.fillRect(marble,10,4,4);g.fillRect(62-(t*8+12)%48,23,3,3);
  g.restore();
}

function drawPlayingCards(g,x,y,height,count=3) {
  g.save();g.translate(x,y);g.scale(height/105,height/105);
  for(let i=0;i<count;i++){
    g.save();g.rotate((i-(count-1)/2)*.38);
    rect(g,-3,-12,8,12,1,'#fff1d9','#4f3d42');
    rect(g,-.5,-9,3,3,.5,i===1?'#426595':'#b85758');
    g.restore();
  }
  g.restore();
}

function drawTableCards(g,x,y,{turn,part},edge) {
  const {released,flight}=boardCardMotion(part);
  g.save();g.translate(x,y);g.scale(1,.66);
  for(let i=0;i<=Math.min(turn,5);i++){
    const color=i%2?'#b25454':'#3c6373';
    const fresh=i===turn;
    if(fresh&&!released)continue;
    const targetX=(i-2)*4,targetY=(i%2)*4;
    const startX=edge?edge[0]-x:i%2?12:-12;
    const startY=edge?(edge[1]-y)/.66:-6;
    g.save();
    g.translate(fresh?lerp(startX,targetX,flight):targetX,fresh?lerp(startY,targetY,flight):targetY);
    g.rotate((i%3-1)*.18);
    rect(g,-4,-5,8,11,1,'#fff1d8','#735852');
    rect(g,-1.2,-2,2.6,4,.6,color);
    g.restore();
  }
  g.restore();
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

function drawController(g,x,y,t){
  rect(g,x-6,y-3,12,6,2.5,'#283143','#afacc9');
  ellipse(g,x-2.7,y,1.45,1.35,'#bab3c7');
  ellipse(g,x+3,y,1.15,1.05,Math.sin(t*8)>0?'#f1b584':'#7ddacf');
}

function television(g,video,powered,playingGame,t) {
  if(!powered||!geometry().tv) return;
  const [x,y,width,height]=geometry().tv;
  g.save();
  g.beginPath();g.roundRect(x,y,width,height,1.75);g.clip();
  rect(g,x,y,width,height,0,'#465c7d');
  if(playingGame)arcadeDemo(g,x,y,width,height,t);
  else if(video.readyState>=2&&video.videoWidth)g.drawImage(video,x,y,width,height);
  g.restore();
  const glow=g.createRadialGradient(x+width/2,y+height+10,1,x+width/2,y+height+10,width*.65);
  glow.addColorStop(0,'#aacfff23');glow.addColorStop(1,'#aacfff00');
  g.save();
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
