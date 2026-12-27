const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
try{const p=await browser.newPage({offline:true,viewport:{width:800,height:480}});p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);
await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100,timeout:16000});

const fs=require('node:fs'), assert=require('node:assert/strict');
let total=0,peak=0;
const frame=async(ids,state='idle',ms=80)=>p.evaluate(async([ids,state,ms])=>{
 if(ids){resetDirections();chooseResident('');applyRoster(ids,true);for(const slot of slots.filter(s=>s.id)){setResidentState(slot,state);Object.assign(slot.position,{activity:'pause',nextAt:1e8,path:[],lastState:state})}}
 window.ft=(window.ft||performance.now())+ms;renderAt(ft);
 const states=slots.map(tapState);
 const orig=displayContext.drawImage;
 let first=false;
 displayContext.drawImage=function(img,...args){
   if(img===canvas&&args.length===2&&args[0]===0&&args[1]===0)first=true;
   return orig.call(this,img,...args);
 };
 try{window.shown=panelInput.snapshot(mirrorFrame(states))}finally{displayContext.drawImage=orig}
 if(!first||canvas.width!==800||canvas.height!==480||displayFrame.width!==800||displayFrame.height!==480||shown.areas.panel)
    throw Error('P4 requires native full-room pixels');
 // Compare the whole surface against the room plus the existing focus marks.
 if(!selectedResident&&!states.includes('waiting')){
   const ref=document.createElement('canvas');ref.width=800;ref.height=480;
   const ctx=ref.getContext('2d',{alpha:false});ctx.drawImage(canvas,0,0);
   panelInput.mark(ctx,touchHitMap());
   const xs=ctx.getImageData(0,0,800,480).data,ys=displayContext.getImageData(0,0,800,480).data;
   for(let j=0;j<xs.length;j++)if(Math.abs(xs[j]-ys[j])>3)throw Error('Unexpected PC overlay at '+j);
 }
 let jpeg=await jpegForDisplay(.50);if(jpeg.size+(shown.round?8:0)>65536)jpeg=await jpegForDisplay(.32);
 if(jpeg.size+(shown.round?8:0)>65536)jpeg=await jpegForDisplay(.23);
 if(shown.round)jpeg=gameFrame(jpeg);
 const bytes=await jpeg.arrayBuffer();
 return [jpeg.size,await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(jpeg)}),[...new Uint8Array(bytes).slice(0,10)]]
},[ids,state,ms]);
const snap=async(key,ids,state)=>{
 const [size,b,head]=await frame(ids,state);peak=Math.max(peak,size);total++;assert(size<=65536,key+' size');if(key)fs.writeFileSync(key+'.jpg',Buffer.from(b,'base64'));return head;
};
const group=['gpt','deepseek','claude','gemini'];
for(const id of ['deepseek','gpt','claude','gemini','glm','grok','kimi','minimax','qwen','doubao','duo','quad']){
 await snap(id,id==='quad'?group:id==='duo'?group.slice(0,2):[id]);
 if(['deepseek','quad'].includes(id)){await p.waitForTimeout(300);await p.screenshot({path:'web-'+id+'.jpg',quality:94})}
}
await snap('waiting',group,'waiting');
await snap('press',['deepseek']);
const send=e=>p.evaluate(e=>panelInput.receive(e,shown),e);
const point=(x,y)=>send({x,y});
await send({action:'rps'});const header=await snap('guess');assert.equal(Buffer.from(header.slice(6,10)).toString(),'RPS1');
await send({action:'cancel'});assert.equal(await p.evaluate(()=>!!livingPlus.current?.round),false);
await snap(null,group);
const loc=await p.evaluate(()=>{const a=shown.areas.find(a=>a.key==='claude');return [Math.round(a.x+a.width/2),Math.round(a.y+a.height*.37)]});
await point(...loc);assert.equal(await p.evaluate(()=>selectedResident),'claude');
await snap('selected');
const report=await p.evaluate(()=>{
 const check=(ok,label)=>{if(!ok)throw Error(label)};
 let checks=0;
 for(const id of Object.keys(CAST)){
  for(const action of ['tea','rest']){
   resetDirections();chooseResident('');applyRoster([id],true);
   const s=slots[0];setResidentState(s,'idle');Object.assign(s.position,{nextAt:1e8,activity:'pause',path:[],lastState:'idle'});
   renderAt(ft+=85);
   const f=panelInput.snapshot(mirrorFrame(slots.map(tapState)));
   const a=f.areas[0];
   panelInput.receive({x:Math.round(a.x+a.width/2),y:Math.round(a.y+a.height*.3)},f);
   check(selectedResident===id,'panel focus '+id);
   const target=roomTargets(s).find(v=>v.action===action);
   if(!target)continue;
   const x=0,y=0,w=800,h=480;
   const tap={x:Math.round(x+target.cx*w/WIDTH),y:Math.round(y+target.cy*h/HEIGHT)};
   panelInput.receive(tap,f);
   check(s.directive?.action===action,'panel '+action+' '+id);
   checks++;
  }
 }
 return checks
});
console.log('JPEG',total,'peak',peak,'bytes; RPS flag/cancel, touch focus, native pixels OK; furniture orders',report);
}finally{await browser.close()}})()