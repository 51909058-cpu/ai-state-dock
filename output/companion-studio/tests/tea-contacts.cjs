// From room/: node ../tests/tea-contacts.cjs ./AI-2.5D-工作间.html
const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
 try{
  const page=await browser.newPage({offline:true});
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await page.goto(pathToFileURL(process.argv[2]).href);
  await page.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
  console.log(await page.evaluate(()=>{
   // Independent measurements on the open-mouth portraits in art units.
   const lips={claude:[92,92],deepseek:[89,108],dsh:[89,108],'deepseek-amber':[97,87],
     gemini:[92,101],'gemini-starlight':[93,88],glm:[100,92],qwen:[100,93],kimi:[100,93],
     grok:[100,95],doubao:[100,92],minimax:[100,94]};
   const oval=disc,hand=servingHand,arm=servingArm;
   let marks,tag,frames=0,bites=0,bodyChecks=0;
   const record=(name,x,y)=>{
     const p=g.getTransform().transformPoint({x,y});
     marks[name]={x:p.x/2,y:p.y/2,order:marks.order++};
   };
   const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
   const check=(ok,why)=>{if(!ok)throw Error(tag+' '+why)};
   // Observe the projected cup, spoon and grips before the final world
   // transform. No dependency on the diagnostic pose or timing traces.
   disc=(ctx,x,y,rx,ry,...style)=>{
     if(rx===11&&ry<4)record('rim',x,y);
     if(rx===18&&ry===5)record('bowl',x,y);
     if(rx===5&&ry===2.6)record('spoon',x,y);
     if(rx===15&&ry>2)record('rice',x,y);
     return oval(ctx,x,y,rx,ry,...style);
   };
   servingArm=(p,side,x,y,...rest)=>{
     record('arm'+side,x,y);return arm(p,side,x,y,...rest);
   };
   servingHand=(x,y,side,ink)=>{
     record('hand'+side,x,y);return hand(x,y,side,ink);
   };
   // Keep readback on one raster backend throughout the run.
   g=styleMakeCanvas(320,240).getContext('2d',{willReadFrequently:true});
   frontLayerContext=styleMakeCanvas(400,400).getContext('2d',{willReadFrequently:true});
   g.setTransform(1,0,0,1,160,200);
   loadSlotOutfits({});
   // Reference transform from the published front portraits (ad231bf).
   // Compare actual final pixels above the eyelids and below the props.
   const widths={gpt:.9,claude:.97,deepseek:.94,dsh:.94,'deepseek-amber':.97,
     gemini:.94,'gemini-starlight':1,glm:.916,qwen:.87,kimi:.89,
     grok:.84,doubao:.86,minimax:.9};
   const compareFront=(slot,key)=>{
     const w=widths[key],offset=frontCuts[key]?0:(100-portraitMaster(slot).p[0])*.6;
     const bands=()=>[g.getImageData(70,39,180,41).data,g.getImageData(70,189,180,13).data];
     g.clearRect(-160,-200,320,240);
     g.save();g.scale(w,1);g.translate(-100+offset,-180);
     g.drawImage(standingFront(slot),0,0,200,200);g.restore();
     const original=bands();
     return ()=>{
       bands().forEach((data,i)=>{
         // Compare integrated alpha error, not RGB in translucent fringe
         // pixels. The shoe band contains just two small shapes.
         let error=0,area=0;
         for(let j=3;j<data.length;j+=4){
           area+=original[i][j];
           error+=Math.abs(data[j]-original[i][j]);
         }
         check(area>0&&error/area<(i?.025:.01),'portrait '+(i?'shoes':'forehead')+' changed');
       });
       bodyChecks++;
     };
   };
   for(const [key,[x,y]] of Object.entries(lips)){
     const [id,skin]=(key==='dsh'?'deepseek-dsh':key).split('-'),slot={id};
     loadOutfits(skin?{[id]:skin}:{});
     const compare=compareFront(slot,key);
     const frame=(draw,t)=>{
       tag=key+' '+draw.name+' @'+t;marks={order:0};
       g.clearRect(-160,-200,320,240);
       check(draw(slot,160,t),'missing drawing');
       compare();
       const {rim,bowl,spoon}=marks;
       for(const side of [-1,1]){
         const grip=marks['hand'+side],wrist=marks['arm'+side];
         check(grip&&wrist&&distance(grip,wrist)<1.5,'cuff detached');
         const prop=rim||(side===1?bowl:spoon);
         check(prop&&wrist.order<prop.order&&grip.order>prop.order,'occlusion order');
         if(rim)check(Math.abs(grip.x-rim.x-side*10)<1&&grip.y-rim.y>6&&grip.y-rim.y<10,'grip off cup');
       }
       frames++;
     };
     for(let i=0;i<=34;i++){
       frame(paintFrontTea,i/10);
       if(i>=12&&i<=20)check(distance(marks.rim,{x,y})<1.5,'rim off lips');
       if(i===0||i===34)check(marks.rim.y-y>18,'cup not lowered');
     }
     if(id!=='deepseek')continue;
     for(let i=0;i<3;i++){
       frame(frontMeal,1.62+i*3.3);
       check(distance(marks.spoon,{x,y})<1,'spoon off lips');
       frame(frontMeal,2.1+i*3.3);
       check(distance(marks.spoon,{x,y})>8,'spoon stuck during chewing');
       check(!!marks.rice===(i<2),'wrong rice level');
       bites++;
     }
     frame(frontMeal,10.4);check(!marks.rice,'rice reappeared');
   }
   // GPT's cup is painted into the original sleeve artwork. Detect the
   // green ceramic itself to catch duplicate exposures in the atlas.
   const slot={id:'gpt',position:{activity:'tea',path:[]}},compare=compareFront(slot,'gpt');
   const levels=[];
   for(let i=0;i<=34;i++){
     tag='gpt @'+i/10;marks={order:0};
     g.clearRect(-160,-200,320,240);
     check(paintDragonDrink(slot,160,i/10,i/10),'missing sip');compare();
     const a=frontLayerContext.getImageData(158,180,52,100).data,rows=[];
     for(let y=0;y<100;y++){
       let width=0;
       for(let x=0;x<52;x++){
         const j=(y*52+x)*4;
         if(a[j+1]-a[j]>1&&a[j+1]>=a[j+2]&&a[j+3]>192)width++;
       }
       if(width>=5)rows.push(y);
     }
     check(rows.length>21&&rows.at(-1)-rows[0]<42,'empty or doubled cup');
     levels.push(90+rows[0]/2);
     if(i>=12&&i<=20)check(Math.abs(levels.at(-1)-96)<2,'rim off lips');
     frames++;
   }
   check(levels[0]-Math.min(...levels)>14&&levels.at(-1)===levels[0],'incomplete sip');
   return {outfits:Object.keys(widths).length,frames,bites,bodyChecks};
  }));
 }finally{await browser.close()}
})();
