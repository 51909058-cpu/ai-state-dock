// Measured on the original 240px studio profiles, before mirroring.
// [cushion contact x/y, near fingertip x/y, far fingertip x/y].
// Keep the chair fixed. Derive the body scale from the cushion/keyboard pair.
const profileLandmarks={
  gpt:    [124,202,51,130,70,121],
  glm:    [119,204,48,128,65,119],
  qwen:   [123,209,53,132,74,123],
  kimi:   [126,205,45,131,66,120],
  minimax:[121,195,52,126,70,116],
  doubao: [120,196,49,127,70,116],
  grok:   [125,209,47,131,68,122],
  dsh:    [121,201,50,127,69,117]
};
// GPT's 240 px left-facing work pose, before mirroring. The heel is at
// x=81, sole at y=232. Keep the arms, seat contact and tail registered.
// Bend the skirt at the lap and lower the shins above the rigid shoes.
function seatedLegs(raw,dx,dy){
  return styleCache(raw,'legs/'+dx+'/'+dy,()=>{
    const w=raw.width,h=raw.height;
    const pose=styleMakeCanvas(w,h+dy),q=pose.getContext('2d');
    q.drawImage(raw,0,0);
    const src=q.getImageData(0,0,w,h+dy),out=q.getImageData(0,0,w,h+dy);
    // Map the skirt and shin back to source coordinates once. Subpixel
    // sampling keeps the lace smooth and the shoe silhouettes unchanged.
    for(let x=0;x<119;x++){
      const drop=dy*seatEase((96-x)/(96-(81-dx))),knee=.56*drop;
      for(let y=151;y<h+dy;y++){
        const v=y<180+knee?151+(y-151)*29/(29+knee):
          y<206+drop?180+(y-180-knee)*26/(26+drop-knee):y-drop;
        const shift=dx*seatEase((v-151)/23);
        const split=73+7*seatEase((v-166)/20),stop=119-29*seatEase((v-190)/18);
        const u=x<split-shift?x+shift:x>=stop?x:stop-(stop-x)*(stop-split)/(stop-split+shift);
        const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
        const k=4*(j*w+i),t=4*(y*w+x);
        for(let c=0;c<4;c++){
          const top=lerp(src.data[k+c],src.data[k+4+c],a);
          const bottom=lerp(src.data[k+4*w+c]||0,src.data[k+4*w+4+c]||0,a);
          out.data[t+c]=lerp(top,bottom,b);
        }
      }
    }
    q.putImageData(out,0,0);
    return styleRemember(pose,'gpt-desk-left');
  });
}
function chairProfile(slot,a){
  if(a?.layer!=='profile')return null;
  const key=outfitKey(slot.id),pins=profileLandmarks[key],raw=residentPoseImage(slot.id,'desk-left');
  if(!pins||!raw)return null;
  const H=standardCharacterHeight(slot,slot.position.y),[px,py,x,y]=pins;

  const scale=Math.max(.96*H/224,Math.min(1.16*H/224,sy(a.support[1]-a.surface[1])/(py-y-2)));
  const xScale=scale*outfitBreadth(key,'desk-left');
  let pose=raw,foot=null;
  if(key==='gpt'&&a.seatEdge){
    const [edge,rim]=a.seatEdge;
    const dx=Math.max(0,Math.ceil(sx(edge+12-a.support[0])/xScale-(px-81)));
    const dy=Math.max(0,Math.ceil(sy(rim+33-a.support[1])/scale-(232-py)));
    pose=seatedLegs(raw,dx,dy);
    foot={heel:sx(a.support[0])+(px-81+dx)*xScale,sole:sy(a.support[1])+(232-py+dy)*scale};
  }
  const f=spriteMetrics.get(pose).frames[0];
  const height=scale*(f.bottom-f.top),side=a.view==='desk-right'?-1:1;
  return {raw:pose,foot,key,pins,f,side,scale,height,seatX:sx(a.support[0]),seatY:sy(a.support[1]),
    palmX:sx(a.support[0])+side*xScale*(x-px),palmY:sy(a.support[1])-scale*(py-y)};
}

