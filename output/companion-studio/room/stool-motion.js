
// In-room 2D deformation of the original back-view art. No generated sprites,
// fades, or new scene layers. Art-space hips, floor and shoe contacts use the
// 960 x 576 logical canvas; the head/upper hair occupy the rigid top 66%.
function bayStoolPose(slot,seat,height,depart){
  const a=slot.position,p=Math.max(0,Math.min(1,a.sit));
  const x=sx(seat[1]),seatY=sy(seat[2]),ground=Math.max(seatY+40,a.y-19);
  const planted=ground-.20*height, standing=a.y-.20*height;
  // [sit clock, shoe y, pelvis y, knee bend, lean x]. The entry and
  // exit share anchors, but deliberately do not share a motion curve.
  const keys=depart?[
    [0,a.y,standing,0,0], [.20,ground,planted,0,0],
    [.45,ground,planted+8,1,-6], [.70,ground-8,planted-10,.82,-5],
    [.89,seatY+26,seatY+3,.79,1],[1,seatY+23,seatY,.70,0]
  ]:[
    [0,a.y,standing,0,0], [.23,ground,planted,0,-1],
    [.45,ground,planted+9,1,-8], [.58,ground-4,planted+2,.86,-5],
    [.76,seatY+26,seatY-6,.77,1], [.92,seatY+23,seatY,.72,0],
    [1,seatY+23,seatY,.70,0]
  ];
  const i=Math.min(keys.length-2,Math.max(0,keys.findIndex((k,j)=>j&&p<=k[0])-1));
  const lo=keys[i],hi=keys[i+1];
  const f=(p-lo[0])/(hi[0]-lo[0]),q=f*f*(3-2*f);
  const foot=lerp(lo[1],hi[1],q),hip=lerp(lo[2],hi[2],q);
  const bend=lerp(lo[3],hi[3],q),lean=lerp(lo[4],hi[4],q);
  const head=hip-.80*height;
  const hipX=lerp(a.x,x,Math.min(1,p/.24));
  return {p,foot,hip,head,bend,lean,x:hipX,ground,seatY,depart};
}

function paintBayStool(slot,state,height,seat,t){
  const art=residentPoseImage(slot,'rear'),m=spriteMetrics.get(art),frame=m?.frames[0];
  if(!frame)return false;
  const a=slot.position;
  const H=height;
  const k=bayStoolPose(slot,seat,H,a.path.length>0||!['work','deskWait','pcgame'].includes(a.activity));
  const previous=slot.bayStoolTrace, blendFields=['foot','hip','head','lean','bend'];
  if(!previous||Math.abs(previous.p-k.p)>.30)slot.stoolCorrection=null;
  else if(previous.depart!==k.depart){
    // Replan during a partial sit without jumping to the other trajectory.
    // Bridge geometry, never draw two sprites; ground anchors are identical.
    const former=bayStoolPose(slot,seat,H,previous.depart);
    slot.stoolCorrection={p:k.p,delta:Object.fromEntries(blendFields.map(n=>[n,former[n]-k[n]]))};
  }
  const correction=slot.stoolCorrection;
  if(correction){
    const f=Math.max(0,1-Math.abs(correction.p-k.p)/.19);
    for(const n of blendFields)k[n]+=correction.delta[n]*f*f;
    if(!f||k.p<=0||k.p>=1)slot.stoolCorrection=null;
  }
  const site=roomPlan().anchors.seats[a.node];
  slot.sideStoolTrace=null;slot.seatProp=null;
  if(site.view==='away-left'&&k.p>=.655)return drawSideStool(slot,k,H,state,t);
  const source=site.view==='back'?rearSeatCel(art,k.p,.40,.90):art;
  const sw=frame.right-frame.left, sh=frame.bottom-frame.top,scale=H/sh;
  const leg=k.foot-k.hip;
  const hem=k.hip+Math.min(.091*H,leg*.55),knee=k.hip+leg*.76;
  // Keep crown-to-hips rigid and preserve the original silhouette width.
  // The bent knee bulges away from the anchored heel only on the leg bands;
  // the same-outfit skirt and paired shoes are never re-scaled horizontally.
  const push=Math.min(3.5,Math.sqrt(Math.max(0,(.20*H)**2-leg**2))*.19);
  const bands=[
    [0,k.head,k.lean],[.66,k.hip-.14*H,k.lean],[.80,k.hip,0],
    [.89,hem,0],[.951,knee,push],[1,k.foot,0]
  ];
  const key=rosterKey(slot);
  slot.drawnX=k.x; slot.drawnHeight=k.foot-k.head; slot.drawnTop=k.head; slot.drawnBottom=k.foot;
  slot.bayStoolTrace={...k,hem,knee}; // Used by motion regression (not a visual overlay).
  const breadth=outfitBreadth(outfitKey(slot),'rear')*({glm:.84,qwen:.85,grok:.84,doubao:1.055,minimax:.88}[slot.id]||1);
  const half=sw*scale*breadth*.54;
  hitAreas.push({key,x:k.x-half,y:k.head,width:half*2,height:k.foot-k.head+10});
  ellipse(g,k.x,k.ground,H*.28,5,'#25182b38');
  g.save();
  if(state==='unknown'||state==='expired')g.globalAlpha=state==='expired'?.56:.70;
  for(let n=bands.length-2;n>=0;n--){
    const [a,y0,x0]=bands[n],[b,y1,x1]=bands[n+1];
    const pieces=n===0?1:n===4?4:6;
    g.save();
    for(let j=0;j<pieces;j++){
      const u=j/pieces,v=(j+1)/pieces;
      const s0=frame.top+Math.round(sh*lerp(a,b,u));
      const s1=frame.top+Math.round(sh*lerp(a,b,v));
      if(s1<=s0)continue;
      const U=(s0-frame.top-a*sh)/((b-a)*sh),V=(s1-frame.top-a*sh)/((b-a)*sh);
      const y=lerp(y0,y1,U),h=lerp(y0,y1,V)-y;
      if(h<=0)continue;
      const w=sw*scale*breadth,x=k.x+lerp(x0,x1,(U+V)*.5)-w*.50;
      g.drawImage(source,frame.start+frame.left,s0,sw,s1-s0,x,y,w,h+.025);
    }
    g.restore();
  }
  g.restore();
  return true;
}

