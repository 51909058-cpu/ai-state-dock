// node output/companion-studio/tests/journal-card.cjs [studio.html]
// Playwright downloads stay inside the disposable browser context.
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const privateText=/desk-user-72|task-4D|vault|sk-fake|93847|token-37/i;

async function testCard(browser,file){
  const p=await browser.newPage({offline:true,acceptDownloads:true,timezoneId:'Asia/Shanghai',
    viewport:{width:1280,height:850}});
  const faults=[];
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>faults.push(e.message));
  p.on('websocket',()=>faults.push('socket'));
  await p.route('**/*',route=>{
    if(route.request().url().startsWith('file:'))return route.continue();
    faults.push('unexpected request');return route.abort();
  });
  await p.addInitScript(()=>{
    // Local early morning is still the previous day in UTC.
    const Clock=Date;
    window.wall=new Clock(2026,11,5,0,8).getTime();
    window.Date=class extends Clock{
      constructor(...args){super(...(args.length?args:[window.wall]))}
      static now(){return window.wall}
    };
    window.requestAnimationFrame=()=>0;
  });
  const tide=key=>p.locator('[data-tide="'+key+'"]:visible').first().click();
  const snap=async lang=>{
    await p.goto(pathToFileURL(file).href+'?lang='+lang,{timeout:60000});
    await p.waitForFunction(()=>document.querySelector('#stage')?.dataset.ready==='true',null,{polling:100,timeout:40000});
    const raw=await p.evaluate(pattern=>{
      applyRoster(['gpt','claude'],true);
      skyControl.value='rain';
      customResidents.set('gpt','desk-user-72');
      setResidentState(slots[0],'waiting',{state:'waiting',source:'desk-user-72',ts:Date.now(),
        text:'task-4D',account:'desk-user-72',balance:93847,token:'token-37',key:'sk-fake'});
      tell(slots[0],'task-4D C:\\vault',performance.now(),5000);
      const ctx=CanvasRenderingContext2D.prototype;
      const fill=ctx.fillText,draw=ctx.drawImage,original=[];
      window.cardLabels=[];
      const dirty=new WeakSet(),sensitive=new RegExp(pattern,'i');
      // Follow the private image through intermediate canvases, too.
      ctx.fillText=function(text,...rest){
        (this.canvas===canvas?original:cardLabels).push(String(text));
        if(sensitive.test(text))dirty.add(this.canvas);
        return fill.call(this,text,...rest);
      };
      ctx.drawImage=function(source,...rest){
        if(source===canvas||dirty.has(source)||source instanceof HTMLVideoElement||
           source.src&&source.src===window.originalPNG)dirty.add(this.canvas);
        return draw.call(this,source,...rest);
      };
      window.privatePixels=surface=>dirty.has(surface);
      renderAt(performance.now());
      window.originalPNG=canvas.toDataURL('image/png');
      return original.join('');
    },privateText.source);
    assert.match(raw,/desk-user-72/);
    assert.match(raw,/task-4D/);
    await tide('snap');
    assert.equal(await p.evaluate(()=>dailyJournal.today().photos),1);
    await p.evaluate(()=>{
      // Change day, sky and occupants before opening the album. Card metadata
      // belongs to the selected photo, not to the room at export time.
      window.wall+=86400000;
      skyControl.value='night';reply=null;
      applyRoster(['kimi'],true);
      renderAt(performance.now());
    });
    await tide('album');
    assert.ok(await p.evaluate(()=>document.querySelector('.photoUI a[download]').href===window.originalPNG));
    await p.evaluate(()=>{cardLabels.length=0});
    await tide('instant');
    await p.waitForSelector('#instant-card[open] #instant-preview');
  };
  const preview=()=>p.evaluate(()=>{
    const c=document.querySelector('#instant-preview'),a=document.querySelector('#instant-download');
    // Sample the photograph itself, not the opaque paper or portrait badges.
    const pixels=c.getContext('2d').getImageData(50,50,1180,708).data;
    let opaque=0;
    const colors=new Set();
    for(let i=0;i<pixels.length;i+=4*127){
      if(pixels[i+3]>240)opaque++;
      colors.add((pixels[i]>>4)*256+(pixels[i+1]>>4)*16+(pixels[i+2]>>4));
    }
    const png=c.toDataURL('image/png');
    return {width:c.width,height:c.height,opaque,colors:colors.size,
      valid:png.startsWith('data:image/png;base64,iVBORw0KGgo'),same:a.href===png,
      labels:cardLabels.splice(0),dirty:privatePixels(c),filename:a.download};
  });
  try{
    await snap('zh');
    const plain=await preview();
    assert.deepEqual([plain.width,plain.height],[1280,1120]);
    assert.ok(plain.valid&&plain.same&&plain.opaque>5000&&plain.colors>100);
    assert.equal(plain.dirty,false,'The original photo reached the share card');
    const labels=plain.labels.join('');
    assert.doesNotMatch(labels,privateText);
    assert.match(labels,/2026\.12\.05/);
    assert.match(labels,/雨天/);
    assert.match(labels,/GPT/);
    assert.match(labels,/Claude/);
    assert.doesNotMatch(labels,/Kimi|完成轮次|拍照次数|雨点在敲窗/i);
    assert.equal(await p.isChecked('#instant-summary'),false);
    assert.equal(await p.isChecked('#instant-line'),false);
    await p.check('#instant-summary');
    const summary=await preview();
    assert.ok(summary.same&&!summary.dirty);
    assert.match(summary.labels.join(''),/完成轮次/);
    assert.match(summary.labels.join(''),/拍照次数/);
    assert.equal(summary.labels[summary.labels.indexOf('拍照次数')-1],'1','Counts must be frozen at the shutter');
    assert.doesNotMatch(summary.labels.join(''),/雨点在敲窗/);
    await p.check('#instant-line');
    const full=await preview();
    assert.ok(full.same&&!full.dirty);
    assert.match(full.labels.join(''),/雨点在敲窗/);
    assert.doesNotMatch([...summary.labels,...full.labels,full.filename].join(''),privateText);
    const downloading=p.waitForEvent('download');
    await p.click('#instant-download');
    const download=await downloading;
    assert.match(download.suggestedFilename(),/\.png$/);
    assert.equal(await download.failure(),null);
    const bytes=await readFile(await download.path());
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1280,1120]);
    const data=await p.locator('#instant-preview').evaluate(c=>c.toDataURL('image/png').split(',')[1]);
    assert.ok(bytes.equals(Buffer.from(data,'base64')),'Downloaded PNG must match the preview');
    await p.click('#instant-close');
    assert.ok(await p.evaluate(()=>document.querySelector('.photoUI a[download]').href===window.originalPNG));
    assert.equal(await p.evaluate(()=>dailyJournal.today().photos),0);
    const saved=await p.evaluate(()=>JSON.stringify(Object.entries(localStorage)));
    assert.doesNotMatch(saved,privateText);
    assert.doesNotMatch(saved,/data:image\/png/);
    await tide('instant');
    assert.equal(await p.isChecked('#instant-summary'),false);
    assert.equal(await p.isChecked('#instant-line'),false);
    await p.keyboard.press('Escape');
    await p.setViewportSize({width:390,height:844});
    await snap('en');
    assert.equal(await p.locator('#instant-card').evaluate(d=>d.scrollWidth<=d.clientWidth+1),true);
    assert.match(await p.locator('#instant-download').innerText(),/download|save|export/i);
    assert.doesNotMatch((await preview()).labels.join(''),privateText);
    assert.deepEqual(faults,[]);
    console.log('PASS journal card: private layers, album, frozen date/weather/residents, opt-in summary and quote, PNG download, English mobile, offline');
  }finally{await p.close()}
}
module.exports=testCard;
if(require.main===module)(async()=>{
  const browser=await require('playwright-core').chromium.launch({
    executablePath:process.env.CHROMIUM,headless:true,args:['--disable-background-networking']});
  try{await testCard(browser,path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html')))}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
