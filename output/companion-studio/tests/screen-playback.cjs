// Run with Playwright and a locally built room file, with networking disabled.
const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
 try{
  const p=await browser.newPage({offline:true});
  p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
  p.on('request',r=>{if(/^https?:/.test(r.url()))process.exitCode=1});
  await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await p.goto(pathToFileURL(process.argv[2]).href);
  await p.waitForFunction(()=>canvas.dataset.ready==='true'&&screenArt.ready(),null,{polling:100});
  const report=await p.evaluate(async()=>{
    const assert=(pass,why)=>{if(!pass)throw Error(why)};
    applyRoster(['gpt','deepseek'],true);
    const [x,y,w,h]=geometry().tv;
    const c=styleMakeCanvas(398,230).getContext('2d',{willReadFrequently:true});
    const match={players:[0,1,2,3],started:true,progress:.6,celebrating:false};
    const read=(kind,t,active=true)=>{
      c.resetTransform();c.clearRect(0,0,398,230);
      if(kind==='pc')pcGameScreen(c,[7,7,384,216],t,match);
      else{
        c.setTransform(384/w,0,0,216/h,7-x*384/w,7-y*216/h);
        television(c,tvVideo,active,kind==='console',t);
      }
      const border=c.getImageData(0,0,398,5).data;
      assert(!border.some(v=>v),kind+' leaked onto the wall');
      return c.getImageData(10,10,377,208).data;
    };
    function changes(a,b){
      let count=0;
      for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>20)count++;
      return count;
    }
    assert(!read('tv',0,false).some(v=>v),'screen off');
    assert(updateTelevision(true,false,'auto')&&tvVideo.paused,'film unnecessarily running video');
    const samples={};
    for(const [mode,t] of [['tv',4],['tv',16],['console',4],['pc',4]]){
      const a=read(mode,t),b=read(mode,t+.5);
      samples[mode+t]=changes(a,b);
      assert(samples[mode+t]>400,mode+' appears still');
      assert(!changes(a,read(mode,t)),mode+' frame drift');
    }
    assert(changes(read('tv',4),read('tv',16))>60000,'second travel scene missing');
    const fleet=read('pc',4);
    match.celebrating=true;
    assert(changes(fleet,read('pc',4))>1000,'victory not shown');
    // Use the bundled clip as a real local file. No external media or permissions.
    const file=new File([Uint8Array.from(atob(ROOM_VIDEO.split(',')[1]),a=>a.charCodeAt(0))],'local-test.mp4',{type:'video/mp4'});
    const files=new DataTransfer();files.items.add(file);
    tvFile.files=files.files;tvFile.dispatchEvent(new Event('change'));
    assert(updateTelevision(false,false)&&tvMode.value==='on','file did not activate TV');
    await tvVideo.play();
    assert(!tvVideo.paused&&tvVideo.readyState>=2,'video did not play');
    tvVideo.pause();
    const local=read('tv',4);
    assert(!changes(local,read('tv',16)),'film drew over local file');
    assert(changes(local,read('console',4))>60000,'game override');
    updateTelevision(false,true,'auto');
    assert(tvVideo.paused&&!tvPowered,'file playing behind game');
    assert(!updateTelevision(false,false,'off'),'off switch');
    return {changedPixels:samples,localFile:videoNote.textContent,override:true};
  });
  console.log(report);
 }finally{await browser.close()}
})();
