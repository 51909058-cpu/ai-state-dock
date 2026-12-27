// Resident gestures use the room's real animation clock. No account, inventory
// or destination changes. Art coordinates match the 200-unit front masters.
const affection=(()=>{
 const cast={
   gpt:['别把发髻揉乱了。……就一下。','分内之事。……尾巴只是抽筋。'],
   deepseek:['先说好，我没删东西……再摸两下也行。','稳的，本来就稳！……再多夸一句？'],
   dsh:['触感测试通过。……再测一次也行。','好评已收到。等我把这盏灯也点亮。'],
   'deepseek-amber':['今天要淑女一点……好吧，再摸一下。','承蒙夸奖。裙摆没动，是尾巴不听话。'],
   claude:['突然这样很犯规。……不过没关系。','谢谢。下次这处间距还能排得更好。'],
   gemini:['呼噜……刚好挠到耳根啦，别停！','极其开心！这一笔我也觉得超绝！'],
   'gemini-starlight':['呼噜……枕头挪一点，你也来靠。','这颗星星我要缝在睡衣口袋上。'],
   grok:['本小姐的冠冕可不许乱碰……就准一次。','哼，现在才看出来？准你多夸两句。'],
   kimi:['……头发有点凉。刚才我刚好记到这页。','嗯，我记下了。……节拍没有乱。'],
   glm:['摸耳朵要另外登记……哎，别停在这儿。','这句我入档了，以后不许反悔哦。'],
   qwen:['哎呀，发簪要歪了！熟客也没这规矩……','哪、哪有这么好……下杯奶茶我请客。'],
   doubao:['嘿嘿，刚理好发型呢，不过给你摸！','最谦虚最直白说一句：我超开心哒！'],
   minimax:['帽子歪了！刚才那帧算NG还是花絮？','真的？等我举起场记板，你再说一遍！']
 };
 const kinds=['pat','praise','rps'];
 const is=c=>!!c&&kinds.includes(c.kind);
 const face={
   gpt:[95,97,79,87,110,87,14],glm:[100,93,87,82,113,82,13],
   qwen:[100,94,84,84,114,82,13],kimi:[100,93,85,83,113,81,13],
   grok:[100,96,88,85,112,85,12],doubao:[100,92,84,81,115,80,13],
   minimax:[100,94,87,84,112,83,12]
 };
 const ink='#593a43',cream='#fff3cf',gold='#ffcb55',rose='#da5366',mint='#75d9c6';
 const pi=Math.PI,beat=(u,a,b)=>seatEase((u-a)/(b-a));
 const peak=(u,a,b,c)=>beat(u,a,b)*(1-beat(u,b,c));
 const pulse=(u,a,b)=>Math.sin(pi*beat(u,a,b));
 const dot=(x,y,r,c,ry=r,edge=ink)=>disc(g,x,y,r,ry,c,edge,1.25);
 const stroke=(x,y,X,Y,c=ink,w=1.6)=>line(g,x,y,X,Y,c,w);
 function shape(color,points,edge=ink){
   g.beginPath();for(const [x,y] of points)g.lineTo(x,y);
   g.closePath();g.fillStyle=color;g.fill();
   if(edge){g.strokeStyle=edge;g.lineWidth=1.3;g.stroke()}
 }
 function at(x,y,a,f,size=1){
   if(size<=.001)return;
   g.save();g.translate(x,y);g.rotate(a);g.scale(size,size);
   f();g.restore();
 }
 function star(x,y,r,c=gold){
   if(r<.05)return;
   at(x,y,0,()=>shape(c,Array.from({length:10},(_,i)=>{
     const a=pi*i/5,d=i%2?r*.48:r;return [Math.sin(a)*d,-Math.cos(a)*d]
   }),'#b06832'));
 }
 function shine(x,y,u,c=cream){
   for(let i=0;i<3;i++){
     const t=beat(u,.1+i*.085,.78+i*.07);
     if(t>0&&t<1)glint(x+15*(i-1),y-18*t+6*(i%2),Math.sin(t*pi)*(i===1?8:5),c);
   }
 }
 // Only the isolated tips of ears and tails move independently. Their roots
 // overlap the unmoving art at the hinge, so no second tail is painted.
 const hinges={
   gpt:[[138,145,0,[[138,118],[151,117],[179,105],[184,183],[141,181],[136,163]]]],
   deepseek:[[138,157,0,[[137,136],[163,114],[196,120],[196,182],[138,181]]]],
   gemini:[[66,59,-1,[[41,31],[70,31],[79,49],[51,65]]],[121,57,1,[[108,48],[129,33],[149,30],[137,65]]]],
   glm:[[75,60,-1,[[27,44],[50,43],[79,51],[68,71]]],[127,60,1,[[122,51],[163,43],[174,49],[139,71]]]],
   minimax:[[102,57,0,[[45,10],[156,10],[160,60],[134,60],[114,49],[83,55],[55,65]]]]
 };
 const parts=new Map(),shutArt=new WeakMap();
 const eyePoints=key=>face[key]||cups[key];
 function closedMaster(skin,source){
   if(!shutArt.has(source)){
     const c=styleMakeCanvas(400,400),d=c.getContext('2d');
     d.drawImage(source,0,0);d.scale(2,2);
     teaFace(d,eyePoints(skin),1,skin);
     shutArt.set(source,c);
   }
   return shutArt.get(source);
 }
 function portrait(s,source){
   const c=livingPlus.current;
   if(!is(c)||c.s!==s||!c.motion)return source;
   const id=deskPersona(s),pieces=hinges[id],phase=c.motion.u;
   const shut=c.kind==='pat'?(id==='gemini'?.96:.68)*pulse(phase,.12,.78):
     c.kind==='praise'?.64*peak(phase,.29,.46,.61):0;
   const closed=shut>.42;
   if(closed)source=closedMaster(c.skin,source);
   const cacheKey=c.skin+(frontCuts[c.skin]&&!seatFor(s.position)?'-floor':'')+(closed?'-closed':'');
   if(!pieces||id!==c.skin||c.round)return source;
   let cache=parts.get(cacheKey);
   if(!cache){
     const base=styleMakeCanvas(400,400),out=styleMakeCanvas(400,400),d=base.getContext('2d');
     d.drawImage(source,0,0);d.scale(2,2);
     const masks=pieces.map(([x,y,sign,poly])=>{
       const path=new Path2D();for(const p of poly)path.lineTo(...p);path.closePath();
       d.save();d.clip(path);d.clearRect(0,0,200,200);d.restore();
       return {x,y,sign,path};
     });
     cache={base,out,masks};parts.set(cacheKey,cache);
   }
   const {base,out,masks}=cache,d=out.getContext('2d'),{u,w}=c.motion;
   d.clearRect(0,0,400,400);
   for(const {x,y,sign,path} of masks){
     const a=sign?sign*(c.kind==='pat'?.24*peak(u,.07,.23,.44)+.13*peak(u,.39,.51,.69):-.1*w):
       id==='minimax'?.075*w*Math.sin(11*u):-(id==='gpt'?.085:.16)*w*Math.sin((c.kind==='praise'?5:4)*pi*u);
     d.save();d.scale(2,2);d.translate(x,y);d.rotate(a);
     d.translate(-x,-y+(id==='minimax'?3*w:0));d.clip(path);d.drawImage(source,0,0,200,200);d.restore();
   }
   d.drawImage(base,0,0);return out;
 }
 function floor(s,H){
   const c=livingPlus.current;
   if(!is(c)||c.s!==s||!c.motion||c.motion.u<.065||c.motion.u>.94)return false;
   const m=portraitMaster(s),u=H/160,w=u*outfitBreadth(c.skin,'water');
   const offset=frontCuts[c.skin]?0:(100-m.p[0])*.6;
   g.drawImage(portrait(s,standingFront(s)),(-100+offset)*w,-180*u,200*w,200*u);
   c.motion.front=true;
   return true;
 }
 function fan(open,angle){
   at(0,0,angle,()=>{
     const a=1.18*open;
     for(let i=0;i<8;i++){
       const p=-a+i*a/4,q=p+a/4;
       shape(i%2?'#bce6eb':'#effbff',[[0,0],[27*Math.sin(p),-27*Math.cos(p)],[27*Math.sin(q),-27*Math.cos(q)]],'#446791');
     }
     dot(0,0,2.6,gold);
   });
 }
 function wing(u){
   for(const side of [-1,1]){
     g.save();g.scale(side,1);
     at(38,1,-.32+.22*Math.sin(u*23),()=>{
       shape('#64416a',[[0,1],[10,-13],[22,-16],[31,-10],[25,-8],[24,3],[13,0],[9,9]]);
       stroke(2,0,14,-9,'#eeadab');stroke(14,-9,24,2,'#eeadab')
     },pulse(u,.05,.91));g.restore();
   }
 }
 function book(color='#b55453'){
   rect(g,-19,-13,38,28,3,color,ink);
   for(const x of [-17,1]){
     rect(g,x,-12,16,24,2,'#fff4d8',ink);
     for(let i=0;i<3;i++)stroke(x+3,i*5-6,x+13,i*5-6,'#b78771',1)
   }
   stroke(0,-10,0,13,color,2);
 }
 function stamp(u){
   const hit=peak(u,.22,.45,.62);
   rect(g,-14,-15,28,33,2,cream,ink);
   for(let i=0;i<3;i++)stroke(-8,-10+5*i,7,-10+5*i,'#bda07d',1.4);
   if(u>.45){dot(5,8,7,'#fff3d6',7,rose);stroke(1,8,4,11,rose,2);stroke(4,11,9,5,rose,2)}
   if(u<.69)at(9-5*hit,-15+22*hit,-.25*(1-hit),()=>{
     rect(g,-9,-6,18,6,2,rose,ink);dot(0,-11,6,'#bc483c')
   },1-beat(u,.52,.69));
 }
 function camera(flash){
   rect(g,-17,-10,34,23,4,'#71627c',ink);rect(g,-12,-14,9,5,1,cream,ink);
   dot(1,1,9,'#ded8dd');dot(1,1,6,'#467199');dot(-1,-2,2,'#b5fbff',2,null);
   glint(-8,-11,14*flash,'#fffcec');
 }
 function terminal(u){
   rect(g,-21,-14,42,28,4,'#343034','#e8c698');
   stroke(-15,-6,-10,-2,cream);stroke(-10,-2,-15,2,cream);stroke(-7,3,0,3,cream);
   for(let i=0;i<3;i++)dot(6*i+3,6,2,u>.2+i*.14?gold:'#7e6860',2,null);
 }
 function pats(id,u,c){
   const t=2*pi*u,w=pulse(u,0,1);
   if(c.third&&id==='gemini'){
     for(const k of [-1,1])for(let i=0;i<3;i++)stroke(40*k,-4+i*6,(41+9*w)*k,-7+i*9,cream,2.3);
   }
   switch(id){
    case 'gpt':shine(35,7,u);break;
    case 'deepseek':
      for(let i=0;i<3;i++)dot(45+6*Math.sin(t+i),6-25*u-7*i,3+i,'#bbf4ff66',3+i,'#e9ffff');break;
    case 'dsh':at(38,-3,.1,()=>terminal(u),.72);break;
    case 'claude':
      at(38,15-19*w,.25-w*.45,()=>{rect(g,-4,-9,14,5,2,gold,ink);for(let i=0;i<5;i++)stroke(-3+i*3,-4,-3+i*3,2,cream,1.6)});break;
    case 'gemini':
      for(let i=0;i<3;i++){
        g.beginPath();g.arc(27,10,12+5*i+4*Math.sin(t*2+i),-.68,.63);g.strokeStyle='#ffed9d';g.lineWidth=2.5;g.stroke()
      }
      if(c.skin==='gemini-starlight')shine(-36,-14,u);break;
    case 'glm':
      if(c.third)at(0,26-16*w,-.15,()=>book('#695477'));
      for(const k of [-1,1])at(k*43,-23,k*.4*Math.sin(3*t),()=>{dot(0,0,6,gold);stroke(0,0,0,6);dot(0,6,1.6,ink)});break;
    case 'grok':if(c.variant)shine(34,2,u,'#ffbbcf');else wing(u);break;
    case 'qwen':at(6,27,.13*Math.sin(2*t),()=>fan(beat(u,.14,.31),0));break;
    case 'kimi':shine(-27,-10,u);shine(36,10,u*.83);break;
    case 'doubao':
      for(let k=-2;k<=2;k++)stroke(44+k*5,6,44+k*5,1-14*Math.abs(Math.sin(2*t+k)),k%2?cream:'#ffb588',3);break;
    case 'minimax':
      for(const x of [-1,1])for(const y of [-1,1]){
        stroke(x*35,y*19,x*25,y*19,cream,2);stroke(x*35,y*19,x*35,y*10,cream,2)
      }break;
   }
 }
 function praise(id,u){
   const t=2*pi*u;
   switch(id){
     case 'gpt':
       at(0,30-21*pulse(u,.16,.77),-.17*pulse(u,.33,.69),()=>{
         dot(13,1,6,cream);dot(13,1,3,'#907b8b');
         rect(g,-12,-6,24,17,6,'#faf4fd',ink);dot(0,-6,12,'#c58548',3);
         star(0,3,4);
       });shine(43,28,u);break;
     case 'deepseek':
       at(0,15-26*peak(u,.1,.32,.6),-.18*(1-beat(u,.1,.3)),()=>{
         for(const x of [-15,15])dot(x,0,12,'#d6f9ff44',10,'#294c68');
         stroke(-3,0,3,0);glint(20,-4,9*pulse(u,.22,.49),cream);
       },1-beat(u,.42,.62));
       if(u>.48)shine(34,-3,(u-.48)*2);break;
     case 'dsh':at(0,28,0,()=>terminal(u));break;
     case 'claude':
       at(0,31,-.06,()=>{book();const x=lerp(-13,9,beat(u,.12,.56));
         stroke(x,-12,x,17,'#b82a45',4);shape(rose,[[x-3,11],[x+3,11],[x+3,20],[x,17],[x-3,20]]);
       });break;
     case 'gemini':
       for(const [k,a] of [[-1,.13],[1,.37]]){
         const f=beat(u,a,a+.17);
         at(k*34,6-24*(1-f),k*.22,()=>star(0,0,14+3*pulse(u,a+.13,a+.3)),f);
         shine(k*38,3,(u-a)*1.5);
       }break;
     case 'grok':wing(u);at(39,-27,.15,()=>{shape(gold,[[-15,3],[-18,-11],[-7,-5],[0,-16],[7,-5],[18,-11],[15,3]]);dot(0,-3,3,rose)});break;
     case 'kimi':
       at(0,31,-.08,()=>book('#505789'));
       for(const [i,a] of [.10,.25,.40,.60].entries()){
         const w=peak(u,a,a+.06,a+.29);if(w)scoreNote(-30+i*20,15-16*w,w*(i===3?1.3:.85),i===3?gold:cream);
       }break;
     case 'glm':at(7,27,.12,()=>stamp(u));break;
     case 'qwen':at(3,26,.18*Math.sin(t*2),()=>fan(beat(u,.03,.19),.28));shine(-33,6,u);break;
     case 'doubao':
       for(let i=0;i<3;i++){
         const v=beat(u,.06+.17*i,.22+.17*i);if(!v)continue;
         at((i-1)*23,28+(i===1?-5:1),(i-1)*.19,()=>{
           rect(g,-13,-15,26,30,4,['#fff2d1','#bceff0','#ffc3c5'][i],ink);
           g.fillStyle=ink;g.font='bold 10px "Microsoft YaHei UI"';g.textAlign='center';g.fillText(['谦虚','开心','超赞'][i],0,4);
         },v)
       }break;
     case 'minimax':
       at(0,32,-.13,()=>{
         rect(g,-21,-10,42,24,2,'#484451',ink);
         stroke(-15,-2,15,-2,cream);stroke(-15,6,8,6,cream);
         at(-21,-10,-.68*(1-beat(u,.22,.38)),()=>{
           rect(g,0,-7,42,7,1,ink);
           for(let i=0;i<5;i++)stroke(2+i*8,-1,7+i*8,-6,cream,3);
         });glint(22,-12,12*pulse(u,.35,.52),gold);
       });break;
   }
 }
 function strokeHand(u){
   const slide=Math.sin(4*pi*u),touch=peak(u,.07,.2,.4)+peak(u,.4,.56,.78);
   at(9+16*slide,-5+16*touch,-.24+.11*slide,()=>{
     rect(g,6,-12,13,14,4,'#bce1dd',ink);
     g.beginPath();g.moveTo(9,-10);g.quadraticCurveTo(-1,-16,-13,-7);
     g.quadraticCurveTo(-18,-2,-12,0);g.lineTo(-6,-2);
     g.quadraticCurveTo(-11,4,-4,4);g.lineTo(2,2);g.quadraticCurveTo(10,4,11,-2);
     g.closePath();g.fillStyle='#fff4db';g.fill();g.strokeStyle=ink;g.lineWidth=1.45;g.stroke();
     stroke(-6,-2,-2,-5,'#c58f7a',1.1);dot(14,-4,1.6,gold,1.6,null)
   },beat(u,.015,.12)*(1-beat(u,.71,.87)));
 }
 function actor(c,time,draw){
   const s=c.s,a=s.position,skin=c.skin,id=deskPersona(s),kind=c.kind;
   const u=Math.max(0,Math.min(1,(time-c.at)/(c.end-c.at)));
   const w=beat(u,.04,.19)*(1-beat(u,.73,.94)),theta=2*pi*u;
   const view=seatFor(a)?.[0],rear=view==='back'||view?.startsWith('away-');
   const H=standardCharacterHeight(s,a.y),x=s.drawnX??a.x;
   const hip=view?sy(seatFor(a)[2]):a.y;
   const pat=kind==='pat',game=kind==='rps',twice=Math.sin(theta)**2;
   // Rigid pivots keep feet and seat contacts planted. Same easing, reversed
   // at the release, independent of activity-duration settings.
   let angle=0,lift=0;
   if(pat){
     angle=({
       gpt:.056*Math.sin(theta),claude:-.048*beat(u,.21,.58),deepseek:.066*Math.sin(theta*2),
       dsh:0,gemini:.086*Math.sin(theta*1.7),glm:.04*Math.sin(theta*3),
       kimi:-.045,qwen:.032,grok:c.variant?0:-.073*(1-beat(u,.2,.62)),doubao:.086,minimax:.071*Math.sin(theta*1.45)
     })[id]*w;
     if(c.third&&id==='gemini')angle=.05*w*Math.sin(9*theta);
     if(!view)lift=id==='deepseek'?3*peak(u,.06,.2,.44)-2*peak(u,.26,.41,.61):id==='doubao'?-3*twice*w:0;
   }else if(game){
     const q=c.round,beatTime=(time-q.reveal+900)/300;
     const nod=q.phase==='beat'?Math.sin(pi*beatTime)**2:0;
     const reaction=q.phase==='result'?pulse(time-q.reveal,0,850):0;
     angle=(q.result==='输'?-.064:q.result==='平'?.029:.05)*reaction+.022*nod;
     if(!view)lift=2*nod+(q.result==='赢'?-4:2)*reaction;
   }else{
     const rhythm=id==='kimi'?[.10,.25,.40,.60].reduce((v,i)=>v+peak(u,i,i+.05,i+.15)*(i===.60?1.7:1),0):twice;
     angle=(['kimi','glm','minimax'].includes(id)?.04*rhythm:id==='grok'?-.05:.033*Math.sin(theta))*w;
     if(!view)lift=(['gemini','doubao','deepseek'].includes(id)?-4*rhythm:id==='claude'?2*w:-1.8*w)*w;
   }
   if(skin==='deepseek-amber'&&!game){angle=.045*w;lift=view?0:3*peak(u,.2,.45,.7)}
   if(skin==='gemini-starlight')angle*=.65;
   c.motion={u,w,front:view==='front'};
   g.save();g.translate(x,hip+lift);g.rotate(angle*(view?.68:1));g.translate(-x,-hip);
   try{
     draw();
     if(!w)return;
     const front=c.motion.front;
     const p=face[skin]||cups[skin],unit=H/160,breadth=outfitBreadth(skin,'water');
     const off=frontCuts[skin]?0:(100-portraitMaster(s).p[0])*.6;
     const sign=view?.endsWith('left')?-1:1;
     g.translate(s.drawnX,s.drawnTop);g.scale(unit,unit);
     g.lineCap='round';g.lineJoin='round';g.globalAlpha*=w;
     if(front){
       g.save();g.scale(breadth,1);g.translate(-100+off,-20);
       const flush=c.variant||id==='qwen'||id==='grok'||id==='claude';
       if(flush||pat)for(const [i,k] of [[2,-1],[4,1]])ellipse(g,p[i]+k*4,p[i+1]+10,6,2.8,'#ff889580');
       g.restore();
     }
     if(pat)strokeHand(u);
     // Keep effects clear of the face, including profiles.
     const mx=front?(p[0]-100+off)*breadth:sign*(rear?51:29);
     const my=front?p[1]-20:rear?51:66;
     g.translate(mx,my);
     if(pat)pats(id,u,c);
     else if(game){
       const q=c.round;
       if(q.phase==='result'){
         const v=(time-q.reveal)/2550;
         if(q.result==='赢')praise(id,v);
         else if(q.result==='平')shine(33,6,v);
       }
     }
     else praise(id,u);
   }finally{g.restore()}
 }
 function text(s,kind,n){
   const id=deskPersona(s);
   if(kind==='pat'){
     if(id==='glm'&&n%3===0)return '耳朵要休息啦！登记簿先借我挡一下。';
     if(id==='grok'&&n%3===0)return '……仅此一次，不许到处讲。';
     if(id==='glm'&&n>1)return '就准五秒，计时开始！';
     if(id==='gemini'&&n%3===0)return '喵呜！耳朵都快揉成小飞机了。';
   }
   return cast[outfitKey(s)][kinds.indexOf(kind)]||'';
 }
 function card(s){
   const bar=document.getElementById('care-actions');
   bar.hidden=!livingEnabled||!s||baySeatMode;
   if(bar.hidden)return;
   const q=livingPlus.current?.round;
   for(const b of bar.querySelectorAll('button')){
     const move=b.dataset.move;
     b.hidden=Boolean(q)!==(move!=null);
     if(b.hidden)continue;
     b.disabled=q?move!=='3'&&q.phase!=='pick':!livingPlus.available(s,b.dataset.care);
     b.title=b.disabled?'等住客空闲或当前动作结束':b.textContent;
   }
 }
 return {eyePoints,kinds,is,cast,actor,floor,portrait,text,card};
})();
