// Front tea performance. All landmarks measured on 200 x 200 previews
// of the opaque art, with soles at y=180. Each outfit owns its own face.
const cups={
 // mouth, eyes, closed-eye width, sleeve, shading, glaze
 claude:[92,92,76,82,108,78,15,'#fff2d7','#995638','#ca6335'],
 deepseek:[89,108,72,96,104,94,16,'#40577f','#242e53','#476c9c'],
 gemini:[92,101,77,92,109,89,15,'#7052ae','#45306e','#8e68b0'],
 glm:[96,93,82,82,109,80,14,'#333246','#181628','#506889'],
 qwen:[102,95,86,87,114,81,14,'#e8ecff','#6d76aa','#515c99'],
 kimi:[99,94,84,85,112,81,14,'#f5f5ff','#6c6b9b','#7377a9'],
 grok:[111,100,98,91,124,86,13,'#49243a','#2b1d2d','#a1434d'],
 doubao:[92,89,75,79,104,74,14,'#e6faff','#525599','#208fa2'],
 minimax:[105,94,90,83,118,79,14,'#fff0da','#a75856','#c66561'],
 dsh:[89,108,72,96,104,94,16,'#423c39','#241f1d','#a88861'],
 'deepseek-amber':[97,87,84,78,109,76,12,'#f9dfc8','#75381a','#bc6124'],
 'gemini-starlight':[93,88,80,79,105,79,12,'#7f51a3','#452857','#934896']
};
function teaFace(ctx,P,closed){
 const [mx,my,lx,ly,rx,ry,w]=P;
 if(!closed)return;
 ctx.save();ctx.globalAlpha*=closed;
 for(const [x,y,d] of [[lx,ly,-1],[rx,ry,1]]){
   const r=w*.62;
   const wash=ctx.createLinearGradient(x,y-r,x,y+r);
   wash.addColorStop(0,'#f6cabc');wash.addColorStop(.53,'#ffeadc');wash.addColorStop(1,'#ffe2d3');
   disc(ctx,x,y,r,r*.92,wash);
   ctx.lineCap='round';ctx.strokeStyle='#472939';ctx.lineWidth=2.25;
   ctx.beginPath();ctx.moveTo(x-w*.46,y-.5);ctx.quadraticCurveTo(x,y+5,x+w*.46,y-.5);ctx.stroke();
   line(ctx,x+d*w*.34,y+.6,x+d*w*.55,y-1.4,'#472939',1.3);
   disc(ctx,x+d*2,y+r*.77,w*.34,1.9,'#ffae9fa6');
 }
 ctx.restore();
}
function teaBody(slot,p,g){
 const image=residentPortrait(slot.id),f=spriteMetrics.get(image).frames[0];
 const key=outfitKey(slot.id),[x,y,,,,,,fabric,ink]=p;
 const w=f.right-f.left,h=f.bottom-f.top,W=160*w/h;
 // Keep the hair contour, shoe line and hem, omit held portrait accessories.
 g.save();
 const outline={
  grok:[[81,53],[95,39],[84,25],[122,15],[189,17],[189,182],[86,182],[86,145],[91,122],[81,98]],
  doubao:[[27,14],[182,14],[182,100],[116,93],[108,125],[138,181],[40,181],[61,134],[79,107],[72,97],[53,84],[32,83]],
  qwen:[[30,16],[175,16],[178,104],[117,100],[118,148],[160,160],[149,188],[45,188],[57,153],[81,113],[75,101],[60,88],[26,86]]
 }[key];
 // Replace the silhouettes of the axe and doll with the opposite hair/hem.
 if(key==='grok'||key==='doubao'){
   const axis=key==='grok'?112:92;
   g.save();g.beginPath();g.rect(0,0,axis,181);g.clip();
   g.translate(axis*2,0);g.scale(-1,1);
   if(key==='doubao'){g.beginPath();g.rect(0,0,180,95);g.clip()}
   g.drawImage(image,f.left,f.top,w,h,100-W/2,20,W,160);g.restore();
 }
 if(key==='qwen'||key==='doubao'){
   const back=residentPoseImage(slot.id,'rear'),b=spriteMetrics.get(back).frames[0];
   const bw=b.right-b.left,bh=b.bottom-b.top;
   g.save();g.beginPath();
   if(key==='qwen'){
     g.moveTo(54,71);g.lineTo(137,73);g.lineTo(152,151);g.lineTo(44,151);
   }else{
     g.moveTo(50,67);g.lineTo(136,68);g.quadraticCurveTo(150,119,98,101);g.quadraticCurveTo(36,119,50,67);
   }
   g.closePath();g.clip();
   g.drawImage(back,b.left,b.top,bw,bh,100-bw*80/bh,20,bw*160/bh,160);
   g.restore();
 }
 if(outline){g.beginPath();for(const [u,v] of outline)g.lineTo(u,v);g.closePath();g.clip()}
 g.drawImage(image,f.left,f.top,w,h,100-W/2,20,W,160);
 g.restore();
 if(key==='doubao'){
   for(const d of [-1,1]){
     g.save();g.translate(x+d*45,75);g.scale(d,1);
     const tint=g.createLinearGradient(0,-10,0,39);
     tint.addColorStop(0,'#9075ff');tint.addColorStop(.55,'#6e91ff');tint.addColorStop(1,'#7af0f2');
     g.beginPath();g.moveTo(-2,-5);g.bezierCurveTo(-9,16,38,12,17,35);
     g.bezierCurveTo(21,19,-1,26,-12,14);g.closePath();g.fillStyle=tint;g.fill();
     g.strokeStyle='#413895';g.lineWidth=.85;g.stroke();
     g.beginPath();g.moveTo(-1,5);g.quadraticCurveTo(3,13,15,17);g.strokeStyle='#dfedff';g.lineWidth=1.3;g.stroke();
     g.restore();
   }
 }
 if(key==='qwen'){
   // Twin locks curl in front of the sleeve.
   for(const d of [-1,1]){
     g.save();g.translate(x+28*d,85);g.scale(d,1);g.lineCap='round';
     for(const [col,size] of [['#594e94',8],['#9fa8ea',6],['#c5ceff',1.2]]){
       g.strokeStyle=col;g.lineWidth=size;g.beginPath();g.moveTo(0,0);
       g.bezierCurveTo(1,16,26,15,13,31);g.bezierCurveTo(2,44,14,54,20,43);g.stroke();
     }
     g.restore();
   }
 }
 if(key==='doubao'||key==='grok'||key==='qwen'){
   disc(g,x,y+30,20,20,fabric,ink,1);
   rect(g,x-16,y+32,32,4,2,ink);
   for(let j of [-1,1])disc(g,x+j*5,y+35,5,3,p[9],'#fff0be',.6);
   disc(g,x,y+35,2.6,2.6,'#ffe1a3',ink,.6);
   line(g,x,y+38,x-5,y+46,p[9],2);
   line(g,x,y+38,x+5,y+46,p[9],2);
 }
}
function teaHands(p,lift,age){
 const [x,y,,,,,,fabric,ink,band]=p;
 if(p===cups.claude||p===cups.glm||p===cups.minimax){
   rect(g,x-14,y+14,30,22,5,fabric,ink);
   for(const d of [-1,1])disc(g,x+6*d,y+26,6,4,band,ink,.6);
   disc(g,x,y+27,3,3,'#ffce86',ink,.8);
 }
 const cx=x,cy=y+lerp(20,-1,lift);
 for(const d of [-1,1]){
   g.save();g.translate(x,y);g.scale(d,1);
   const v=cy-y+9;
   g.lineCap='round';g.lineJoin='round';
   for(const [stroke,size] of [[ink,15],[fabric,12.5]]){
     g.strokeStyle=stroke;g.lineWidth=size;g.beginPath();
     g.moveTo(18,17);g.quadraticCurveTo(25,33,19,34);g.quadraticCurveTo(16,34,12,v);g.stroke();
   }
   line(g,23,23,21,30,'#ffffff66',2);
   line(g,15,30,20,32,band,1.5);
   disc(g,13,v+3,7,5,'#fff5e6',ink,1.1);
   g.restore();
 }
 g.save();g.translate(cx,cy);
 const grad=g.createLinearGradient(-11,0,11,0);
 grad.addColorStop(0,'#ddcaba');grad.addColorStop(.35,'#fffdf2');grad.addColorStop(1,'#dccbbe');
 rect(g,-11,0,22,18,5,grad,'#513441');
 rect(g,-10,10,20,3,1,band);
 disc(g,0,0,11,3.8-lift*2,'#fff3df','#50313f',1.3);
 disc(g,0,.3,9,2.5-lift*1.9,'#b46529');
 disc(g,0,6,1.8,1.8,band);
 drinkSteam(age,{steam:'#fff6e1'},.85*(1-lift));
 for(const d of [-1,1]){
   disc(g,d*11,8,5.1,5.2,'#ffe0cd',ink,1.15);
   disc(g,d*9.3,6,2.9,2.5,'#ffead6',ink,.6);
 }
 g.restore();
}
function paintFrontTea(slot,height,age){
 const key=outfitKey(slot.id),p=cups[key];
 if(!p)return false;
 const k=heldFrame(Math.min(3.4,age),dragonMotion.water);
 const lift=k/8,close=seatEase((lift-.60)/.36);
 const nominal=height/160;
 frontBody(slot,height,p,close,()=>teaHands(p,lift,age));
 slot.teaTrace={key,k,close,rimOffset:(20-21*lift)*nominal};
 return true;
}
// Tea and rice use one portrait, with the same soles, face, hem and tail.
function frontBody(slot,height,p,closed,drawHands){
 const unit=height/160;
 g.save();
 g.scale(unit*outfitBreadth(outfitKey(slot.id),'water'),unit);
 g.translate(-100+(100-p[0])*.6,-180);
 if(frontCuts[outfitKey(slot.id)])teaBody(slot,p,g);
 else g.drawImage(portraitMaster(slot).art,0,0,200,200);
 teaFace(g,p,closed);drawHands();
 g.restore();
}
function frontMeal(slot,height,age){
 const p=cups[outfitKey(slot.id)];
 if(!p)return false;
 const {lift,scoop,chew,bite,phase,active}=riceMealPose(age);
 const closed=seatEase((lift-.68)/.32);
 frontBody(slot,height,p,closed,()=>{
   const [x,y,,,,,,cloth,ink,band]=p;
   const bx=x+6,by=y+24-2*lift;
   const tipX=lerp(bx-5,x,lift)+scoop*3,tipY=lerp(by-4,y+1+chew,lift)+scoop*4;
   const gripX=tipX-19-3*lift,gripY=tipY+7*lift-5;
   const skin='#ffdec3';
   g.lineCap='round';
   const arm=(side,tx,ty)=>{
    for(const [color,w] of [[ink,15],[cloth,12]]){
     g.beginPath();g.moveTo(x+side*18,y+17);
     g.quadraticCurveTo(x+side*29,y+39,tx,ty);g.strokeStyle=color;g.lineWidth=w;g.stroke();
    }
    disc(g,tx,ty+2,6,6,'#fff4e7',ink,1);
   };
   arm(1,bx+15,by+7);arm(-1,gripX,gripY+2);
   g.save();g.translate(bx,by);
   const glaze=g.createLinearGradient(-17,0,17,0);
   glaze.addColorStop(0,p===cups.dsh?'#bca78c':'#bac6df');glaze.addColorStop(.4,'#fffef4');glaze.addColorStop(1,p===cups.dsh?'#cfbfa7':'#b2c0db');
   rect(g,-8,12,16,4,2,band,ink,1);
   g.beginPath();g.moveTo(-18,0);g.bezierCurveTo(-16,19,16,19,18,0);g.closePath();
   g.fillStyle=glaze;g.fill();g.strokeStyle=ink;g.lineWidth=1.4;g.stroke();
   disc(g,0,0,18,5,band,ink,1);
   const amount=8-(bite-1)*1.7-1.6*(active&&phase>.54?seatEase((phase-.54)/.4):0);
   disc(g,0,-1,15,amount,'#fffef1','#d2c5af',.7);
   for(let i=-2;i<=2;i++)disc(g,i*5,-amount*(1-.12*i*i),3,1.7,'#fffdf4');
   g.beginPath();g.arc(0,-16,26,1.12,2.02);g.strokeStyle=band;g.lineWidth=1.8;g.stroke();
   disc(g,15,6,5,5,skin,ink,1);g.restore();
   line(g,gripX-4,gripY-1,tipX,tipY,ink,4);line(g,gripX-4,gripY-1,tipX,tipY,'#efbb79',2);
   disc(g,tipX,tipY,5,2.6,'#dbac75',ink,1);
   if(active&&phase>.26&&phase<1.5)disc(g,tipX,tipY-2,4.4,2.6,'#fffdf4','#cebb9f',.6);
   disc(g,gripX,gripY,5.3,5,skin,ink,1);
 });
 return true;
}
