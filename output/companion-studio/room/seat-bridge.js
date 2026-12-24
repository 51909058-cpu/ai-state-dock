// Build one registered 2D pose between the existing standing and passive
 // sitting cels. Align corresponding scanlines before mixing their colors:
 // the source shapes are never painted at two different stage positions.
 const SEAT_BRIDGE_W=324, SEAT_BRIDGE_H=218, SEAT_BRIDGE_X=162,
   SEAT_BRIDGE_Y=164, SEAT_BRIDGE_HEIGHT=124;
 const seatBridges=new Map();
 let seatBridgeSurface=null;
 function seatEase(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);}

 function sampleSeatCel(draw){
   const surface=document.createElement('canvas');
   surface.width=SEAT_BRIDGE_W;surface.height=SEAT_BRIDGE_H;
   const ctx=surface.getContext('2d',{willReadFrequently:true});
   const old=g,standard=residentStandardContext,slot=standard.slot,saved=slot.uniformHeadTrace;
   g=ctx;
   residentStandardContext={...standard,nominal:SEAT_BRIDGE_HEIGHT,fold:0};
   let trace;
   try {
     g.translate(SEAT_BRIDGE_X,SEAT_BRIDGE_Y);
     draw();
     trace=slot.uniformHeadTrace;
   } finally {g=old;residentStandardContext=standard;slot.uniformHeadTrace=saved;}
   const w=surface.width,h=surface.height, pixels=ctx.getImageData(0,0,w,h).data;
   const rows=[];let top=h,bottom=-1;
   for(let y=0;y<h;y++){
     let left=w,right=-1;
     for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>=10){left=Math.min(left,x);right=x;}
     if(right>=left){rows[y]=[Math.max(0,left-1),Math.min(w,right+2)];top=Math.min(top,y);bottom=y;}
   }
   return bottom>=top?{surface,rows,top,bottom:bottom+1,trace}:null;
 }

 function drawSeatBridge(slot,state,height,t,seat,round,progress){
   const a=slot.position;
   const key=JSON.stringify([outfitKey(slot.id),apartment,soloLayout,a.node,seat[0],seatVerticalAnchor(seat),
     !!roomPlan()?.surfaces?.[a.node],a.activity==='board'&&!!round]);
   let pair=seatBridges.get(key);
   if(!pair){
     const h=SEAT_BRIDGE_HEIGHT;
     const from=sampleSeatCel(()=>drawResidentWalk(slot,h,seat,false,0));
     const to=sampleSeatCel(()=>{
       g.translate(0,-h*(1-seatVerticalAnchor(seat)));
       drawSeatedResident(slot,state,h,t,seat,round,0);
     });
     if(!from||!to)return null;
     if(seatBridges.size>=96)seatBridges.delete(seatBridges.keys().next().value);
     seatBridges.set(key,pair=[from,to]);
   }
   const v=seatEase((progress-.44)/.51);
   const plant=seatEase((progress-.28)/.25),settle=seatEase((progress-.72)/.23);
   const facing=seat[0].endsWith('right')||seat[0]==='right'?1:-1;
   return paintRegisteredPose(pair,v,height,8*plant*(1-settle),4*facing*plant*(1-settle));
 }

 function paintRegisteredPose(pair,v,height,fold=0,lean=0,solidHead=false){
   const [from,to]=pair;
   const scale=height/SEAT_BRIDGE_HEIGHT;
   const begin=lerp(from.top,to.top,v), y1=lerp(from.bottom,to.bottom,v);
   const y0=begin+fold;
   if(!seatBridgeSurface){
     seatBridgeSurface=document.createElement('canvas');
     seatBridgeSurface.width=SEAT_BRIDGE_W;seatBridgeSurface.height=SEAT_BRIDGE_H;
   }
   const ctx=seatBridgeSurface.getContext('2d');
   ctx.clearRect(0,0,SEAT_BRIDGE_W,SEAT_BRIDGE_H);
   ctx.globalCompositeOperation='lighter';
   ctx.imageSmoothingEnabled=false;
   const start=Math.floor(y0),end=Math.ceil(y1);
   const middle=cel=>{
     const row=cel.rows[Math.floor(lerp(cel.top,cel.bottom,.31))];
     return row?(row[0]+row[1])/2:SEAT_BRIDGE_X;
   };
   const reverse=middle(to)<middle(from);
   function paint(cel,left,right,sy,x,y,w,lo,hi,alpha){
     if(hi<=lo||alpha<=0)return;
     ctx.globalAlpha=alpha;
     ctx.drawImage(cel.surface,left+(right-left)*lo,sy,(right-left)*(hi-lo),1,
       x+w*lo,y,w*(hi-lo),1);
   }
   for(let y=start;y<end;y++){
     // Preserve head size as the knee bends: apply vertical shortening
     // below the neck, and push the torso forward above anchored shoes.
     const ySplit=lerp(begin,y1,.65)+fold;
     const u=Math.max(0,Math.min(.999999,y+.5<=ySplit?
       .65*(y+.5-y0)/Math.max(1,ySplit-y0):
       .65+.35*(y+.5-ySplit)/Math.max(1,y1-ySplit)));
     const ay=from.top+Math.floor(u*(from.bottom-from.top)),by=to.top+Math.floor(u*(to.bottom-to.top));
     const ar=from.rows[ay],br=to.rows[by];
     if(!ar&&!br)continue;
     const [al,aright]=ar||br,[bl,bright]=br||ar;
     const x=lerp(al,bl,v)+lean*Math.max(0,1-u*u),w=lerp(aright,bright,v)-lerp(al,bl,v);
     // A new activity may use profile art and a front-facing expression.
     // Keep the entire face as a unit while the registered head silhouette
     // turns; a left/right texture wipe would briefly show two sets of eyes.
     if(solidHead&&u<.52){
       const target=v>=.50;
       if((target&&br)||!ar)paint(to,bl,bright,by,x,y,w,0,1,1);
       else paint(from,al,aright,ay,x,y,w,0,1,1);
       continue;
     }
     // Transfer line art with the turn, rather than showing two faces or
     // two sets of garment outlines. Only the ~2px moving seam is mixed.
     const reveal=seatEase(Math.max(0,Math.min(1,v+(v*(1-v))*(.45-u)*.75)));
     const seam=reverse?reveal:1-reveal;
     const feather=Math.min(.055,1.25/Math.max(1,w))*Math.min(1,v*12,(1-v)*12);
     const left=Math.max(0,seam-feather),right=Math.min(1,seam+feather);
     if(ar){
       paint(from,al,aright,ay,x,y,w,reverse?right:0,reverse?1:left,1);
       paint(from,al,aright,ay,x,y,w,left,right,.5);
     }
     if(br){
       paint(to,bl,bright,by,x,y,w,reverse?0:right,reverse?left:1,1);
       paint(to,bl,bright,by,x,y,w,left,right,.5);
     }
   }
   ctx.globalAlpha=1;
   ctx.globalCompositeOperation='source-over';
   const bandHeight=end-start;
   g.drawImage(seatBridgeSurface,0,start,SEAT_BRIDGE_W,bandHeight,
     -SEAT_BRIDGE_X*scale,(start-SEAT_BRIDGE_Y)*scale,SEAT_BRIDGE_W*scale,bandHeight*scale);
   const trace=v<.5?from.trace:to.trace;
   if(trace)residentStandardContext.slot.uniformHeadTrace={...trace,art:trace.art,seatBridge:true,nominal:height};
   return [(y0-SEAT_BRIDGE_Y)*scale,(y1-SEAT_BRIDGE_Y)*scale];
 }

 function walkView(actor){return actor.direction==='away'?'away':actor.facing<0?'left':'right';}

 function turnCels(slot,from,to,height,seat,phase,gait){
   const bucket=gait?Math.floor((phase%1+1)%1*8):0;
   const key=JSON.stringify(['turn',outfitKey(slot.id),from,to,seat?.[0]??null,gait,bucket]);
   let pair=seatBridges.get(key);
   if(pair)return pair;
   const cell=which=>{
     const facing=which==='away'?'back':which==='seat'?residentStandardContext.facing:'side';
     const std=residentStandardContext;
     residentStandardContext={...std,facing};
     try{return sampleSeatCel(()=>drawResidentWalk(slot,SEAT_BRIDGE_HEIGHT,which==='seat'?seat:null,false,0,
       which==='seat'?null:{view:which,gait,phase:gait?bucket/8:0}));}
     finally{residentStandardContext=std;}
   };
   pair=[cell(from),cell(to)];
   if(pair.some(x=>!x))return null;
   if(seatBridges.size>=128)seatBridges.delete(seatBridges.keys().next().value);
   seatBridges.set(key,pair);return pair;
 }

 function posePivot(slot,from,to,height,p,seat=null,gait=false){
   p=Math.max(0,Math.min(1,p));
   const phase=slot.position.walkDistance/(52*height/120);
   if(from!=='away'&&to!=='away'&&to!=='seat'&&from!==to){
     // A reversal passes through a rear quarter view rather than mirroring
     // the full profile while its feet are still planted.
     [from,to,p]=p<.5?[from,'away',p*2]:['away',to,p*2-1];
   }
   const pair=turnCels(slot,from,to,height,seat,phase,gait);
   if(!pair)return false;
   const nudge=(to==='right'?1:to==='left'?-1:0)*Math.sin(Math.PI*p);
   paintRegisteredPose(pair,seatEase(p),height,gait?0:2*Math.sin(Math.PI*p),nudge*2.8);
   return true;
 }

 function paintLocomotion(slot,height,t,dt,wave){
   const a=slot.position,view=walkView(a);
   if(!a.path.length||dt<=0){slot.walkTurn=null;slot.shownView=view;drawResidentWalk(slot,height,null,wave);return;}
   const turn=slot.walkTurn;
   if(turn&&t-turn.since>=turn.duration){slot.shownView=turn.to;slot.walkTurn=null;}
   if(!slot.walkTurn&&slot.shownView&&slot.shownView!==view)
     slot.walkTurn={from:slot.shownView,to:view,since:t,duration:slot.shownView!=='away'&&view!=='away'?.32:.23};
   if(slot.walkTurn){
     const v=slot.walkTurn;
     if(posePivot(slot,v.from,v.to,height,(t-v.since)/v.duration,null,true))return;
   }
   slot.shownView=view;
   drawResidentWalk(slot,height,null,wave);
 }

 function paintPlantStep(slot,height,view,p){
   const phase=slot.position.approachPhase;
   const bucket=Math.floor((phase%1+1)%1*16),key=['plant',outfitKey(slot.id),view,bucket].join('|');
   let pair=seatBridges.get(key);
   if(!pair){
     const grab=(gait,f)=>sampleSeatCel(()=>drawResidentWalk(slot,SEAT_BRIDGE_HEIGHT,null,false,0,{view,gait,phase:f}));
     pair=[grab(true,(bucket+.5)/16),grab(false,0)];
     if(pair.some(x=>!x))return false;
     if(seatBridges.size>=128)seatBridges.delete(seatBridges.keys().next().value);
     seatBridges.set(key,pair);
   }
   paintRegisteredPose(pair,seatEase(p),height,2.2*Math.sin(Math.PI*p));
   return true;
 }

 // Action preparation at the actual footpoint. The renderer registers a
 // last source cel and a receiving cel; furniture and status are not replayed.
 const groundLabel=(slot,state,wave)=>{
   const a=slot.position;
   if(a.path.length)return 'walk';
   if(wave)return 'greet';
   if(state==='idle'){
     if(riceVisit(slot))return 'rice';
     if(slot.id==='gemini'&&a.activity==='pet')return 'pet';
     if(['water','tea'].includes(a.activity))return 'drink';
   }
   return 'stand';
 };
 function groundCel(slot,key,state,height,time,view,phase,age){
   if(key==='greet'&&slot.id==='gpt'){
     const a=slot.dragonAction,b=slot.dragonStart;
     slot.dragonAction='waiting';slot.dragonStart=time-age;
     try{if(drawDragon(g,slot,'waiting',height,time,true))return;}
     finally{slot.dragonAction=a;slot.dragonStart=b;}
   }
   if(['rice','pet','drink'].includes(key)&&drawResidentDetail(slot,state,height,time,{kind:key,age,view}))return;
   if(key==='greet'){
     drawResidentWalk(slot,height,null,true,0,{view,gait:false,phase});return;
   }
   drawResidentWalk(slot,height,null,false,0,{view,gait:key==='walk',phase});
 }
 function paintGroundPerformance(slot,state,height,t,dt,wave){
   const a=slot.position,key=groundLabel(slot,state,wave),view=walkView(a),phase=a.walkDistance/(52*height/120);
   a.reactingOnFloor=key==='greet';
   const old=slot.groundPerformance;
   if(!old||old.outfit!==outfitKey(slot.id)||t<old.since){
     // A completed seat-exit often has no floor history; park the last
     // stance before taking the first step rather than spawning a full stride.
     slot.groundPerformance={key:key==='walk'&&a.approachView?'stand':key,
       view:key==='walk'&&a.approachView?a.approachView:view,phase,since:t,age:0,outfit:outfitKey(slot.id)};
   }
   const rec=slot.groundPerformance;
   if(rec.key!==key){
     const capture=(mode,atView,atPhase,age)=>sampleSeatCel(()=>groundCel(slot,mode,state,SEAT_BRIDGE_HEIGHT,t,atView,atPhase,age));
     const former=rec.bridge&&rec.mix<1
       ?sampleSeatCel(()=>paintRegisteredPose(rec.currentPair||rec.bridge,rec.currentMix??rec.mix,SEAT_BRIDGE_HEIGHT,rec.lift||0,rec.lean||0,true))
       :capture(rec.key,rec.view,rec.phase,rec.age);
     const dest=capture(key,view,phase,0);
     const neutral=(rec.key==='walk'&&key!=='stand'||key==='walk'&&rec.key!=='stand')?capture('stand',view,phase,0):null;
     const carry=former&&dest?[former,dest]:null;
     Object.assign(rec,{key,view,phase,since:t,age:0,bridge:carry,neutral,duration:key==='walk'?.32:neutral?.47:.35,mix:0,lift:0,lean:0});
     slot.walkTurn=null;slot.shownView=view;
   }
   const elapsed=Math.max(0,t-rec.since),duration=rec.duration||0;
   if(rec.bridge&&elapsed<duration){
     const p=elapsed/duration;
     let pair=rec.bridge,u=p;
     if(rec.neutral){
       pair=p<.39?[rec.bridge[0],rec.neutral]:[rec.neutral,rec.bridge[1]];
       u=p<.39?p/.39:(p-.39)/.61;
     }
     // A short hold and weight shift reads as anticipation, not a dissolve.
     const v=seatEase((u-.15)/.85), lift=Math.sin(Math.PI*u)*(key==='walk'?2.5:3.2);
     const lean=lift*(view==='right'?.78:view==='left'?-.78:0);
     rec.mix=seatEase(p);rec.currentPair=pair;rec.currentMix=v;rec.lift=lift;rec.lean=lean;
     paintRegisteredPose(pair,v,height,lift,lean,true);return;
   }
   rec.bridge=null;rec.view=view;rec.phase=phase;rec.age=Math.max(0,elapsed-duration);
   if(key==='walk'||key==='stand')paintLocomotion(slot,height,t,dt,false);
   else groundCel(slot,key,state,height,t,view,phase,rec.age);
 }
 function seatHandsAge(slot,mode,t){
   const node=slot.position.node;
   if(slot.handsPerformance?.mode!==mode||slot.handsPerformance?.node!==node||slot.handsPerformance.since>t)
     slot.handsPerformance={mode,node,since:t};
   return Math.max(0,t-slot.handsPerformance.since);
 }
 function settledActionArt(slot,next,height,t){
   const node=slot.position.node,duration=.31;
   const draw=(pose,h)=>fitSprite(pose.image,pose.frame,h,pose.anchor,pose.vertical);
   let rec=slot.settledActionArt;
   if(!rec||rec.node!==node||rec.outfit!==outfitKey(slot.id)||t<rec.since)
     rec=slot.settledActionArt={node,outfit:outfitKey(slot.id),last:next,since:t};
   if(rec.last.image!==next.image){
     const former=rec.pair&&t-rec.since<duration?
       sampleSeatCel(()=>paintRegisteredPose(rec.pair,seatEase((t-rec.since)/duration),SEAT_BRIDGE_HEIGHT,0,0,true)):
       sampleSeatCel(()=>draw(rec.last,SEAT_BRIDGE_HEIGHT));
     const to=sampleSeatCel(()=>draw(next,SEAT_BRIDGE_HEIGHT));
     rec.pair=former&&to?[former,to]:null;rec.since=t;
   }
   rec.last=next;
   if(rec.pair&&t-rec.since<duration){
     const p=seatEase(Math.max(0,(t-rec.since-.055)/(duration-.055)));
     paintRegisteredPose(rec.pair,p,height,2*Math.sin(Math.PI*p),0,true);
     return null; // no new attached prop until the updated hand pose lands
   }
   rec.pair=null;
   return draw(next,height);
 }