// A three-quarter view is needed for these two short jackets. The standing
// rear sheet would otherwise leave both boots on top of the cushion.
const sideStoolPins={doubao:[119,155,57,98],minimax:[120,156,61,104]};
// Re-register the forearm on the same keyboard after lowering the body.
// Only the sleeve/hand turns up. The head, torso and boot keep their scale.
function sideTypingArt(sheet,key){
 const base=bayLowerLegs(sheet,key);
 return styleCache(base,'forearm',()=>{
   const m=spriteMetrics.get(base),cell=m.cell;
   const c=styleMakeCanvas(base.width,base.height),d=c.getContext('2d');
   d.drawImage(base,0,0);
   for(const {start} of m.frames){
     const edge=key==='doubao'?[[40,104],[89,104],[106,121],[102,135],[84,132],[75,130],[40,129]]:
       [[40,111],[91,111],[110,124],[101,142],[86,138],[76,134],[40,134]];
     const mask=new Path2D();
     for(const [x,y] of edge)mask.lineTo(start+x,y);
     mask.closePath();
     d.save();d.clip(mask);d.clearRect(start,0,cell,c.height);d.restore();
     d.save();d.translate(start,0);
     // Rigid fingertip, progressively rotated sleeve to the elbow.
     const [,,tip]=sideStoolPins[key];
     for(let x=40;x<110;x++){
       const rise=18*seatEase((108-x)/(108-tip));
       const [a,b]=edge.slice(0,-1).map((p,i)=>[p,edge[i+1]]).filter(([p,q])=>
         x>=Math.min(p[0],q[0])&&x<Math.max(p[0],q[0])).map(([p,q])=>
         lerp(p[1],q[1],(x+.5-p[0])/(q[0]-p[0]))).sort((u,v)=>u-v);
       if(b>a)d.drawImage(base,start+x,a,1,b-a,x,a-rise,1,b-a);
     }
     d.restore();
   }
   spriteMetrics.set(c,m);
   return c;
 });
}
function drawSideStool(slot,k,H,state,t){
  const key=outfitKey(slot),[hx,hy,tx,ty]=sideStoolPins[key];
  const sheet=residentPoseImage(slot,'desk-rear'),m=spriteMetrics.get(sheet);
  const playing=slot.position.activity==='pcgame';
  const tap=k.p>.99?deskKeystroke(t,0,state,playing,0):0;
  const frame=Math.round(tap*(m.frames.length-1));
  const legs=sideTypingArt(sheet,key),f=spriteMetrics.get(legs).frames[frame];
  const u=H/m.restHeight,w=u*outfitBreadth(key,'desk-rear');
  const x=k.x+k.lean,top=k.hip+u*(f.top-hy),rawBottom=k.hip+u*(f.bottom-hy);
  // Match the last rear cel at the turn, including the shorter jacket.
  const start=key==='doubao'?.055:.061,end=key==='doubao'?.085:.098;
  const bend={hip:.65,knee:.90,drop:0,lift:H*lerp(start,end,seatEase((k.p-.655)/.28))};
  const bottom=rawBottom-bend.lift;
  slot.anchorMemory=null;slot.bayStoolTrace={...k};
  slot.sideStoolTrace={x,hip:k.hip,bottom,handX:x+(tx-hx)*w,handY:k.hip+(ty-hy)*u,frame};
  slot.uniformHeadTrace={art:residentStandardTags.get(sheet),frame,nominal:H};
  slot.drawnX=x;slot.drawnTop=top;slot.drawnBottom=bottom;slot.drawnHeight=bottom-top;
  hitAreas.push({key:rosterKey(slot),x:x+(f.left-hx)*w,y:top,width:w*(f.right-f.left),height:bottom-top+8});
  g.save();
  if(state==='unknown'||state==='expired')g.globalAlpha=state==='expired'?.56:.7;
  ellipse(g,k.x,k.ground,H*.28,5,'#25182b38');
  if(k.p>.74)ellipse(g,k.x,k.seatY+3,H*.21,5,'#4920194c');
  drawSeatProjection(legs,f.start+f.left,f.top,f.right-f.left,f.bottom-f.top,
     x+(f.left-hx)*w,top,w*(f.right-f.left),rawBottom-top,bend);
  g.restore();
  return true;
}

