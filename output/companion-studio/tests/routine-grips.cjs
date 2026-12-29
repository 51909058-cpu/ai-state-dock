// From room/: node ../tests/routine-grips.cjs ./AI-2.5D-工作间.html
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
 try{
  const page=await browser.newPage({offline:true});
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await page.goto(pathToFileURL(process.argv[2]).href);
  await page.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
  console.log(await page.evaluate(()=>{
   // Observe actual drawing commands in the portrait layer. This checks
   // both grip geometry and paint order, including all local rotations.
   let hands,arms,prop,step,tag;
   const point=(x,y)=>{
     const p=g.getTransform().transformPoint({x,y});
     return [p.x/2,p.y/2];
   };
   const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
   const check=(ok,msg)=>{if(!ok)throw Error(tag+' '+msg)};
   const record=(x,y,dx,dy)=>prop={start:point(x,y),end:point(x+dx,y+dy),step:step++};
   const arm=servingArm,hand=servingHand,stroke=line,box=rect,oval=disc;
   servingArm=(p,side,x,y,...rest)=>{
     arms[side]=point(x,y);
     return arm(p,side,x,y,...rest);
   };
   servingHand=(x,y,side,...rest)=>{
     hands[side]={point:point(x,y),step:step++};
     return hand(x,y,side,...rest);
   };
   line=(ctx,x,y,x2,y2,color,width)=>{
     if(width>=3&&Math.hypot(x2-x,y2-y)>=18)record(x,y,x2-x,y2-y);
     return stroke(ctx,x,y,x2,y2,color,width);
   };
   rect=(ctx,x,y,w,h,...rest)=>{
     if(w>30&&h<8)record(x,y+h,w,0);
     return box(ctx,x,y,w,h,...rest);
   };
   disc=(ctx,x,y,rx,ry,...rest)=>{
     if(rx===16&&ry===4)record(x,y+3,rx,0);
     return oval(ctx,x,y,rx,ry,...rest);
   };
   const distanceToProp=([x,y])=>{
     const [a,b]=prop.start,dx=prop.end[0]-a,dy=prop.end[1]-b;
     const t=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
     return Math.hypot(x-a-dx*t,y-b-dy*t);
   };
   const sample=(x,y)=>frontLayerContext.getImageData(x*2,y*2,2,2).data.join(',');
   // Match the published transform on every frame, not just the padded
   // bitmap dimensions. The pose, its sleeves and its prop share a pass.
   const originalWidths={glm:.916,minimax:.90,qwen:.87,doubao:.86,claude:.97,
     gpt:.90,grok:.84,kimi:.89};
   const blit=g.drawImage,passes=[];
   g.drawImage=function(image,...args){
     if(image===frontLayerContext?.canvas){
       const [x,y,w,h]=args.slice(-4),matrix=this.getTransform();
       const start=matrix.transformPoint({x,y}),end=matrix.transformPoint({x:x+w,y:y+h});
       const source=args.length===4?[0,0,image.width,image.height]:args.slice(0,4);
       passes.push([...source,start.x-180,start.y-220,end.x-start.x,end.y-start.y]);
     }
     return blit.call(this,image,...args);
   };
   let frames=0;
   for(const [id,breadth] of Object.entries(originalWidths)){
     applyRoster([id],true);
     for(const h of [124,160]){
       let gloves,initial,travel=0;
       g.setTransform(1,0,0,1,180,220);
       const scale=h/160,shift=id==='claude'?4.8:id==='gpt'?3:0;
       const reference=[0,0,400,400,(shift-100)*scale*breadth,-180*scale,200*scale*breadth,200*scale];
       const pages=new Set();
       for(let i=0;i<=60;i++){
         tag=id+' '+h+' @'+i/10;
         step=0;hands={};arms={};prop=null;passes.length=0;
         const main=g,transform=g.getTransform().toString(),alpha=g.globalAlpha;
         g.clearRect(-180,-220,360,300);
         paintRoutine(slots[0],h,i/10);
         check(main===g&&g.getTransform().toString()===transform&&g.globalAlpha===alpha,'leaked canvas state');
         check(passes.length===1&&reference.every((v,j)=>Math.abs(passes[0][j]-v)<.001),'portrait transform changed');
         if(i===10){
           const pixels=g.getImageData(155,220-Math.round(h*.5),50,20).data;
           check(pixels.some((v,k)=>k%4===3&&v>180),'empty body');
         }
         frames++;
         if(id==='gpt'||id==='grok'||id==='kimi')continue;
         if(id==='claude'){
           const pixels=sample(69,124)+sample(106,126);
           gloves??=pixels;
           check(gloves===pixels,'page covers a glove');
           pages.add(sample(84,117));
           continue;
         }
         check(prop,'missing prop');
         if(id==='doubao'){
           check(dist(prop.start,[139,142])<.2,'tray left the palm');
         }else{
           const grip=hands[id==='qwen'?-1:1];
           check(grip.step>prop.step&&distanceToProp(grip.point)<1,'grip behind or off object');
           if(id==='qwen')check(dist(grip.point,[63,143])<.2,'fan left the palm');
           else for(const side of [-1,1])check(dist(hands[side].point,arms[side])<2,'cuff detached');
         }
         initial??=prop.end;
         travel=Math.max(travel,dist(initial,prop.end));
       }
       if(id==='claude')check(pages.size>1,'book never opened');
       else if(!['gpt','grok','kimi'].includes(id))check(travel>(id==='doubao'?.5:6),'frozen object');
     }
   }
   return {frames,portraits:Object.keys(originalWidths).length};
  }));
 }finally{await browser.close()}
})();
