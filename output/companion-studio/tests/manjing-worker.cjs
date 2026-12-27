const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
try{const p=await browser.newPage({offline:true,viewport:{width:1440,height:940}});p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});

const assert=require('node:assert/strict'),fs=require('node:fs');
const endpoint='http://127.0.0.1:8876/studio/preview', path=process.argv[2];
let reads=0,settings=null,accepted=0,peak=0,taps=[],posts=0,latest,failed=false,communication=false;
const worker=await browser.newPage({offline:true,viewport:{width:800,height:480}});
for(const page of [p,worker]){
 page.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),json=data=>r.fulfill({json:data});
  if(url.pathname==='/studio/preview')return r.fulfill({path,contentType:'text/html; charset=utf-8'});
  if(url.pathname.endsWith('/settings-v2')){
   if(req.method()==='POST'){posts++;settings=req.postDataJSON()}
   return json({preview:settings,displaying:accepted>0});
  }
  if(url.pathname.endsWith('/display/session'))return json({publisher:'simulated',key:''});
  if(url.pathname.endsWith('/display/frame')){
    if(req.method()==='GET'){
      reads++;
      if(!latest||req.headers()['x-dock-after']===String(accepted))return r.fulfill({status:204});
      const header=Buffer.alloc(16);header.write('AD25');header.writeUInt32BE(accepted,4);header.writeUInt32BE(latest.length,8);
      return r.fulfill({body:Buffer.concat([header,latest]),contentType:'application/octet-stream'});
    }
    const b=req.postDataBuffer();if(b.length>65536||b[0]!==255||b[1]!==216)failed=true;
    latest=b;peak=Math.max(peak,b.length);
    return json({sequence:++accepted,touches:taps.splice(0)});
  }
  communication=true;return r.abort();
 });
}
const ready=q=>q.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true',null,{timeout:18000});
await p.goto(endpoint);await ready(p);await p.waitForFunction(()=>!paceControl.disabled);
await worker.goto(endpoint+'?display=1');await ready(worker);
await worker.waitForFunction(()=>displayMetrics.accepted>2);
const models=[];
for(const id of ['grok','glm','qwen','kimi','doubao','minimax','deepseek']){
 await p.evaluate(id=>{applyRoster([id]);if(id==='deepseek'){const o=controls.querySelector('.slot .resident-skin:nth-child(5) select');o.value='dsh';o.dispatchEvent(new Event('change'))}},id);
 await worker.waitForFunction(id=>slots[0].id===id&&(id!=='deepseek'||outfitKey(slots[0])==='dsh'),id,{timeout:4500});
 models.push(settings);
}
await p.evaluate(()=>{applyRoster(['gpt','deepseek','claude','gemini'])});
await worker.waitForFunction(()=>apartment==='quad'&&!document.querySelector('#demoUI')&&slots[1].id==='deepseek',null,{timeout:4500});
models.push(settings);await worker.waitForTimeout(400);
const tap=await worker.evaluate(()=>{
 const [sequence,stamp]=Array.from(displayFrameAreas.entries()).at(-1);
 const a=stamp.areas.find(a=>a.key==='claude');
 if(stamp.areas.panel||displayFrame.width!==800||displayFrame.height!==480)throw Error('not original coordinates');
 return {sequence,x:Math.round(a.x+a.width/2),y:Math.round(a.y+a.height*.38)};
});
assert(!('scenery' in settings));taps.push(tap);
await worker.waitForFunction(()=>selectedResident==='claude',null,{timeout:2500});
taps.push({sequence:accepted,action:'knock'});
await worker.waitForFunction(()=>reply?.message.includes('敲门'),null,{timeout:2500});
await worker.waitForTimeout(220);
assert.equal(reads,0);await p.click('[data-do=tab-panel]');
await p.waitForFunction(()=>document.querySelector('.signal').textContent.includes('服务端投送帧'),null,{timeout:4500});
assert(reads>0);await p.click('[data-do=tab-room]');
await p.waitForTimeout(240);const stopped=reads;await p.waitForTimeout(400);assert.equal(reads,stopped);
fs.writeFileSync('worker.jpg',latest);fs.writeFileSync('mock-settings.json',JSON.stringify(models));
const metrics=await worker.evaluate(()=>[displayMetrics.oversize,displayMetrics.failed,displayMetrics.taps]);
assert.deepEqual(metrics,[0,0,2]);assert(!failed&&!communication);assert(posts<13);
console.log({accepted,peak,posts,metrics,rooms:models.map(m=>m.layout),outfit:models[6].slotOutfits.deepseek});
}finally{await browser.close()}})()