// Rotate a short forearm about the cuff. Both hands use pixels from the
// same drawing, with the seam inside the sleeve. Cache three typing keys.
function typingKeys(raw,key,pins){
  return styleCache(raw,key+'-desk-hands',()=>{
    const sheet=styleMakeCanvas(raw.width*3,raw.height),p=sheet.getContext('2d');
    p.drawImage(raw,0,0);
    for(let n=1;n<=2;n++){
      const [x,y]=pins.slice(2*n,2*n+2);
      const joint=[x+15,y-2];
      const region=new Path2D();
      region.moveTo(x-4,y-9);region.lineTo(x+12,y-10);region.lineTo(x+18,y-6);
      region.lineTo(x+18,y+7);region.lineTo(x-4,y+6);region.closePath();
      p.save();p.translate(n*raw.width,0);
      p.drawImage(raw,0,0);
      p.save();p.clip(region);p.clearRect(x-5,y-10,19,18);p.restore();
      p.translate(...joint);p.rotate(-.164);p.translate(-joint[0],-joint[1]);
      p.clip(region);p.drawImage(raw,0,0);p.restore();
    }
    return styleRemember(sheet,key+'-desk-left',3);
  });
}

function contactShade(x,y,width,depth,alpha){
  if(alpha<=0)return;
  g.save();g.translate(x,y);g.scale(width,depth);g.globalAlpha*=alpha;
  const v=g.createRadialGradient(0,0,0,0,0,1);
  v.addColorStop(0,'#27152a9c');v.addColorStop(.62,'#35151b60');v.addColorStop(1,'#2c152500');
  g.fillStyle=v;g.fillRect(-1,-1,2,2);g.restore();
}

function seatedCel(site){
  return site?.layer==='profile'?.54:.61;
}

function paintProfileDesk(slot,state,t,rig){
  const a=slot.position,p=a.sit,[hx,hy]=rig.pins;
  const {raw,key,f,side,scale,height,seatX,seatY}=rig;
  const h=standardCharacterHeight(slot,a.y);
  const contact=seatedCel(roomPlan().anchors.seats[a.node]);
  const inSeat=p>=contact;
  const lift=seatEase((p-.29)/.53);
  const settle=seatEase((p-.79)/.21);
  // Feet touch the floor before the chair is released. The same continuous
  // trajectory works backwards, including a mid-turn work interruption.
  const sideStep=seatEase((p-.18)/.69);
  const x=lerp(a.x,seatX,sideStep)-side*3.8*Math.sin(sideStep*Math.PI);
  const endY=seatY+(f.bottom-hy)*scale;
  const bottom=lerp(a.y,endY,lift)-5.2*Math.sin(Math.PI*lift)+1.8*Math.sin(Math.PI*settle);
  const y=bottom-(f.bottom-hy)*scale;
  const age=seatHandsAge(slot,p>=.995?a.activity:'approach',t);
  const game=seatedFor(slot,'pcgame');
  const typing=game||WORK.has(state)&&seatedFor(slot,'work');
  const beat=hand=>typing&&age>.16&&deskKeystroke(age,0,state,game,hand)>.22;
  const frame=beat(0)?1:beat(1)?2:0;
  slot.drawnHeight=inSeat?height:h;slot.drawnX=x;
  slot.drawnTop=bottom-slot.drawnHeight;slot.drawnBottom=bottom;
  const id=rosterKey(slot);
  hitAreas.push({key:id,x:x-h*.46,y:slot.drawnTop,width:h*.92,height:slot.drawnHeight+12});
  contactShade(x,a.y,h*.32,6,.62*(1-lift));
  contactShade(seatX,seatY+1,h*.40,5.5,seatEase((p-.62)/.29));
  g.save();
  if(state==='unknown'||state==='expired')g.globalAlpha=state==='expired'?.56:.70;
  if(!inSeat){
    g.translate(x,bottom);
    const view=p<.12?a.approachView||walkView(a):p<.28?'away':side<0?'right':'left';
    residentStandardContext.fold=h*.043*seatEase((p-.24)/.30);
    drawResidentWalk(slot,h,null,false,.25,{view,gait:false});
  }else{
    slot.anchorMemory=null;
    g.translate(x,y);
    g.scale(side,1);
    const lean=(1-settle)*(-.075)*Math.sin(Math.PI*seatEase((p-contact)/(1-contact)));
    g.rotate(lean);
    const art=typingKeys(raw,key,rig.pins);
    const bounds=fitSprite(art,frame,height,(hx-f.left)/(f.right-f.left),(hy-f.top)/(f.bottom-f.top));
    slot.deskTrace={key,frame,foot:rig.foot,at:[x,y],support:[seatX,seatY],hand:[rig.palmX,rig.palmY+(frame===1?2.5*scale:0)],bounds};
  }
  g.restore();
}
