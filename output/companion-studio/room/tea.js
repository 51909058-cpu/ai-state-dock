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

// Original wrist registration in 200-unit master space. Only the old
// sleeve is replaced. Continue the garment from below the wrist and the
// hair from just outside the elbow, keeping the background transparent.
// [inner, outer, top, bottom, mouthY, axis, shoulder, skirt edge at wrist]
const teaCuffs={
 glm:[23,43,122,147,92,100,15,33],qwen:[24,49,122,147,93,100,16,41],
 kimi:[22,46,122,147,93,100,15,37],grok:[25,44,124,149,95,100,17,41],
 doubao:[23,49,120,148,92,100,15,37],minimax:[25,43,120,150,94,100,15,31],
 'deepseek-amber':[24,40,110,126,87,97,13,30],
 'gemini-starlight':[21,37,111,136,88,93,13,22],
 gemini:[20,37,116,138,101,92,15,27]
};
const teaMasters=new Map();
function cupMaster(slot,key){
 if(teaMasters.has(key))return teaMasters.get(key);
 const source=standingFront(slot),cuff=teaCuffs[key];
 if(!cuff&&key!=='claude')return source;
 const art=styleMakeCanvas(400,400),ctx=art.getContext('2d');
 ctx.drawImage(source,0,0);
 if(key==='claude'){
   // The closed book covers the left half of the bodice. The original
   // right half has the matching seam, sash and cuff.
   ctx.save();ctx.beginPath();ctx.rect(123,209,66,56);ctx.clip();
   ctx.translate(378,0);ctx.scale(-1,1);ctx.drawImage(source,0,0);ctx.restore();
   ctx.save();ctx.scale(2,2);
   for(const side of [-1,1]){
     ctx.save();ctx.translate(94,0);ctx.scale(side,1);
     ctx.beginPath();ctx.moveTo(8,120);ctx.lineTo(24,118);ctx.lineTo(29,130);
     ctx.lineTo(15,136);ctx.lineTo(7,131);ctx.closePath();ctx.clip();
     ctx.drawImage(source,202,268,36,24,7,117,25,22);ctx.restore();
   }
   ctx.restore();
   teaMasters.set(key,art);return art;
 }
 const [inner,outer,top,end,,axis,shoulder,edge]=cuff;
 for(const side of [-1,1]){
   ctx.save();ctx.scale(2,2);ctx.translate(axis,0);ctx.scale(side,1);
   ctx.beginPath();ctx.moveTo(shoulder,top);ctx.lineTo(28,top);
   ctx.lineTo(outer,end-7);
   ctx.lineTo(outer,end-2);ctx.lineTo(Math.min(edge+1,outer),end);ctx.lineTo(inner,end);ctx.closePath();ctx.clip();
   ctx.clearRect(0,0,60,200);
   ctx.scale(side,1);
   const hair=!['grok','doubao','minimax'].includes(key);
   const short=key==='deepseek-amber';
   for(let y=top;y<end;y+=.5){
     const t=(end-y)/(end-top),hem=lerp(edge,shoulder+1,t);
     // A narrow sliver of the adjacent lock fills the space left by
     // the extended arm. Keep open air around the shorter hairstyles.
     if(hair){
       // Continue the locks until they curve back into the skirt.
       const taper=short?seatEase((t-.12)*2.6):1;
       const width=(outer-hem)*taper,trim=width*.48;
       const from=short?y-8:key==='glm'?y:y-4,edgeX=outer-(short?6:key==='gemini-starlight'?1:3);
       if(width>.25)ctx.drawImage(source,2*(axis+(side<0?-edgeX-trim:edgeX)),from*2,2*trim,1,
         side<0?-hem-width:hem,y,width,.5);
     }
     ctx.drawImage(source,2*(axis+(side<0?-edge:0)),2*end+Math.floor(t*5),edge*2,1,
       side<0?-hem:0,y,hem,.5);
   }
   ctx.restore();
 }
 teaMasters.set(key,art);return art;
}
// The forearm starts at the sleeve. Resolve the cuff from the grip,
// so it stays behind the fingers when the wrist turns.
function servingArm(p,side,hx,hy,lift,raised=false){
 const [x,y,,,,,,cloth,ink,band]=p;
 const fabric=raised&&p===cups.qwen?'#48467e':raised&&p===cups.kimi?'#2d2a5c':
   raised&&p===cups.minimax?'#ffe2e2':raised&&p===cups.glm?'#fff8f6':cloth;
 const ex=x+side*(22+2*lift),ey=y+(raised?38:31)-lift*(raised?6:5);
 const sx=x+side*18,sy=y+(raised?22:17);
 const dx=ex-hx,dy=ey-hy;
 const angle=Math.atan2(dy,dx),reach=Math.min(5,Math.hypot(dx,dy)*.65);
 const wx=hx+reach*Math.cos(angle),wy=hy+reach*Math.sin(angle);
 const silk=g.createLinearGradient(ex+side*7,ey,ex-side*7,ey);
 const fold=p===cups.glm?'#bbb4c6':p===cups.claude?'#dfb28b':p===cups['deepseek-amber']?'#c8875a':
   p===cups.doubao?'#bcc9f3':p===cups.minimax?'#eeb0b5':ink;
 silk.addColorStop(0,fold);silk.addColorStop(.43,fabric);silk.addColorStop(1,fabric);
 g.save();g.lineCap='round';g.lineJoin='round';
 g.beginPath();g.moveTo(sx,sy);g.quadraticCurveTo(ex,sy+5,ex,ey);
 g.quadraticCurveTo(ex,ey+3,wx,wy);
 for(const [color,size] of [[ink,14.5],[silk,12.5]]){
   g.lineWidth=size;g.strokeStyle=color;g.stroke();
 }
 line(g,ex-side*2,ey-6,ex,ey-3,'#ffffff66',1.3);
 g.save();g.globalAlpha*=.48;
 line(g,ex-side*3,ey+1,ex,ey,fold,1.3);g.restore();
 g.translate(wx,wy);g.rotate(angle);
 rect(g,-2.8,-6.1,5.7,12.2,2.4,'#fff5e6',ink);
 line(g,1.2,-4.2,1.2,4.2,band,1.2);
 g.restore();
}
function servingShadow(x,y,rx,ry){
 g.save();g.translate(x,y);g.scale(rx,ry);
 const shadow=g.createRadialGradient(0,0,0,.05,0,1);
 shadow.addColorStop(0,'#201322a6');shadow.addColorStop(.62,'#30182963');shadow.addColorStop(1,'#34172200');
 disc(g,0,0,1,1,shadow);g.restore();
}
// Wrap the fingers around the near edge. The thumb crosses the glaze.
function servingHand(x,y,side,ink){
 g.save();g.translate(x,y);g.scale(side,1);g.lineCap='round';
 servingShadow(-2,2,7,6);
 const skin=g.createLinearGradient(0,-4,0,5);
 skin.addColorStop(0,'#fff2e5');skin.addColorStop(.62,'#ffe4d3');skin.addColorStop(1,'#f7bda9');
 g.beginPath();g.moveTo(3,-3);
 g.bezierCurveTo(-1,-8,-6,-4,-4,-2);
 g.bezierCurveTo(-7,0,-5,4,-2,4.5);
 g.bezierCurveTo(4,6,7,1,3,-3);
 g.fillStyle=skin;g.fill();g.strokeStyle=ink;g.lineWidth=1;g.stroke();
 line(g,-4,-2,-1,-1,'#c77e6d',.7);
 line(g,-4,1,-2,1.6,'#e4a28a',.6);
 g.restore();
}
function teaHands(p,lift,age,raised){
 const [x,y]=p,ink=p[8],band=p[9];
 const cy=y+lerp(20,-1,lift);
 if(lift>.7){
   // Hide the open smile as the lips meet the rim, including when
   // the cup tips forwards and the rear rim becomes edge-on.
   g.save();g.globalAlpha*=seatEase((lift-.7)/.3);
   disc(g,x,y,6.5,5.3,p===cups.minimax||p===cups.grok?'#ffe4d9':'#ffebe4');g.restore();
 }
 // Tip the cup only once the rim has reached the lips. Its base then
 // rises towards the viewer while the point of contact stays still.
 const tip=drinkBeat(age).tilt,base=18-2.7*tip,rim=lerp(3.8,2,lift)-.95*tip;
 servingShadow(x,cy+base*.7,22,16);
 for(const d of [-1,1])servingArm(p,d,x+d*11,cy+base*.5,lift,raised);
 g.save();g.translate(x,cy);
 const glaze=g.createLinearGradient(-11,0,11,0);
 glaze.addColorStop(0,'#c8aba2');glaze.addColorStop(.36,'#fffdf2');
 glaze.addColorStop(.64,'#fff8df');glaze.addColorStop(1,'#b68f82');
 disc(g,0,base-1,6,1.7+tip,'#e7d8c4',ink,1);
 g.beginPath();g.moveTo(-11,0);g.quadraticCurveTo(-10,base,0,base);
 g.quadraticCurveTo(10,base,11,0);g.closePath();
 g.fillStyle=glaze;g.fill();g.strokeStyle=ink;g.lineWidth=1.1;g.stroke();
 g.beginPath();g.moveTo(-7,base*.66);g.quadraticCurveTo(0,base*.88-tip*4,7,base*.66);
 g.strokeStyle=band;g.lineWidth=1.8;g.stroke();
 disc(g,0,0,11,rim,'#fff3df',ink,1.1);
 if(rim>1.1){
   disc(g,0,.3,9,rim-.9,'#ae5725');
   line(g,-4,-.2,-1,-.4,'#f6cd7d',.8);
 }
 disc(g,0,base*.39,1.6,1.6,band);
 drinkSteam(age,{steam:'#fff6e1'},.85*(1-lift));
 for(const d of [-1,1])servingHand(d*10.4,base*.5,d,ink);
 g.restore();
}
// Register the 192-unit source on the exact idle cel used by portraitMaster.
// Blink only the eye area. The other cels move the head, hem and horns.
function dragonFrontAction(slot,height,closed,paint){
 drawFrontLayers(slot,height,()=>{
   g.drawImage(standingFront(slot),0,0,200,200);
   g.translate(100,20);g.scale(160/176,160/176);g.translate(-96,-10);
   if(closed){
     g.save();g.beginPath();g.roundRect(61,68,58,27,8);g.clip();
     g.drawImage(dragonSheets.get('idle'),8*192+61,71,58,27,61,68,58,27);
     g.restore();
   }
   paint();
 });
}
function paintDragonCup(slot,height,age){
 const water=dragonSheets.get('water');
 const phase=Math.min(3.4,age),k=heldFrame(phase,dragonMotion.water);
 const lift=seatEase((phase-.28)/.64)*(1-seatEase((phase-2.12)/.76));
 dragonFrontAction(slot,height,k>=6,()=>{
   // Intermediate water cels contain two cups. Use the intact grip and
   // both hanging sleeves in frame 4, with the waist behind them.
   const raised=()=>g.drawImage(water,4*192,0,192,192,0,0,192,192);
   g.save();g.beginPath();g.moveTo(78,117);g.lineTo(94,117);
   g.lineTo(108,140);g.lineTo(86,142);g.lineTo(69,139);g.closePath();g.clip();
   raised();g.restore();
   g.translate(1.5*(1-lift),17.5*(1-lift));
   servingShadow(87,113,18,9);
   g.beginPath();
   g.moveTo(75,99);g.lineTo(76,95);g.quadraticCurveTo(86,91,97,95);
   g.lineTo(97,99);g.quadraticCurveTo(122,106,121,143);
   g.quadraticCurveTo(98,142,94,114);
   g.lineTo(80,114);g.quadraticCurveTo(76,141,55,143);
   g.quadraticCurveTo(52,109,75,99);
   g.closePath();g.clip();raised();
 });
 slot.teaTrace={key:'gpt',k,close:Number(k>=6),rimOffset:(16.5-17.5*lift)*height/176};
}
function paintFrontTea(slot,height,age){
 const key=outfitKey(slot),p=cups[key];
 if(!p)return false;
 const k=heldFrame(Math.min(3.4,age),dragonMotion.water);
 const lift=k/8,close=seatEase((lift-.60)/.36);
 const nominal=height/160;
 frontBody(slot,height,p,close,()=>teaHands(p,lift,age,!!frontCuts[key]),!!frontCuts[key],true);
 slot.teaTrace={key,k,close,rimOffset:(20-21*lift)*nominal};
 return true;
}
// Tea and rice use one portrait, with the same soles, face, hem and tail.
function frontBody(slot,height,p,closed,drawHands,raised=false,holding=raised){
 const key=outfitKey(slot);
 drawFrontLayers(slot,height,()=>{
   g.drawImage(holding?cupMaster(slot,key):standingFront(slot),0,0,200,200);
   teaFace(g,p,closed,key);
   if(raised)g.translate(100-p[0],teaCuffs[key][4]-p[1]);
   drawHands();
 });
}
function frontMeal(slot,height,age){
 const p=cups[outfitKey(slot)];
 if(!p)return false;
 const {lift,scoop,chew,bite,phase,active}=riceMealPose(age);
 const closed=seatEase((lift-.68)/.32);
 // After the bite, clear the lips before chewing. The spoon returns
 // empty. At the end of the third bite leave the bowl empty, too.
 const transfer=active?seatEase((phase-1.27)/.19):0;
 const retreat=transfer*lift;
 const taken=!active&&age>=10.24?3:bite-1+(active?seatEase((phase-.46)/.38):0);
 frontBody(slot,height,p,closed,()=>{
   const [x,y]=p,ink=p[8],band=p[9];
   const bx=x+6,by=y+24-2*lift;
   const tipX=lerp(bx-5,x,lift)+scoop*3-7*retreat;
   const tipY=lerp(by-4,y,lift)+scoop*4+8*retreat;
   const gripX=tipX-19-3*lift,gripY=tipY+7*lift-5;
   if(retreat>0){
     g.save();g.globalAlpha*=retreat;
     disc(g,x,y,6,4.7,p===cups['deepseek-amber']?'#ffe2d4':'#ffebe4');
     disc(g,x,y+chew,1.7+chew,.55,'#b27162');g.restore();
   }
   g.lineCap='round';
   servingShadow(bx,by+10,23,13);
   servingArm(p,1,bx+15,by+7,.12*lift);
   servingArm(p,-1,gripX,gripY,lift);
   g.save();g.translate(bx,by);
   const glaze=g.createLinearGradient(-17,0,17,0);
   glaze.addColorStop(0,p===cups.dsh?'#bca78c':'#bac6df');glaze.addColorStop(.4,'#fffef4');glaze.addColorStop(1,p===cups.dsh?'#cfbfa7':'#b2c0db');
   rect(g,-8,12,16,4,2,band,ink,1);
   g.beginPath();g.moveTo(-18,0);g.bezierCurveTo(-16,19,16,19,18,0);g.closePath();
   g.fillStyle=glaze;g.fill();g.strokeStyle=ink;g.lineWidth=1.4;g.stroke();
   disc(g,0,0,18,5,band,ink,1);disc(g,0,0,16.7,4.1,'#d4c3a9');
   if(taken<3){
     const amount=7.3-1.7*taken;
     g.save();g.globalAlpha*=Math.min(1,(3-taken)*3);
     disc(g,0,-1,15,amount,'#fffef1','#d2c5af',.7);
     for(let i=-2;i<=2;i++)disc(g,i*5,-amount*(1-.12*i*i),3,1.7,'#fffdf4');
     g.restore();
   }
   g.beginPath();g.arc(0,-16,26,1.12,2.02);g.strokeStyle=band;g.lineWidth=1.8;g.stroke();
   servingHand(15,6,1,ink);g.restore();
   servingShadow(tipX,tipY+2,8,4);
   line(g,gripX-4,gripY-1,tipX,tipY,ink,4);line(g,gripX-4,gripY-1,tipX,tipY,'#efbb79',2);
   disc(g,tipX,tipY,5,2.6,'#dbac75',ink,1);
   if(active&&phase>.26&&phase<1.46){
     g.save();g.globalAlpha*=seatEase((phase-.26)/.17)*(1-transfer);
     disc(g,tipX,tipY-2,4.4,2.6,'#fffdf4','#cebb9f',.6);g.restore();
   }
   // The near mound occludes the dipping spoon, then reveals it.
   if(scoop>0){
     g.save();g.globalAlpha*=scoop;
     disc(g,tipX,tipY+2,6,2.6,'#fffef1');g.restore();
   }
   servingHand(gripX,gripY,-1,ink);
 },false,true);
 return true;
}
