const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>{
 // Many readbacks would otherwise make Edge migrate this canvas between GPU
 // and CPU during a reference/target pair, changing image resampling.
 window.requestAnimationFrame=()=>0;
 const get=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(kind,options){
  if(this.id==='stage'&&kind==='2d')return get.call(this,kind,{...options,willReadFrequently:true});
  return get.apply(this,arguments);
 };
});
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const assert=require('node:assert/strict');

const report=await p.evaluate(()=>{
 const errors=[],records=[],transitions=[],images={},fail=(x,m)=>{checks++;if(!x&&errors.length<70)errors.push(m)};
 let checks=0,frames=0;
 const diff=(A,B,j)=>Math.max(Math.abs(A[j]-B[j]),Math.abs(A[j+1]-B[j+1]),Math.abs(A[j+2]-B[j+2]));
 const crop=styleMakeCanvas(380*3,400),ctx=crop.getContext('2d');
 const closeup=styleMakeCanvas(420*3,422),out=closeup.getContext('2d');
 for(const [idx,skin] of ['','dsh','amber'].entries()){
  loadOutfits({deepseek:skin});applyRoster(['deepseek'],true);
  const s=slots[0],a=s.position,plan=roomPlan(),site=plan.anchors.seats.desk0;
  const mask=plan.seatBacks.get('desk0'),right=polygon(site.backrest[10]),far=polygon(site.farArm[2]);
  const key=outfitKey(s.id);
  Object.assign(a,{node:'desk0',goal:'desk0',x:POINTS.desk0[0],y:POINTS.desk0[1],path:[],sit:1,activity:'work',lastState:'coding',testingActivity:true});
  for(const zoom of [1,2]){
   canvas.width=800*zoom;canvas.height=480*zoom;
   const read=()=>g.getImageData(78*zoom,166*zoom,190*zoom,200*zoom).data;
   for(const sky of ['morning','night']){
    const plate=apartmentPlate(sky);
    for(const [act,state,t] of [['work','coding',.3],['work','parallel',1.16],['deskWait','waiting',.5],['pcgame','idle',1.75]]){
     a.activity=act;
     const tag=[key,sky,zoom,state].join('/');
     function render(sitter,cover,left=true){
       hitAreas=[];drawRoomPlate(plate);
       const arm=site.farArm;
       if(!cover)plan.seatBacks.delete('desk0');
       if(!left)site.farArm=[];
       try{
         const layers=littleRoomLayers(plate,[state],t,t);
         if(sitter)layers.push([a.y,()=>paintRoomActor(s,0,state,t,0)]);
         layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
       }finally{plan.seatBacks.set('desk0',mask);site.farArm=arm}
       return read()
     }
     render(true,true);
     const blank=render(false,false,false),rear=render(false,false),empty=render(false,true);
     const raw=render(true,false),full=render(true,true),trace=s.bayChairTrace;
     // At the near arm joint the right back post must match an isolated
     // rendering of the same post, without arm varnish or the old stud.
     if(state==='coding'&&sky==='morning'&&zoom===1){
       const front=bayFrontPlates.get(mask);
       const only=styleMakeCanvas(front.width,front.height),d=only.getContext('2d');
       d.scale(3,3);d.translate(-104,-220);d.scale(800/WIDTH,480/HEIGHT);
       d.clip(mask);bayTimber(site.backrest[5],'upright',d);
       const readJoint=canvas=>canvas.getContext('2d').getImageData(324,156,5,13).data;
       const post=readJoint(only),joint=readJoint(front);
       let pixels=0,wrong=0;
       for(let k=0;k<joint.length;k+=4)if(post[k+3]===255){pixels++;if(diff(post,joint,k)>2)wrong++}
       fail(pixels>20&&!wrong,tag+' post over arm '+pixels+' '+wrong);
     }
     const center=Math.hypot(trace.x-sx(site.support[0]),trace.hipY-sy(site.support[1]));
     const hand=Math.abs(trace.handY-sy(site.surface[1])),dx=Math.abs(trace.handX-sx(site.surface[0]));
     const counts={right:0,left:0,gaps:0,posts:0};let leaks=0,leftLeaks=0;
     // Probe only pixels where the moving character actually overlaps each
     // material. A bare background behind a gap cannot pass a visibility test.
     g.save();g.lineWidth=2.2*WIDTH/canvas.width;
     for(let y=231*zoom;y<309*zoom;y++)for(let x=121*zoom;x<225*zoom;x++){
       const j=((y-166*zoom)*190*zoom+x-78*zoom)*4;
       if(diff(raw,rear,j)<20)continue;
       const px=x+.5,py=y+.5;
       if(g.isPointInStroke(mask,px,py))continue;
       const front=g.isPointInPath(mask,px,py);
       if(diff(full,front?empty:raw,j)>3)leaks++;
       if(front){
         if(g.isPointInPath(right,px,py))counts.right++;
         else if(y/zoom>250&&y/zoom<290&&x/zoom<200)counts.posts++;
       }else{
         if(g.isPointInPath(far,px,py)&&diff(rear,blank,j)>17){
           counts.left++;if(diff(full,rear,j)<15)leftLeaks++;
         }
         // Between the outer stiles, below the crown and above the seat.
         if(x/zoom>143&&x/zoom<203&&y/zoom>250&&y/zoom<286)counts.gaps++;
       }
     }
     g.restore();
     fail(!leaks&&!leftLeaks,tag+' leakage '+leaks+' '+leftLeaks);
     fail(site.view==='back'&&trace.art.endsWith('desk-straight')&&Math.abs(trace.x-sx(site.screen[0]+site.screen[2]/2))<1,tag+' orientation '+trace.art);
     fail(center<.02,tag+' seat center '+center);
     fail(dx<sx(site.surface[2])&&hand<=4.5,tag+' keyboard '+hand+' / '+dx);
     for(const [which,min] of Object.entries({right:32,left:5,gaps:60,posts:35}))
       fail(counts[which]>=min*zoom*zoom,tag+' '+which+' '+counts[which]);
     frames++;records.push({key,state,sky,zoom,...counts,leaks,leftLeaks,center,hand,dx});
     if(state==='coding'&&sky==='morning'&&zoom===2){
       out.drawImage(canvas,136,316,420,422,idx*420,0,420,422);
       if(!idx){
         for(const [i,[body,cover]] of [[false,true],[true,false],[true,true]].entries()){
           render(body,cover);ctx.drawImage(canvas,156,332,380,400,380*i,0,380,400)
         }
       }
     }
     if(sky==='morning'&&state==='coding'){
       // Isolate front wood by rendering it over black and white at the same
       // subpixel translation. This catches both missing posts and wrong depth
       // during reversal, including AA edge pixels.
       const plateOver=bg=>{
         g.save();g.fillStyle=bg;g.fillRect(0,0,WIDTH,HEIGHT);
         const [x,y]=baySlide(site,a.sit);g.translate(x,y);bayChairFront(site,mask);g.restore();return read()
       };
       let prev=null,maxStep=0,worst=0,cross=0,point=null;
       for(let k=0;k<=64;k++){
         a.sit=k<=32?k/32:(64-k)/32;
         a.path=k>32?['deskSide']:[];
         const raw=render(true,false);
         if(key==='deepseek-amber'&&k===7&&zoom===1)images.a=canvas.toDataURL();
         const full=render(true,true);
         if(key==='deepseek-amber'&&k===7&&zoom===1){images.b=canvas.toDataURL();render(true,false);images.c=canvas.toDataURL();}
         const L=plateOver('#000'),H=plateOver('#fff');
         for(let j=0;j<raw.length;j+=4){
           if(L[j]===0&&H[j]===255&&raw[j]===full[j])continue;
           for(let b=j;b<j+3;b++){
             const err=Math.abs(L[b]+(H[b]-L[b])*raw[b]/255-full[b]);
             if(err>worst){worst=err;point={k,x:78+j/4%(190*zoom)/zoom,y:166+Math.floor(j/4/(190*zoom))/zoom,low:L[b],high:H[b],raw:raw[b],full:full[b]}}
           }
         }
         if(k!==64){
           const {x,hipY,seatX}=s.bayChairTrace;
           if(prev)maxStep=Math.max(maxStep,Math.hypot(x-prev[0],hipY-prev[1]));
           if(x<seatX-.02)cross++;
           prev=[x,hipY];
         }
         frames++;
       }
       fail(!cross&&maxStep<18,tag+' approach '+maxStep+' across '+cross);
       fail(worst<6,tag+' edge mismatch '+worst);
       transitions.push({key,zoom,maxStep,worst,cross,point});a.path=[];a.sit=1;
     }
    }
   }
  }
 }
 images.assembly=crop.toDataURL();images.seats=closeup.toDataURL();
 return {images,report:{frames,checks,errors,records,transitions}}
});
for(const k of ['a','b','c'])save('bay-test-'+k+'.png',report.images[k]);
const r=report.report;
fs.writeFileSync('../evidence/bay-test.json',JSON.stringify(r,null,2));
console.log(r.frames,r.checks,r.records.filter(v=>v.zoom===1&&v.sky==='morning'&&v.state==='coding'),r.transitions,r.errors.slice(0,7));
assert.equal(r.frames,438);assert.deepEqual(r.errors,[]);
}finally{await b.close()}})()
