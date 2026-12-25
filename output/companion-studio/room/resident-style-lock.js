// Artwork continuity for the existing 2D residents.
// Derived canvases are cached once per input image. Original files stay intact.
const styleDerived=new WeakMap();
const styleDerivedName=new WeakMap();

function styleMakeCanvas(w,h){
  const room=document.createElement('canvas');room.width=w;room.height=h;return room;
}
function styleTagFor(art){return styleDerivedName.get(art)||null;}
function styleRemember(art,name,cels=1,registered=false){
  measureSprite(art,cels,registered);
  styleDerivedName.set(art,name);
  if(typeof standardArtTag==='function')standardArtTag(art,name);
  return art;
}
function styleCache(raw,reason,make){
  let variants=styleDerived.get(raw);
  if(!variants){variants=new Map();styleDerived.set(raw,variants);}
  if(!variants.has(reason))variants.set(reason,make());
  return variants.get(reason);
}
function styleMask(width,height,points,feather=0){
  const c=styleMakeCanvas(width,height),p=c.getContext('2d');
  p.filter=feather?'blur('+feather+'px)':'none';
  p.beginPath();points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();
  p.fill();return c;
}
function styleSameCel(art,name){
  if(!art)return null;
  const m=spriteMetrics.get(art);
  return m?.frames.length===1?styleCache(art,name,()=>{
    const c=styleMakeCanvas(art.width,art.height);
    const g=c.getContext('2d');
    g.translate(c.width,0);g.scale(-1,1);g.drawImage(art,0,0);
    return styleRemember(c,name);
  }):art;
}

function styleBayBackSeat(raw){
  const bench=packImages.get('deepseek-bench');
  if(!bench)return raw;
  return styleCache(raw,'bay-bench-1',()=>{
    if(!spriteMetrics.has(bench))measureSprite(bench,3);
    const m=spriteMetrics.get(bench),chosen=m.frames[1],original=spriteMetrics.get(raw)?.frames[0];
    if(!chosen||!original)return raw;
    const sw=chosen.right-chosen.left,sh=chosen.bottom-chosen.top;
    const h=original.bottom-original.top,s=h/sh,w=sw*s;
    const c=styleMakeCanvas(raw.width,raw.height);
    const g=c.getContext('2d');
    // This cel is already seated and has no monitor/chair. Use the original
    // seated support registration, not the standing foot marker.
    g.drawImage(bench,chosen.start+chosen.left,chosen.top,sw,sh,(original.left+original.right-w)/2,original.top,w,h);
    return styleRemember(c,'deepseek-seated-back');
  });
}

function styleRearHair(raw,key){
  const base=packImages.get(key+'-rear');
  if(!base||base.width!==192||base.height!==192||raw.width!==240||raw.height!==240)return raw;
  return styleCache(raw,key+'-rear-identity',()=>{
    const patch=styleMakeCanvas(240,240),g=patch.getContext('2d'),fixed=styleMakeCanvas(240,240),p=fixed.getContext('2d');
    p.drawImage(raw,0,0);
    if(key==='doubao'){
      // Remove only the inconsistent double ponytails. The seated arm,
      // coat tails, knees and footwear stay at their own original pixels.
      const removed=styleMask(240,240,[[0,0],[240,0],[240,184],[165,181],[151,118],
        [137,111],[110,111],[95,119],[85,156],[76,174],[0,176]],1.2);
      p.globalCompositeOperation='destination-out';p.drawImage(removed,0,0);
      p.globalCompositeOperation='source-over';
      const head=styleMakeCanvas(192,192),s=head.getContext('2d');
      s.drawImage(base,0,0);s.globalCompositeOperation='destination-in';
      s.drawImage(styleMask(192,192,[[0,0],[192,0],[192,95],[146,96],[130,97],
        [110,99],[98,104],[88,115],[83,150],[32,153],[0,153]],1.1),0,0);
      // The same original head and ponytail, registered at the seated collar.
      g.setTransform(1.11,0,0,1.14,4,-5);g.drawImage(head,0,0);
    }else{
      // A small crop of Qwen's original braid. The outside curls, beret,
      // seated torso and hands keep their original pose and silhouette.
      g.setTransform(1.22,0,0,1.16,7,-12);g.drawImage(base,0,0);
      g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-in';
      g.drawImage(styleMask(240,240,[[91,61],[151,61],[157,85],[153,115],
        [145,141],[113,137],[100,122],[90,95]],3.5),0,0);
    }
    p.drawImage(patch,0,0);
    return styleRemember(fixed,key+'-seated-back');
  });
}

