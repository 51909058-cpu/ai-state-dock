const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const dir='contact/'+(process.argv[3]||'after');
fs.mkdirSync('../evidence/'+dir,{recursive:true});
const list=process.argv.slice(4);
for(const who of list.length?list:['gpt','glm','minimax','grok']){
 const scenes=await p.evaluate(who=>{
  const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});
  const shots=[];
  window.sim??=performance.now();paceControl.value='test';skyControl.value='morning';
  for(const kind of ['rest','coding',...(who==='grok'?['pcgame']:[])]){
    if(previewTrial)finishPreviewTrial(activityClock);
    applyRoster([id],true);setResidentState(slots[0],'idle');
    pendingTrial=kind;
    const a=slots[0].position,node=kind==='rest'?'seat0':'desk0',seat=roomPlan().seating[node];
    const W=166,H=166,z=2;
    canvas.width=800*z;canvas.height=480*z;
    let x=Math.round(Math.max(0,Math.min(800-W,sx(seat[1])/1.2-W/2))),y=Math.round(sy(seat[2])/1.2-110);
    const sheet=styleMakeCanvas(W*z*4,H*z*4),ctx=sheet.getContext('2d');
    let snaps=[],hold,single;
    const take=()=>{
      const k=snaps.length;
      const c=styleMakeCanvas(W*z,H*z),d=c.getContext('2d');
      d.drawImage(canvas,x*z,y*z,W*z,H*z,0,0,W*z,H*z);
      ctx.drawImage(c,k%4*W*z,Math.floor(k/4)*H*z);
      snaps.push({node:a.node,sit:+a.sit.toFixed(3),frame:slots[0].uniformHeadTrace?.frame,art:slots[0].uniformHeadTrace?.art,x:a.x,y:a.y,age:hold});
      if(k===11)single=c.toDataURL();
    };
    const marks=[0,.19,.22,.38,.52,.60,.69,.78,.88,.97,1];
    for(let k=0;k<780;k++){
      renderAt(sim+=1000/36);
      if(a.node===node&&!a.path.length&&a.sit>=marks[0]&&marks.length){take();marks.shift()}
      if(a.node===node&&a.sit===1){
        if((hold=(hold||0)+1)>=83){take();break}
      }
    }
    if(snaps.length!==12)throw Error(who+kind+JSON.stringify(snaps));
    pendingTrial=kind==='rest'?'coding':'rest';
    for(let k=0;k<160;k++){
      renderAt(sim+=1000/36);
      if(a.sit<=[.83,.6,.3,0][snaps.length-12])take();
      if(snaps.length>=16)break;
    }
    shots.push({kind,snaps,single,sheet:sheet.toDataURL('image/jpeg',.965)});
  }
  return shots
 },who);
 for(const {kind,snaps,single,sheet} of scenes){
  save(dir+'/'+who+'-'+kind+'.png',single);save(dir+'/'+who+'-'+kind+'.jpg',sheet);
  fs.writeFileSync('../evidence/'+dir+'/'+who+'-'+kind+'.json',JSON.stringify(snaps,null,2));
 }
 console.log(who,'seat frames',scenes.reduce((n,r)=>n+r.snaps.length,0))
}
}finally{await b.close()}})()
