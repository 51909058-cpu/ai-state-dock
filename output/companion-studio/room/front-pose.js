// One unscaled 200-unit master per outfit. Soles 180, crown 20.
// Cut by the original outline of each costume. The new front cels already
// include relaxed arms, embroidery and shoes. No second pair of hands.
const relaxedSheets=[];
const frontCuts={
 // row, left, top, width, height, face axis, authored width compensation
 glm:[0,50,38,620,702,355,.984],
 qwen:[0,755,28,579,712,1053,1.016],
 kimi:[0,1399,33,610,707,1699,1.016],
 grok:[1,40,20,621,724,358,1.014],
 doubao:[1,787,48,531,696,1020,1.105],
 minimax:[1,1459,20,497,724,1725,.976]
};
function relaxedPortrait(ctx,key){
 const [row,x,y,w,h,axis,fit]=frontCuts[key];
 const u=160/h;
 ctx.drawImage(relaxedSheets[row],x-3,y-3,w+6,h+6,100-(axis-x+3)*u*fit,20-u*3,(w+6)*u*fit,(h+6)*u);
}
const frontMasters=new Map();
const dragonFront=[95,100,79,88,111,88,15,'#fff4e9','#655179','#bb9ecb'];
function portraitMaster(slot){
 const key=outfitKey(slot);
 if(frontMasters.has(key))return frontMasters.get(key);
 const p=cups[key]||dragonFront,c=styleMakeCanvas(400,400),d=c.getContext('2d',{willReadFrequently:true});
 d.scale(2,2);
 if(key==='gpt'){
   const im=dragonSheets.get('idle'),f=spriteMetrics.get(im).frames[0];
   const w=f.right-f.left,h=f.bottom-f.top;
   d.drawImage(im,f.left,f.top,w,h,100-80*w/h,20,160*w/h,160);
 }else if(frontCuts[key])relaxedPortrait(d,key);
 else teaBody(slot,p,d);
 styleRemember(c,key+'-front-master');
 const master={art:c,p};
 frontMasters.set(key,master);return master;
}
// Every portrait already includes its own feet. Keep that one pair at
// all bend angles, including the first and last frames of the turn.
function seatedMaster(slot){
 const m=portraitMaster(slot),key=outfitKey(slot);
 if(key!=='claude')return m.art;
 if(!m.lap){
   const c=styleMakeCanvas(400,400),d=c.getContext('2d',{willReadFrequently:true});
   const [x,y,,,,,,cloth,ink,trim]=m.p;
   d.drawImage(m.art,0,0);
   d.scale(2,2);
   drawLapHands(d,key,x,y,cloth,ink,trim);
   m.lap=styleRemember(c,key+'-front-lap');
 }
 return m.lap;
}
function drawLapHands(d,key,x,y,cloth,ink,trim){
 // Hands in the lap cover the held accessory on the source illustration.
 if(key==='claude'){
   const top=y+10;
   const wash=d.createLinearGradient(x-22,0,x+22,0);
   wash.addColorStop(0,trim);wash.addColorStop(.5,cloth);wash.addColorStop(1,trim);
   rect(d,x-18,top,36,31,10,wash,ink,1);
   for(const sign of [-1,1]){
     d.save();d.translate(x,top);d.scale(sign,1);
     const sleeve=d.createLinearGradient(8,5,26,27);
     sleeve.addColorStop(0,trim);sleeve.addColorStop(.38,cloth);sleeve.addColorStop(.78,cloth);sleeve.addColorStop(1,trim);
     d.lineCap='round';
     for(const [stroke,w] of [[ink,17],[sleeve,14]]){
       d.beginPath();d.moveTo(17,5);d.quadraticCurveTo(30,23,10,24);d.strokeStyle=stroke;d.lineWidth=w;d.stroke();
     }
     line(d,18,7,22,12,'#fff9de87',1.5);
     line(d,18,18,20,28,trim,1.1);
     line(d,14,18,16,30,trim,2);disc(d,6,24,7,5.6,'#ffe2cb',ink,1);
     d.restore();
   }
   for(const side of [-1,1]){
     disc(d,x+side*6,top+6,5,3.6,trim,ink,.7);
     line(d,x+side*2,top+8,x+side*5,top+14,trim,2.2);
   }
   disc(d,x,top+6,3,3,'#ffdc88',ink,1);
   disc(d,x-1,top+5,1,1,'#fff9ef');
 }
}
// Composite the drawing, fingers and props in the original coordinate
// system first. A single reusable surface also handles closed-eye frames.
let frontLayerContext;
function drawFrontLayers(slot,height,paint){
 const main=g;
 const layer=frontLayerContext??=styleMakeCanvas(400,400).getContext('2d');
 layer.clearRect(0,0,400,400);
 layer.save();
 try{
   g=layer;g.scale(2,2);paint();
 }finally{
   layer.restore();g=main;
 }
 drawFrontArt(slot,layer.canvas,height);
}
// Every action uses this outfit's original standing portrait transform.
// Only the lower body passes through the seated knee projection.
function drawFrontArt(slot,art,height,bottom=0,bend=null){
 const key=outfitKey(slot),m=portraitMaster(slot),unit=height/160;
 const w=unit*outfitBreadth(key,'water');
 const axis=-100+(frontCuts[key]?0:(100-m.p[0])*.6),x=axis*w,y=bottom-180*unit;
 if(bottom===0&&!bend){
   // Match the original portrait's canvas operations, down to subpixel rounding.
   g.save();g.scale(w,unit);g.translate(axis,-180);
   g.drawImage(art,0,0,200,200);g.restore();
 }else drawSeatProjection(art,0,0,400,400,x,y,200*w,200*unit,bend,0,40,320);
 const bounds=[x,bottom-height+(bend?.drop||0),200*w,height-(bend?bend.drop+bend.lift:0)];
 slot.uniformHeadTrace={art:residentStandardTags.get(art)||key+'-front',body:bounds,
   nominal:height,angle:'front',frame:0};
 return bounds;
}
function frontSeat(slot,height,pivot){
 const m=portraitMaster(slot),key=outfitKey(slot);
 const k=seatEase((slot.position.sit-.24)/.66),step=Math.round(8*k);
 let art=affection.portrait(slot,seatedMaster(slot,step));
 if(key==='gpt'&&apartment!=='quad'&&quotaSeated(slot.position)){
   if(!m.spent){
     m.spent=styleMakeCanvas(400,400);
     const layer=m.spent.getContext('2d');
     layer.drawImage(art,0,0);drawSpentEyes(layer,0,0,400,400);
   }
   art=m.spent;
 }
 const bend=residentStandardContext?.seatBend;
 drawFrontArt(slot,art,height,height*(1-pivot),bend);
 // Cards and handhelds are anchored on the rigid torso, not the new soles.
 const bounds=[-height*.38,-height*pivot+(bend?.drop||0),height*.76,height];
 slot.uniformHeadTrace.frame=step;
 return bounds;
}

// Floor gestures share one upright portrait. The six relaxed originals
// carry a raised centre hem. Lower just the central pleat in front of
// the knees. The hip, side seams, boots and all portrait registration stay put.
const floorArt=new Map();
const standingPleats={
 glm:[99,154,7,15],qwen:[99,151,8,17],kimi:[99,150,8,17],
 grok:[100,142,12,21],doubao:[101,137,5,20],minimax:[99,142,9,22]
};
function standingFront(s){
 const key=outfitKey(s),master=portraitMaster(s).art;
 if(!frontCuts[key])return master;
 if(floorArt.has(key))return floorArt.get(key);
 const [axis,hem,drop,span]=standingPleats[key],art=styleMakeCanvas(400,400);
 const d=art.getContext('2d');
 d.drawImage(master,0,0);
 for(let i=-span*2;i<=span*2;i++){
   const u=i/(2*span),x=2*axis+i;
   const shift=Math.round(2*drop*seatEase((1-Math.abs(u))/.50));
   if(!shift)continue;
   const end=2*hem+Math.round(5*u*u),start=end-28;
   d.drawImage(master,x,start,1,28, x,start,1,28+shift);
 }
 floorArt.set(key,art);return art;
}
