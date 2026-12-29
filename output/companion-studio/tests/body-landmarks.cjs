// From room/: node ../tests/body-landmarks.cjs ./AI-2.5D-工作间.html
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const reference=require('./portrait-reference.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
 try{
  const page=await browser.newPage({offline:true});
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await page.goto(pathToFileURL(process.argv[2]).href);
  await page.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
  console.log(await page.evaluate(refs=>{
   // Observe actual draw calls, including the camera, reflection, padded
   // sofa plate and the independent rotation of the actor. No alpha-box
   // measurements or ratios reported by the renderer are used here.
   const draw=g.drawImage,screen=[];
   g.drawImage=function(image,sx,sy,sw,sh,x,y,w,h){
     if(arguments.length===5){
       x=sx;y=sy;w=sw;h=sh;sx=sy=0;sw=image.width;sh=image.height;
     }
     if(arguments.length===9||arguments.length===5)
       screen.push({image,sx,sy,sw,sh,x,y,w,h,m:this.getTransform()});
     return draw.apply(this,arguments);
   };
   function pin(row,x,y){
     if(!row)throw Error('missing upper body');
     return row.m.transformPoint({x:row.x+(x-row.sx)*row.w/row.sw,y:row.y+(y-row.sy)*row.h/row.sh});
   }
   const check=(v,msg)=>{if(!v)throw Error(msg)};
   const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
   const centre=poly=>[0,1].map(n=>{
     const v=poly.filter((_,i)=>i%2===n);return Math.min(...v)+Math.max(...v);
   });
   let portraits=0,frontPoses=0,crops=0,rigid=0,worst=0,drift=0;
   const sideSeams=[];
   loadSlotOutfits({});
   for(const [look,[solo,shared,factor,l,y,r]] of Object.entries(refs)){
     const [id,skin]=look.split('-'),key=skin==='dsh'?'dsh':look;
     loadOutfits(skin?{[id]:skin}:{});
     for(const n of [1,2,4]){
       applyRoster([id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,n),true);
       const s=slots[0],H=standardCharacterHeight(s,385);
       check(outfitKey(s)===key,'wrong outfit '+look);
       check(Math.abs(H-(n===1?solo:shared))<.0001,look+' original stature');
       const z=160/H;
       g.setTransform(z,0,0,z,215,210);
       const face=(eyeMasks[key]||eyeMasks.deepseek).map(centre);
       function portrait(label,paint){
         screen.length=0;paint();
         const row=screen.find(c=>c.sw>=400&&c.sw===c.sh);
         check(row,look+' missing '+label);
         const pad=(row.sw-400)/2;
         const from=(x,y)=>pin(row,pad+x,pad+y);
         const [eyeA,eyeB]=face.map(v=>from(...v));
         const left=from(l*2,y*2),right=from(r*2,y*2);
         const err=Math.max(Math.abs(distance(left,right)-(r-l)*factor),
           Math.abs(Math.abs(eyeB.x-eyeA.x)-Math.abs(face[1][0]-face[0][0])*factor/2),
           Math.abs(left.y-(eyeA.y+eyeB.y)/2-(y-(face[0][1]+face[1][1])/4)));
         check(err<.001,look+' '+label+' distorted upper body '+err);
         if(label==='stand')check(Math.abs(from(200,360).y-210)<.001,look+' floating soles');
         worst=Math.max(worst,err);frontPoses++;
       }
       portrait('stand',()=>frontBody(s,H,portraitMaster(s).p,0,()=>{}));portraits++;
       residentStandardContext={id,key,slot:s,facing:'front',nominal:H,cushion:true};
       for(const p of [.21,.38,.5,.64,.78,.91,1,.78,.52,.29]){
         s.position.sit=p;
         residentStandardContext.seatBend=seatedProjection(s,'front',false,H);
         portrait('lap '+p,()=>frontSeat(s,H,.72));
       }
       residentStandardContext.seatBend=null;s.position.sit=0;
       for(const t of [0,.61,1.4,2.2,3.1,4.5]){
         portrait('drink '+t,()=>id==='gpt'?paintDragonDrink(s,H,t,t):paintFrontTea(s,H,t));
         if(id==='deepseek')portrait('rice '+t,()=>frontMeal(s,H,t));
         if(id!=='gemini')portrait('routine '+t,()=>paintRoutine(s,H,t));
       }
       residentStandardContext={id,key,slot:s,facing:'side',nominal:H};
       const art=id==='gpt'?dragonSheets.get('walk-side'):residentPoseImage(s,'walk');
       const m=spriteMetrics.get(art);
       for(const index of [0,4,8,12]){
         const f=m.frames[index],old={...f},height=m.restHeight;
         const read=()=>{
           screen.length=0;fitSprite(art,index,H,.45);
           const row=screen.find(c=>c.image===art),x=f.start+96;
           return [pin(row,x,87),pin(row,x,123),pin(row,x,155)];
         };
         const initial=read();
         Object.assign(f,{top:1,left:1,right:191,bottom:191});m.restHeight+=20;
         const changed=read();
         Object.assign(f,old);m.restHeight=height;
         drift=Math.max(drift,...initial.map((p,i)=>distance(p,changed[i])));
         check(drift<.001,look+' changed when crop expanded '+drift);crops++;
       }
       // A repeated drawing must retain both axis scales even while
       // preparing to sit, lifting the hem, typing, or releasing a card.
       for(const [pose,art] of [['walk',id==='gpt'?dragonSheets.get('walk-side'):residentPoseImage(s,'walk')],
         ['rear',id==='gpt'?dragonSheets.get('walk-away'):residentPoseImage(s,'rear')],
         ...['seated','seated-back','desk-rear','desk-straight','cards'].map(k=>[k,residentPoseImage(s,k)])]){
         if(!art)continue;
         const frames=spriteMetrics.get(art).frames;
         const side=['walk','seated','desk-rear','cards'].includes(pose);
         let first;
         for(const p of [0,.35,.6,.61,.85,1,.62,.4,0]){
           Object.assign(s.position,{sit:p,node:n===2?'seat3':'desk0',path:[]});
           const c=residentStandardContext;c.facing=side?'side':'back';
           c.fold=pose==='walk'?p*H*.088:0;
           c.seatBend=pose==='walk'?null:seatedProjection(s,side?'right':'back',pose.startsWith('desk'),H);
           const i=Math.round(p*(frames.length-1));
           screen.length=0;fitSprite(art,i,H,.5,.72);
           const row=screen[0],a=pin(row,0,0);
           const size=[distance(a,pin(row,50,0)),distance(a,pin(row,0,70))];
           first??=size;
           check(size.every((v,i)=>Number.isFinite(v)&&Math.abs(v-first[i])<.002),look+' '+pose+' scale changed at '+p);
           rigid++;
         }
       }
       if(id==='gpt'&&n===2){
         // Reproduce the reported hand-off using the real side sofa,
         // including its padded hem projection and the mirrored player.
         for(const node of ['seat0','seat1']){
           const a=s.position,seat=roomPlan().seating[node];
           const art=residentPoseImage(s,'seated'),f=spriteMetrics.get(art).frames[0];
           const sw=f.right-f.left;
           Object.assign(a,{node,goal:node,path:[],activity:'rest',x:POINTS[node][0],y:POINTS[node][1]});
           for(const sit of [.61,.67,.76,.85,.96,1,.85,.66,.61]){
             a.sit=sit;s.anchorMemory=null;screen.length=0;hitAreas=[];
             g.setTransform(z,0,0,z,215-a.x*z,210-a.y*z);
             paintActor(s,0,'idle',1,0);
             const row=screen.find(c=>c.image===art||c.sw===sw+32);
             check(row,'missing GPT sofa drawing');
             const pad=(row.sw-sw)/2;
             const seam=x=>pin(row,row.sx+pad+x-f.left,row.sy+pad+130-f.top);
             const width=distance(seam(77),seam(122));
             check(Math.abs(width-(r-l)*factor)<.1,'GPT sofa shoulders '+width);
             const u=Math.hypot(row.m.a,row.m.b)*row.w/row.sw;
             const v=Math.hypot(row.m.c,row.m.d)*row.h/row.sh;
             check(Math.abs(u-v)<.0001,'GPT squeezed on '+node);
             sideSeams.push(+width.toFixed(3));
           }
         }
       }
       if(id==='gemini'){
         Object.assign(s.position,{node:'pet',sit:0,path:[],facing:-1});
         const pet=residentPoseImage(s,'pet');let scale;
         for(const t of [0,.36,.83,1.4,1.9,2.26]){
           screen.length=0;drawOriginalCat(s,H,t);
           const row=screen.find(c=>c.image===pet);
           check(row&&Math.abs(row.w/row.sw-row.h/row.sh)<.0001,look+' distorted cat pose');
           scale??=row.w/row.sw;
           check(Math.abs(row.w/row.sw-scale)<.0001,look+' breathing changed size');rigid++;
         }
       }
       residentStandardContext=null;
     }
   }
   g.drawImage=draw;
   check(sideSeams.length===18,'missing sofa cycle');
   return {portraits,frontPoses,rigid,crops,gptShoulders:[Math.min(...sideSeams),Math.max(...sideSeams)],maxFrontError:+worst.toFixed(5),maxCropDrift:+drift.toFixed(5)};
  },reference));
 }finally{await browser.close()}
})();
