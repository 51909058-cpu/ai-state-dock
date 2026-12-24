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

function fitSprite(image,index,height,anchor=.5,verticalAnchor=1,widthScale=null,cel=image){
  const metrics=spriteMetrics.get(image);
  if(!metrics)return;
  const frame=metrics.frames[index];
  if(!frame)return;
  const width=frame.right-frame.left, tall=frame.bottom-frame.top;
  const c=residentStandardContext;
  const scale=c?Math.min(height/metrics.restHeight,height*1.7/width):metrics.registered?height/metrics.restHeight:
    Math.min(height/Math.max(metrics.restHeight*.96,Math.min(metrics.restHeight*1.04,tall)),height*1.7/width);
  // Optional horizontal-only scale: lets a short walking cel be stretched
  // vertically to the common height without widening the body or head.
  const scaleX=widthScale??scale*spriteBreadth(c,image);
  const x=metrics.registered?frame.left-metrics.cell*anchor:-width*anchor;
  const y=metrics.registered?frame.top-image.height+7+(1-verticalAnchor)*metrics.restHeight:-tall*verticalAnchor;
  const fold=Math.min(c?.fold||0,tall*scale*.10);
  const rawTall=tall*scale;
  const shift=c?.timeline?stableArtOffset(c,image,x*scaleX+(frame.headCenter-frame.left)*scaleX,
    y*scale+fold):[0,0];
  const left=x*scaleX+shift[0],top=y*scale+shift[1],w=width*scaleX;
  const bounds=[left,top+fold,w,rawTall-fold];
  const head=c&&standardSpriteHead(image,frame,scaleX);
  if(c)c.slot.uniformHeadTrace={...head,rendered:head?.actual||0,
    art:residentStandardTags.get(image),body:bounds.slice(),frame:index,nominal:c.nominal};
  const draw=(a,b,dx,dy,h)=>g.drawImage(cel,frame.start+frame.left,frame.top+a,width,b-a,left+dx,top+dy,w,h);
  if(c?.drape){
    // Let the skirt unfold from the waist while keeping the torso rigid.
    const waist=Math.round(tall*.70),waistY=waist*scale;
    draw(0,waist,0,0,waistY+.03);
    draw(waist,tall,0,waistY,rawTall-waistY-c.drape);
  }else if(fold<=.01)draw(0,tall,0,0,rawTall);
  else{
    // Fixed head, shoulders and hips. Only the leg projection is shortened
    // between the hip and planted soles; the side view advances the knee.
    // These landmarks are normalized because the original atlases have no rig.
    const pelvis=Math.round(tall*.73),knee=Math.round(tall*.89);
    if(pelvis<=0||knee<=pelvis||knee>=tall){draw(0,tall,0,0,rawTall);return bounds;}
    const side=head?.angle==='side';
    const pY=pelvis*scale+fold,kY=knee*scale+fold*.46;
    const bend=side?Math.min(4.5,fold*.62):0;
    draw(0,pelvis,0,fold,pelvis*scale+.025);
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
