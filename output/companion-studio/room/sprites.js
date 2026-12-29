// Each art source has its own crop and transparent margins. Measure the
// visible drawing once, so drawings can share the actor's floor position.
const spriteMetrics = new WeakMap();
function measureSprite(image, columns=1, registered=false, useFirstHeight=false) {
  const surface=document.createElement('canvas');
  surface.width=image.width;
  surface.height=image.height;
  const ctx=surface.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const {data}=ctx.getImageData(0,0,image.width,image.height);
  const cell=Math.round(image.width/columns);
  const frames=Array.from({length:columns},(_,frame)=>{
    const start=frame*cell;
    let left=cell,right=0,top=image.height,bottom=0;
    for(let y=0;y<image.height;y++) {
      for(let x=0;x<cell;x++) {
        if(data[(y*image.width+start+x)*4+3]<96)continue;
        left=Math.min(left,x);right=Math.max(right,x+1);
        top=Math.min(top,y);bottom=Math.max(bottom,y+1);
      }
    }
    if(right<=left||bottom<=top)return null;
    const tall=bottom-top,samples=[];
    for(let y=top+Math.round(tall*.27);y<=top+Math.round(tall*.42);y++){
      let l=right,r=left;
      for(let x=left;x<right;x++)if(data[(y*image.width+start+x)*4+3]>=160){l=Math.min(l,x);r=Math.max(r,x);}
      if(r>l)samples.push([r-l+1,(l+r+1)/2]);
    }
    samples.sort((a,b)=>a[0]-b[0]);
    const head=samples[Math.floor(samples.length/2)]||[0,(left+right)/2];
    return {start,left,right,top,bottom,headWidth:head[0],headCenter:head[1]};
  });
  const heights=frames.filter(Boolean).map(frame=>frame.bottom-frame.top).sort((a,b)=>a-b);
  const first=frames[0];
  const restHeight=useFirstHeight&&first?first.bottom-first.top:heights[Math.floor(heights.length/2)]||image.height;
  spriteMetrics.set(image,{frames,cell,registered,restHeight});
}

function spriteHeightAt(metrics,index,height){
  const frame=metrics.frames[index];
  return height*(frame.bottom-frame.top)/metrics.restHeight;
}

const lerp=(a,b,t)=>a+(b-a)*t;

// Screen projection of a bent thigh, in standing-height units. Only the
// hip-to-knee interval turns out of plane. Crown, torso and lower leg keep
// their original scale. A rear hem rests on the cushion; front shoes lift.
function seatedProjection(slot,view,desk,height,handoff=.61){
  const p=slot.position.sit;
  if(view==='left'||view==='right'||view?.startsWith('away-')){
    // Match the last bent walking frame at the change of drawing. Settle
    // the pelvis only afterwards, without another change in stature.
    if(p<handoff)return null;
    const settle=seatEase((p-handoff)/.33);
    const loss=height*lerp(.088,.080,settle);
    const lift=loss*.66*settle;
    return {hip:.70,knee:.912,drop:loss-lift,lift};
  }
  if(p<=.30||!(view==='front'||view==='back'))return null;
  const front=view==='front',key=outfitKey(slot);
  // The cropped rear illustrations already have their knees tucked.
  if(!front&&['doubao','minimax'].includes(key))return null;
  const hip=front?.70:.715,knee=front?(frontCuts[key] ? .92 : .84):.905;
  // Straight desk sheets have different amounts of visible shoe removed.
  const degrees=front?(frontCuts[key]?51:65):desk?({
    gpt:35,claude:39,deepseek:47,dsh:47,gemini:47
  }[key]??54):54;
  const angle=degrees*Math.PI/180*seatEase((p-.30)/.62);
  const loss=height*(knee-hip)*(1-Math.cos(angle));
  const drop=loss*(front?.36:1);
  return {hip,knee,drop,lift:loss-drop};
}

function projectSeatBounds(slot,bend){
  if(!bend)return;
  slot.drawnTop+=bend.drop;
  slot.drawnBottom-=bend.lift;
  slot.drawnHeight=slot.drawnBottom-slot.drawnTop;
}

