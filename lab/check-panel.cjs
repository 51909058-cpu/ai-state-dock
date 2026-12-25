const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url'),path=require('path');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
 try{
 const p=await b.newPage({offline:true,viewport:{width:1120,height:950}});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))errors.push('network')});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../output/companion-studio/P4-互动预演.html')).href);
 await p.waitForSelector('#glass canvas',{timeout:12000});
 const key=cmd=>p.locator('[data-command='+cmd+']');
 await key('next').click();
 await key('praise').click();
 await p.waitForFunction(()=>!!reply,{},{timeout:3000});
 if(process.argv[2])await p.screenshot({path:process.argv[2]});
 await p.keyboard.press('ArrowUp');await p.waitForFunction(()=>document.querySelector('#volume').innerText.includes('●●●●●'));
 await key('mute').click();await p.waitForFunction(()=>document.querySelector('#volume').innerText==='静音');
 await p.keyboard.down('4');await p.waitForTimeout(2150);await p.keyboard.up('4');
 assert.equal(await p.locator('#glass canvas').evaluate(e=>e.style.opacity),'0');
 await key('wake').click();assert.equal(await p.locator('#glass canvas').evaluate(e=>e.style.opacity),'1');
 assert.equal(await p.locator('#volume').innerText(),'静音');
 await p.keyboard.down('4');await p.waitForTimeout(2150);await p.keyboard.up('4');
 assert.equal(await p.locator('#glass canvas').evaluate(e=>e.style.opacity),'0');
 await p.keyboard.down('4');await p.waitForTimeout(2150);await p.keyboard.up('4');
 assert.equal(await p.locator('#glass canvas').evaluate(e=>e.style.opacity),'1');
 await p.selectOption('#cast','1');await p.waitForTimeout(150);await key('feed').click();
 assert(await p.evaluate(()=>slots[0].directive?.action==='water'));
 await p.setViewportSize({width:390,height:840});
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth&&window.localStorage.length===0));
 assert.deepEqual(errors,[]);console.log('PASS preview: cycle, praise, volume, mute, sleep, wake, feed, mobile, offline');
 }finally{await b.close()}
})();
