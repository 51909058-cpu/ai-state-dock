// Personal routines and group games share the regular movement and seat graphs.
const routines={
 gpt:['收集星光','放心，漏掉的那颗我接住了。','我们给它取个名字吧。'],
 claude:['翻读笔记','最后一行，我又校了一遍。','慢慢说，我听着呢。'],
 deepseek:['大口吃白饭','这口吃完就开工。真的！','吃饱了，再来一轮！'],
 gemini:['逗猫','等等，这束光我能画！','像一条小小的银河。'],
 glm:['记观察手账','甜点按出炉时间排好了。','这条线索对上了。'],
 qwen:['摇团扇','这杯我请，账我记。','我来替下一句押韵。'],
 kimi:['听月光小曲','听，休止符后面藏了段摇滚。','我记得前面那段旋律。'],
 grok:['点亮小闪电','先说好，怕黑可以靠近点。','这次绝对不是运气！'],
 doubao:['分享点心','我就说一句，再吃一个！','好呀，我把茶也泡上。'],
 minimax:['片场打板','刚才的笑，能再来一条吗？','这一幕，值得回放。'],
 dsh:['检查小终端','小工具都准备好了。','我来把它拼起来。']
};
function routineTarget(slot){
  if(slot.id==='deepseek')return [stationFor('rice'),'water'];
  if(slot.id==='gemini'&&stationFor('pet'))return [stationFor('pet'),'pet'];
  return [stationFor('signature'),'signature'];
}
function glint(x,y,r,color){
  g.beginPath();
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,d=i%2?r*.29:r;
    g.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);
  }
  g.closePath();g.fillStyle=color;g.fill();
}
function scoreNote(x,y,s,ink){
 g.save();g.translate(x,y);g.rotate(-.18);g.scale(s,s);
 disc(g,-2,0,3.3,2.15,ink,'#41394c',.65);
 line(g,.6,0,.6,-11,ink,1.8);line(g,.6,-11,5,-8,ink,2);g.restore();
}
function paintRoutine(slot,h,age){
 const id=slot.id,q=age%5.9,w=Math.sin(q*4.5),u=personalBeat(q,.35,5.85,.48);
 if(id==='gemini'&&residentPoseImage(slot,'pet')){
   const art=residentPoseImage(slot,'pet'),n=spriteMetrics.get(art).frames.length;
   fitSprite(art,Math.floor(q*4)%n,h,.5);return;
 }
 g.save();
 if(id==='gpt')fitSprite(dragonSheets.get('idle'),heldFrame(q,dragonMotion.idle),h,.5);
 else frontBody(slot,h,cups[outfitKey(slot)],0,()=>{});
 g.scale(h/124,h/124);
 g.globalAlpha*=u;
 if(id==='claude'){
   g.translate(-11,-46);g.rotate(-.13);
   personalBook(g,seatEase((q%2.6-1)/.68),'#934627');
 }else if(id==='gpt'){
   for(let i=0;i<5;i++){
     const p=(q*.38+i/5)%1;
     glint(35*Math.cos(i*2.4)*(1-p),-113+47*p,6*Math.sin(Math.PI*p),'#ffeca2');
   }
   disc(g,1,-51,8+w,8+w,'#fff8db91');glint(1,-51,7,'#fff7cc');
 }else if(id==='glm'||id==='dsh'){
   rect(g,-12,-52,24,18,2,'#263348','#d5bcb7');
   for(let i=0;i<3;i++)line(g,-8,-48+4*i,-8+Math.min(15,((q*22+55-i*15)%55)),-48+4*i,i===1?'#ffdc91':'#91dfd3',1.5);
   if(id==='glm')line(g,5+w*3,-38,16+w*3,-52,'#f9c574',2.7);
   else glint(16,-58,4+2*w,'#98e6f2');
 }else if(id==='kimi'){
   for(let i=0;i<4;i++){const p=(q*.51+i/4)%1;scoreNote(i%2?34:-37,-65-p*44,Math.sin(p*Math.PI),'#ffe5ff')}
 }else if(id==='grok'){
   g.translate(-32,-94);g.rotate(.16*w);g.scale(1+.22*w,1+.22*w);
   g.beginPath();for(const [x,y] of [[-2,-11],[6,-11],[0,-2],[6,-2],[-6,13],[-2,2],[-8,2]])g.lineTo(x,y);
   g.closePath();g.fillStyle='#ffe886';g.fill();g.strokeStyle='#854127';g.stroke();
 }else if(id==='doubao'){
   g.translate(25,-49-4*w);disc(g,0,1,12,4,'#f4fff5','#73698a',1);
   for(let i=-1;i<=1;i++)disc(g,6*i,-3-Math.abs(i),4,4,['#79b58a','#ffcf9c','#ec91a2'][i+1],'#653443',.7);
 }else if(id==='qwen'){
   g.translate(-21,-40);g.rotate(.32*w-.48);
   line(g,0,2,0,-13,'#7a5542',2);disc(g,0,-17,11,11,'#fff1d7','#735175',1);
   line(g,-7,-22,5,-13,'#9e6055',1);for(let i=0;i<3;i++)disc(g,i*3-4,i*2-21,2,2,'#e28a8b');
 }else if(id==='minimax'){
   g.translate(-14,-46);rect(g,0,0,28,16,2,'#262635','#fbecde');
   line(g,5,6,22,6,'#f2d8c6',1.5);line(g,5,10,15,10,'#f2d8c6',1);
   g.rotate(-.53*personalBeat(q%2.4,.26,1.44,.17));rect(g,0,-5,28,5,1,'#413842','#fff1db');
   for(let i=2;i<26;i+=6)line(g,i,0,i+3,-5,'#ffefda',2);
 }
 g.restore();
}
function groupPerformance(members,kind,elapsed){
 const beat=kind==='musicCircle'?1.75:3.5,turn=Math.floor(elapsed/beat);
 const index=turn%members.length,active=members[index];
 for(const slot of members){
   const a=slot.position;
   a.socialLine=slot!==active?'':kind==='musicCircle'?
     (turn<members.length?musicPhrases[index]:musicPhrases[4+turn%3]):
     starPhrases[Math.min(3,turn)];
 }
 gathering.beat={active,turn,part:elapsed/beat-turn};
}
function paintMusic(slot,h,t){
 const band=gathering;
 if(!playingAtSeat(slot,'musicCircle'))return;
 const index=band.members.indexOf(slot),on=slot===band.beat?.active;
 for(let i=0;i<(on?3:1);i++){
   const p=((t-band.realStarted)*.74+i/3+index*.18)%1;
   scoreNote(h*((index%2?.26:-.26)+.055*Math.sin(6*p)),h*(-.91-p*.24),Math.sin(p*Math.PI)*(on?1.08:.62),residentAccent(slot));
 }
}
function constellationLayers(plan,layers,t){
 if(gathering?.kind!=='stars'||gathering.phase!=='active'||!plan.cardTable)return;
 const [x,y,depth]=plan.cardTable;
 const elapsed=t-gathering.realStarted;
 const tv=apartment==='quad'?geometry().tv:null;
 layers.push([tv?tv[1]+tv[3]:sy(depth)+.6,()=>{
   g.save();
   if(tv){
     const [a,b,w,h]=tv;
     g.beginPath();g.rect(a,b,w,h);g.clip();
     g.translate(a+w/2,b+h/2);g.scale(w/72,h/44);
   }else{g.translate(sx(x),sy(y));g.scale(1.18,.68);}
   rect(g,-36,-22,72,44,5,'#172542','#e5b67a');
   for(let i=0;i<31;i++)disc(g,(i*19)%66-33,(i*i*7)%39-19,.26,.26,'#c3d9ff');
   const nodes=[[-28,1],[-13,-12],[5,-9],[16,1],[28,-9],[25,6],[16,1],[5,14],[-17,13],[-28,1]];
   const count=Math.min(9,elapsed*.86);
   for(let i=0;i<=count;i++){
     const [a,b]=nodes[i],next=nodes[i+1],f=Math.min(1,count-i);
     if(next)line(g,a,b,lerp(a,next[0],f),lerp(b,next[1],f),'#a4ddff',1.45);
     glint(a,b,3.9+.85*Math.sin(t*4+i),'#ffe3a1');
   }
   if(count===9)disc(g,-17,2,2,2,'#fff4da');
   g.restore();
 }]);
}