// A cushion supports the fabric outside the knees. Project the central thigh
// into depth, but let the hem, side hair and tail settle in a wider curve.
// Map source rows in the original art, never resize the head or the shoes.
const sofaSurfaces=new WeakMap();
function sofaArt(image,sx,sy,sw,sh,bend,crown,span,h){
 const ctx=residentStandardContext,front=ctx.facing==='front';
 const loss=(bend.drop+bend.lift)*sh/h;
 const strength=seatEase((ctx.slot.position.sit-.33)/.61);
 const key=[ctx.key,ctx.cushion,sx,sy,sw,sh,loss.toFixed(2),strength.toFixed(2),front,ctx.slot.position.sit.toFixed(3)].join('/');
 const prior=sofaSurfaces.get(image);
 if(prior?.key===key)return prior;
 const pad=16,W=sw+2*pad,H=sh+2*pad;
 const art=styleMakeCanvas(W,H),d=art.getContext('2d',{willReadFrequently:true});
 d.drawImage(image,sx,sy,sw,sh,pad,pad,sw,sh);
 const knees=lapInsert(ctx,front,sw,sh);
 const p=knees?.profile;
 if(p)cutStandingFeet(d,pad,p);
 const start=Math.round(crown+span*.58),end=Math.ceil(sh-start);
 const src=d.getImageData(pad,pad+start,sw,end).data;
 const out=d.createImageData(sw,end),dest=out.data;

 const a0=front?.605:.635, a1=p?Math.max(.87,Math.min(.93,(p.hem-11)/160)):front?.84:.923;
 for(let col=0;col<sw;col++){
   const r=Math.abs((col+.5)/sw-.5),side=front?seatEase((r-.095)/.20):0;
   // Feather a short bend through cloth. The total loss is the same as the
   // analytical hip model. Bias the outer silhouette towards the cushion.
   const a=crown+span*(a0-.034*side)-start;
   const b=crown+span*(a1+.047*side)-start;
   const tuck=side*span*.031*strength;
   const offset=p?Math.abs((col+.5)/2-p.axis):0;
   // Outboard cloth lies on the seat. Only the shins clear the piping.
   const spread=front?seatEase(((p?offset:200*r)-14)/27):0;
   const drape=front?(lapDepth[ctx.key]??7)*strength*spread:0;
   const lap=2*(p?lerp(p.tuck*knees.k,drape,seatEase((offset-13)/24)):drape);
   let last=-1;
   for(let j=0;j<end;j++){
     const k=seatEase((j-a)/(b-a));
     const edge=seatEase((j-a)/(end-a));
     const v=Math.max(last+.08,j-loss*k-tuck*edge-lap*seatEase(j/(p?p.hem*2-start:334-start)));
     const first=Math.max(0,Math.floor(last)+1);
     for(let i=first;i<=v&&i<end;i++){
       const t=(i-last)/(v-last),o=(i*sw+col)*4,u=(j*sw+col)*4,l=Math.max(col*4,u-sw*4);
       const shade=1+strength*(.062*Math.exp(-Math.pow((j-a)/(span*.054),2))-
         (.065+.12*side)*Math.exp(-Math.pow((j-b+span*.038)/(span*.064),2)));
       const alpha=src[l+3]*(1-t)+src[u+3]*t;
       if(!alpha)continue;
       for(let c=0;c<3;c++)dest[o+c]=(src[l+c]*src[l+3]*(1-t)+src[u+c]*src[u+3]*t)*shade/alpha;
       dest[o+3]=alpha;
     }
     last=v;
   }
 }
 d.putImageData(out,pad,pad+start);
 if(knees)paintKnees(d,knees,pad,loss,image);
 // Only the skirt and feet cast a short shadow on the cushion and its front.
 // Bake it once per stable cel, including quota poses which must remain still.
 const shade=styleMakeCanvas(W,H),q=shade.getContext('2d');
 q.drawImage(art,0,0);q.globalCompositeOperation='source-in';
 const grad=q.createLinearGradient(0,pad+crown+span*.52,0,pad+crown+span*.96);
 grad.addColorStop(0,'#26152c00');grad.addColorStop(.54,'#211024bf');grad.addColorStop(1,'#21122188');
 q.fillStyle=grad;q.fillRect(0,0,W,H);
 d.save();d.globalCompositeOperation='destination-over';d.globalAlpha=(ctx.cushion?.84:.33)*strength;
 d.filter='blur('+Math.max(1,span*.012)+'px)';d.drawImage(shade,span*.004,span*.022);d.restore();
 const result={key,art,pad,W,H};
 sofaSurfaces.set(image,result);
 return result;
}

// Split in source pixels so that the hem and shoes never change thickness.
// Portrait cels have margins; atlas cels start at the top of the head.
function drawSeatProjection(image,sx,sy,sw,sh,x,y,w,h,bend,drape=0,crown=0,span=sh){
  if(!bend){g.drawImage(image,sx,sy,sw,sh,x,y,w,h);return;}
  const tag=residentStandardContext;
  if((tag?.cushion||tag?.facing==='front'&&sw===400&&sh===400)&&bend&&tag.facing!=='back'&&tag.facing!=='oblique'&&
     !drape&&Number.isInteger(sw)&&Number.isInteger(sh)){
    const {art,pad,W,H}=sofaArt(image,sx,sy,sw,sh,bend,crown,span,h);
    g.drawImage(art,x-w*pad/sw,y+bend.drop-h*pad/sh,w*W/sw,h*H/sh);
    return;
  }
  const a=Math.round(crown+bend.hip*span),b=Math.round(crown+bend.knee*span);
  const hip=a*h/sh+bend.drop;
  const knee=b*h/sh-bend.lift-drape*(b-a)/(sh-a);
  const sole=h-bend.lift-drape;
  const band=(i,j,u,v)=>g.drawImage(image,sx,sy+i,sw,j-i,x,y+u,w,v-u);
  band(0,a,bend.drop,hip);
  band(a,b,hip,knee);
  band(b,sh,knee,sole);
}

