const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{
const p=await b.newPage({offline:true});p.on('pageerror',e=>console.error(e.message));await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href+'?bay=1');await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

let rows=[];
await p.evaluate(()=>{window.tm=performance.now();paceControl.value='test';skyControl.value='morning';renderAt(tm)});
for(const who of [...await p.evaluate(()=>Object.keys(CAST)),'deepseek-dsh','deepseek-amber','gemini-starlight','duo','trio','quad']){
 const actions=await p.evaluate(w=>{
 if(previewTrial)finishPreviewTrial(activityClock);
 const [id,skin]=w.split('-');loadOutfits(skin?{[id]:skin}:{});
 window.ids=['duo','trio','quad'].includes(w)?['deepseek','gemini','claude','gpt'].slice(0,{duo:2,trio:3,quad:4}[w]):[id];
 applyRoster(ids,true);return trialOptions.map(r=>r[0]).filter(k=>k!=='stop'&&roomAllowsTrial(k))},who);
 for(const act of actions){
 const {pic,...r}=await p.evaluate(act=>{
 if(previewTrial)finishPreviewTrial(activityClock);
 applyRoster(ids,true);for(const s of slots)if(s.id)setResidentState(s,'idle');
 pendingTrial=act;let phase,success=false,count=0,conflict=false;
 for(;count<680;count++){
 renderAt(tm+=85);if(!previewTrial)break;
 let members=previewTrial.members;
 const seated=slots.filter(s=>s.id&&s.position.sit>.65).map(s=>s.position.node);
 conflict||=new Set(seated).size!==seated.length;
 phase=gathering?.phase||slots[0].position.phase;
 success=previewTrial.group?gathering?.phase==='active':act==='discuss'?codingTogether?.started!=null:members.every(s=>!s.position.path.length&&(!roomPlan().seating?.[s.position.node]||s.position.sit>.999));
 if(success){for(let j=0;j<7;j++)renderAt(tm+=85);break}
 }
 const pic=canvas.toDataURL('image/jpeg',.87),nodes=slots.filter(s=>s.id).map(s=>s.position.node);
 pendingTrial='coding';let resumed=false;
 for(let j=0;j<260;j++){renderAt(tm+=85);if(slots[0].position.node==='desk0'&&slots[0].position.activity==='work'&&slots[0].position.sit>.999){resumed=true;break}}
 return {success,resumed,nodes,phase,count,conflict,pic}},act);
 save('acts/'+who+'-'+act+'.jpg',pic);rows.push({who,act,...r})}}
fs.writeFileSync('../evidence/actions.json',JSON.stringify(rows));console.log(rows.length,rows.filter(r=>!r.success||!r.resumed||r.conflict).map(r=>[r.who,r.act,r.phase,r.resumed,r.conflict]))}finally{await b.close()}})()
