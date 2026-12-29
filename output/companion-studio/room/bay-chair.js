function baySlide(site,p){
  // Pull out, pause to enter through the open front, then move in together.
  const slide=seatEase((p-.025)/.32)*(1-seatEase((p-.68)/.32));
  return [sx(site.slide[0])*slide,sy(site.slide[1])*slide];
}
function bayChairLayers(plan,layers,site,mask){
  const sitter=slots.find(s=>s.id&&s.position.node==='desk0');
  const [dx,dy]=baySlide(site,sitter?.position.sit||0);
  const at=draw=>()=>{
    g.save();g.translate(dx,dy);draw();g.restore();
  };
  // Exactly one far arm, permanently behind the actor. Each spindle and the
  // right arm are painted separately. No background pixels inside the gaps.
  layers.push([sy(site.support[1])-4,at(()=>bayChairBase(site))]);
  if(mask)layers.push([sy(site.backDepth),at(()=>bayChairFront(site,mask))]);
}
function bayMaterial(x1,y1,x2,y2,colors){
 const fill=g.createLinearGradient(x1,y1,x2,y2);
 colors.forEach((col,i)=>fill.addColorStop(i/(colors.length-1),col));return fill;
}
function bayTimber(part,kind,g){
 const xy=part.map(([x,y])=>[sx(x),sy(y)]),[a,b]=xy;
 const horizontal=kind!=='upright';
 const [u,v]=a,[x,y]=b;
 let fill;
 if(horizontal){
   const left=xy.reduce((a,b)=>b[0]<a[0]?b:a);
   const slope=0;
   const start=Math.min(...xy.map(([xx,yy])=>yy-(xx-left[0])*slope));
   const end=Math.max(...xy.map(([xx,yy])=>yy-(xx-left[0])*slope));
   fill=bayMaterial(left[0],start,left[0]-(end-start)*slope,end,['#ad642d','#fbd494','#d99a59','#bd7537','#844422','#713818']);
 }else{
   const [X,Y]=xy[xy.length-1];
   const slope=(X-u)/(Y-v);
   fill=bayMaterial(u,v,x,v-(x-u)*slope,['#693319','#a55d29','#de9d5c','#f7c985','#c07b3f','#8e4b24']);
 }
 const path=polygon(part);g.lineJoin='round';g.lineCap='round';
 g.fillStyle=fill;g.fill(path);g.strokeStyle='#593115bc';g.lineWidth=.75;g.stroke(path);
 if(!horizontal){
   const [X,Y]=xy[xy.length-1];
   line(g,u+(x-u)*.58,v+1,X+(x-u)*.63,Y-2,'#ffdd9866',.56);
 }
}
function bayChairBase(site){
 g.save();g.scale(WIDTH/800,HEIGHT/480);
 const shape=(points,fill,stroke='#683617',lw=.75)=>{
   g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();
   g.fillStyle=fill;g.fill();g.lineWidth=lw;g.strokeStyle=stroke;g.stroke();
 };
 const wood=(x,y,u,v,w)=>{
   const m=(u-x)/(v-y);
   shape([[x-w,y],[x+w,y],[u+w*.53,v],[u-w*.55,v]],
    bayMaterial(x-w,y,x+w,y-2*w*m,['#643214','#a8622b','#d79049','#ffcb81','#ab5d26']));
   line(g,x+w*.4,y+2,u+w*.28,v-1,'#ffe4a68f',.75);
   ellipse(g,u,v+.6,4.9,1.7,'#532b1d88');
 };
 // The seat, screen and keyboard share one vertical axis. Feet are drawn
 // behind the cushion, so a front-facing chair has no loose shoe overlay.
 g.save();g.translate(173,339);g.scale(1,.21);
 const shade=g.createRadialGradient(0,0,1,0,0,79);
 shade.addColorStop(0,'#432517ab');shade.addColorStop(1,'#44251a00');
 g.fillStyle=shade;g.fillRect(-80,-80,160,160);g.restore();
 for(const [x,y] of [[127,356],[219,356],[141,329],[205,329]]){
   line(g,x,y,x-30,y+6,'#4b260f38',3);
 }
 wood(144,274,141,329,3.3);wood(202,274,205,329,3.3);
 wood(135,292,127,356,4.4);wood(211,292,219,356,4.4);
 for(const [x,dir] of [[127,1],[219,-1]]){
   line(g,x-2,354,x+2,354,'#eabc73',2);
   line(g,x+dir-2,349,x+dir+2,349,'#8c4a18',1.6);
 }
 shape([[129,290],[217,290],[215,304],[202,306],[144,306],[131,304]],
   bayMaterial(170,290,170,306,['#ffca7a','#bd7838','#a15b23','#69401e']));
 shape([[129,286],[140,268],[146,265],[200,265],[206,268],[217,286],[216,296],[207,299],[139,299],[130,296]],
   bayMaterial(173,266,173,299,['#ad8063','#f7e7c8','#ffefca','#e3c299','#af8561']),'#83532c');
 line(g,133,291,213,291,'#fff4ce9c',1);
 g.restore();
 for(const [i,p] of site.farArm.entries())bayTimber(p,i===2?'arm':'upright',g);
 // A soft contact patch beneath the hips, painted before the skirt.
 const a=slots[0].position;
 if(a.node==='desk0'&&a.sit>.48){
   g.save();g.globalAlpha*=seatEase((a.sit-.48)/.20);
   ellipse(g,sx(site.support[0]),sy(site.support[1])+5,42,9,'#51240f62');g.restore();
 }
}
// Rasterize the timber and its alpha together. Re-clipping overlapping paths
// after every fractional translation causes single-pixel edge flicker on some
// canvas backends. One transparent 3× plate follows the slide at all scales.
const bayFrontPlates=new WeakMap();
function bayChairFront(site,mask){
 let plate=bayFrontPlates.get(mask);
 if(!plate){
   plate=styleMakeCanvas(420,300);
   const d=plate.getContext('2d');
   d.scale(3,3);d.translate(-104,-220);d.scale(800/WIDTH,480/HEIGHT);
   d.clip(mask);
   // Near arm passes in front of the sitter, but terminates behind the back posts.
   for(const i of [8,9,10,0,1,2,3,4,5,6,7])bayTimber(site.backrest[i],
     i===6?'top':i===7?'bottom':i===10?'arm':'upright',d);
   d.scale(WIDTH/800,HEIGHT/480);
   for(const [x,y] of [[131,242],[215,242],[132,297],[214,297]]){
     ellipse(d,x,y,1.5,1.5,'#754322');
     ellipse(d,x+.3,y-.4,1,1,'#efc38a');
   }
   bayFrontPlates.set(mask,plate);
 }
 g.save();g.scale(WIDTH/800,HEIGHT/480);g.imageSmoothingQuality='high';
 g.drawImage(plate,104,220,140,100);g.restore();
}

