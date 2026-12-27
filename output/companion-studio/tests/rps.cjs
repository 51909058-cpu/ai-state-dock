// Offline only. No display publisher, hardware or service connection.
const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
 try{
   const p=await browser.newPage({offline:true});
   p.on('pageerror',e=>{console.error(e);process.exitCode=1});
   await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
   await p.goto(pathToFileURL(process.argv[2]).href);
   await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100});
   console.log(await p.evaluate(async()=>{
     let t=performance.now(),checks=0,rounds=0;
     Object.defineProperty(performance,'now',{value:()=>t});
     const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
     const frame=(ms=1)=>{renderAt(t+=ms);return panelInput.snapshot([])};
     const send=(action,shown=panelInput.snapshot([]))=>panelInput.receive({action},shown);
     const c=()=>livingPlus.current,q=()=>c()?.round;
     const place=look=>{
       const [id,skin]=look.split('-');loadSlotOutfits({});loadOutfits(skin?{[id]:skin}:{});
       applyRoster([id],true);const s=slots[0];
       setResidentState(s,'idle');
       Object.assign(s.position,{lastState:'idle',activity:'pause',path:[],node:'south',goal:'south',
         x:POINTS.south[0],y:POINTS.south[1],sit:0,nextAt:1e8,testingActivity:true});
       selectedResident=rosterKey(s);frame(4200);
       return s;
     };
     const all=['gpt','deepseek','deepseek-dsh','deepseek-amber','claude','gemini','gemini-starlight',
       'grok','glm','qwen','kimi','doubao','minimax'];
     for(const look of all){
       const s=place(look);
       s.position.path.push('seat0');check(!livingPlus.perform(s,'rps'),look+' walking');s.position.path=[];
       const outside=frame();send('rps',outside);
       check(q()?.phase==='pick'&&!send('rps',outside)&&q().player==null,'ignore replay');
       frame(7999);check(q()?.phase==='pick','early timeout');frame(1);check(!q(),'8 seconds');
       frame(599);check(!livingPlus.available(s,'rps'),'cooldown');frame(1);
       for(let move=0;move<3;move++){
         send('rps');const shown=frame(25);
         check(q()?.phase==='pick'&&q().key===selectedResident,look+' invite');
         const npc=q().npc;
         send(['pat','praise','rps'][move],shown);
         send('rps',shown);
         check(q().player===move&&q().npc===npc&&q().phase==='beat','choice locked');
         frame(899);check(q().phase==='beat','three beats');frame(1);
         check(q().result===['平赢输','输平赢','赢输平'][npc][move],'outcome');
         check([...c().text].length<=31&&c().text.length>0,'line');
         frame(540);frame(2010);check(!q()&&!send('pat',shown),'release and late button');
         frame(600);rounds++;
       }
     }
     let s=place('deepseek');
     for(const stage of [0,1,2]){
       send('rps');frame(20);
       if(stage){send('praise');frame(stage===1?300:1000)}
       check(q().phase===['pick','beat','result'][stage],'cancel stage');
       send('cancel');check(!q()&&!s.directive&&!picking,'cancel');frame(601);
     }
     refreshPresence();
     document.querySelector('[data-care=rps]').click();
     check(q()?.phase==='pick','card game');
     document.querySelector('[data-move="1"]').click();frame(950);
     check(q()?.player===1,'card scissors');
     document.querySelector('[data-move="3"]').click();check(!q(),'card cancel');
     for(const state of ['coding','waiting','error','expired','unknown','quota']){
       s=place('gpt');send('rps');send('pat');frame(160);check(q()?.phase==='beat','started');
       if(state==='quota')quotaTrial.click();else setResidentState(s,state);
       frame(10);check(!q(),state+' preempts reveal');
       if(state==='quota')quotaTrial.click();
     }
     s=place('glm');send('rps');check(!!q(),'room invite');place('gpt');check(!q(),'new room');
     const rng=Math.random;Math.random=()=>.01;
     check(rps.pick('gpt',{result:'赢',npc:0})===2,'GPT');
     check(rps.pick('deepseek',{result:'输',player:1})===1,'DeepSeek');
     check(rps.pick('claude',{player:0,samePlayer:2})===2,'Claude');
     check(rps.pick('kimi',{npc:0})===1,'Kimi');
     Math.random=rng;
     for(let i=0;i<3;i++)for(let j=0;j<80;j++)
       check(rps.pick('glm',{npc:i,sameNpc:2})!==i,'GLM no triples');
     const original=await jpegForDisplay(.5),tagged=gameFrame(original);
     const bytes=new Uint8Array(await tagged.arrayBuffer()),source=new Uint8Array(await original.arrayBuffer());
     check([255,216,255,254,0,6,82,80,83,49].every((x,i)=>bytes[i]===x),'JPEG flag');
     check(source.every((v,i)=>v===bytes[i<2?i:i+8]),'decoder restoration');
     const image=await createImageBitmap(tagged);
     check(image.width===800&&image.height===480,'JPEG compatibility');image.close();
     return {checks,rounds,outfits:all.length};
   }));
 }finally{await browser.close()}
})();
