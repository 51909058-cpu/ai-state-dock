// Run from room/: node ../tests/seat-occlusion.cjs ./AI-2.5D-工作间.html
// Exercise the complete plate, occupant and cut layers at master resolution.
const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM});
 try{
  const page=await browser.newPage({offline:true});
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,opts){
      return get.call(this,kind,this.id==='stage'&&kind==='2d'?{...opts,willReadFrequently:true}:opts);
    };
  });
  await page.goto(pathToFileURL(process.argv[2]).href);
  await page.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100,timeout:30000});
  const result=await page.evaluate(()=>{
    const looks=[...Object.keys(CAST),'deepseek-amber','deepseek-dsh','gemini-starlight'];
    const counts={frames:0,legs:0,wrists:0,feet:0,stationary:0,palm:0,rail:0,opening:0},failures=[];
    canvas.width=1619;canvas.height=971;
    for(const look of looks)for(const i of [0,1]){
      const [id,skin]=look.split('-');loadOutfits(skin?{[id]:skin}:{});
      const list=[id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,4);
      [list[i],list[0]]=[list[0],list[i]];applyRoster(list,true);
      const slot=slots[i],a=slot.position,node='desk'+i;
      for(const other of slots)if(other!==slot)other.id='';
      Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],activity:'work',
        testingActivity:true,lastState:'coding',approachView:i?'left':'right',facing:i?-1:1});
      const plate=apartmentPlate('morning'),x0=i?1344:1001,y0=606,w=263,h=107;
      const [cx,cy,span]=roomPlan().surfaces[node],sign=i?-1:1;
      let t=0,parked;
      function render(actor,room){
        hitAreas=[];g.save();g.resetTransform();
        g.beginPath();g.rect(x0,y0,w,h);g.clip();g.clearRect(x0,y0,w,h);
        g.setTransform(1619/WIDTH,0,0,971/HEIGHT,0,0);
        if(room)drawRoomPlate(plate);
        const layers=room?littleRoomLayers(plate,slots.map(()=>'coding'),t,t):[];
        if(actor)layers.push([a.y,()=>paintRoomActor(slot,i,'coding',t,0)]);
        layers.sort((a,b)=>a[0]-b[0]).forEach(([,paint])=>paint());
        g.restore();return g.getImageData(x0,y0,w,h).data;
      }
      for(const [index,p] of [.21,.26,.31,.4,.53,.61,.78,1,1,1,1,.75,.61,.47,.31,.21].entries()){
        t+=.23;a.sit=p;a.path=index>10?['west']:[];
        const empty=render(false,true),full=render(true,true),art=render(true,false);
        const tag=[look,node,p,t.toFixed(2)].join('/');
        // Survey the keyboard relative to the two hinge corners. The built-in
        // keys cannot slide as a sitter comes and goes. Compare the rows away
        // from the hand's shadow and require visible keys inside a silver rim.
        if(index===0)parked=empty;
        let leak=0,covered=0,keys=0,delta=0,dark=0,bright=0;
        for(let k=0;k<art.length;k+=4){
          const x=x0+(k/4)%w,y=y0+Math.floor(k/4/w);
          const hx=sign*(x+.5-(i?1424:1160)),hy=y+.5-611;
          const u=(23*hx+66*hy)/3309,v=(75*hy-24*hx)/3309;
          if((p===.61||index===15)&&u>.2&&u<.88){
            if(v>.14&&v<.45){
              if(empty[k+1]<95)dark++;
              for(let n=0;n<3;n++)delta+=Math.abs(parked[k+n]-empty[k+n]);
            }
            if(v>.87&&v<.99&&empty[k+1]>128)bright++;
          }
          if(art[k+3]<250)continue;
          const dx=(x-cx)*sign;
          // Independently surveyed on the two solid brass legs. Do not derive
          // these pixels from the production polygons under test.
          const leg=y>=654&&y<=696&&(i?x>=1395&&x<=1426:x>=1189&&x<=1217);
          const wrist=p>=.61&&dx>=-23&&dx<=span&&y>=cy-9&&y<=cy+16;
          const foot=p>=.61&&y>=661&&y<=689&&(i?x>=1452&&x<=1489:x>=1119&&x<=1183);
          // The near rail must cover the skirt all the way to its base.
          // The space in the centre of the frame must stay transparent.
          const local=i?2603-x:x;
          const rail=p>=.61&&local>=1084&&local<=1086&&y>=654&&y<=682;
          const opening=p>=.61&&local>=1032&&local<=1072&&y>=649&&y<=670;
          if(!leg&&!wrist&&!foot&&!rail&&!opening)continue;
          const target=leg||rail?empty:art;
          const diff=Math.max(...[0,1,2].map(n=>Math.abs(target[k+n]-full[k+n])));
          if(leg||rail){counts[leg?'legs':'rail']++;if(diff>5)leak++}
          else {
            if(wrist){counts.wrists++;if(u>.04&&u<.96&&v>.08&&v<.855)keys++}
            else counts[foot?'feet':'opening']++;
            if(diff>8)covered++;
          }
        }
        if(p===.61||index===15){
          if(delta>100||dark<480||bright<120)failures.push({tag,delta,dark,bright});
          counts.stationary++;
        }
        if(p>=.61)counts.palm+=keys;
        if(leak||covered||p>=.61&&!keys)failures.push({tag,leak,covered,keys});
        counts.frames++;
      }
    }
    return {counts,failures};
  });
  console.log(result.counts,result.failures.length,result.failures.slice(0,12));
  if(result.failures.length||Object.values(result.counts).some(n=>!n)||result.counts.frames!==416)process.exitCode=1;
 }finally{await browser.close()}
})()
