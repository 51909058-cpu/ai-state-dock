// A soft seat can move while the room, wooden frame and actor rig stay fixed.
// All measurements below are fractions of the standing height at the seat.
// The pivot is the existing support, not the walking target.
// [half span, seam height, depth, bottom of fabric, perspective slope]
const upholstery={
 gpt:      [.62, .023,.063,.114,0],
 deepseek: [.63,-.014,.066,.100,0],
 gemini:   [.58, .006,.057,.146,.046],
 glm:      [.43, .058,.061,.166,-.057],
 qwen:     [.44, .036,.059,.152,-.050],
 grok:     [.286,.000,.046,.096,-.07],
 doubao:   [.40,-.067,.074,.094,0],
 minimax:  [.40, .011,.060,.156,-.012],
 kimi:     [.343,.016,.048,.100,.042],
 duo:      [.438,.010,.057,.150,0]
};
const pressureMaps=new WeakMap();
function cushionPatch(plate,site,id,h,k){
 let room=pressureMaps.get(plate);
 if(!room)pressureMaps.set(plate,room=new WeakMap());
 const old=room.get(site);
 if(old&&old.h===h&&old.k===k)return old;
 const [half,seam,dip,base,tilt]=upholstery[id];
 const x=sx(site.support[0]),y=sy(site.support[1]);
 const width=2*h*half,top=.234,bottom=base+.016;
 const left=x-width/2,up=y-top*h,height=(top+bottom)*h;
 const w=Math.ceil(width*2),rows=Math.ceil(height*2);
 const source=styleMakeCanvas(w,rows),d=source.getContext('2d',{willReadFrequently:true});
 d.drawImage(plate,-left*w/width,-up*rows/height,WIDTH*w/width,HEIGHT*rows/height);
 const src=d.getImageData(0,0,w,rows).data;
 const out=d.createImageData(w,rows),pixels=out.data;
 const bell=t=>Math.exp(-t*t);
 for(let i=0;i<w;i++){
   const dx=((i+.5)/w*2-1)*half,r=Math.abs(dx)/half;
   const edge=seatEase((1-r)/.27),lip=seam+dx*tilt;
   const depth=k*dip*edge*(bell(r/.71)-.117*bell((r-.75)/.145));
   for(let j=0;j<rows;j++){
     const dy=(j+.5)*height/h/rows-top;
     const weight=seatEase((dy+top)/(.174+lip))*seatEase((base-dy)/(base-lip-.012));
     if(weight<=0)continue;
     // Inverse map. The piping follows a shallow U. The lower trim stays rigid.
     const v=Math.max(0,j-depth*weight*h/height*rows),lo=Math.floor(v);
     const footprint=(dy-depth*weight-lip);
     const side=bell((r-.64)/.23);
     const gather=side*bell((footprint+.013+(r-.64)*.27)/.012);
     const ridge=side*bell((footprint+.032+(r-.64)*.27)/.013);
     const shade=1+k*edge*weight*(.104*ridge-.165*gather-.26*bell(r/.62)*bell((footprint+.019)/.067)+.062*bell((r-.74)/.12));
     const dst=(j*w+i)*4,a=(lo*w+i)*4,b=Math.min(a+4*w,src.length-4);
     for(let c=0;c<3;c++)pixels[dst+c]=lerp(src[a+c],src[b+c],v-lo)*shade;
     pixels[dst+3]=255*edge*seatEase((dy+top)/.054)*seatEase((base-dy)/.028);
   }
 }
 d.putImageData(out,0,0);
 const patch={source,left,up,width,height,h,k};
 room.set(site,patch);return patch;
}
function loadCushions(plate,plan,layers){
 for(const s of slots){
   const a=s.position;
   if(!s.id||a.sit<=.58)continue;
   const site=plan.anchors?.seats[a.node],id=apartment==='solo'?s.id:apartment;
   if(site?.role!=='sofa'||!upholstery[id]||plan.seating[a.node][0]==='back')continue;
   const k=seatEase((a.sit-.58)/.38);
   const patch=cushionPatch(plate,site,id,standardCharacterHeight(s,a.y),k);
   layers.push([-2,()=>{
     const {source,left,up,width,height}=patch;
     g.drawImage(source,left,up,width,height);
   }]);
 }
}

const lapDepth={gpt:5,deepseek:6,dsh:6,'deepseek-amber':4,gemini:4,
 'gemini-starlight':4,glm:5,grok:4,qwen:6,kimi:5,doubao:6,minimax:4};