function fitSprite(image,index,height,anchor=.5,verticalAnchor=1,widthScale=null,cel=image,
                   bend=residentStandardContext?.seatBend){
  const metrics=spriteMetrics.get(image);
  if(!metrics)return;
  const frame=metrics.frames[index];
  if(!frame)return;
  const width=frame.right-frame.left, tall=frame.bottom-frame.top;
  const c=residentStandardContext;
  const stride=c&&strideRig(c.key,image,index);
  const span=stride?.span??(c?sheetSpan(c.key,image,metrics):metrics.restHeight);
  const scale=c||metrics.registered?height/span:
    Math.min(height/Math.max(metrics.restHeight*.96,Math.min(metrics.restHeight*1.04,tall)),height*1.7/width);
  const scaleX=widthScale??scale*spriteBreadth(c,image);
  const x=stride&&anchor===.45?frame.left-stride.pivot:metrics.registered?frame.left-metrics.cell*anchor:-width*anchor;
  const y=stride?frame.top-stride.sole:
    metrics.registered?frame.top-image.height+7+(1-verticalAnchor)*span:-tall*verticalAnchor;
  const fold=Math.min(c?.fold||0,tall*scale*.10);
  const rawTall=tall*scale;
  const shift=c?.timeline?stableArtOffset(c,image,x*scaleX+(frame.headCenter-frame.left)*scaleX,
    y*scale+fold+(bend?.drop||0)):[0,0];
  const left=x*scaleX+shift[0],top=y*scale+shift[1],w=width*scaleX;
  const bounds=[left,top+fold+(bend?.drop||0),w,rawTall-fold];
  const angle=c&&standardFacing(image,c);
  if(c)c.slot.uniformHeadTrace={angle,rendered:frame.headWidth*scaleX,
    art:residentStandardTags.get(image),body:bounds.slice(),frame:index,nominal:c.nominal};
  const draw=(a,b,dx,dy,h)=>g.drawImage(cel,frame.start+frame.left,frame.top+a,width,b-a,left+dx,top+dy,w,h);
  if(stride&&!c.slot.position.sit){
    const gap=height*(index%8===0?.143:.036);
    for(const side of [-1,1])contactShade(side*gap,0,height*.097,height*.021,.53);
  }
  if(bend){
    drawSeatProjection(cel,frame.start+frame.left,frame.top,width,tall,left,top,w,rawTall,bend,c.drape);
  }else if(c?.drape){
    // Let the skirt unfold from the waist while keeping the torso rigid.
    const waist=Math.round(tall*.70),waistY=waist*scale;
    draw(0,waist,0,0,waistY);
    draw(waist,tall,0,waistY,rawTall-waistY-c.drape);
  }else if(fold<=.01)draw(0,tall,0,0,rawTall);
  else{
    // Fixed head, shoulders and hips. Only the leg projection is shortened
    // between the hip and planted soles; the side view advances the knee.
    // These landmarks are normalized because the original atlases have no rig.
    const pelvis=Math.round(tall*.73),knee=Math.round(tall*.89);
    if(pelvis<=0||knee<=pelvis||knee>=tall){draw(0,tall,0,0,rawTall);return bounds;}
    const side=angle==='side';
    const pY=pelvis*scale+fold,kY=knee*scale+fold*.46;
    const bend=side?Math.min(4.5,fold*.62):0;
    draw(0,pelvis,0,fold,pelvis*scale);
    const band=(a,b,y0,y1,x0,x1)=>{
      for(let j=0;j<4;j++){
        const u=j/4,v=(j+1)/4,p=Math.round(lerp(a,b,u)),q=Math.round(lerp(a,b,v));
        const Y=p=>lerp(y0,y1,(p-a)/(b-a));
        if(q>p)draw(p,q,lerp(x0,x1,((p+q)*.5-a)/(b-a)),Y(p),Y(q)-Y(p)+.025);
      }
    };
    band(pelvis,knee,pY,kY,0,bend);
    band(knee,tall,kY,rawTall,bend,0);
  }
  return bounds;
}
