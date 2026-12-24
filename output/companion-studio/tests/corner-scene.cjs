const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const out=await p.evaluate(()=>{
 const shots={};
 canvas.width=1619;canvas.height=971;
 function snap(kind,list=['deepseek','gemini','gpt','claude'],stops=['desk0','desk1','desk2','desk3'],nav=false){
  applyRoster(list,true);const plan=roomPlan();
  const states=[];
  for(const [j,s]of slots.entries()){
    const k=stops[j],act=kind.startsWith('meet')?'discuss':k?.startsWith('desk')?'work':'rest';
    states.push(act==='rest'?'idle':'coding');
    if(!k){s.id='';continue}
    Object.assign(s.position,{node:k,goal:k,x:POINTS[k][0],y:POINTS[k][1],sit:plan.seating[k]?1:0,activity:act,lastState:states[j],testingActivity:true,path:[]});
  }
  const plate=apartmentPlate('morning');drawRoomPlate(plate);
  const layers=littleRoomLayers(plate,states,1.4,1.4);
  for(const [j,s]of slots.entries())if(s.id)layers.push([s.position.y,()=>paintRoomActor(s,j,states[j],1.4,0)]);
  layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
  if(nav){
    drawNavOverlay();
    for(const [name,adj] of Object.entries(ADJACENT))for(const k of adj)line(g,...POINTS[name],...POINTS[k],'#b1ffff',1.1);
  }
  shots[kind]=canvas.toDataURL('image/jpeg',.97)
 }
 snap('empty',undefined,[]);
 snap('map',undefined,[],true);
 snap('all');
 snap('meet',undefined,['desk0','desk1','meetLeftSeat','meetRightSeat']);
 snap('sofa',undefined,['desk0','seat1','seat2','seat3']);
 return shots;
});
for(const [k,pic]of Object.entries(out))save('atelier/quad-'+k+'.jpg',pic);
}finally{await b.close()}})()
