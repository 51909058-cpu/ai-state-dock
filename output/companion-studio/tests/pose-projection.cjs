// Run from room/: node ../tests/pose-projection.cjs <studio.html> <tag>
const fs=require('fs'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
 try{
 const page=await browser.newPage({offline:true});
 await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
 await page.goto(pathToFileURL(process.argv[2]).href);
 await page.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
 const {rows,photos}=await page.evaluate(()=>{
 const looks=['gpt','deepseek','deepseek-dsh','deepseek-amber','claude','gemini','gemini-starlight','glm','qwen','kimi','grok','doubao','minimax'];
 if(typeof seatedProjection==='function'){
   for(const key of looks){
     const [id,skin]=key.split('-'),s={id,position:{sit:0}};
     loadOutfits(skin?{[id]:skin}:{});
     for(const view of ['front','back','away-left','right']){
       let last=0;
       for(let i=0;i<=120;i++){
         s.position.sit=i/120;
         const bend=seatedProjection(s,view,true,120);
         // Side entry uses the walking fold until the handoff to seated art.
         const side=view==='right'||view==='away-left';
         const loss=bend?bend.drop+bend.lift:side?120*.088*seatEase((i/120-.21)/.39):0;
         if((!side&&loss<last)||Math.abs(loss-last)>.5||loss>12||
             (i<=(side?25:36)&&loss)||(view==='back'&&bend?.lift))throw Error('discontinuous projection '+key+' '+view+' '+i);
         if(i===120&&side&&Math.abs(loss-9.6)>.01)throw Error('side bend '+key);
         last=loss;
       }
     }
   }
 }
 const W=209,H=196,rows=[],photos=[];
 canvas.width=1600;canvas.height=960;
 const sheets=[7,6].map(n=>styleMakeCanvas(5*W,n*H).getContext('2d'));
 for(const [j,look] of looks.entries()){
   const [id,skin]=look.split('-');loadOutfits(skin?{[id]:skin}:{});
   const d=sheets[j<7?0:1];
   for(const [col,[size,node]] of [[1,'seat0'],[1,'desk0'],[2,'seat3'],[2,'desk0'],[4,'seat4']].entries()){
     applyRoster([id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,size),true);
     for(const s of slots.slice(1))s.id='';
     const s=slots[0],a=s.position,plan=roomPlan(),site=plan.anchors.seats[node],seat=plan.seating[node];
     const desk=node==='desk0',state=desk?'coding':'idle',act=desk?'work':'rest';
     Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],sit:1,activity:act,direction:'away',approachView:'away',facing:-1,walkDistance:0,testingActivity:true,lastState:state});
     setResidentState(s,state);s.performance=null;s.anchorMemory=null;hitAreas=[];
     const height=standardCharacterHeight(s,a.y),cx=sx(seat[1]),cy=sy(seat[2]),t=1.65;
     const z=240/height;
     g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,1600,960);
     g.setTransform(z,0,0,z,210-cx*z,286-cy*z);
     paintActor(s,0,state,t,0);
     const pixels=g.getImageData(0,0,420,400).data;
     let top=400,bottom=0,head=[];
     for(let y=0;y<400;y++){
       let l=420,r=-1;
       for(let x=0;x<420;x++)if(pixels[(420*y+x)*4+3]>160){l=Math.min(l,x);r=x}
       if(r>=l){top=Math.min(top,y);bottom=y;if(y-top>=64&&y-top<=96)head.push(r-l+1)}
     }
     if(top>=bottom||!head.length)throw Error('empty '+look+' '+node);
     head.sort((a,b)=>a-b);
     rows.push({look,size,node,view:seat[0],top,bottom,visible:(bottom-top+1)/2,head:head[head.length>>1],nominal:height,
       art:s.uniformHeadTrace?.art||'stool',height:s.drawnHeight*120/height,tip:(cy-s.drawnTop)*120/height});
     hitAreas=[];s.anchorMemory=null;
     const plate=apartmentPlate('morning');drawRoomPlate(plate);
     const layers=littleRoomLayers(plate,slots.map(()=>state),t,t);
     layers.push([a.y,()=>paintRoomActor(s,0,state,t,0)]);
     layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
     const u=1600/WIDTH,v=960/HEIGHT,w=height*u*1.4;
     d.drawImage(canvas,cx*u-w/2,cy*v-w*.65,w,w*H/W,col*W,(j%7)*H,W,H);
   }
 }
 return {rows,photos:sheets.map(d=>d.canvas.toDataURL('image/jpeg',.965))};
 });
 fs.mkdirSync('../evidence',{recursive:true});
 const tag=process.argv[3]||'after',base='../evidence/pose-';
 photos.forEach((data,i)=>fs.writeFileSync(base+tag+i+'.jpg',Buffer.from(data.split(',')[1],'base64')));
 fs.writeFileSync(base+tag+'.json',JSON.stringify(rows,null,2));
 const assert=require('node:assert/strict'),reference=require('./portrait-reference.cjs');
 assert.equal(rows.length,65);
 if(tag!=='before'){
   // An old local capture can belong to a different rig. Only run the
   // historical knee-change comparison when given that reference file.
   const file=process.argv[4],before=file?JSON.parse(fs.readFileSync(file)):null;
   let adjusted=0;
   for(const [i,v] of rows.entries()){
     const k=[v.look,v.size,v.node].join(' ');
     // Independent standing measurements from the original room camera.
     const [solo,shared]=reference[v.look];
     assert(Math.abs(v.nominal-(v.size===1?solo:shared))<.01,k+' changed stature');
     if(v.view==='front')assert(v.visible>=107&&v.visible<=113,k+' lap height '+v.visible);
     if(v.view==='away-left')assert(v.visible>=107&&v.visible<=114,k+' stool height '+v.visible);
     if(v.view==='back')assert(v.visible>=97&&v.visible<=113,k+' rear height '+v.visible);
     if(!before)continue;
     const u=before[i];
     assert.deepEqual([u.look,u.size,u.node,u.nominal],[v.look,v.size,v.node,v.nominal]);
     // Measurements are double resolution. Allow one logical pixel for antialiasing.
     assert(Math.abs(v.head-u.head)<=2,k+' changed head width');
     if(v.view==='away-left'&&u.visible>130){
       assert(u.visible-v.visible>=20&&u.visible-v.visible<=30,k+' extended stool legs');
       adjusted++;
     }else if(u.visible>112&&['front','back'].includes(v.view)){
       assert(u.visible-v.visible>=3&&u.visible-v.visible<=12,k+' bend');
       adjusted++;
     }else assert.equal(v.visible,u.visible,k+' pre-bent art');
   }
   if(before)console.log(adjusted,'adjusted,',rows.length-adjusted,'pre-bent preserved');
 }
 console.log(rows.length,'samples');
 }finally{await browser.close()}
})()
