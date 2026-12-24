const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const assert=require('node:assert/strict');
const click=css=>p.$eval('#dialogue-'+css,b=>b.click());
const field=key=>p.locator('#dialogue-'+key);
const greeting='今晚也辛苦啦，我给你留了一颗星星。';
const meta=await p.evaluate(()=>{
 skyControl.value='morning';applyRoster(['gpt'],true);renderAt(performance.now());
 return Object.fromEntries(Object.entries(CAST).map(([id,[name]])=>{
   const c=dialogueCatalog(id);
   return [id,{name,count:c.rows.length,keys:new Set(c.rows.map(x=>x.key)).size,lines:c.byLine.size}];
 }));
});
assert.equal(Object.keys(meta).length,10);
assert.deepEqual(Object.values(meta).map(x=>x.name),['GPT','Claude','DeepSeek','Gemini','GLM','千问','Kimi','Grok','豆包','MiniMax']);
for(const [id,r] of Object.entries(meta)){
 assert(r.count>=48&&r.keys===r.count&&r.lines>=r.count,id+JSON.stringify(r));
}
await click('open');
assert.equal(await field('actor').inputValue(),'gpt');
assert.equal(await field('text').inputValue(),await p.evaluate(()=>ROOM_VOICES.gpt.hello[0]));
assert.equal(await field('variant').locator('option').count(),3);
await field('variant').selectOption('3');
await field('text').fill('这是第三条问候，我先替你试一句。');
await field('variant').selectOption('1');
await field('text').fill('  ');assert(await field('save').isDisabled());
await field('text').fill(greeting);
assert.equal(await field('preview').innerText(),greeting);
await field('cue').selectOption('letter');await field('text').fill('这是新茶券。');
await field('actor').selectOption('claude');assert.equal(await field('text').inputValue(),await p.evaluate(()=>ROOM_VOICES.claude.letter[0]));
await field('cue').selectOption('story');await field('text').fill('记得校稿哦。');
await field('actor').selectOption('deepseek');await field('cue').selectOption('routine');await field('text').fill('干完这碗，再陪你加个班！');
const box=await field('box').boundingBox();
await p.screenshot({path:'../evidence/atelier/dialogue.png',clip:{x:box.x-18,y:box.y-18,width:box.width+36,height:box.height+36}});
await click('save');assert.match(await field('status').innerText(),/已保存/);await click('close');
await p.reload();await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100});
const checked=await p.evaluate(()=>{
 applyRoster(['gpt','claude'],true);const [s,c]=slots;
 setResidentState(s,'idle');setResidentState(c,'idle');renderAt(performance.now());
 chooseResident('gpt',true);chooseResident('gpt',true);
 const now=performance.now(),seen=[],orig=g.fillText;
 g.fillText=function(line,...args){seen.push(line);return orig.call(this,line,...args)};
 paintResidentCue(s,'idle',1,now,[]);
 const welcome=seen.join('');reply=null;
 s.position.socialLine=noteReplies.gpt;paintResidentCue(s,'idle',2,now,[]);
 c.position.socialLine=residentStories.claude;paintResidentCue(c,'idle',2,now,[]);
 g.fillText=orig;
 return {welcome,seen,claude:customLine(c,cueDefaults.hello),deepseek:customLine({id:'deepseek'},routines.deepseek[1]),saved:Object.keys(JSON.parse(localStorage.getItem(speechKey))).length};
});
assert.equal(checked.welcome,greeting);assert(checked.seen.includes('这是新茶券。'));assert(checked.seen.includes('记得校稿哦。'));
assert.equal(checked.claude,await p.evaluate(()=>ROOM_VOICES.claude.hello[0]));assert.equal(checked.deepseek,'干完这碗，再陪你加个班！');assert.equal(checked.saved,5);
await p.setViewportSize({width:360,height:654});await click('open');await field('actor').selectOption('gpt');
assert.equal(await field('text').inputValue(),greeting);
await field('variant').selectOption('3');
assert.equal(await field('text').inputValue(),'这是第三条问候，我先替你试一句。');
await field('variant').selectOption('1');
await field('text').fill('<b>纯文字</b>');assert.equal(await field('preview').locator('b').count(),0);
await field('text').fill('森'.repeat(32));
const sizing=await field('box').evaluate(d=>({width:d.offsetWidth,client:d.clientWidth,content:d.scrollWidth,h:d.offsetHeight}));
assert(sizing.width<360&&sizing.client===sizing.content&&sizing.h<654);
await click('reset');await click('save');await click('close');
assert.deepEqual(await p.evaluate(()=>[customLine(slots[0],cueDefaults.hello),customLine(slots[0],noteReplies.gpt)]),[await p.evaluate(()=>ROOM_VOICES.gpt.hello[0]),'这是新茶券。']);
await click('open');await field('text').fill('不保存的更改');await p.keyboard.press('Escape');await click('open');
assert.equal(await field('text').inputValue(),await p.evaluate(()=>ROOM_VOICES.gpt.hello[0]));
fs.writeFileSync('../evidence/dialogue.json',JSON.stringify({residents:meta,checked,sizing,reset:true},null,2));
console.log(meta.gpt,meta.deepseek,sizing,checked);

}finally{await b.close()}})()
