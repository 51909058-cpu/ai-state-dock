// Lights belong to their own furniture layer. The camera cases are in front
// of the walkable floor. Decorations never add a waypoint or a held prop.
const clockEpoch=new Date();
function paintRoomSignature(name,slot,state,t,foreground=false){
 if(!slot?.id)return;
 const a=slot.position,ready=!a.path.length,working=WORK.has(state)&&a.sit>.9;
 const show=ready&&(a.activity==='signature'||a.activity==='pet');
 const active=working||show,beat=(Math.sin(t*2.1)+1)*.5;
 const glow=(x,y,size,color,amount)=>{
   g.save();g.globalCompositeOperation='screen';g.globalAlpha=amount;
   const fill=g.createRadialGradient(x,y,0,x,y,size);fill.addColorStop(0,color);fill.addColorStop(1,color+'00');
   g.fillStyle=fill;g.fillRect(x-size,y-size,size*2,size*2);g.restore();
 };
 const steam=(x,y,period=3)=>{
   g.save();
   for(let i=0;i<3;i++){
     const p=(t/period+i/3)%1,h=p*19;
     g.globalAlpha=.58*Math.sin(p*Math.PI);g.lineCap='round';
     g.beginPath();g.moveTo(x+i*3,y-h);
     g.bezierCurveTo(x+i*3-6,y-h-3,x+i*3+6,y-h-8,x+i*3,y-h-12);
     g.strokeStyle='#fff6db';g.lineWidth=1.35;g.stroke();
   }
   g.restore();
 };
 g.save();g.scale(WIDTH/800,HEIGHT/480);g.lineJoin='round';
 if(name==='courtyard'){
   // Light travels across the carved pearl, the hanging chimes and the gold.
   const color=state==='waiting'?'#ffcd79':state==='error'?'#ff8466':'#96fff0';
   glow(434,91,active?39:23,color,.21+.30*beat);
   for(const [i,[x,y]] of [[428,86],[138,92],[742,86],[789,94],[646,119],[630,133],[55,210]].entries()){
     const pulse=Math.pow(Math.max(0,Math.sin(t*1.54+1.9*i)),4);
     if(pulse>.01)glint(x,y,(i===0&&active?10:4.7)*pulse,'#fff9dd');
   }
   g.save();g.translate(137,94);g.rotate((living.active(name)?.33:.11)*Math.sin(t*1.86));
   line(g,0,1,0,15,'#91693b',.8);disc(g,0,16,2.4,2.4,'#efcc87','#956e45',.5);
   g.restore();
   steam(49,203,3.9);
   if(state==='done'||show){
     for(let i=0;i<5;i++){
       const p=(t*.35+.2*i)%1;
       glint(618+i*11,113+Math.sin(12*p)*5-p*11,Math.sin(Math.PI*p)*4.2,'#fff0a2');
     }
   }
 }else if(name==='attic'){
   // Local clock in the bookbinding gallery. Preserve the carved rim.
   g.save();g.translate(667.8,56.1);
   const dial=g.createRadialGradient(-3,3,2,0,0,34);
   dial.addColorStop(0,'#ffdfb6');dial.addColorStop(.8,'#e8b888');dial.addColorStop(1,'#bf8254');
   disc(g,0,0,33.7,33.7,dial,'#65391f',1.2);disc(g,0,0,22,22,'#f9cf9b55','#9a674a',.6);
   g.font='bold 7.3px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#462813';
   const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
   for(let j=0;j<60;j++){
     if(j%5===0)g.fillText(numerals[j/5],0,-27);
     line(g,0,-33,0,j%5?-32:-30.8,'#62391b',j%5?.45:.94);
     g.rotate(Math.PI/30);
   }
   const sec=clockEpoch.getHours()*3600+clockEpoch.getMinutes()*60+clockEpoch.getSeconds()+t;
   for(const [period,len,w,col] of [[43200,16.8,2.5,'#382319'],[3600,25,1.36,'#382319'],[60,28,.72,'#aa291d']]){
     g.save();g.rotate(2*Math.PI*sec/period+(period===60&&living.active(name)?.105:0));line(g,0,4,0,-len,col,w);
     if(w>1)disc(g,0,-len*.7,w,w*1.5,'#e6b571',col,.7);
     g.restore();
   }
   disc(g,0,0,2.2,2.2,'#bd7d32','#472715',.9);g.restore();
   // Pinned checklist by the hand press.
   g.save();g.translate(149,148);g.rotate(-.072);
   rect(g,2,1,24,32,1,'#2f191873');rect(g,0,0,24,32,1,'#ffe4b3','#7e4829',.7);
   rect(g,5,-3,14,6,.8,'#bf835aaa');disc(g,12,0,2,2,'#7e3134','#642b1e',.7);
   for(let i=0;i<3;i++){
     const y=9+7*i;
     rect(g,3,y-2,4,4,.6,'#ffeaca','#96705b',.7);line(g,10,y,i===2?17:21,y,'#a37959',1.05);
     if(i<2||state==='done'||show){
       line(g,3,y,5,y+2,'#346a57',1.2);line(g,5,y+2,8,y-3,'#346a57',1.2);
     }
   }
   g.restore();glow(594,120,23,'#ffaa72',.10+beat*.16);
   steam(703,282,3.9);
 }else if(name==='bay'){
   // A miniature whale above the desk, dark when the Harness outfit is worn.
   const graphite=outfitKey(slot.id)==='dsh';
   g.save();g.translate(204,230);
   ellipse(g,0,1,18,2,'#4a301e70');
   const enamel=bayMaterial(0,-15,0,0,graphite?['#89817b','#413935','#221e1c']:['#9ed5de','#42698c','#283d60']);
   rect(g,-14,-2,28,3,1,'#ab7444','#6d4328',.5);
   g.translate(0,-7);g.rotate((living.active(name,'dsh')?.21:.045)*Math.sin(t*1.8));
   disc(g,-2,0,10.7,6.9,enamel,'#443639',.7);
   ellipse(g,-3,3.5,7.9,2.6,'#fff4de');
   g.beginPath();g.moveTo(6,-1);g.quadraticCurveTo(13,1,11,-8);
   g.quadraticCurveTo(15,-5,18,-8);g.quadraticCurveTo(17,4,5,4);g.closePath();
   g.fillStyle=enamel;g.fill();g.strokeStyle='#443639';g.lineWidth=.7;g.stroke();
   disc(g,-8,-1.4,1.1,1.1,'#fff3d4');
   if(working||state==='done')for(let i=0;i<3;i++){
     const p=(t*.75+i/3)%1;
     disc(g,-3+Math.sin(5*p)*3,-9-p*14,1.5,1.5,'#ffeca7');
   }
   g.restore();
   if(ready&&a.activity==='water'||show||state==='done')steam(721,186,2.8);
 }else if(name==='gemini'){
   // A moving glint refracts through the cut facets. The cat's trail
   // climbs the steps on the wall when Gemini plays with the kitten.
   glow(399,67,active?51:36,'#e9bdff',.18+.29*beat);
   for(const [i,[x,y]] of [[394,33],[417,53],[403,87],[385,65],[398,122],[444,224],[86,112]].entries()){
     const pulse=Math.max(0,Math.sin(t*1.9+i*1.34))**3;
     glint(x,y,pulse*(i<5?5.8:3.6),'#fffbdc');
   }
   const trail=[[604,207],[629,152],[587,120],[642,89],[686,131]];
   for(const [i,[x,y]] of trail.entries()){
     const p=(t*.26+1-i*.138)%1;
     if(!show||p>.50)continue;
     g.save();g.translate(x,y);g.rotate((i%2?1:-1)*.33);g.globalAlpha=Math.sin(2*Math.PI*p);
     glow(0,-2,13,'#fff7dc',.41);
     ellipse(g,0,0,4,3.1,'#ffefb7');
     for(const j of [-1,0,1])ellipse(g,j*3.8,-6+Math.abs(j)*1.4,1.45,1.9,'#fffce2');
     g.restore();
   }
   if(active||state==='done')for(const [i,shade] of ['#ffd5ac','#c9fdfa','#f2c7ff'].entries()){
     const p=(t*.24+i*.26)%1;
     windowGlow(348+Math.sin(p*Math.PI)*35,182+p*58,6,6,shade,Math.sin(Math.PI*p));
   }
   steam(544,242,4.8);
 }else if(name==='grok'){
   const fire=.56+.16*Math.sin(6*t)+.08*Math.sin(15.6*t)+.064*Math.cos(23*t);
   glow(424,219,64,'#ff9b42',fire);glow(426,284,78,'#ed6726',fire*.28);
   for(let i=0;i<9;i++){
     const p=(t*(.35+.023*i)+i*.613)%1;
     g.globalAlpha=.84*Math.sin(Math.PI*p);
     ellipse(g,398+i*6+Math.sin(i+7*p)*4,218-41*p,.8,1.5,'#ffe694');
   }
   g.globalAlpha=1;
   for(const x of [328,342,507,524,689,700])glow(x,x<600?86:205,12,'#ffd385',fire*.46);
 }else if(name==='minimax'){
   // Camera tally lights follow the resident, without a full-screen flash.
   if(foreground){
     for(const [x,y] of [[25,195],[771,229]]){
       disc(g,x,y,4.5,4.5,'#312523','#c29867',.8);
       if(active){
         glow(x,y,12,'#ff371b',.86);disc(g,x,y,3.3,3.3,'#ff3720','#631914',.65);
         ellipse(g,x-.6,y-.85,1.3,1,'#fff5b6');
       }else disc(g,x,y,2.5,2.5,'#732e23');
     }
   }else{
     if(active)for(const [x,y] of [[416,75],[479,65],[563,64],[673,39]])glow(x,y,31,'#ffcb82',.25+.12*beat);
     glow(609,185,28,'#ffcd72',.24+beat*.14);
   }
 }else if(name==='kimi'){
   for(const [i,[x,y]] of [[354,82],[398,47],[455,51],[479,38],[518,70],[563,87]].entries()){
     const pulse=(Math.sin(t*1.68+i)+1)/2;
     glint(x,y,.9+2*pulse,'#fff4d6');
     if(active&&i<4)scoreNote(x+7,y+9-12*pulse,.5+pulse*.33,'#f6dc92');
   }
   glow(547,36,46,'#ece4ff',.09+.15*beat);
 }else if(name==='qwen'){
   glow(306,53,40,'#ffda88',.18+.18*beat);
   if(show)glint(278,185,5*beat,'#ffe697');
 }else if(name==='glm'){
   // The fox clock keeps local time. Repaint only the inside of the dial.
   g.save();g.translate(446,71);
   disc(g,0,0,16,16,'#f3d5a1','#724428',1.25);
   for(let j=0;j<12;j++){g.rotate(Math.PI/6);line(g,0,-14.5,0,j%3?-13:-11.5,'#684628',j%3?.75:1.45)}
   const sec=clockEpoch.getHours()*3600+clockEpoch.getMinutes()*60+clockEpoch.getSeconds()+t;
   for(const [period,len,w,col] of [[43200,7,2,'#372622'],[3600,11.5,1.25,'#382925'],[60,12.5,.85,'#bd4e30']]){
     g.save();g.rotate(2*Math.PI*sec/period);line(g,0,2,0,-len,col,w);g.restore();
   }
   disc(g,0,0,1.4,1.4,'#9f4a25');g.restore();
   if(active)glow(451,141,31,'#f5b969',.25+beat*.25);steam(571,249,3.8);
 }else if(name==='doubao'){
   steam(339,188,3);steam(390,143,3.8);
   if(active){
     glow(685,182,11,'#ff3922',.59+.15*beat);
     disc(g,685,182,2.2,2.2,'#ff5740','#732d27',.7);
     for(let i=0;i<7;i++){
       const h=1.3+7.8*(1+Math.sin(i*1.7+t*8))/2;
       line(g,467+i*2.9,262,467+i*2.9,262-h,'#ffdfa1',1.2);
     }
   }
 }
 g.restore();
}
