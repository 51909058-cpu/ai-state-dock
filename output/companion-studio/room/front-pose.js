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
 const key=outfitKey(slot.id);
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
 const master={art:c,p,seats:[]};
 frontMasters.set(key,master);return master;
}
function seatedMaster(slot,step){
 const key=outfitKey(slot.id),m=portraitMaster(slot);
 if(frontCuts[key])return m.art;
 if(m.seats[step])return m.seats[step];
 const c=styleMakeCanvas(400,400),d=c.getContext('2d',{willReadFrequently:true});
 d.scale(2,2);
 const [x,y,,,,,,cloth,ink,trim]=m.p;
 const k=step/8;
 // Ease fabric toward the lap without resizing the crown, face or shoulders.
 const hip=142,hem=180-k*17,axis=100+(x-100)*.55;
 d.drawImage(m.art,0,0,400,hip*2,0,0,200,hip);
 d.drawImage(m.art,0,hip*2,400,(180-hip)*2,0,hip,200,hem-hip);
 const stockings={grok:'#53313e',glm:'#555264','gemini-starlight':'#765397',doubao:'#e3fcff',deepseek:'#fcf5ed',dsh:'#fff6e6'};
 const sock=stockings[key]||'#fff4ea',leather=key==='gpt'?'#ecdfff':trim;
 if(step){
   for(const sign of [-1,1]){
     d.save();d.translate(axis+sign*10,154);d.scale(sign,1);
     d.translate(0,8*(1-k));d.scale(.82+.18*k,.55+.45*k);
     const shade=d.createLinearGradient(-8,0,8,0);
     shade.addColorStop(0,cloth);shade.addColorStop(.38,sock);shade.addColorStop(.86,sock);shade.addColorStop(1,cloth);
     rect(d,-7,-2,15,24,7,shade,ink,1.2);
     disc(d,0,1,7.2,5.8,sock,ink,1);
     disc(d,0,4,6.7,4,sock);
     line(d,-5,10,6,10,trim,1.5);
     disc(d,.8,21,8.6,5.7,ink,ink,1.2);
     const shoe=d.createLinearGradient(0,13,0,25);
     shoe.addColorStop(0,ink);shoe.addColorStop(.36,leather);shoe.addColorStop(.69,leather);shoe.addColorStop(1,ink);
     disc(d,.8,19,8.3,5.9,shoe,ink,1.1);
     disc(d,0,14,5,2.2,sock,ink,.9);
     line(d,-4,15,5,15,leather,1.4);
     disc(d,5,15,1.25,1.25,'#ffe5a9',ink,.45);
     disc(d,-1.6,17,3.5,1.25,'#ffffff95');
     line(d,-5,22,5,22,'#fff6de78',.9);
     d.restore();
   }
 }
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
 m.seats[step]=styleRemember(c,key+'-front-lap');
 return c;
}
function frontSeat(slot,height,pivot){
 const m=portraitMaster(slot),key=outfitKey(slot.id);
 const k=seatEase((slot.position.sit-.24)/.66),step=Math.round(8*k);
 const w=height/160*outfitBreadth(key,'water'),u=height/160;
 const x=(-100+(frontCuts[key]?0:(100-m.p[0])*.6))*w,y=-height*pivot-20*u;
 const art=seatedMaster(slot,step);
 if(key==='gpt'&&apartment!=='quad'&&quotaSeated(slot.position)){
   if(!m.spent){
     m.spent=styleMakeCanvas(400,400);
     const layer=m.spent.getContext('2d');
     layer.drawImage(art,0,0);drawSpentEyes(layer,0,0,400,400);
   }
   g.drawImage(m.spent,x,y,200*w,200*u);
 }else g.drawImage(art,x,y,200*w,200*u);
 const bounds=[-height*.38,-height*pivot,height*.76,height];
 slot.uniformHeadTrace={art:residentStandardTags.get(art),body:bounds,frame:step,nominal:height};
 return bounds;
}
