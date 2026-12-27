// Run from room/: node ../tests/pose-projection.cjs <studio.html> <tag>
const fs=require('fs'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
 try{
 const page=await browser.newPage({offline:true});
 await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
 await page.goto(pathToFileURL(process.argv[2]).href);
 await page.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
 const {rows,seatChecks}=await page.evaluate(()=>{
 const looks=['gpt','deepseek','deepseek-dsh','deepseek-amber','claude','gemini','gemini-starlight','glm','qwen','kimi','grok','doubao','minimax'];


 const rows=[],seatChecks=[];
 for(const look of looks){
   const [id,skin]=look.split('-');loadOutfits(skin?{[id]:skin}:{});
   applyRoster([id],true);const s=slots[0],a=s.position;
   for(const name of ['left','right','away',...(id==='gpt'?['toward']:[]),'tea','routine']){
     const walking=!['tea','routine'].includes(name);
     const [node,activity]=walking?['south','roam']:name==='tea'?['water','tea']:routineTarget(s);
     if(!POINTS[node])throw Error(look+' missing '+node);
     Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:walking?['west']:[],sit:0,activity,direction:walking?name:'left',facing:name==='right'?1:-1,walkDistance:0,testingActivity:true,lastState:'idle'});
     s.anchorMemory=null;s.performance=null;
     const H=standardCharacterHeight(s,a.y),stride=(id==='grok'?76:52)*H/120;
     for(let i=0;i<32;i++){
       hitAreas=[];a.walkDistance=(i+.25)/32*stride;
       g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,440,310);
       const z=240/H;g.setTransform(z,0,0,z,220-a.x*z,275-a.y*z);
       paintActor(s,0,'idle',i*.24,0);
       const pixels=g.getImageData(0,0,440,310).data;
       let top=310,bottom=0,head=[];
       for(let y=0;y<310;y++){
         let l=440,r=-1;
         for(let x=0;x<440;x++)if(pixels[(440*y+x)*4+3]>160){l=Math.min(l,x);r=x}
         if(r>=l){top=Math.min(top,y);bottom=y;if(y>=97&&y<=130)head.push(r-l+1)}
       }
       head.sort((a,b)=>a-b);
       rows.push({look,name,activity,i,art:s.uniformHeadTrace?.art,frame:s.uniformHeadTrace?.frame,head:head[head.length>>1]/2,h:(bottom-top+1)/2,nominal:H});
     }
   }
   // The front portrait must be the only source of shoes at every
   // step. Draw side seats on both sides of the walking-cel handoff.
   for(let step=0;step<=8;step++){
     const master=portraitMaster(s);
     if(master.legs?.[step])throw Error('duplicate leg layer '+look);
     const pose=seatedMaster(s,step);
     if(pose!==master.art){
       const read=c=>c.getContext('2d').getImageData(0,344,400,56).data;
       const original=read(master.art);
       if(read(pose).some((value,i)=>value!==original[i]))throw Error('extra footwear '+look);
     }
   }
   for(const [size,node] of [[2,'seat0'],[4,'desk0'],[4,'desk1'],...(['doubao','minimax'].includes(id)?[[1,'desk0']]:[])]){
     applyRoster([id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,size),true);
     const slot=slots[0],a=slot.position,desk=node.startsWith('desk');
     Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],activity:desk?'work':'rest',direction:'away',facing:-1,testingActivity:true});
     const z=240/standardCharacterHeight(slot,a.y),p=size===1?.655:.61;
     const heights=[];
     let t=0;
     for(const sit of [p-.001,p+.001,.70,.78,.86,1,.86,.78,.70,p+.001,p-.001]){
       hitAreas=[];a.sit=sit;
       g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,520,480);
       g.setTransform(z,0,0,z,260-a.x*z,404-a.y*z);
       paintActor(slot,0,desk?'coding':'idle',t+=.04,.04);
       const px=g.getImageData(0,0,520,480).data;
       let first=480,last=0;
       for(let j=3;j<px.length;j+=4)if(px[j]>160){
         const y=Math.floor(j/2080);first=Math.min(y,first);last=y;
       }
       heights.push((last-first+1)/2);
     }
     seatChecks.push({look,node,size,heights});
   }
 }
 return {rows,seatChecks}
 });
 fs.mkdirSync('../evidence',{recursive:true});
 fs.writeFileSync('../evidence/actions-'+(process.argv[3]||'test')+'.json',JSON.stringify({rows,seatChecks}));
 const assert=require('node:assert/strict');
 assert.equal(rows.length,2112);assert.equal(seatChecks.length,41);
 for(const row of rows){
   assert(Number.isFinite(row.head)&&row.head>40&&row.head<90,JSON.stringify(row));
   if(row.name!=='routine')assert(row.h>=116&&row.h<=124,JSON.stringify(row));
   if(row.name==='left'||row.name==='right')assert(row.frame%4===0,JSON.stringify(row));
 }
 for(const check of seatChecks){
   const h=check.heights,lim=2;
   assert(Math.abs(h[0]-h[1])<=lim&&Math.abs(h[9]-h[10])<=lim,JSON.stringify(check));
   assert(h[5]>=107&&h[5]<=114,JSON.stringify(check));
 }
 console.log(seatChecks.length,'side seats, 117 front shoe checks');
 console.log(rows.length,'samples');
 }finally{await browser.close()}
})()