const sameOutfitClosestView={
  'seated-front':['seated'],
  'seated-oblique':['seated-back'],
  'desk-straight':['seated-back'],
  'desk-rear':['seated-oblique','seated-back'],
};
function lockedResidentPose(key,pose){
  const own=packImages.get(key+'-'+pose);
  if(own){
    if(key==='deepseek'&&pose==='seated-back')return styleBayBackSeat(own);
    if(key==='deepseek'&&pose==='desk-straight')return styleSameCel(own,'deepseek-desk-straight');
    if(pose==='seated-back'&&['doubao','qwen'].includes(key))return styleRearHair(own,key);
    return own;
  }
  // Prefer the closest existing viewing angle. This is deliberately not
  // a claim that a missing front-facing or typing action has new cels.
  for(const preferred of sameOutfitClosestView[pose]||[]){
    if(packImages.has(key+'-'+preferred))return lockedResidentPose(key,preferred);
  }
  return null;
}
function residentKeepScenePropsStable(id){return id==='doubao'||id==='grok';}

const styleNativeRearKeys=new Set(['glm','qwen','kimi','grok','doubao','minimax']);
function residentStyleRearWalk(subject){
  const key=outfitKey(subject);
  if(!styleNativeRearKeys.has(key))return null;
  const turn=packImages.get(key+'-turn');
  if(!turn||turn.width!==turn.height*26)return null;
  return styleCache(turn,'rear-gait-16-23',()=>{
    const n=turn.height,c=styleMakeCanvas(8*n,n);
    c.getContext('2d').drawImage(turn,16*n,0,8*n,n,0,0,8*n,n);
    return styleRemember(c,key+'-turn',8);
  });
}

// Remap blue highlights, cool edge pixels and borrowed poses once at load.
// Keep master art intact, including original cel registration and alpha.
function prepareGraphiteWhale(){
 const graphite=(img,key)=>{
   const c=styleMakeCanvas(img.width,img.height),p=c.getContext('2d');
   p.drawImage(img,0,0);
   const frame=p.getImageData(0,0,c.width,c.height),a=frame.data;
   for(let i=0;i<a.length;i+=4){
     if(!a[i+3])continue;
     const r=a[i],g=a[i+1],b=a[i+2];
     if(b<=r&&b<=g)continue;
     const lum=.25*r+.57*g+.18*b;
     const value=Math.max(0,lum-.67*Math.max(0,b-r));
     a[i]=value*1.018;a[i+1]=value;a[i+2]=value*.974;
   }
   p.putImageData(frame,0,0);
   spriteMetrics.set(c,spriteMetrics.get(img));return standardArtTag(c,key);
 };
 residentPortraits.set('dsh',graphite(residentPortraits.get('dsh')||residentPortraits.get('deepseek'),'portrait/dsh'));
 for(const [key,img] of packImages)if(key.startsWith('dsh-'))packImages.set(key,graphite(img,key));
 for(const pose of ['seated-front','seated-oblique','desk-straight','dock-sofa']){
   const key='dsh-'+pose,base=packImages.get('deepseek-'+pose);
   if(base&&!packImages.has(key))packImages.set(key,graphite(lockedResidentPose('deepseek',pose),key));
 }
}
