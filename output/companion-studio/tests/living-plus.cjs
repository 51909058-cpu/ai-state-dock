const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
 try{
 for(const enabled of [false,true]){
   const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});
   p.on('pageerror',e=>{console.error(e);process.exitCode=1});
   await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
   await p.goto(pathToFileURL(process.argv[2]).href+(enabled?'':'?eggs=0'));
   await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100});
   const report=await p.evaluate(enabled=>{
     let t=performance.now(),checks=0,clicks=0,roll=.99;
     const shots={},Real=Date,seen=[];
     let wall=+new Real(2026,11,17,14,5);
     window.Date=class extends Real{constructor(...args){super(...(args.length?args:[wall]))}static now(){return wall}};
     Object.defineProperty(performance,'now',{value:()=>t});
     Math.random=()=>roll;
     const text=g.fillText;g.fillText=function(v,...args){seen.push(v);return text.call(this,v,...args)};
     const check=(v,k)=>{checks++;if(!v)throw Error(k+' '+JSON.stringify(seen))};
     const step=(ms=50)=>{seen.length=0;renderAt(t+=ms)};
     const snap=k=>shots[k]=canvas.toDataURL('image/jpeg',.98);
     const set=(id,skin={},ids=[id])=>{
       loadOutfits(skin);applyRoster(ids,true);
       for(const s of slots)if(s.id)setResidentState(s,'idle');
       step();return slots[0];
     };
     const place=(s,node,activity,sit=0)=>Object.assign(s.position,{node,goal:node,activity,path:[],x:POINTS[node][0],y:POINTS[node][1],sit,lastState:s.state,testingActivity:true,nextAt:1e8});
     const back=ms=>{
       for(const hidden of [true,false]){
         Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
         document.dispatchEvent(new Event('visibilitychange'));
         if(hidden){wall+=ms;t+=ms}
       }
       step();
     };
     const kind=()=>livingPlus.current?.kind;
     canvas.addEventListener('click',()=>clicks++);
     function press(s,ms,dx=0){
       const r=canvas.getBoundingClientRect(),h=standardCharacterHeight(s,s.position.y);
       const opt={button:0,pointerId:7,isPrimary:true,bubbles:true,clientX:r.left+s.drawnX*r.width/WIDTH,clientY:r.top+(s.drawnTop+h*.22)*r.height/HEIGHT};
       const send=k=>canvas.dispatchEvent(new PointerEvent(k,opt));
       send('pointerdown');t+=ms;
       opt.clientX+=dx;send('pointermove');send('pointerup');send('click');step();
     }
     let s=set('gpt');check(!kind(),'initial');
     back(179000);check(!kind(),'early');back(181000);
     check(enabled?kind()==='return'&&seen.join('').includes('纸鹤'):!kind(),'return');
     step(500);if(enabled)snap('return');
     step(3001);check(!kind(),'expire');back(181000);check(!kind(),'cool');
     press(s,600);check(enabled?kind()==='pat'&&!tapSession&&!picking&&clicks===0:tapSession?.count===1&&!kind(),'hold');
     if(enabled){
       press(s,80);check(tapSession?.count===1&&clicks===1,'next');
       cancelDirection();step(4100);press(s,599);check(!kind()&&tapSession?.count===1,'599');
       cancelDirection();press(s,610,11);check(!kind()&&tapSession?.count===1,'drag');
       cancelDirection();press(s,600,10);check(kind()==='pat'&&!tapSession,'edge');
     }
     s=set('claude');back(1800001);check(enabled?seen.includes('离开挺久，茶已经凉过一轮了。'):!kind(),'long');
     for(const st of ['waiting','error','unknown','expired','quota','pick']){
       s=set('gpt');
       if(st==='quota')quotaTrial.click();
       else if(st==='pick'){tapResident(s,true);tapResident(s,true)}
       else setResidentState(s,st);
       step();if(st==='pick')picking.directive.since+=701000;back(701000);check(!kind()&&(st!=='pick'||picking),'stop '+st);
       if(st==='quota'){quotaTrial.click();step()}
     }
     s=set('grok');
     for(let j=1;j<=3;j++){
       step(4100);press(s,600);
       check(enabled?kind()==='pat'&&livingPlus.current.variant===(j===3)&&!tapSession&&!picking:!kind(),'grok '+j);
     }
     step(340);if(enabled)snap('grok');
     setResidentState(s,'waiting');step();check(!kind(),'preempt');
     s=set('kimi');roll=0;step(29000);
     check(enabled?s.scrollAt===t:!s.scrollAt,'scroll');step(620);if(enabled)snap('scroll');
     roll=.99;
     for(const skin of ['','dsh','amber']){
       s=set('deepseek',{deepseek:skin});place(s,stationFor('rice'),'water');step();step(10600);
       setResidentState(s,'coding');place(s,'desk0','work',1);step();step(60);
       const grain=enabled&&!skin;
       check(grain?s.grainUntil>t:!s.grainUntil,'grain '+skin);
       if(grain)snap('grain');
       press(s,70);check(grain?seen.join('').includes('嘴角沾米粒')&&!s.grainUntil:!seen.join('').includes('嘴角沾米粒'),'wipe');
     }
     s=set('gpt');roll=0;
     for(let j=1;j<=4;j++){
       setResidentState(s,'coding');step();setResidentState(s,'done');step();
       check((kind()==='final')===(enabled&&j===4),'final '+j)
     }
     setResidentState(s,'error');step();setResidentState(s,'done');step();
     check(!kind()&&(!enabled||s.after?.kind==='fixed'),'fixed');
     roll=.99;s=set('deepseek',{deepseek:'dsh'});wall=+new Real(2026,11,18,17,1);
     setResidentState(s,'coding');step();check(enabled?kind()==='friday':!kind(),'friday');
     setResidentState(s,'idle');step();setResidentState(s,'busy');step();check(!kind(),'once');
     roll=0;s=set('claude');check(enabled?kind()==='shift':!kind(),'shift');
     s=set('kimi');check(!kind(),'shift cool');roll=.99;
     for(const n of [1,2,4])for(const skin of ['','starlight']){
       s=set('gemini',{gemini:skin},['gemini','gpt','deepseek','claude'].slice(0,n));
       place(s,'pet','pet');
       const views=new Set();
       for(const dir of ['left','right','away']){
         s.position.direction=dir;s.position.facing=dir==='left'?-1:1;step(440);
         const trace=s.uniformHeadTrace;
         check(trace?.art===outfitKey(s)+'-pet'&&[0,4,8,12].includes(trace.frame),'cat art '+n+skin);
         views.add(trace.frame);
         const cat=hitAreas.find(v=>v.key===rosterKey(s)&&v.width===v.height&&v.y<s.position.y);
         check(cat,'missing cat area '+n+skin);
         const cx=cat.x+cat.width/2,cy=cat.y+cat.height/2;
         check(cx<s.drawnX&&residentAt(cx,cy)===rosterKey(s),'cat contact '+n+skin);
       }
       check(views.size>=2,'cat motion '+n+skin);
       if(enabled)snap('cat-'+n+skin)
     }
     s=set('grok',{},['grok','claude','deepseek','gemini']);
     slots.forEach((v,i)=>{place(v,'seat'+i,'watch',1);v.position.social=true});
     gathering={kind:'watch',members:slots.slice(),phase:'active',started:activityClock,realStarted:(t-start)/1000,until:activityClock+31};
     step();check(enabled?kind()==='shades':!kind(),'shades');
     if(enabled)snap('shades');step(2300);step();check(!kind(),'one round');
     wall=+new Real(2026,11,24,12);s=set('gpt');step();
     check(livingPlus.season.snow===enabled,'snow');
     if(enabled)snap('snow');
     for(let i=0;i<6;i++){wall+=86400000;step();step()}
     const record=JSON.parse(localStorage.getItem('studio.cranes.v1'));
     check(enabled?record.streak===5&&Object.keys(record).sort().join()==='lastDate,streak':!record,'streak');
     if(enabled)snap('cranes');
     wall=+new Real(2026,11,31,23,59,59);s=set('gpt',{},['gpt','claude']);wall+=1000;step(1000);
     check((livingPlus.season.confetti!=null)===enabled,'new year');step(850);
     if(enabled)snap('new-year');
     step(2200);check(livingPlus.season.confetti==null,'new year ends');
     roll=0;s=set('gpt');step(181000);s=set('gpt',{},['gpt','gemini']);
     check(enabled?kind()==='yawn':!kind(),'yawn');
     step(1199);check(!seen.includes('……别传染我啊！'),'early yawn');
     step(1);check(seen.includes('……别传染我啊！')===enabled,'second yawn');
     if(enabled)snap('yawn');
     setResidentState(s,'waiting');step();check(!kind(),'yawn stop');
     if(enabled){
       wall=+new Real(2027,0,2,14);roll=.99;
       for(const id of [...Object.keys(CAST),'dsh']){
         s=id==='dsh'?set('deepseek',{deepseek:'dsh'}):set(id);
         step(5000);press(s,620);step(390);
         check(kind()==='pat'&&seen.join('').includes(livingPlus.current.text)&&!tapSession&&!picking,'touch '+id);
         snap('pat-'+id);
         setResidentState(s,'error');step();check(!kind(),'clear '+id);
       }
       s=set('claude');roll=0;step(31000);
       sourceBindings.set('claude','simulated');step();check(kind()==='shift','source switch');
       setResidentState(s,'waiting');step();check(!kind(),'source priority');
       const row=dialogueCatalog(s.id).scenes.get('done')[0];
       speechEdits.set(row.key,'我自己写的完成提示。');
       for(let i=0;i<4;i++){setResidentState(s,'coding');step();setResidentState(s,'done');step()}
       check(!kind()&&seen.join('').includes('我自己写的完成提示。'),'custom done');
       speechEdits.delete(row.key);
       s=set('gpt');step(5000);
       for(let i=0;i<3;i++){setResidentState(s,'coding');step();setResidentState(s,'done');step()}
       wall+=86400000;setResidentState(s,'coding');step();setResidentState(s,'done');step();
       check(!kind(),'daily reset');
       s=set('kimi');step(91000);step(2000);
       setResidentState(s,'error');step();livingPlus.spoken(s,'三页序章');check(s.scrollAt==null,'no error scroll');
       setResidentState(s,'coding');step(92000);livingPlus.spoken(s,'三页序章');check(s.scrollAt===t,'scripted scroll');
     }
     return {shots,checks};
   },enabled);
   for(const [k,pic] of Object.entries(report.shots))fs.writeFileSync('../evidence/atelier/plus-'+k+'.jpg',Buffer.from(pic.split(',')[1],'base64'));
   console.log({enabled,checks:report.checks});await p.close();
   if(enabled){
     const q=await b.newPage({offline:true,viewport:{width:1160,height:900}});
     await q.addInitScript(()=>window.requestAnimationFrame=()=>0);
     await q.goto(pathToFileURL(process.argv[2]).href);
     await q.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100});
     const [x,y]=await q.evaluate(()=>{
       applyRoster(['gemini'],true);renderAt(performance.now());
       const r=canvas.getBoundingClientRect(),s=slots[0];
       return [r.left+s.drawnX*r.width/WIDTH,r.top+(s.drawnTop+25)*r.height/HEIGHT]
     });
     await q.mouse.move(x,y);await q.mouse.down();
     await q.waitForFunction(()=>livingPlus.current?.kind==='pat',null,{polling:40,timeout:2300});
     await q.mouse.up();
     if(!await q.evaluate(()=>!tapSession&&!picking))throw Error('timer leaked');
     await q.mouse.click(x,y);
     if(!await q.evaluate(()=>tapSession?.count===1&&!picking))throw Error('next tap lost');
     await q.close();console.log('browser hold and next click OK');
   }
 }
 }finally{await b.close()}
})()
