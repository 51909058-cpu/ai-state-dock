// Draw from the shutter's clean scene only. Never read a live canvas, album
// title, dialogue, resident alias, profile, ledger or other session metadata.
const instantCard=(()=>{
 const skies={
   morning:['晴昼','给你留了靠窗的位置。','#b26617','M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0'],
   sunset:['黄昏','今天的晚霞，像一颗橘子糖。','#bb5439','M2 17h20M6 21h12M5 14a7 7 0 0 1 14 0M12 2v2M3 6l2 2m14 0 2-2'],
   night:['星夜','灯还亮着，坐一会儿吧。','#565781','M20 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 11 12ZM17 2v7m-3.5-3.5h7'],
   rain:['雨天','听，雨点在敲窗。','#236986','M6 15a4 4 0 1 1 .5-8 6 6 0 0 1 11.5 1 3.5 3.5 0 0 1 0 7H6ZM8 18l-1 2m6-2-1 3m5-3-1 2']
 };
 const ink='#215657',teal='#177d7b',gold='#e69039',paper='#fffdf4';
 function disc(ctx,x,y,r,color){
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
 }
 function letter(ctx,text,x,y,size,color,align='left',width=1200){
   ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';
   ctx.font='600 '+size+'px "Segoe UI","Microsoft YaHei UI",sans-serif';
   ctx.fillText(text,x,y,width);
 }
 function badge(ctx,id,x,face){
   const [label,tint]=id==='dsh'?['DSH','#dfc9a8']:CAST[id];
   const y=851;
   disc(ctx,x,y+3,61,'#67532b22');
   disc(ctx,x,y,61,tint);
   disc(ctx,x,y,57,paper);
   ctx.save();
   disc(ctx,x,y,53,tint+'66');ctx.clip();
   ctx.drawImage(face||portraitMaster({id}).art,69,30,256,256,x-54,y-54,108,108);
   ctx.restore();
   letter(ctx,label,x,938,25,ink,'center',135);
 }
 function brand(ctx){
   ctx.save();ctx.translate(53,998);ctx.scale(1.45,1.45);
   disc(ctx,33,18,12,gold);
   ctx.fillStyle=teal;
   ctx.fill(new Path2D('M3 38Q3 19 23 20C37 21 45 35 53 23C48 19 48 13 52 10Q58 12 60 17L65 13Q67 20 61 23C48 47 15 54 3 38M2 48Q30 57 52 38Q33 63 2 48'));
   disc(ctx,16,32,2.7,paper);
   ctx.restore();
   letter(ctx,I18n.t('栖光工作室'),163,1042,33,ink,'left',226);
 }
 function summary(ctx,counts){
   const n=k=>Number.isSafeInteger(counts?.[k])&&counts[k]>0?counts[k]:0;
   const rows=[['完成轮次',n('rounds')],['互动次数',n('pat')+n('praise')+n('orders')],
     ['猜拳局数',n('win')+n('loss')+n('draw')],['拍照次数',n('photos')]];
   rows.forEach(([label,value],i)=>{
     const x=510+i*205;
     ctx.fillStyle='#dcd9c6';ctx.fillRect(x-103,1011,2,62);
     letter(ctx,String(value),x,1024,40,teal,'center',180);
     letter(ctx,I18n.t(label),x,1069,23,'#576d67','center',190);
   });
 }
 function render(card,options={}){
   const c=document.createElement('canvas');
   c.width=1280;c.height=1120;
   const ctx=c.getContext('2d');
   const wash=ctx.createLinearGradient(0,0,420,c.height);
   wash.addColorStop(0,'#fff6df');wash.addColorStop(.7,paper);wash.addColorStop(1,'#fcf5e4');
   ctx.fillStyle=wash;ctx.fillRect(0,0,c.width,c.height);
   ctx.strokeStyle='#d0c7ac';ctx.lineWidth=2;ctx.strokeRect(1,1,1278,1118);
   ctx.strokeRect(49,49,1182,710);
   ctx.drawImage(card.image,50,50,1180,708);

   const [sky,line,color,mark]=Object.hasOwn(skies,card.sky)?skies[card.sky]:skies.morning;
   const date=/^\d{4}-\d{2}-\d{2}$/.test(card.date)?card.date.replaceAll('-','.'):'';
   const y=options.line?840:872;
   letter(ctx,date,56,y,56,ink);
   const label=I18n.t(sky);
   ctx.font='600 30px "Segoe UI","Microsoft YaHei UI",sans-serif';
   const width=ctx.measureText(label).width+91;
   ctx.beginPath();ctx.roundRect(385,y-31,width,62,31);ctx.fillStyle=color+'17';ctx.fill();
   ctx.save();ctx.translate(403,y-18);ctx.scale(1.5,1.5);ctx.strokeStyle=color;
   ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=1.8;ctx.stroke(new Path2D(mark));ctx.restore();
   letter(ctx,label,453,y,30,color);
   if(options.line)letter(ctx,line,57,916,35,'#635849','left',575);
   const ids=card.ids.filter(id=>typeof id==='string'&&(id==='dsh'||Object.hasOwn(CAST,id))).slice(0,4);
   ids.forEach((id,i)=>badge(ctx,id,1150-146*(ids.length-1-i),card.faces?.[i]));

   ctx.beginPath();ctx.moveTo(53,976);ctx.lineTo(1227,976);ctx.setLineDash([6,8]);
   ctx.strokeStyle='#d5c7ac';ctx.stroke();ctx.setLineDash([]);
   brand(ctx);
   if(options.summary)summary(ctx,card.counts);
   else{
     // A strip of film stock colours doubles as the print's maker mark.
     const colors=['#225458',teal,'#9acbb7','#efc266','#ef9350','#c45940'];
     colors.forEach((color,i)=>{
       ctx.fillStyle=color;ctx.fillRect(961+i*44,1024,44,34);
     });
   }
   return c;
 }
 return {render};
})();