// Move the knee in front of the cushion before lowering the shoe. Work in
// the source orientation, separately for each skirt. Registration above
// the knee and the shoe artwork stay rigid. Cache once for each sheet.
const bayShins={
 doubao:[130,144,161,74,100,10,13],
 minimax:[134,148,167,76,99,14,7],
 deepseek:[132,148,166,72,102,16,27],
 dsh:[132,146,164,71,97,12,25],
 'deepseek-amber':[140,158,171,69,101,13,18]
};
function bayLowerLegs(sheet,key){
 return styleCache(sheet,'chair-knee',()=>{
   const [hip,knee,ankle,side,stop,reach,drop]=bayShins[key];
   const cell=sheet.height,h=cell+drop,c=styleMakeCanvas(sheet.width,h),d=c.getContext('2d');
   d.drawImage(sheet,0,0);const raw=d.getImageData(0,0,c.width,h),out=d.getImageData(0,0,c.width,h);
   for(let offset=0;offset<c.width;offset+=cell){
     for(let x=0;x<stop;x++)for(let y=hip;y<h;y++){
       const t=seatEase((stop-x)/(stop-side+reach));
       const down=drop*t,low=knee+down*.17;
       const v=y<low?lerp(hip,knee,(y-hip)/(low-hip)):y<ankle+down?
         lerp(knee,ankle,(y-low)/(ankle+down-low)):y-down;
       const u=x+reach*seatEase((v-hip)/(knee-hip))*t;
       const ix=Math.floor(u),iy=Math.floor(v),a=u-ix,b=v-iy;
       const n=4*(offset+ix+iy*c.width),o=4*(offset+x+y*c.width),line=4*c.width;
       for(let ch=0;ch<4;ch++){
         const j=n+ch;
         out.data[o+ch]=lerp(lerp(raw.data[j],raw.data[j+4],a),
           lerp(raw.data[j+line]||0,raw.data[j+line+4]||0,a),b);
       }
     }
   }
   d.putImageData(out,0,0);
   const m=spriteMetrics.get(sheet);
   spriteMetrics.set(c,{...m,frames:m.frames.map(f=>({...f,left:Math.max(0,f.left-reach),bottom:f.bottom+drop}))});
   return standardArtTag(c,key+'-bay-typing');
 });
}

