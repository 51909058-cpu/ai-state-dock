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
// From behind, the back cushions sit between the sitter and the frame.
// Measure their piping on the master, independently of body size.
// [half span, piping offset from support, dip, lower edge, slope, seat recess]
const rearUpholstery={
 attic:{seat0:[93,-73,4,-41,-.012,0]},
 duo:{seat3:[88,-24,6,22,.04,24],seat4:[84,-20,6,34,.065,23]},
 quad:{seat0:[82,-14,5,11,.02,5],seat1:[82,-15,5,11,0,5],
       seat2:[82,-14,5,11,0,5],seat3:[76,-15,5,11,-.035,5]}
};
function seatFabric(slot,site){
 if(!site)return;
 if(site.view==='back')return rearUpholstery[apartment==='solo'?soloLayout:apartment]?.[slot.position.node];
 if(site.role==='sofa')return upholstery[apartment==='solo'?slot.id:apartment];
}
function cushionLoad(sit){
 // A brief overshoot as weight transfers, then settle. Retrace the same
 // curve on release so a cancelled sit never leaves an imprint behind.
 const u=Math.min(1,Math.max(0,(sit-.58)/.42));
 return seatEase(u/.82)+.09*Math.sin(Math.PI*seatEase((u-.51)/.49));
}
function cushionSink(fabric,progress,h){
 if(!fabric)return 0;
 const load=cushionLoad(progress);
 return fabric.length===6
   ?sy(fabric[5]*seatEase((progress-.28)/.72)+fabric[2]*load)
   :h*fabric[2]*.32*load;
}
const pressureMaps=new WeakMap();
function cushionPatch(plate,site,fabric,h,k,pad){
 let room=pressureMaps.get(plate);
 if(!room)pressureMaps.set(plate,room=new WeakMap());
 const old=room.get(site);
 if(old&&old.h===h&&old.k===k)return old;
 const rear=site.view==='back';
 const [half,seam,dip,base,tilt]=rear
   ?[sx(fabric[0])/h,sy(fabric[1])/h,sy(fabric[2])/h,sy(fabric[3])/h,fabric[4]]
   :fabric;
 const x=sx(site.support[0]),y=sy(site.support[1]);
 const width=2*h*half,top=rear ? .12-seam : .234,bottom=base+.016;
 const left=x-width/2,up=y-top*h,height=(top+bottom)*h;
 const w=Math.ceil(width*2),rows=Math.ceil(height*2);
 const source=styleMakeCanvas(w,rows),d=source.getContext('2d',{willReadFrequently:true});
 if(pad){
   // Mask *before* displacement. As the top edge yields, the sitter must
   // show through above it, never a strip of floor from the source plate.
   d.setTransform(w/width,0,0,rows/height,-left*w/width,-up*rows/height);
   d.clip(pad);d.resetTransform();
 }
 d.drawImage(plate,-left*w/width,-up*rows/height,WIDTH*w/width,HEIGHT*rows/height);
 const src=d.getImageData(0,0,w,rows).data;
 const out=d.createImageData(w,rows),pixels=out.data;
 const bell=t=>Math.exp(-t*t);
 // A loose pad follows the shoulders part way into the seat, while its
 // corners and the embroidered frame stay put.
 const recess=pad?sy(fabric[5])*.64/h:0;
 for(let i=0;i<w;i++){
   const dx=((i+.5)/w*2-1)*half,r=Math.abs(dx)/half;
   const edge=seatEase((1-r)/.27),lip=seam+dx*tilt;
   const depth=k*dip*edge*(bell(r/.71)-.117*bell((r-.75)/.145))+k*recess*seatEase((.82-r)/.70);
   for(let j=0;j<rows;j++){
     const dy=(j+.5)*height/h/rows-top;
     const weight=(rear?1:seatEase((dy+top)/(.174+lip)))*seatEase((base-dy)/(base-lip-.012));
     if(weight<=0)continue;
     // Inverse map. The piping follows a shallow U. The lower trim stays rigid.
     const v=Math.max(0,j-depth*weight*h/height*rows),lo=Math.floor(v);
     const footprint=(dy-depth*weight-lip);
     const side=bell((r-.64)/.23);
     const gather=side*bell((footprint+.013+(r-.64)*.27)/.012);
     const ridge=side*bell((footprint+.032+(r-.64)*.27)/.013);
     const shade=1+k*edge*weight*(.104*ridge-.165*gather-.26*bell(r/.62)*bell((footprint+.019)/.067)+.062*bell((r-.74)/.12));
     const dst=(j*w+i)*4,a=(lo*w+i)*4,b=Math.min(a+4*w,src.length-4);
     if(pad){
       const wa=src[a+3]*(1-(v-lo)),wb=src[b+3]*(v-lo);
       if(wa+wb===0)continue;
       for(let c=0;c<3;c++)pixels[dst+c]=(src[a+c]*wa+src[b+c]*wb)/(wa+wb)*shade;
       pixels[dst+3]=wa+wb;
     }else{
       for(let c=0;c<3;c++)pixels[dst+c]=lerp(src[a+c],src[b+c],v-lo)*shade;
       pixels[dst+3]=255*edge*seatEase((dy+top)/.054)*seatEase((base-dy)/.028);
     }
   }
 }
 d.putImageData(out,0,0);
 const patch={source,left,up,width,height,h,k};
 room.set(site,patch);return patch;
}
function loadCushions(plate,plan,layers){
 // The loose pads are in front of the aisle even when empty. Load each
 // independently, then let the original rigid rail and arms overlap them.
 if(plan.cinemaPads)plan.padClips??=Object.entries(plan.cinemaPads).map(([node,outline])=>[node,polygon(outline)]);
 for(const [node,pad] of plan.padClips||[]){
   const slot=slots.find(s=>s.id&&s.position.node===node);
   const site=plan.anchors.seats[node];
   const k=slot?cushionLoad(slot.position.sit):0;
   const patch=k&&cushionPatch(plate,site,seatFabric(slot,site),standardCharacterHeight(slot),k,pad);
   layers.push([plan.layers[0][0]-.01,()=>{
     if(!patch){
       g.save();g.clip(pad);g.drawImage(plate,0,0,WIDTH,HEIGHT);g.restore();
     }else g.drawImage(patch.source,patch.left,patch.up,patch.width,patch.height);
   }]);
 }
 for(const s of slots){
   const a=s.position;
   if(!s.id||a.sit<=.58||plan.cinemaPads?.[a.node])continue;
   const site=plan.anchors?.seats[a.node],fabric=seatFabric(s,site);
   if(!fabric)continue;
   const patch=cushionPatch(plate,site,fabric,standardCharacterHeight(s,a.y),cushionLoad(a.sit));
   const rail=site.view==='back'?plan.layers[0]:null;
   layers.push([rail?rail[0]+.01:-2,()=>{
     const {source,left,up,width,height}=patch;
     if(rail){g.save();g.clip(rail[1]);}
     g.drawImage(source,left,up,width,height);
     if(rail)g.restore();
   }]);
 }
}

const lapDepth={gpt:5,deepseek:6,dsh:6,'deepseek-amber':4,gemini:4,
 'gemini-starlight':4,glm:5,grok:4,qwen:6,kimi:5,doubao:6,minimax:4};
