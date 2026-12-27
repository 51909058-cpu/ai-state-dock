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
// Eyelid cels in master coordinates. The six held-cup drawings have
// different hairlines, tilts and outer lashes from their relaxed portraits.
const eyeMasks={
 'gpt':[[70,84,75.75,80.5,81.5,80,88,82.75,88.75,89,85,93.75,76.5,94.5,71.25,89.25],
    [100.75,82.75,103.75,79.25,111,78.25,120,79.5,118.75,86.25,113.75,91.75,105.5,93,101.5,89]],
 'deepseek':[[60,96.25,63.75,89.5,65,89,66,86.5,75.25,87.75,80.5,94.5,79,103.25,70,105.25,63,101.5],
    [95.75,91.25,100,84.75,107.75,83.25,116.5,90,116,97,110.5,103,100.5,102.75,97,98.25]],
 'deepseek-amber':[[76.5,77.5,80.5,70,87,69.5,91.5,74.75,91.25,82.75,84.25,84,78.75,81.75],
    [100.75,73,105,68,112,68.75,117.75,74.5,112.75,82.25,102.5,82.5]],
 'claude':[[64.5,79.5,68.5,77,71,74,74,74.25,80.75,74,86.5,78.25,84.25,87.75,74,89.5,67.25,86.25],
    [98.5,75.75,104.25,71,113.5,69.5,120.5,72.25,117,77.5,113.5,84,104.75,85.75,100.75,82]],
 'gemini':[[66.25,90.5,70.75,85.5,71.75,82.75,80.25,84.25,85.75,88.5,84.5,97.5,77.5,100.5,69.75,97.25],
    [98.5,85.25,102.5,80.5,112,79.25,120.25,85,115.75,92,109.25,97.75,100.5,96.25]],
 'gemini-starlight':[[70.25,78.25,73.75,72.5,82,71,87.75,75,86.75,84.25,81,86.5,73.75,83.75],
    [98,74,102.5,70.5,111.5,69.75,117.5,75.5,110.5,83.75,101.5,85.5,98.75,82]],
 'glm':[[75,80.75,79.5,73.25,80.75,70.75,87.5,72,92.75,77,92.75,87.25,86.5,90,78.5,86.25],
    [105,76.75,108.5,72,116.75,69.75,124.75,78.5,118.75,87,110.5,88.75,106.75,84.5]],
 'glmTea':[[71.75,82,74.5,76,76,72.5,83.75,73.25,88.5,77.75,88.5,86,84.5,90.5,77,88.75],
    [101,76.75,106.75,71.75,112.75,70,119,76,119.75,80,113.75,87.5,105.25,88.5,102.75,84.75]],
 'qwen':[[73.75,84.25,78.5,77.25,80.5,73.5,87.25,74.75,91.75,79.5,92,89.25,83.75,91.25,77.75,88.5],
    [106,77,111.25,72.75,117.5,70.75,125.25,80,118,88,110,89.5,106.5,86.25]],
 'qwenTea':[[76,86,79.25,82.25,79.25,78.25,86.75,78,93.25,82.75,93.5,93.25,85.25,95.25,79,91.75],
    [104.5,78.25,110.5,72.75,118.25,71.75,126.25,78.5,120.25,85.75,114.5,89.5,107.75,88]],
 'kimi':[[72.75,83,76.5,78.75,78.5,73.5,85.25,73.5,92,79,92,87.75,84,91,77.5,88.25],
    [105,76.75,110,72.5,118,70.25,125.75,78.5,120,86.5,111,88.75,107.25,86.25]],
 'kimiTea':[[71.75,85,75,81,77,75,85,76,91,81.25,91,88.75,84.25,92.75,77,90.75],
    [103.75,77.75,108.5,73.25,114.75,70.75,123.75,78.25,117.75,86.25,110,89,105.5,85.75]],
 'grok':[[75.25,84.75,77,79.75,81.25,75,88.5,76.75,94,81.75,93.75,90,85.5,92.5,79.5,88.75],
    [105.5,79.5,110.5,76,117.25,74.5,125.5,82.25,119.5,88.75,110,92.25,106.5,88]],
 'grokTea':[[86.75,91.75,87.75,87.25,90.75,81.75,98.25,82.75,104.5,87,104,95,98,97.75,91.25,95.5],
    [116.5,82.75,119.5,78.25,127,76.5,136.5,82.75,128.75,89.75,122.75,93.75,117.5,90.5]],
 'doubao':[[68.75,80.25,73.5,75.5,78.5,69.75,86,71.75,92.25,76.5,91.5,85.5,84.5,88.5,75.5,86.25],
    [106,76,111.5,70,119.5,69,130.25,77.5,123,84.75,115,88,107.75,85.5]],
 'doubaoTea':[[62.75,82.25,66.25,78,67.5,70,76.75,70,82.5,75.5,82.25,83.75,76.25,87.5,69,84.75],
    [95,71,99.75,66,107.5,63,116.75,70.5,111,78.75,103.25,82.5,97.25,79.75]],
 'minimax':[[73.5,84,76.25,79.5,81.5,74.25,88,75.5,93.5,80,93,87.75,86.25,91,79.75,89],
    [105.5,78.75,110.5,74.25,118,72.5,125.25,80,119.5,87.75,111.25,89.25,107,87.25]],
 'minimaxTea':[[76.5,82.75,80.75,78.5,82.75,73.5,89.75,74,96.5,78.75,96.25,87.25,89.5,90.25,82.25,88.25],
    [110,77.25,115,71.5,122.25,69.75,131.5,78,125.75,84.5,117,87,112,84.75]]
};
function teaFace(ctx,p,closed,skin,tea=false){
 if(closed<.5)return;
 const masks=eyeMasks[skin+(tea&&frontCuts[skin]?'Tea':'')]||eyeMasks.deepseek;
 ctx.save();
 for(const [index,points] of masks.entries()){
   const xs=points.filter((_,i)=>!(i%2)),ys=points.filter((_,i)=>i%2);
   const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
   const x=(left+right)*.5,y=top+(bottom-top)*.53,side=index?1:-1;
   const warm=skin==='minimax'||skin==='grok',tone=warm?'#ffe4d9':skin==='gpt'?'#f9e7e1':'#ffebe4';
   const wash=ctx.createLinearGradient(x,top,x,bottom);
   wash.addColorStop(0,warm?'#ffdfd2':'#fbe6df');wash.addColorStop(.5,tone);wash.addColorStop(1,tone);
   // Round only the mask perimeter. A short falloff blends into the skin,
   // leaving the iris and the whole lash bed fully opaque underneath.
   ctx.beginPath();
   for(let j=0;j<xs.length;j++){
     const k=(j+1)%xs.length;
     const u=xs[j]*.76+xs[k]*.24,v=ys[j]*.76+ys[k]*.24;
     if(!j)ctx.moveTo(u,v);else ctx.quadraticCurveTo(xs[j],ys[j],u,v);
     ctx.lineTo(xs[k]*.76+xs[j]*.24,ys[k]*.76+ys[j]*.24);
   }
   ctx.quadraticCurveTo(xs[0],ys[0],xs[0]*.76+xs[1]*.24,ys[0]*.76+ys[1]*.24);
   ctx.closePath();ctx.fillStyle=wash;ctx.fill();
   ctx.save();ctx.lineJoin='round';ctx.strokeStyle=wash;
   const alpha=ctx.globalAlpha;
   for(const [width,fade] of [[3,.12],[1.8,.26],[.75,1]]){
     ctx.lineWidth=width;ctx.globalAlpha=alpha*fade;ctx.stroke();
   }
   ctx.restore();
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(p[5]-p[3],p[4]-p[2]));
   ctx.scale(side*(right-left)/22,1);
   // One continuous tapered lash, including the lifted outer corner.
   ctx.fillStyle=skin==='claude'?'#713829':skin==='gpt'?'#583653':'#402438';
   ctx.beginPath();ctx.moveTo(-7.5,-.45);
   ctx.bezierCurveTo(-4,1.35,3,1.65,8.7,-2);
   ctx.bezierCurveTo(6,3.7,-4.9,4.6,-7.5,-.45);ctx.fill();
   ctx.translate(3,bottom-y);ctx.scale(1,.66);
   const blush=ctx.createRadialGradient(0,0,0,0,0,9);
   blush.addColorStop(0,'#ff867665');blush.addColorStop(1,'#ff9c8d00');
   disc(ctx,0,0,9,9,blush);ctx.restore();
 }
 ctx.restore();
}
function teaBody(slot,p,g){
 const image=residentPortrait(slot),f=spriteMetrics.get(image).frames[0];
 const key=outfitKey(slot),[x,y,,,,,,fabric,ink]=p;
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
   const back=residentPoseImage(slot,'rear'),b=spriteMetrics.get(back).frames[0];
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

// The cup lifts both forearms. Mask only the resting hands/cuffs, using
// the adjacent fold of each original skirt behind the moving wrist.
// Each half is measured from the centre of the front master, in art units.
const teaCuffs={
 glm:[26,39,134,146,94],qwen:[26,46,134,147,95],kimi:[23,43,134,146,94],
 grok:[27,44,137,149,96],doubao:[26,48,134,148,93],minimax:[25,42,135,149,94]
};
const teaMasters=new Map();
function cupMaster(slot,key){
 if(teaMasters.has(key))return teaMasters.get(key);
 const source=standingFront(slot),art=styleMakeCanvas(400,400),ctx=art.getContext('2d');
 ctx.drawImage(source,0,0);
 const [inner,outer,top,end]=teaCuffs[key];
 for(const side of [-1,1]){
   ctx.save();ctx.scale(2,2);ctx.translate(100,0);ctx.scale(side,1);
   ctx.beginPath();ctx.moveTo(inner-5,top-4);ctx.lineTo(outer-5,top-4);
   ctx.lineTo(outer,top+4);ctx.lineTo(outer,end);ctx.lineTo(inner,end);
   ctx.closePath();ctx.clip();
   ctx.clearRect(0,0,60,200);
   // Continue the same seam up to the elbow, tapering into the torso.
   // Do not reflect a second hem or a second tail behind the cup.
   ctx.scale(side,1);
   for(let row=0;row<2*(end-top+4);row++){
     const y=end-(row+1)*.5,delta=(end-y)*.83;
     ctx.drawImage(source,0,end*2,400,2,-100-side*delta,y,200,.55);
   }
   ctx.restore();
 }
 teaMasters.set(key,art);return art;
}
function teaHands(p,lift,age,raised=false){
 const [x,y,,,,,,cloth,ink,band]=p;
 const fabric=raised&&p===cups.qwen?'#514978':raised&&p===cups.kimi?'#292957':
    raised&&p===cups.minimax?'#ffd8df':cloth;
 if(!raised&&(p===cups.claude||p===cups.glm||p===cups.minimax)){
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
     if(raised){
       g.moveTo(19,24);g.quadraticCurveTo(28,42,20,41);g.quadraticCurveTo(17,41,12,v);
     }else{
       g.moveTo(18,17);g.quadraticCurveTo(25,33,19,34);g.quadraticCurveTo(16,34,12,v);
     }g.stroke();
   }
   line(g,23,23,21,30,'#ffffff66',2);
   if(raised){
     const cuff=lerp(v,41,.23);
     line(g,10,cuff+1,18,cuff-1,'#fff8eb',2.8);
     line(g,11,cuff+3,18,cuff+1,band,1.4);
     disc(g,22,35,1.6,1.6,'#ffd586',ink,.5);
   }else line(g,15,30,20,32,band,1.5);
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
 const key=outfitKey(slot),p=cups[key];
 if(!p)return false;
 const k=heldFrame(Math.min(3.4,age),dragonMotion.water);
 const lift=k/8,close=seatEase((lift-.60)/.36);
 const nominal=height/160;
 frontBody(slot,height,p,close,()=>teaHands(p,lift,age),!!frontCuts[key]);
 slot.teaTrace={key,k,close,rimOffset:(20-21*lift)*nominal};
 return true;
}
// Tea and rice use one portrait, with the same soles, face, hem and tail.
function frontBody(slot,height,p,closed,drawHands,raised=false){
 const unit=height/160;
 g.save();
 g.scale(unit*outfitBreadth(outfitKey(slot),'water'),unit);
 const key=outfitKey(slot);
 g.translate(-100+(frontCuts[key]?0:(100-p[0])*.6),-180);
 g.drawImage(raised?cupMaster(slot,key):standingFront(slot),0,0,200,200);
 teaFace(g,p,closed,key);
 if(raised)g.translate(100-p[0],teaCuffs[key][4]-p[1]);
 drawHands();
 g.restore();
}
function frontMeal(slot,height,age){
 const p=cups[outfitKey(slot)];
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