// The central bun, nape and skirt centre in each back cel share the desk
// axis. Exclude the tail from the measured width and the point of balance.
const bayPins={deepseek:[88,172],dsh:[88,172],'deepseek-amber':[89,173]};
function paintBayChairActor(slot,site,state,t){
 const a=slot.position,step=a.sit,key=outfitKey(slot),[hx,hy]=bayPins[key];
 const H=residentStandardContext.nominal;
 const [ox,oy]=baySlide(site,step),seatX=sx(site.support[0])+ox,seatY=sy(site.support[1])+oy;
 const approach=seatEase(step/.34),cross=seatEase((step-.34)/.32);
 const bend=seatEase((step-.38)/.32);
 const x=lerp(lerp(a.x,sx(site.entry[0]),approach),seatX,cross);
 const footY=lerp(a.y,sy(site.entry[1]),approach);
 const hipY=lerp(footY-H*.23,seatY,bend);
 const play=a.activity==='pcgame',typing=step>.99&&(WORK.has(state)||play);
 const sheet=residentPoseImage(slot,'desk-straight'),metrics=spriteMetrics.get(sheet);
 const press=hand=>typing?deskKeystroke(t,0,state,play,hand):0;
 const frame=Math.round(press(0)*(metrics.frames.length-1));
 const f=metrics.frames[frame],u=H/sheetSpan(key,sheet,metrics),w=u*outfitBreadth(key,'desk-straight');
 const sole=hipY+(f.bottom-hy)*u,top=hipY+(f.top-hy)*u;
 slot.seatProp=null;slot.bayStoolTrace=null;slot.anchorMemory=null;
 slot.drawnX=x;slot.drawnTop=top;slot.drawnBottom=sole;slot.drawnHeight=sole-top;
  const bendPose=seatedProjection(slot,'back',true,H);
  projectSeatBounds(slot,bendPose);
 hitAreas.push({key:rosterKey(slot),x:x-H*.46,y:slot.drawnTop,width:H*.92,height:(bendPose?slot.drawnHeight:H)+10});
 // The keyboard is in front of the hands and on the far side of the hair.
 const reach=Math.min(H*.087,sx(site.surface[2])*.55);
 const handX=x+reach,handY=hipY-sy(site.support[1]-site.surface[1])+press(1)*1.25;
 slot.bayChairTrace={x,hipY,seatX,seatY,ox,oy,step,handX,handY,frame,art:residentStandardTags.get(sheet)};
 g.save();
 if(state==='unknown'||state==='expired')g.globalAlpha=state==='expired'?.56:.7;
 if(step<.61)ellipse(g,x,footY,H*.29,4,'rgba(37,24,43,'+(.26*(1-seatEase((step-.28)/.33)))+')');
 if(step<.21){
   g.translate(x,footY);
   const side=residentPoseImage(slot,'walk');
   fitSprite(side,cleanStrideFrame(step*31/16),H,.45);
 }else{
   const lower=seatEase((step-.26)/.43);
   const pivot=lerp(footY-H*.115,hipY,lower);
   rearFootwork(slot,H,step,x,footY,pivot);
   if(step>.91){
     for(const side of [-1,1]){
       const dx=x+side*reach,dy=side>0?handY:handY+(press(0)-press(1))*1.25;
       line(g,x+side*H*.18,hipY-H*.26,dx,dy,'#fff2dc',6);
       ellipse(g,dx,dy,4.6,3.3,'#ffd4bd');
     }
   }
   g.translate(x,pivot);
   const nod=typing?(.55*press(0)+.42*press(1)):0;
   drawSeatProjection(rearSeatCel(sheet,1),f.start+f.left,f.top,f.right-f.left,f.bottom-f.top,
     (f.left-hx)*w,(f.top-hy)*u+nod,(f.right-f.left)*w,(f.bottom-f.top)*u,bendPose);
   slot.uniformHeadTrace={art:residentStandardTags.get(sheet),frame,nominal:H};
 }
 g.restore();
 return true;
}
