// Both games use the normal social queue. A prop only exists between
// physical contacts, while all remaining participants are actually seated.
const noteReplies={
  gpt:'给你寄了一点星光。',
  claude:'书签背面，写了下一句。',
  deepseek:'我留了半碗饭给你。',
  dsh:'保温键，记得按。',
  gemini:'背面那只猫是我画的。',
  qwen:'凭这张信，来喝春茶。',
  glm:'暗号就藏在日期里。',
  grok:'这是城堡的夜游券。',
  kimi:'折痕里藏着一首歌。',
  minimax:'下一幕，请你来演。',
  doubao:'信封里有块小饼干。'
};
function commonPerformance(members,kind,elapsed){
  const post=kind==='mail';
  const ordered=members.slice().sort((s,b)=>s.position.x-b.position.x);
  const beat=post?3.65:3.5,turn=Math.min(3,Math.floor(elapsed/beat));
  const idx=post?[0,1,1,0][turn]:turn%ordered.length;
  const active=ordered[idx];
  const speaker=active&&outfitKey(active.id);
  const message=post?(turn%2===0?(noteReplies[speaker]||noteReplies[active.id]||'这是写给你的。')
    :turn===1?cueDefaults.mailBack:cueDefaults.mailKeep):
    voyagePhrases[turn];
  for(const s of members)s.position.socialLine=s===active&&elapsed<14.6?message:'';
  gathering.beat={active,turn,part:elapsed/beat-turn};
  gathering.actionTime=elapsed;
}
function commonActionLayers(plan,layers,t){
  const scene=gathering;
  if(!plan||scene?.phase!=='active'||!['mail','voyage'].includes(scene.kind))return;
  const seated=scene.members.filter(s=>playingAtSeat(s,scene.kind));
  if(seated.length<2||seated.length!==scene.members.length)return;
  const elapsed=Math.max(0,t-scene.realStarted);
  if(scene.kind==='mail'&&plan.mailLeft&&plan.mailRight){
    const points=[plan.mailLeft,plan.mailRight];
    layers.push([sy(Math.max(...points.map(p=>p[2]))),()=>paintLetter(points,elapsed)]);
  }
  if(scene.kind==='voyage'&&plan.tv){
    layers.push([sy(plan.tv[1]+plan.tv[3])+.1,()=>flightChart(plan.geometry.tv,seated,elapsed)]);
  }
}
function paintLetter(points,elapsed){
  if(elapsed>14.6)return;
  const reply=elapsed>=7.3,age=elapsed%7.3,first=reply?1:0,side=reply?-1:1;
  const [x,y]=points[first],[u,v]=points[1-first];
  const pass=seatEase((age-2.28)/1.22),lift=Math.sin(Math.PI*pass);
  const closed=personalBeat(age,1.46,4.64,.57);
  g.save();
  g.translate(sx(lerp(x,u,pass)),sy(lerp(y,v,pass))-11*lift-1.2*Math.sin(age*3.5));
  g.rotate(side*(pass-.5)*.28);
  const appear=personalBeat(age,0,7.3,.32);
  g.globalAlpha*=appear;g.scale(.84+.16*appear,.84+.16*appear);
  ellipse(g,0,8.2,15,2.2,'#56382860');
  rect(g,-13,-7.4,26,16,1.25,'#ffe2a2','#71452e',1);
  const ink=reply?'#9f4358':'#347b6b',open=1-closed;
  if(open>.01){
    g.save();g.translate(0,-1);g.scale(1,open);
    rect(g,-10.3,-12,21,14,.7,'#fff6da','#bb8d63',.75);
    for(let i=0;i<3;i++)line(g,-7,-9+i*3,i===0?3:6,-9+i*3,ink,.85);
    g.restore();
  }
  g.beginPath();g.moveTo(-12.6,-6.9);g.lineTo(0,.3);g.lineTo(12.6,-6.9);
  g.lineTo(12.6,7.6);g.lineTo(-12.6,7.6);g.closePath();g.fillStyle='#ffebc6';g.fill();
  line(g,-12,7.6,0,-.1,'#bf966a',.86);line(g,12,7.6,0,-.1,'#bf966a',.86);
  line(g,-12.8,-6.8,0,1.2,'#b37639',1.1);line(g,12.8,-6.8,0,1.2,'#b37639',1.1);
  disc(g,0,1,3.8,3.8,ink,'#8c4b24',.73);
  glint(0,.7,2.7,'#ffefad');
  if(lift>.1)glint(-7*side,-10,3.6*lift,'#fff9cd');
  g.restore();
}
function flightChart(tv,seated,elapsed){
  const [x,y,w,h]=tv;
  const crew=seated.slice().sort((a,b)=>a.position.x-b.position.x);
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);g.scale(w/170,h/85);
  const sky=g.createLinearGradient(0,0,0,85);
  sky.addColorStop(0,'#14293d');sky.addColorStop(.66,'#255568');sky.addColorStop(1,'#39666b');
  g.fillStyle=sky;g.fillRect(0,0,170,85);
  for(let j=0;j<12;j++){
    line(g,j*16+4,0,j*16+4,85,'#b6efef23',.6);
    if(j<6)line(g,0,j*16+2,170,j*16+2,'#b6efef20',.6);
  }
  // Cartographic graticule, compass rose, cloud wisps and four floating ports.
  for(const r of [18,36,54]){
    g.strokeStyle='#92cfca37';g.lineWidth=.55;g.beginPath();g.arc(80,44,r,0,Math.PI*2);g.stroke();
  }
  for(let j=0;j<9;j++){
    const x1=((j*51+elapsed*(2+j%3))%211)-20,y1=9+j*13%70;
    windowGlow(x1,y1,24,3,'#baf5e5',.32);
    windowGlow(x1+5,y1-2,8,4,'#baf5e5',.22);
  }
  const path=[[13,53],[37,28],[68,46],[106,20],[145,43]];
  const evaluate=q=>{
    const i=Math.max(0,Math.min(3,Math.floor(q))),p=q-i;
    const [a,b]=path[i],[c,d]=path[i+1];
    return [lerp(a,c,p),lerp(b,d,p)-Math.sin(Math.PI*p)*7];
  };
  const phase=Math.min(3,Math.floor(elapsed/3.5)),flight=phase+seatEase((elapsed-3.5*phase-.23)/2.65);
  for(let j=0;j<4;j++){
    const [px,py]=path[j+1],lit=flight>j+.94;
    g.save();g.translate(px,py+12);
    g.beginPath();g.moveTo(-11,0);g.lineTo(-7,5);g.lineTo(-3,7);g.lineTo(0,13);g.lineTo(4,6);g.lineTo(7,5);
    g.lineTo(11,0);g.closePath();g.fillStyle='#775544';g.fill();g.strokeStyle='#c19061';g.lineWidth=.76;g.stroke();
    disc(g,0,0,11,2.35,lit?'#b2daa0':'#71aaa0','#ebce92',.68);
    for(const [a,b] of [[-5,4],[4,6],[0,9]]){
      rect(g,a-1.85,-b,3.75,b,.25,'#f6db9e','#6c4637',.44);
      g.beginPath();g.moveTo(a-2.7,-b);g.lineTo(a,-b-3.2);g.lineTo(a+2.7,-b);g.closePath();g.fillStyle='#d48344';g.fill();
    }
    const accent=residentAccent(crew[j%crew.length].id);
    if(lit){
      windowGlow(0,-13,11,10,'#ffe095',.95);
      glint(0,-13,3.8+.82*Math.sin(elapsed*4+j),'#fffaac');
    }
    disc(g,0,1,1.1,1.1,accent);g.restore();
    disc(g,68+j*11,76,2.8,2.8,lit?'#ffe797':'#173442',lit?'#ffd288':'#9abee1',.7);
  }
  for(let i=0;i<49;i++){
    const q=i/12,[a,b]=evaluate(q);
    ellipse(g,a,b,.87,.87,q<=flight?'#ffdf94':'#add0c7a6');
  }
  g.save();g.translate(18,16);
  g.strokeStyle='#f2d795';g.lineWidth=.6;g.beginPath();g.arc(0,0,8,0,2*Math.PI);g.stroke();
  g.rotate(Math.sin(elapsed*.6)*.43+.62);glint(0,0,9,'#fbe2ae');g.rotate(Math.PI/4);glint(0,0,5,'#ce9f69');g.restore();
  const [ax,ay]=evaluate(flight);
  g.translate(ax,ay-3.5+1.4*Math.sin(elapsed*3));g.rotate(.08*Math.sin(elapsed*2));
  windowGlow(0,0,17,11,'#ffd571',.7);
  line(g,-8,0,-13,-4,'#cc7343',2.8);line(g,-8,0,-13,3,'#edac66',2.7);
  line(g,-5,2,-3,6,'#593020',.86);line(g,6,2,4,6,'#593020',.86);
  rect(g,-4,5,9,2.7,1,'#ffdea1','#653526',.7);
  disc(g,0,0,10.5,4.8,'#f9ce77','#673b2d',.95);
  disc(g,0,0,6.2,4.8,'#fff0ab','#9e582b',.77);
  line(g,0,-4,0,4,'#bc6636',.9);line(g,-9,.7,9,.7,'#bc6636',.84);
  g.restore();
}
