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
// The hands and their objects live in the same 200-unit portrait space.
// The back of the palm goes under the object, the thumb wraps over its edge.
function routineNotebook(q,lift){
 // Trace the lines in order, lifting the nib on the return stroke.
 const p=cups.glm,x=p[0]-1,y=p[1]+42-9*lift;
 // Two full writing cycles finish before the arms lower.
 const t=Math.max(0,Math.min(4.8,q-.52))%2.4,row=Math.floor(t/.8),f=t/.8-row;
 const write=seatEase(f/.72),back=seatEase((f-.72)/.28);
 const px=x-7+15*write*(1-back),py=y-6+5*lerp(row,(row+1)%3,back)+
   .7*Math.sin(q*37)-3*Math.sin(back*Math.PI);
 const grip=[px+8,py-6];
 servingArm(p,-1,x-17,y+4,lift,true);
 servingShadow(x,y+6,27,16);
 rect(g,x-17,y-12,34,25,2,'#263348','#151b34');
 rect(g,x-15,y-11,30,21,1,'#344760','#c1becd');
 for(let i=0;i<=row;i++)line(g,x-9,y-6+i*5,i===row?x-7+15*write:x+8,y-6+i*5,i===1?'#ffdc91':'#91dfd3',1.6);
 for(let i=-1;i<=1;i++)line(g,x-18,y+5*i,x-14,y+5*i,'#dbc195',1.7);
 servingHand(x-16,y+3,-1,p[8]);
 servingShadow(grip[0]+2,grip[1]+3,9,6);
 servingArm(p,1,...grip,lift,true);
 g.lineCap='round';
 line(g,px,py,px+16,py-12,'#643b39',3.6);
 line(g,px+2,py-1.5,px+16,py-12,'#f9c574',2.1);
 servingHand(...grip,1,p[8]);
}
function routineClapper(q,lift){
 const t=q%2.4,open=personalBeat(t,.27,1.48,.19)*lift;
 const p=cups.minimax,x=p[0]-19,y=p[1]+41-10*lift+1.8*personalBeat(t,1.43,1.63,.085);
 const a=-.44*open,tip=[x+34*Math.cos(a),y+34*Math.sin(a)];
 servingArm(p,-1,x,y+9,lift,true);servingArm(p,1,...tip,lift,true);
 servingShadow(x+18,y+12,30,14);
 rect(g,x,y,37,19,2,'#262635','#fbecde');
 line(g,x+5,y+6,x+31,y+6,'#f2d8c6',1.5);
 line(g,x+5,y+10,x+19,y+10,'#f2d8c6',1);
 line(g,x+23,y+10,x+31,y+10,'#f2d8c6',1);
 g.save();g.translate(x,y);g.rotate(a);
 rect(g,0,-6,37,6,1,'#413842','#fff1db');
 for(let i=3;i<34;i+=8)line(g,i,0,i+4,-6,'#ffefda',3);
 g.restore();
 disc(g,x+1,y,2.5,2.5,'#dfb379','#312e42');
 servingHand(x+1,y+10,-1,p[8]);servingHand(...tip,1,p[8]);
}
function routineBook(slot,q,open){
 // Retire the vertical cover as the book opens, retaining the real gloves.
 g.save();g.globalAlpha*=open;
 g.save();g.beginPath();g.moveTo(65,105);g.lineTo(88,104);
 g.lineTo(93,134);g.lineTo(70,135);g.closePath();g.clip();
 g.drawImage(cupMaster(slot,'claude'),0,0,200,200);g.restore();
 g.translate(88,120);g.rotate(-.075);g.scale(1.59,1.39);
 rect(g,-11,-3,24,13,2,'#4821306b');
 personalBook(g,seatEase((q%2.6-1)/.68),'#733921');
 g.restore();
 for(const [x,y] of [[69.5,124.5],[106.5,126]]){
   g.save();g.beginPath();g.ellipse(x,y,5,5.3,0,0,2*Math.PI);g.clip();
   g.drawImage(standingFront(slot),0,0,200,200);g.restore();
 }
}
function routineFan(slot,q){
 // The lower end stays in Qwen's left fist while the silk pivots above it.
 // Clear only the old outstretched fingertips behind the closed grip.
 g.save();g.beginPath();g.moveTo(54,141);g.lineTo(58,138);g.lineTo(68,141);
 g.lineTo(67,146);g.lineTo(54,146);g.closePath();g.clip();
 g.drawImage(cupMaster(slot,'qwen'),0,0,200,200);g.restore();
 g.translate(63,143);g.rotate(.41*Math.sin(4.5*q)-.32);
 ellipse(g,.7,-21,14.5,14,'#261d544b');
 line(g,0,5,0,-19,'#643f39',3.5);line(g,0,5,0,-19,'#dfad70',1.7);
 const silk=g.createLinearGradient(-13,-26,12,-19);
 silk.addColorStop(0,'#ffd9be');silk.addColorStop(.6,'#fff5df');silk.addColorStop(1,'#eab48d');
 disc(g,0,-24,13.5,13.5,silk,'#735175',1.1);
 disc(g,0,-24,11.7,11.7,null,'#b58e61',.7);
 line(g,-9,-30,8,-17,'#9e6055',1.2);line(g,0,-23,5,-28,'#9e6055',.9);
 for(const [x,y,r] of [[-5,-28,2.7],[5,-28,2.1],[-.5,-22,2.4]]){
   for(let i=0;i<5;i++){
     const a=i*Math.PI*2/5;
     ellipse(g,x+r*Math.cos(a),y+r*Math.sin(a),r*.7,r*.7,'#e08089');
   }
   disc(g,x,y,r*.6,r*.6,'#d79945');
 }
 g.scale(.8,.8);servingHand(0,0,-1,'#844655');
}
function routineTray(q){
 // The base rests on Doubao's open palm. Tilt around that same contact.
 g.translate(139,142);g.rotate(.044*Math.sin(q*4.5));
 ellipse(g,0,0,7.5,1.6,'#642c414c');
 disc(g,0,-3,16,4,'#a7cddb','#41436c',1);
 disc(g,0,-5,17,4,'#f4fff5','#565987',1);
 for(let i=-1;i<=1;i++){
   const x=i*8,y=-10+Math.abs(i);
   ellipse(g,x,-5,5.5,1.3,'#66383657');
   disc(g,x,y,5.4,5.3,['#8cc79d','#ffcf9c','#efa0b6'][i+1],'#713d54',.95);
   ellipse(g,x-1.5,y-2,1.65,1.15,'#fffce8ab');
 }
 disc(g,-5,-.4,3.1,1.9,'#ffe1cd','#884a50',.75);
}
function paintRoutine(slot,h,age){
 const id=slot.id,q=age%5.9,w=Math.sin(q*4.5),u=personalBeat(q,.35,5.85,.48);
 if(id==='gemini'&&drawOriginalCat(slot,h,age))return;
 if(id==='gpt'){
   return dragonFrontAction(slot,h,heldFrame(q,dragonMotion.idle)>=6,()=>{
     // Gather the sparks just above the joined palms in idle cel 0.
     g.translate(87,124);g.scale(176/124,176/124);g.globalAlpha*=u;
     for(let i=0;i<5;i++){
       const p=(q*.38+i/5)%1;
       glint((i%2?-1:1)*(38+5*Math.sin(i))*Math.sin((1-p)*2.08),-62*(1-p),6*Math.sin(Math.PI*p),'#ffeca2');
     }
     disc(g,0,0,8+w,8+w,'#fff8db91');glint(0,0,7,'#fff7cc');
   });
 }
 const key=outfitKey(slot),p=cups[key],raised=id==='glm'||id==='minimax';
 frontBody(slot,h,p,0,()=>{
   if(id==='claude')return routineBook(slot,q,u);
   if(!raised)g.globalAlpha*=u;
   if(id==='glm')routineNotebook(q,u);
   else if(id==='qwen')routineFan(slot,q);
   else if(id==='doubao')routineTray(q);
   else if(id==='minimax')routineClapper(q,u);
   else if(id==='kimi'){
     for(let i=0;i<4;i++){const p=(q*.51+i/4)%1;scoreNote(i%2?164:35,96-p*54,1.26*Math.sin(p*Math.PI),'#ffe5ff')}
   }else if(id==='grok'){
     // Keep the lower point above the palm while the spark pulses.
     g.translate(66,137+1.4*w);g.rotate(.16*w);g.scale(1+.18*w,1+.18*w);g.translate(6,-13);
     const glow=g.createRadialGradient(0,9,1,0,9,20);
     glow.addColorStop(0,'#ffbe4788');glow.addColorStop(1,'#ffb44200');
     ellipse(g,0,9,20,20,glow);
     g.beginPath();for(const [x,y] of [[-2,-11],[6,-11],[0,-2],[6,-2],[-6,13],[-2,2],[-8,2]])g.lineTo(x,y);
     g.closePath();g.fillStyle='#ffe886';g.fill();g.strokeStyle='#854127';g.stroke();
   }else if(id==='dsh'){
     rect(g,78,113,30,24,2,'#263348','#d5bcb7');
     for(let i=0;i<3;i++)line(g,83,118+5*i,83+Math.min(19,((q*22+55-i*15)%55)),118+5*i,i===1?'#ffdc91':'#91dfd3',1.5);
     glint(110,108,4+2*w,'#98e6f2');
   }
 },raised);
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
