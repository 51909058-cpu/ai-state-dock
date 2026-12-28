const {chromium}=require("playwright-core"),path=require('node:path'), {pathToFileURL}=require('url');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
try{
const p=await browser.newPage({viewport:{width:1440,height:900},offline:true});p.setDefaultTimeout(7000);
const faults=[],requests=[];p.on('pageerror',e=>faults.push(e.message));p.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())});p.on('pageerror',e=>console.error('ERR',e.message.slice(0,115)));
p.on('console',m=>{if(m.type()==='error')console.log('error: ',m.text().slice(0,190))});
await p.goto(pathToFileURL(path.resolve(process.argv[2])).href,{timeout:24000});await p.waitForSelector('#stage[data-ready=true]');
const snap=async(name,wait=510)=>{await p.waitForTimeout(wait);if(process.env.REVIEW_SHOTS)await p.screenshot({path:path.join(process.env.REVIEW_SHOTS,name+'.jpg'),quality:94})};
const click=async k=>p.locator('[data-do="'+k+'"]:visible').first().click();
const tk=async k=>p.locator('[data-tide="'+k+'"]:visible').first().click();

const assert=require("assert/strict");
const setSize=async (width,height)=>p.setViewportSize({width,height});
const checkHeight=async()=>{const t=await p.evaluate(()=>({width:innerWidth,h:innerHeight,doc:document.body.scrollHeight,scroll:document.documentElement.scrollWidth}));console.log(t.width,t.h,t.doc,t.scroll);assert(t.scroll<=t.width+1);assert(t.doc<=t.h+2)};
const f=()=>p.evaluate(()=>document.querySelector('.tName').textContent);
const wire=k=>p.locator('[data-wire="'+k+'"]').click();
await snap('day',950);
await checkHeight();assert.equal(await f(),'DeepSeek');
const dial=p.locator('.tFace');await dial.hover();await p.mouse.wheel(0,120);await p.waitForTimeout(480);const v=await f();assert.notEqual(v,'DeepSeek');
await p.keyboard.press('ArrowLeft');assert.equal(await f(),'DeepSeek');
const dc=await dial.boundingBox();await p.mouse.move(dc.x+dc.width*.74,dc.y+dc.height*.6);await p.mouse.down();await p.mouse.move(dc.x+dc.width*.1,dc.y+dc.height*.6,{steps:5});await p.mouse.up();await p.waitForTimeout(300);assert.equal(await f(),v);assert(!await p.locator('dialog[open]').count());
await tk('portrait');await snap('guests',220);await click('visitgpt');
await click('weather');await snap('sky',170);await click('sky2');await snap('starlight',510);
await click('weather');await click('sky0');await tk('expand');await snap('pure');assert(await p.locator('#demoUI.pure').count());await p.locator('.exitUI').click();await p.waitForTimeout(340);
await click('tab-status');const pick=s=>p.locator('[data-cabin="'+s+'"]').click();await pick('deepseek');await pick('kimi');await pick('grok');await pick('doubao');assert.equal(await p.locator('.tPins .ticket').count(),4);
await snap('lobby');await p.locator('.tPins .ticket').last().click();await pick('claude');await p.locator('.tEnter').click();await snap('club');
assert.equal(await p.evaluate(()=>slots.filter(s=>s.id).length),4);await tk('rotateNext');
await tk('snap');await p.waitForTimeout(500);await tk('snap');await snap('card',410);await tk('album');await tk('backShot');await snap('book',210);
const download=p.waitForEvent('download');await p.locator('.photoUI a').click();const item=await download;assert(item.suggestedFilename().endsWith('.png'));assert.equal(await item.failure(),null);console.log('camera download OK');await p.keyboard.press('Escape');
await click('tab-panel');await snap('p4');await checkHeight();const prev=await f();await wire('next');await p.waitForTimeout(290);assert.notEqual(await f(),prev);
await wire('knock');await p.waitForTimeout(250);await wire('down');assert.equal(await p.locator('.wireVolume i.on').count(),3);await wire('mute');assert.equal(await p.locator('.wireVolume i.on').count(),0);await wire('up');
const k4=await p.locator('[data-wire=mute]').boundingBox();await p.mouse.move(k4.x+10,k4.y+10);await p.mouse.down();await p.waitForTimeout(2100);await p.mouse.up();assert(await p.locator('.tSleep').count());await wire('next');assert(!await p.locator('.tSleep').count());console.log('P4 keys and hold OK');
await click('tab-room');await click('room0');await tk('portrait');await click('visitgemini');await snap('gemini');
for(const [i,name] of [[0,'pat'],[1,'praise'],[2,'rps']]){
 await p.evaluate(()=>{const s=slots[0];s.state='idle';Object.assign(s.position,{lastState:'idle',activity:'pause',nextAt:activityClock+18,path:[]});});await p.waitForTimeout(330);
 await click('act'+i);await p.waitForTimeout(200);console.log(name,await p.evaluate(()=>livingPlus.current?.kind));assert.equal(await p.evaluate(()=>livingPlus.current?.kind),name);
 await snap('key-'+name,440);if(i===2){await click('act0');await snap('throw',230)}else await p.waitForTimeout(4130);
}
for (const [ww,hh,k] of [[800,480,'eight'],[390,844,'phone'],[360,780,'narrow']]){
 await setSize(ww,hh);await snap(k);await checkHeight();
 if(ww<400){await click('tab-status');await snap(k+'-lobby',450);await checkHeight();await click('tab-panel');await snap(k+'-panel',450);await checkHeight();await click('tab-room')}
}
assert.deepEqual(faults,[]);assert.deepEqual(requests,[]);console.log("PASS UI, wheel, swipe, gallery, PNG, 4-resident limit, P4 preview, actions, layouts, no network or exceptions.");
}finally{await browser.close()}
})().catch(e=>{console.log(e.stack.slice(0,560));process.exitCode=1})
