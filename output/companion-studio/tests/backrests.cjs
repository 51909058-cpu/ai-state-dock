const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>{
 // Many readbacks would otherwise make Edge migrate this canvas between GPU
 // and CPU during a reference/target pair, changing image resampling.
 window.requestAnimationFrame=()=>0;
 const get=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(kind,options){
  if(this.id==='stage'&&kind==='2d')return get.call(this,kind,{...options,willReadFrequently:true});
  return get.apply(this,arguments);
 };
});
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const assert=require('node:assert/strict');
const report=await p.evaluate(()=>{
 // Physical landmarks read from the empty room paintings. These are kept
 // separate from the production polygons so a filled-in gap fails the test.
 const sites={
  'courtyard/desk0':{wood:[[1168,505],[1206,500],[1244,505],[1142,556],[1168,556],[1193,556],[1219,556],[1244,556],[1270,556],[1168,580],[1193,580],[1219,580],[1244,580],[1151,642],[1189,642],[1210,642],[1255,642]],
    gaps:[[1155,548],[1180,548],[1206,548],[1232,548],[1257,548],[1155,569],[1180,569],[1206,569],[1232,569],[1257,569],[1180,596],[1232,596]]},
  'attic/desk0':{wood:[[386,610],[424,584],[448,608],[404,625],[466,631],[393,647],[436,656]],gaps:[[416,736],[451,740]]},
  'gemini/desk0':{wood:[[262,551],[215,569],[296,574],[251,596],[222,619],[280,631],[260,655]]},
  'duo/desk0':{wood:[[1332,501],[1306,523],[1346,518],[1360,539],[1328,545]]},
  'duo/desk1':{wood:[[1500,501],[1478,524],[1516,521],[1524,541],[1495,545]]},
  'quad/desk0':{wood:[[1026,631],[1046,633],[1068,636],[1086,638],[1085,657],[1021,657],[1044,679],[1084,681]],gaps:[[1095,576],[1109,598],[1038,655],[1065,665]]},
  'quad/desk1':{wood:[[1578,631],[1558,633],[1536,636],[1518,638],[1519,657],[1583,657],[1560,679],[1520,681]],gaps:[[1574,576],[1560,598],[1566,655],[1539,665]]}
 };
 const errors=[],records=[];let probes=0,actorPixels=0;
 const test=(ok,msg)=>{probes++;if(!ok&&errors.length<100)errors.push(msg)};
 const whoList=[...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight'];
 for(const who of whoList){
  const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});
  for(const [size,i] of [[1,0],[2,0],[2,1],[4,0],[4,1]]){
   const ids=[id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,size);
   [ids[0],ids[i]]=[ids[i],ids[0]];
   applyRoster(ids,true);
   const plan=roomPlan(),node='desk'+i,name=plan.stationKey+'/'+node,site=sites[name];
   if(name==='bay/desk0'){test(plan.anchors.seats[node].dock==='bay-chair'&&plan.seatBacks.has(node),'Missing moving armchair');continue}
   if(!site){test(plan.anchors.seats[node].layer==='stool'&&!plan.seatBacks.has(node),'Unexpected chair '+name);continue}
   const slot=slots[i],a=slot.position,mask=plan.seatBacks.get(node);
   for(const s of slots)if(s!==slot)s.id='';
   Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],sit:1,activity:'work',lastState:'coding',testingActivity:true});
   const marks=[...site.wood,...site.gaps||[]],X=marks.map(c=>c[0]),Y=marks.map(c=>c[1]);
   for(const zoom of [1,2])for(const sky of ['morning','night']){
    if(canvas.width!==800*zoom){canvas.width=800*zoom;canvas.height=480*zoom;}
    const plate=apartmentPlate(sky),fx=canvas.width/1619,fy=canvas.height/971;
    const x0=Math.floor(Math.min(...X)*fx)-6,y0=Math.floor(Math.min(...Y)*fy)-6;
    const w=Math.ceil(Math.max(...X)*fx)-x0+7,h=Math.ceil(Math.max(...Y)*fy)-y0+7;
    const tag=[who,name,sky,zoom].join(' ');
    const render=(sitter,cover)=>{
     hitAreas=[];drawRoomPlate(plate);
     if(!cover)plan.seatBacks.delete(node);
     const layers=littleRoomLayers(plate,slots.map(()=>'coding'),.95,.95);
     plan.seatBacks.set(node,mask);
     if(sitter)layers.push([a.y,()=>paintRoomActor(slot,i,'coding',.95,0)]);
     layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
     return g.getImageData(x0,y0,w,h).data
    };
    const diff=(A,B,j)=>Math.max(Math.abs(A[j]-B[j]),Math.abs(A[j+1]-B[j+1]),Math.abs(A[j+2]-B[j+2]));
    // Independent reference for anti-aliased edges. Measure the transmission
    // of the unlit plate through this clip over black and over white.
    const framed=name.startsWith('quad/');
    const on=bg=>{
     g.save();g.fillStyle=bg;g.fillRect(0,0,WIDTH,HEIGHT);
     // Sample the isolated frame, including the translucent shadow, without
     // copying unrelated pixels of the nearby sofa into the reference.
     if(framed){g.scale(WIDTH/1619,HEIGHT/971);paintStudyArm(g,i);}
     else{g.clip(mask);g.drawImage(plate,0,0,WIDTH,HEIGHT);}
     g.restore();
     return g.getImageData(x0,y0,w,h).data;
    };
    drawRoomPlate(plate);
    // Settle the new canvas size and the first-pose caches before comparing
    // pixel buffers generated under identical sampling conditions.
    render(true,true);render(false,true);render(true,false);render(true,true);
    const L=on('#000'),H=on('#fff');
    const E=render(false,true);render(true,false);
    const C=render(true,false),F=render(true,true),again=render(true,true);
    // The wood outline has a 1.25 master-pixel drop shadow.
    g.save();g.lineWidth=2.1*WIDTH/canvas.width+(framed?2.7*WIDTH/1619:0);
    let wood=0,gap=0,changed=0,unstable=0,outside=0,edgeMix=0,foreign=0;
    for(let j=0;j<C.length;j+=4){
     if(diff(F,again,j)>2)unstable++;
     if(diff(F,C,j)<=3)continue;
     changed++;
     const xx=x0+(j/4)%w,yy=y0+Math.floor(j/4/w);
     const edge=g.isPointInStroke(mask,xx+.5,yy+.5);
     if(!edge&&!g.isPointInPath(mask,xx+.5,yy+.5))outside++;
     if(edge||framed){
      // AA may blend the foreground and the moving sprite within one output pixel.
      // Reject colors taken from somewhere else on the plate.
      if(edge)edgeMix++;
      for(let d=j;d<j+3;d++){
       const value=L[d]+(H[d]-L[d])*C[d]/255;
       if(Math.abs(value-F[d])>4){if(!foreign&&errors.length<12)errors.push(tag+' '+[xx,yy,d-j,C[d],E[d],L[d],H[d],F[d],Math.round(value)]);foreign++}
      }
     }
    }
    g.restore();
    for(const [j,[x,y]] of marks.entries()){
     const k=4*((Math.floor(y*fy)-y0)*w+Math.floor(x*fx)-x0),post=j<site.wood.length;
     const delta=diff(F,post?E:C,k);
     if(diff(C,E,k)>15){if(post)wood++;else gap++}
     test(delta<=(zoom===1?6:3),tag+' '+(post?'solid':'gap')+' at '+x+','+y+' Δ'+delta);
    }
    test(foreign===0,tag+' incorrect edge color '+foreign);
    test(unstable===0,tag+' unstable '+unstable);
    test(outside===0,tag+' outside '+outside);
    test(changed>10,tag+' no visible cover '+changed);
    if(name==='courtyard/desk0')test(gap>=6&&wood>=6,tag+' insufficient contact '+gap+' '+wood);
    if(name==='attic/desk0'||name==='gemini/desk0')test(wood>=4,tag+' insufficient contact '+wood);
    const rear=plan.anchors.seats[node].layer==='backrest';
    // Reverse the entry through the turning frames. Check for a late or
    // early foreground switch at the seat, including during a queued exit.
    if(sky==='morning'&&zoom===1){
     for(const [phase,p] of [['enter',.10],['turn',.44],['slide',.58],['sit',.84],['rise',.62],['leave',.09]]){
      a.sit=p;a.path=['rise','leave'].includes(phase)?['west']:[];
      const cover=rear||p>=(plan.anchors.seats[node].layer==='profile'?.54:.61);
      const C2=render(true,false),F2=render(true,true);
      let changedAtSeat=0;
      for(let k=0;k<C2.length;k+=4)if(diff(C2,F2,k)>6)changedAtSeat++;
      test(cover?changedAtSeat>5:changedAtSeat===0,tag+' '+phase+' cover '+changedAtSeat);
     }
     a.sit=1;a.path=[];
    }
    actorPixels+=changed;
    records.push({who,name,sky,zoom,wood,gap,changed,unstable,outside,edgeMix,foreign});
   }
  }
 }
 return {probes,actorPixels,frames:records.length,chairs:new Set(records.map(r=>r.name)).size,errors,records}
});
const {records,...summary}=report;
console.log(summary);
fs.writeFileSync('../evidence/backrests.json',JSON.stringify(report,null,2));
assert.equal(report.chairs,7);assert.equal(report.frames,224);assert.deepEqual(report.errors,[])
}finally{await b.close()}})()
