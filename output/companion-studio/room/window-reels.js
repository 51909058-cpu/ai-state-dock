// Eight seconds of original animation per window. The scenery never moves.
// All creatures and vehicles are redrawn at 24 fps in the survey plane.
// Frame 192 is exactly frame zero. A traveller wraps only beyond the glass.
const reelFPS=24,reelFrames=192;
const vistaReels=(()=>{
 const tau=2*Math.PI, wave=u=>Math.sin(tau*u),cycle=p=>p-Math.floor(p);
 const wash=(u,scale=7)=>Math.min(1,scale*u,scale*(1-u));
 const edge=(x,y,a,b,c,w=1)=>line(g,x,y,a,b,c,w);
 const oval=(x,y,a,b,c)=>ellipse(g,x,y,a,b,c);
 const marks=new Map();
 function mark(path,ink,outline,width=.6){
   if(typeof path==='string'){
     if(!marks.has(path))marks.set(path,new Path2D(path));
     path=marks.get(path);
   }
   if(ink){g.fillStyle=ink;g.fill(path)}
   if(outline){g.lineWidth=width;g.strokeStyle=outline;g.stroke(path)}
 }
 function place(x,y,scale,angle,alpha,fn){
   g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);
   g.globalAlpha*=Math.max(0,Math.min(1,alpha));fn();g.restore();
 }
 // Exclude bars individually. A single even-odd mask would re-open holes
 // at the intersections of two window bars.
 const mullions={
   attic:[[335,69,488,69,3],[332,97,489,97,3],[332,131,490,131,3],
     [332,164,491,164,3],[333,200,492,200,3],[349,232,465,232,3],
     ...[359,376,393,412,431,449,469].map(x=>[x,46,x,257,[376,412,449].includes(x)?6:2])],
   gemini:[[269,149,364,24,8],[435,24,540,170,8],[214,145,330,3,5],
     [282,0,331,70,6],[182,114,285,126,4],[501,131,570,128,4],[359,126,359,151,10]],
   kimi:[[306,73,330,27,6],[377,142,394,91,5],[394,91,418,23,5],
     [418,23,430,0,5],[355,83,394,11,3],[327,161,340,104,5],[340,104,352,80,4],
     [466,0,458,92,4],[457,142,457,209,4],[501,0,523,56,5],[523,56,537,124,5],
     [537,124,543,200,5],[558,9,590,84,5],[311,68,359,86,4],[359,86,432,98,4],
     [497,93,553,84,4],[553,84,611,66,4],[304,139,380,151,4],[444,153,532,148,4],
     [532,148,590,138,4],[419,19,453,26,3],[453,26,520,22,3]],
   duo:[[241,111,561,111,4],[242,181,560,181,4],
     ...[278,366,400,436,525].map(x=>[x,34,x,235,4])],
   doubao:[[280,68,280,110,4],[303,68,303,110,7],[330,68,330,110,4],[258,88,350,88,4],
     [698,106,748,106,5],[710,77,710,167,4],[724,77,724,151,5],[699,132,748,132,3]],
   glm:[[89,44,89,168,5],[117,40,117,162,5],[48,118,146,124,5]],
   qwen:[[559,50,559,78,16],[686,20,686,60,18],[353,66,446,66,47]],
   minimax:[[22,0,22,58,4],[40,0,40,65,5],[0,33,65,50,3],[52,0,52,68,2]]
 };
 const cuts=new Map();
 function bars(name){
   if(!cuts.has(name))cuts.set(name,(mullions[name]||[]).map(([x,y,u,v,w])=>{
     const len=Math.hypot(x-u,y-v),dx=(y-v)*w/(2*len),dy=(u-x)*w/(2*len);
     const p=new Path2D();p.rect(0,0,800,480);
     p.moveTo(x-dx,y-dy);p.lineTo(x+dx,y+dy);p.lineTo(u+dx,v+dy);p.lineTo(u-dx,v-dy);p.closePath();
     return p;
   }));
   for(const p of cuts.get(name))g.clip(p,'evenodd');
 }
 function bird(phase,long=false){
   // Elbows and wingtips have different phases. The tips trail the wingbeat.
   const wing=(side,fill)=>{
     const q=phase+side*.044,elbow=wave(q)*6-3,tip=wave(q-.125)*10-4;
     const feather=new Path2D();
     feather.moveTo(1,0);feather.quadraticCurveTo(1+side*5,elbow,-6+side*5,elbow);
     feather.lineTo(-14+side*5,tip);feather.quadraticCurveTo(-12+side*4,tip+4,-7+side*4,elbow+3);
     feather.lineTo(-3,2);feather.closePath();mark(feather,fill,'#524c6f99',.6);
   };
   wing(1,'#b6cadc');
   if(long){edge(-5,0,-19,1,'#464056',1);edge(-4,1,-16,3,'#675366',.8)}
   mark('M-11 0Q-4 -3 3 -1L9 -3L10 -1Q1 4 -6 2Z','#fffefa','#77627c',.65);
   wing(-1,'#fffdf4');oval(9,-2,2,1.6,'#fffefa');oval(10,-2.6,1,.7,long?'#ac2919':'#48425e');
   edge(10,-1.8,long?17:14,-1.8,'#a96935',1);
 }
 function courtyard(u){
   for(let i=0;i<4;i++){
     const p=cycle(u+i*.25);windowGlow(126+292*p,186+11*i,48,5,'#fffef7',.62*wave(p*.5));
   }
   for(let i=0;i<3;i++){
     const p=cycle(u+.13-i*.094);
     place(105+345*p,203-40*wave(p*.44)+i*12+3*wave(p*2),[1,.69,.50][i],-.24+.21*p,wash(p),()=>bird(p*9+i/5,true));
   }
   for(const [x,y] of [[377,184],[186,214]])for(let i=0;i<14;i++){
     const p=cycle(u*4+i*.671);
     edge(x-i%4-p*6,y+36*p,x-i%4-p*6-1,y+36*p+4,'#faffffac',.76);
   }
 }
 function bay(u){
   g.save();g.globalCompositeOperation='screen';
   for(let i=0;i<4;i++)place(418+i*68+wave(u+i*.23)*22,85,1,.53,.3+.17*wave(u+i*.25),()=>windowGlow(0,0,14,135,'#a1f7ff',.51));
   g.restore();
   for(let i=0;i<32;i++){
     const p=cycle(u*(1+i%2)+i*.1581),x=332+(i*87.3)%360+wave(p*1.4+i*.71)*4;
     place(x,212-p*198,.65+i%5*.44,0,.78*wave(p*.5),()=>{
       mark('M-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0','#bff7ff18','#c5fbff',.38);oval(-.3,-.45,.4,.24,'#f0ffff');
     });
   }
   for(let i=0;i<10;i++){
     const p=cycle(u+.27-i*.037),z=wave(u*18+i*.2);
     const y=144+wave(p*1.3+i*.03)*15+((i*37)%45)-24+wave(u*3+i*.17)*3;
     place(726-p*442,y,.74+i%3*.24,-.18*wave(p*2+.21),wash(p),()=>{
       const tail=new Path2D();tail.moveTo(5,0);tail.lineTo(12+z*2,-4+z);tail.lineTo(11+z*2,0);tail.lineTo(12+z*2,4+z);tail.closePath();
       mark(tail,'#ffc248','#24798b');
       mark('M-10 0Q-5 -7 6 -1L7 1Q-5 6 -10 0Z',i%3?'#f8c53e':'#84ebf4','#1e5572',.75);
       edge(-6,-1,2,-2,'#fff3a5',1);oval(-6,0,.92,.92,'#173859');
       mark('M-3 0L3 3L0 0Z','#ec7629');
     });
   }
 }
 function attic(u){
   for(let i=0;i<13;i++){
     const p=cycle(u*(i%3?1:2)+i*.437);
     const x=349+(i*73%104)+wave(p*1.58+i*.27)*15+15*p;
     place(x,47+202*p,.5+i%5*.17,p*8+i,wash(p),()=>{
       g.scale(.32+.68*Math.abs(wave(p*2.5+i*.42)),1);
       mark('M0 5L-4 6L-3 3L-8 -1L-5 -2L-6 -5L-2 -3L0 -9L2 -3L6 -5L5 -1L8 -1L3 3L4 6Z',
         ['#bb3917','#e77f25','#ffb236','#e04e1a'][i%4],'#9c360b',.45);
       edge(0,-5,0,9,'#872508',.7);edge(-3,-1,0,2,'#fff4a6',.55);edge(3,-2,0,2,'#fff4a6',.5);
     });
   }
 }
 function gemini(u){
   const pos=p=>[145+460*p,90+wave(p*1.46)*27+wave(p*3.2)*5];
   for(let i=0;i<3;i++){
     const p=cycle(u+.18-i*.36),inks=['#e688ba','#6dcbdf','#cb95ef'];
     for(let j=0;j<15;j++){
       const v=p-j*.009;if(v<0)break;
       const [x,y]=pos(v);windowGlow(x,y+wave(j*.25+u)*2,4-j*.15,2.4,inks[i],.78*(1-j/15));
       if(j%4===0)oval(x,y,1,.95,'#fffadb');
     }
     const [x,y]=pos(p);
     place(x,y,i===0?1:.73,wave(p*1.5+.25)*.38,wash(p),()=>{
       const h=wave(p*11)*9;
       mark('M-15 1L-4 -3L12 0L-3 5Z',inks[i],'#7c548f');
       mark('M4 -1L12 -8L15 -6L12 -6L6 2Z','#fff8ed','#765988');
       const fold=new Path2D();fold.moveTo(0,3);fold.lineTo(-9,h-6);fold.lineTo(3,h-2);fold.closePath();
       mark(fold,'#fff4ec','#8166b4');edge(-9,h-6,1,0,inks[i],1);
     });
   }
 }
 function grok(u){
   for(let i=0;i<4;i++){
     const p=cycle(u+.28-i*.213);
     place(102+p*154,107+wave(p*1.5+i*.3)*15+wave(p*4)*2,i===0?.98:.63,wave(p*2)*.34,wash(p),()=>{
       const h=wave(p*25+i*.27)*6;
       for(const side of [-1,1]){
         g.save();g.scale(side,1);
         const wing=new Path2D();wing.moveTo(.4,-1);wing.quadraticCurveTo(4,h-4,12,h-5);
         wing.quadraticCurveTo(9,h-1,10,h+1);wing.quadraticCurveTo(6,h-1,5,h+3);
         wing.quadraticCurveTo(2,1,0,4);wing.closePath();mark(wing,'#341932','#21142f');
         edge(2,0,8,h-3,'#813459',.5);g.restore();
       }
       mark('M-2 -4L0 -2L2 -4L1.5 1L0 5L-2 1Z','#25122d');
     });
   }
 }
 const surf=(x,y,u,ink)=>{
   for(let i=0;i<24;i++){
     const p=cycle(i*.618+u*(2+i%2)),xx=x+(i*17%35)-17+3*wave(p),yy=y+i*7%21;
     g.save();g.globalAlpha*=.7*wave(p*.5);edge(xx,yy,xx+3+i%7,yy,ink,.86);g.restore();
   }
 };
 function minimax(u){
   // The two high transoms are real glass. The set below is a separate
   // moving sunset projection, so it never receives rain or night stars.
   for(let i=0;i<3;i++){
     const p=cycle(u*2+i*.13);
     place(-16+260*p,23+42*p+wave(p)*5+i*5,.53,.15,1,()=>bird(p*7+i*.3));
   }
 }
 function filmSet(u){
   const view=new Path2D('M550 135L566 114Q600 97 627 113L605 127L585 139L618 135L598 142L620 143L616 151L642 136L657 139L657 203L629 205L626 224L581 224L552 193L553 177L541 162L572 165Z');
   g.save();g.clip(view);
   surf(606,201,u,'#ffebac');
   const p=cycle(u+.14);
   place(558+p*103,212+wave(u*4)*.6,.86,.045*wave(u*3),wash(p),()=>{
     edge(-13,4,-28,4,'#fffce8',1);edge(-8,5,-16,6,'#fefbe6',.9);
     mark('M-11 0L12 -2L8 3L-8 3Z','#773754','#622838');
     edge(1,0,1,-19,'#885235',1);
     mark('M-1 -2L-1 -18L-10 -2Z','#ffefd0','#a4634a');mark('M3 -3L3 -15L9 -4Z','#f6bc82','#ab6a46');
     mark('M1 -18L-6 -19L1 -21Z','#c43740');
   });
   for(let i=0;i<3;i++){
     const p=cycle(u+.33-i*.105);
     place(527+p*158,162+wave(p+i*.071)*10+i*4,.52+i*.095,-.12,1,()=>bird(p*9+i*.32));
   }
   g.restore();
 }
 function glm(u){
   // The bakery door looks onto the lane. Wheel spokes, pedals, knees
   // and the scarf advance at the same cadence as the bicycle.
   const p=cycle(u+.08),x=131+p*144;
   place(x,208+wave(p)*2,.87,0,wash(p),()=>{
     oval(0,15,28,2,'#59576842');
     const a=144*p/9;
     for(const xx of [-15,15]){
       place(xx,6,1,a,1,()=>{
         for(let j=0;j<4;j++){edge(-8,0,8,0,'#797886',.55);g.rotate(Math.PI/4)}
         mark('M-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0',null,'#4f4058',1.55);
       });
     }
     mark('M-15 6L-6 -6L-1 6L10 -7L-6 -6M-15 6H-1M15 6L9 -10L5 -11M-10 -8H-4',null,'#693841',1.65);
     rect(g,10,-10,9,6,1,'#c4874a','#6b4b3f',.65);
     for(let i=0;i<3;i++)oval(11+i*3,-10.5,1.65,2,['#db4046','#f7c86d','#f37978'][i]);
     for(const sign of [-1,1]){
       const dx=sign*4*Math.cos(a*.51),dy=sign*4*Math.sin(a*.51);
       edge(-5,-8,2+dx*.66,-4+dy,'#41354e',3.2);edge(2+dx*.66,-4+dy,-1+dx,6+dy,'#40394e',2.55);
     }
     mark('M-11 -8L-8 -18Q-3 -23 0 -17L-2 -8Z','#527789','#394462');
     edge(-4,-17,5,-11,'#415479',2.8);
     edge(-5,-19,-17,-20+wave(p*6)*2,'#b74636',2);
     oval(-3,-23,4.4,5,'#ecc495');oval(-5,-25,5.5,3.4,'#644030');edge(-6,-25,3,-25,'#83392e',1.7);
   });
   for(let i=0;i<6;i++){
     const v=cycle(i*.39+u);place(56+i*13+wave(v)*6,63+100*v,.75,v*8,wash(v),()=>oval(0,0,2,5,'#b1aa49'));
   }
 }
 function qwen(u){
   for(let i=0;i<12;i++){
     const p=cycle(u+i*.418);
     place(342+i*37%116+12*wave(p*1.35+i*.3),82+70*p,.7+i%3*.22,i+p*13,wash(p),()=>{
       oval(0,0,2,3.9,i%2?'#b067b7':'#f7c8fd');edge(0,2,1,-2,'#ffe4ff',.69);
     });
   }
   surf(618,159,u,'#ffebb3');
   const p=cycle(u+.35);
   place(512+193*p,171+wave(p)*1.45,.74,.05*wave(p*4),wash(p),()=>{
     edge(-15,3,-30,2,'#fff7cb',1);edge(0,5,-24,6,'#fff9e3',.9);
     mark('M-18 -2Q-2 3 20 -3L14 4H-13Z','#583b35','#67423b');
     mark('M-11 -1Q-11 -14 0 -13L4 -13Q11 -12 11 -1Z','#8b5129','#553b31');
     for(const x of [-7,-3,1,5])edge(x,-10,x-2,-1,'#cf945c',.8);
     edge(12,-1,12,-14,'#774434',1);windowGlow(12,-9,9,8,'#ffbb46',.84);
     oval(12,-8,2.8,3.5,'#db4928');oval(13,-9,.8,1.8,'#ffe483');
   });
 }
 function doubao(u){
   for(const [i,sx,sy,rx,ry] of [[0,303,86,39,13],[1,721,116,18,32],[2,330,43,16,10],[3,305,86,33,15]]){
     const p=u+i*.69;
     place(sx+rx*wave(p),sy+ry*wave(p*2+.2)+2*wave(p*8),i?.66:.92,wave(p*3)*.33,1,()=>{
       for(const sign of [-1,1]){
         g.save();g.scale(sign*(.25+.75*Math.abs(wave(p*12))),1);
         mark('M0 0Q7 -11 10 -7Q11 -3 7 0Q11 4 6 6Q3 7 0 0Z',i%2?'#e39424':'#3072a3','#342643',1);
         oval(7,-4,1.7,1.9,i%2?'#ffed9f':'#8ff5ef');oval(5,3,1.5,1.3,'#fff9d9');g.restore();
       }
       oval(0,0,1,3.9,'#492d29');edge(-2,-6,0,-3,'#342537',.75);edge(2,-6,0,-3,'#342537',.75);
     });
   }
 }
 function kimi(u){
   for(let i=0;i<33;i++){
     const p=cycle(u*(1+i%3)+i*.63);
     const x=305+(i*49)%318,y=8+(i*53)%128;
     windowGlow(x,y,2.6,2.6,'#fff8de',wave(p*.5)**4);
   }
   for(let i=0;i<4;i++){
     const p=cycle(u+.28*i),x=645-310*p,y=7+112*p+i*19-31;
     place(x,y,i===0?1:.63,-.34,Math.sin(Math.PI*p)**2,()=>{
       for(let k=0;k<14;k++)windowGlow(k*5,k%3-1,8-k*.46,3-k*.13,'#d5e6ff',.9-k*.06);
       const tail=g.createLinearGradient(0,0,87,0);
       tail.addColorStop(0,'#fffde2');tail.addColorStop(1,'#b4a2ff00');
       mark('M0 -1.25L87 0L0 1.25Z',tail);windowGlow(0,0,12,12,'#77cdff',.94);
       mark('M0 -6L1 -1L7 0L1 1L0 6L-1 1L-5 0L-1 -1Z','#fffcea');
     });
   }
 }
 function duo(u){
   // A separate postal cable dips under its own weight. Cabin pendulum
   // and pulley spin are driven by cable travel.
   mark('M234 95Q410 200 581 81',null,'#674322b8',1.1);
   for(let i=0;i<2;i++){
     const p=cycle(u+.51*i);
     const x=234+352*p-5*p*p,y=95+210*p-224*p*p;
     place(x,y,.95,.061*wave(p*4),wash(p,14),()=>{
       oval(0,0,3,3,'#5b301d');oval(0,0,1.75,1.75,'#eda550');
       edge(0,1,0,9,'#623413',1.6);edge(-6,8,0,4,'#714b2b',.8);edge(6,8,0,4,'#714b2b',.8);
       rect(g,-11,8,22,17,4,i?'#21675e':'#b32914','#63321c',1.1);
       rect(g,-12,7,24,3,1.5,'#f6bc56','#754323',.8);
       for(const xx of [-8,1])rect(g,xx,11,7,6,1,'#ffebaa','#592e24',.7);
       rect(g,-4,18,8,5,.6,'#fff1c1');
       mark('M-4 18L0 21L4 18',null,'#a76227',.62);oval(0,21,1,1,'#9e170e');
       edge(-7,25,7,25,'#fbc244',1.1);
     });
   }
 }
 function quad(u){
   for(let i=0;i<3;i++){
     const q=cycle(u+.31*i);
     windowGlow(540+260*q,123+14*i,28,3,'#fffcf3',.52*wave(q*.5));
   }
   const p=cycle(u+.22);
   place(500+316*p,110+wave(p*1.44)*13,.96,wave(p*2)*.04,wash(p,10),()=>{
     for(let i=0;i<6;i++)windowGlow(-28-i*4,7+wave(p*5-i*.09),5+i,2+i*.2,'#fff8d9',.65-i*.095);
     mark('M-20 -3L-28 -11H-22L-12 -6L-13 6L-25 9L-21 2Z','#ac5125','#67401f');
     edge(-12,5,-8,13,'#472a18',.92);edge(12,4,6,13,'#472a18',.92);
     const stripe=g.createLinearGradient(0,-10,0,10);
     ['#ffe8a8','#fff8d4','#e5ab55','#a4612d','#794022'].forEach((c,i)=>stripe.addColorStop(i/4,c));
     mark('M-22 0Q-11 -13 11 -9C29 -7 29 7 11 9Q-11 13 -22 0Z',stripe,'#6e3820',.83);
     mark('M-18 -2Q-1 -7 23 -2M-20 0Q0 3 23 1M-15 5Q1 7 21 5',null,'#915032',.63);
     for(const x of [-10,1,12]){
       g.save();g.translate(x,0);mark('M0 -8Q-4 0 0 8M1 -8Q-2 0 1 8',null,'#8d5329',.7);g.restore();
     }
     rect(g,-10,11,17,5,2,'#725035','#532e21',.76);
     for(let i=0;i<4;i++)oval(-7+3.5*i,13,1,1,'#fff596');
     const dy=wave(p*53)*6;
     edge(-13,13-dy,-13,13+dy,'#56361e',1.4);edge(-10,13,-15,13,'#b17a30',1.2);
     oval(-13,13,1.4,6,'#edf1ff58');windowGlow(23,0,4,4,'#ffdc7e',.9);
   });
 }
 return {courtyard,bay,attic,gemini,duo,quad,glm,grok,minimax,kimi,doubao,qwen,bars,filmSet};
})();
function paintWindowReel(layout,t,sky='morning',fade=1){
 const name=layout.stationKey,draw=vistaReels[name];if(!draw)return;
 const frame=Math.floor(t*reelFPS+.000001),u=((frame%reelFrames)+reelFrames)%reelFrames/reelFrames;
 g.save();g.lineCap='round';g.lineJoin='round';
 if(name==='minimax'){
   g.save();g.scale(WIDTH/800,HEIGHT/480);vistaReels.filmSet(u);g.restore();
 }
 g.clip(glassClip(layout),'evenodd');
 g.scale(WIDTH/800,HEIGHT/480);vistaReels.bars(name);
 draw(u);
 if(name!=='bay'&&(sky==='rain'||sky==='night')){
   g.globalAlpha*=fade;g.scale(800/WIDTH,480/HEIGHT);
   const box=scaleRect(layout.window),seconds=u*reelFrames/reelFPS;
   if(sky==='rain')rainOnGlass(...box,seconds);
   else if(name!=='minimax')eveningStars(...box,seconds,layout.vista);
 }
 g.restore();
}

