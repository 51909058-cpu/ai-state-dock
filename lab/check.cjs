// Run after python build.py, with CHROMIUM set to a local Edge or Chrome executable.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
 try{
   const page=await browser.newPage({offline:true,viewport:{width:1360,height:900}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))errors.push('unexpected request')});
   await page.goto(pathToFileURL(path.join(__dirname,'../栖光工作室-彩蛋试映室.html')).href);
   await page.waitForSelector('#choices button',{timeout:10000});
   // The quota expression is an overlay on the normal 400 px seated sprite.
   // A transparent test layer catches any drawing on the mouth or below it.
   assert(await page.evaluate(()=>{
     const layer=document.createElement('canvas');
     layer.width=layer.height=400;
     const ctx=layer.getContext('2d');
     drawSpentEyes(ctx,0,0,400,400);
     const pixels=ctx.getImageData(0,0,400,400).data;
     const eyes=[[160,174],[220,171]];
     for(let i=3;i<pixels.length;i+=4){
       if(!pixels[i])continue;
       const x=(i>>2)%400,y=Math.floor(i/1600);
       if(!eyes.some(([cx,cy])=>Math.abs(x-cx)<=21&&Math.abs(y-cy)<=16))return false;
     }
     return eyes.every(([x,y])=>pixels.slice((y*400+x)*4,(y*400+x+1)*4).every(v=>v>=245));
   }),'Both eyes must be white and the rest of the seated portrait unchanged');
   const checks=[
     ()=>livingPlus.current?.kind==='pat',()=>livingPlus.current?.variant,()=>living.prop,
     ()=>atStation(slots[0].position,'pet'),()=>reply?.message.includes('米粒'),()=>slots[0].scrollAt!=null,
     ()=>livingPlus.current?.kind==='return',()=>livingPlus.current?.text.includes('茶已经凉'),
     ()=>slots[0].moment?.title,()=>slots[0].moment?.title==='并行排查',
     ...['dress','spoon','fixed','final','calm','friday','pair','yawn','shades','shift'].map(kind=>[kind]),
     ...[1,2,4].map(n=>[n]),...Array(6).fill(['weather']),
     ()=>livingPlus.season.snow,()=>livingPlus.season.confetti!=null,()=>livingPlus.season.streak===5
   ];
   for(const [i,test] of checks.entries()){
     if(i)await page.click('#next');
     if([0,2,4].includes(i))await page.click('#tryit');
     const poll={timeout:5500,polling:40};
     if(Array.isArray(test)){
       await page.waitForFunction(k=>typeof k==='number'?slots.filter(s=>s.id).length===k&&quotaSeated(slots[0].position):
          k==='pair'?!!living.duet:slots[0].after?.kind===k||livingPlus.current?.kind===k,test[0],poll);
       if(typeof test[0]==='number'){
         await page.waitForTimeout(660);await page.click('#tryit');
         await page.waitForFunction(()=>slots[0].after?.kind==='recover',null,poll);
       }
     }else await page.waitForFunction(test,null,poll);
     console.log(i+1,await page.innerText('#which'));
   }
   await page.locator('#tabs button').nth(2).click();
   let withDSH=0;
   for(let i=0;i<18;i++){
     await page.selectOption('#pair',String(i));
     if(await page.locator('#duo-skin').isVisible()){
       await page.selectOption('#duo-skin','dsh');
       assert(await page.evaluate(()=>deskPersona(slots.find(s=>s.id==='deepseek'))==='dsh'));
       withDSH++;
     }
     assert(await page.evaluate(i=>living.duet.script===LIVING_DATA.coPresentDuets.scripts[i],i));
   }
   assert.equal(withDSH,6);
   await page.click('[data-stop=waiting]');
   assert(await page.evaluate(()=>!living.duet&&slots[0].state==='waiting'&&slots[1].id));
   await page.locator('#tabs button').first().click();await page.locator('#choices button').nth(2).click();
   const ids=await page.locator('#actor option').evaluateAll(opts=>opts.map(x=>x.value));
   for(const id of ids){
     await page.selectOption('#actor',id);
     const markers=page.locator('.mark');
     for(let n=0;n<await markers.count();n++){
       const r=await markers.nth(n).boundingBox();
       await page.mouse.click(r.x+r.width/2,r.y+r.height/2);
       assert(await page.evaluate(id=>living.prop?.item.owner===id&&!tapSession,id),id);
     }
   }
   assert.equal(ids.length,11);
   await page.setViewportSize({width:390,height:844});
   assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth&&window.localStorage.length===0));
   await page.setViewportSize({width:1360,height:900});
   await page.locator('#tabs button').last().click();
   await page.locator('#choices button').filter({hasText:'熬夜提醒'}).click();
   for(const id of ['claude','glm']){
     await page.selectOption('#actor',id);
     assert(await page.evaluate(()=>{
       const angles=[],rotate=g.rotate;
       g.rotate=function(a){angles.push(a);rotate.call(this,a)};
       try{paintRoomSignature(roomPlan().stationKey,slots[0],'idle',600)}
       finally{g.rotate=rotate}
       const first=slots[0].id==='claude'?60:12;
       return new Date().getHours()===1&&Math.abs(angles[first]-Math.PI/6)<.001&&
         Math.abs(angles[first+1]-2*Math.PI)<.005;
     }),id+' dial should point to 01:00');
   }
   for(const file of ['栖光工作室-彩蛋试映室.html','output/companion-studio/room/AI-2.5D-工作间.html']){
     await page.goto(pathToFileURL(path.join(__dirname,'..',file)).href+'?eggs=0');
     await page.waitForSelector('#stage[data-ready=true]');
     assert(await page.evaluate(()=>{
       if(livingEnabled||living.duet||living.prop||livingPlus.current||document.querySelector('#choices button'))return false;
       let saves=0;const save=g.save;
       g.save=function(){saves++;save.call(this)};
       try{
         for(const key of ['attic','glm','bay','courtyard','gemini','grok','minimax','kimi','qwen','doubao'])
           paintRoomSignature(key,slots[0],'idle',123);
       }finally{g.save=save}
       stepMoments(0,['idle']);stepMoments(61000,['idle']);
       return saves===0&&!slots[0].moment&&!slots[0].rhythm;
     }),file);
   }
   console.log('Claude/GLM clocks at 01:00, both pages disable all room overlays');
   assert.deepEqual(errors,[]);
   console.log('32 scenes, 18 scripts, 11 prop owners. No HTTP requests, persistent storage or script errors.');
 }finally{await browser.close()}
})()
