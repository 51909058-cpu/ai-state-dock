const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
try{const p=await browser.newPage({offline:true,viewport:{width:1440,height:900}});p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});

await p.goto(pathToFileURL(process.argv[2]).href);
await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100,timeout:16000});

const assert=require('node:assert/strict');
p.setDefaultTimeout(3800);
const ck=async k=>{
 // Room-size shortcuts also exist on the shell beneath the modal.
 const dialog=p.locator('dialog[open]');
 const scope=await dialog.count()?dialog:p;
 await scope.locator('[data-do="'+k+'"]:visible').first().click();
};
const check=async selector=>await p.waitForSelector(selector,{timeout:4200});
await check('#demoUI #stage');
await ck('guests');await ck('visitdeepseek');await check('[data-room=deepseek] #stage');
await p.waitForTimeout(550);await p.screenshot({path:'desktop.jpg',quality:92});
const gear=()=>p.locator('[data-do=settings]').boundingBox();
const origin=await gear();
for(const key of ['status','panel','room']){
 await ck('tab-'+key);await check('.'+key+'Pane');
 assert.deepEqual(await gear(),origin);
 assert(!await p.locator('.testRail').isVisible());
 await ck('settings');await check('#work-config[open]');
 await ck('license');await check('.legalHost details');await ck('close');
 if(key==='status'){await ck('inspect0');await check('#resident-detail')}
 if(key==='panel'){
   assert.match(await p.locator('.signal').innerText(),/本机预览/);
   assert.deepEqual(await p.locator('#panelCopy').evaluate(c=>[c.width,c.height]),[800,480]);
   await p.click('#cinema');await check('.pure #panelCopy');await ck('pure');
 }
}
const controls=async()=>{
 await ck('settings');await ck('appearance');await p.click('#useDrift');await p.click('#useRim');await ck('close')
};
await controls();await check('#demoUI.plain.still');
await ck('settings');await ck('voices');await check('#dialogue-box[open]');await p.click('#dialogue-close');
await controls();await ck('settings');
await p.locator('#room-choice').selectOption('quad');await ck('close');
await check('[data-room=quad] #stage');await ck('person2');const chosen=await p.evaluate(()=>selectedResident);console.log('quad focus',chosen);
await p.click('#cinema');await check('.pure #stage');await p.keyboard.press('Escape');await check('#demoUI:not(.pure) #stage');
await ck('weather');await ck('sky2');await check('[data-sky=night]');await ck('weather');await ck('auto');await ck('guests');await ck('room1');await check('[data-room=duo]');await ck('guests');await ck('room0');await check('#demoUI[data-size="1"]');
await p.keyboard.press('ArrowRight');await p.waitForTimeout(300);
await ck('guests');await ck('visitgpt');
for(const [width,height] of [[1366,768],[800,480],[390,844],[360,740],[1280,720]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(250);
 const bounds=await p.evaluate(()=>[document.body.scrollWidth,document.querySelector('#demoUI').getBoundingClientRect().height,document.querySelector('#stage').getBoundingClientRect().width]);
 console.log(width,height,bounds);assert(bounds[0]<=width&&bounds[1]<=height+1)
}

await ck('settings');await ck('debug');await p.click('#toggleTest');
await check('.testRail #test-actions');await check('.testRail #quota-trial');
await ck('tab-panel');assert(!await p.locator('.testRail').isVisible());
await ck('tab-room');await ck('exitTest');assert(!await p.locator('.testRail').isVisible());
await ck('settings');await ck('debug');await p.locator('#pace-choice').selectOption('test');
await check('.testRail #test-actions');
console.log('PASS three tabs, fixed settings, room, dialogue, cinema, weather, sizes, test mode')
}finally{await browser.close()}})()
