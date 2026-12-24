const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const assert=require('node:assert/strict');
const out=await p.evaluate(()=>{
 const check=(v,what)=>{if(!v)throw Error(what)};
 const rows=[],shots={};let tm=performance.now();Object.defineProperty(performance,'now',{value:()=>tm});
 skyControl.value='morning';
 const tick=(ms=50)=>renderAt(tm+=ms);
 const seen=[];const real=g.fillText;g.fillText=function(v,...args){seen.push(v);real.call(this,v,...args)};
 for(const [index,who] of [...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight'].entries()){
  const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});applyRoster([id],true);
  const s=slots[0],a=s.position;setResidentState(s,'coding');
  Object.assign(a,{node:'desk0',goal:'desk0',lastState:'coding',activity:'work',x:POINTS.desk0[0],y:POINTS.desk0[1],path:[],sit:1});
  paceControl.value=['high','low','medium'][index%3];tick();
  tick(59999);check(!s.moment,who+' early');
  seen.length=0;tick(2);tick(380);
  check(s.moment?.code==='focus'&&seen.includes(deskThoughts[deskPersona(s)]),who+' focus: '+JSON.stringify(seen));
  const line=sayScene(s,'focus',s.moment);check(seen.join('').includes(line),who+' invisible');
  check(s.state==='coding'&&a.activity==='work'&&a.sit===1,who+' interrupted');
  shots[who]=canvas.toDataURL('image/jpeg',.95);
  tick(6700);check(!s.moment,who+' stale');tick(52000);
  check(s.moment?.code==='drift',who+' drift');
  if(who==='deepseek')shots['rice-thought']=canvas.toDataURL('image/jpeg',.96);
  const lines=Array.from({length:4},()=>sayScene(s,'hello',{}));
  check(new Set(lines).size===3&&lines[0]===lines[3],who+' rotation');
  setResidentState(s,'waiting');tick();check(!s.moment,who+' priority');
  rows.push({who,line,stage:deskThoughts[deskPersona(s)],pace:paceControl.value,rotated:true});
 }
 return {shots,rows};
});
for(const [who,img] of Object.entries(out.shots))save('atelier/think-'+who+'.jpg',img);
fs.writeFileSync('../evidence/moments.json',JSON.stringify(out.rows,null,2));console.log(out.rows.length);
}finally{await b.close()}})()