// Shoes fold behind the hem on rear-facing seats only. The source
// coordinates follow the garment outline. Unlisted sprites have a complete
// skirt or tail and no exposed legs. Keep their pixels exactly as supplied.
const shoeEdges={
 'dragon/walk-away':[[37,156],[53,156],[62,160],[71,163],[82,166],[95,168],[105,168],[109,169],[113,172],[113,192]],
 'claude-desk-straight':[[73,176],[85,177],[105,177],[120,176]],
 'deepseek-desk-straight':[[67,174],[80,176],[91,177],[105,176],[110,175],[110,192]],
 'gemini-desk-straight':[[74,173],[79,167],[90,168],[101,169],[115,167],[120,172]],
 'glm-seated-back':[[60,212],[68,214],[75,215],[83,216],[92,218]],
 'qwen-seated-back':[[63,220],[75,224],[89,226]],
 'kimi-seated-back':[[53,215],[61,220],[69,222],[80,225],[93,225]],
 'doubao-rear':[[68,171],[76,166],[84,160],[91,156],[95,152],[98,143],[122,143],[126,152],[133,155],[141,158],[147,164],[153,166]],
 'minimax-rear':[[70,157],[78,157],[82,154],[85,150],[94,150],[107,150],[111,154],[115,157],[123,156]],
 'glm-rear':[[75,165],[85,166],[95,166],[106,165],[112,167]],
 'qwen-rear':[[80,171],[90,173],[100,173],[114,171],[118,171]],
 'kimi-rear':[[77,165],[92,167],[103,167],[115,166]],
 'grok-rear':[[78,173],[86,173],[95,170],[104,173],[113,173]]
};
shoeEdges['dsh-desk-straight']=shoeEdges['deepseek-desk-straight'];
Object.assign(shoeEdges,{
 'claude-rear':[[75,175],[87,176],[100,176],[116,174]],
 'deepseek-rear':[[78,168],[87,169],[99,169],[103,170],[111,175],[115,176]],
 'dsh-rear':[[70,161],[82,163],[89,163],[91,166],[98,173],[110,177]],
 'deepseek-amber-rear':[[76,160],[86,161],[96,161],[108,160],[112,160]],
 'gemini-rear':[[77,158],[87,160],[98,160],[101,165],[108,173],[114,175]],
 'gemini-starlight-rear':[[73,179],[86,179],[96,178],[111,179],[117,178]],
 'gpt-seated-back':[[52,211],[66,215],[81,220]],
 'claude-seated-back':[[43,216],[55,220],[69,225]],
 'dsh-seated-back':[[48,207],[57,212],[67,216],[76,218],[88,220]]
});
const rearLayers=new WeakMap();
// The standing and seated drawings retain their original coordinate boxes.
// Separate footwear once, then lift it *behind* the intact skirt, never
// slicing a shoe off at the sole. The same clock runs backwards on exit.
function splitRearLayers(art,edge){
 const m=spriteMetrics.get(art),w=m.cell,h=art.height;
 const coat=styleMakeCanvas(w,h),legs=styleMakeCanvas(w,h),out=styleMakeCanvas(w,h);
 for(const c of [coat,legs,out])c.getContext('2d',{willReadFrequently:true});
 const mask=new Path2D();mask.moveTo(edge[0][0],h);
 for(const [x,y] of edge)mask.lineTo(x,y);
 mask.lineTo(edge.at(-1)[0],h);mask.closePath();
 for(const part of [coat,legs]){
   const d=part.getContext('2d');
   d.drawImage(art,0,0,w,h,0,0,w,h);
   d.globalCompositeOperation=part===legs?'destination-in':'destination-out';
   d.fill(mask);
   spriteMetrics.set(part,{...m,frames:[m.frames[0]]});
   residentStandardTags.set(part,residentStandardTags.get(art)+(part===legs?'-feet':'-tucked'));
 }
 spriteMetrics.set(out,spriteMetrics.get(coat));
 residentStandardTags.set(out,residentStandardTags.get(coat));
 const waist=Math.floor(h*.70);
 const lift=m.frames[0].bottom-Math.min(...edge.map(p=>p[1]))+2;
 const layers={coat,legs,mask,out,lift,waist};
 rearLayers.set(art,layers);return layers;
}
function rearSeatCel(art,p,start=.26,end=.72){
 const edge=shoeEdges[residentStandardTags.get(art)];
 if(!edge||p<=start)return art;
 const {coat,legs,mask,out,lift,waist}=rearLayers.get(art)||splitRearLayers(art,edge);
 const tuck=seatEase((p-start)/(end-start));
 const drape=seatEase((p-start-.05)/(end-start))*(1-seatEase((p-end+.06)/Math.min(.20,1-end+.06)));
 if(tuck>=1&&drape===0)return coat;
 const w=out.width,h=out.height,d=out.getContext('2d');
 d.clearRect(0,0,w,h);
 if(tuck<1){
   d.save();d.clip(mask);
   d.drawImage(legs,0,-lift*tuck);
   d.restore();
 }
 // Let the lower folds trail the pelvis by a few pixels, then settle.
 // The head and waist never change size or registration.
 d.drawImage(coat,0,0,w,waist,0,0,w,waist);
 d.drawImage(coat,0,waist,w,h-waist,0,waist,w,h-waist+2.4*drape);
 return out;
}

// One back drawing throughout the turn. Garment and shoes have separate
// contact points. The shoes move upwards behind the skirt as the knees bend.
// Keep the same arc in reverse, even if the destination changes halfway.
function rearFootwork(slot,height,p,x,sole,hem){
 const art=slot.id==='gpt'?dragonSheets.get('walk-away'):residentPoseImage(slot,'rear'),edge=shoeEdges[residentStandardTags.get(art)];
 if(!edge||p>=.8)return;
 const m=spriteMetrics.get(art),f=m.frames[0],scale=height/m.restHeight;
 const {legs}=rearLayers.get(art)||splitRearLayers(art,edge);
 const w=scale*outfitBreadth(outfitKey(slot),'rear');
 const bottom=hem===undefined?sole:lerp(sole,hem-height*.038,seatEase((p-.25)/.54));
 const cx={gpt:83,deepseek:95,dsh:91,'deepseek-amber':94,gemini:95}[outfitKey(slot)]??96;
 g.save();g.translate(x,bottom);
 g.drawImage(legs,0,0,m.cell,art.height,-cx*w,-f.bottom*scale,m.cell*w,art.height*scale);
 g.restore();
}
