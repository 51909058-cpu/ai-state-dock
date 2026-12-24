const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const out=await p.evaluate(()=>{
 const images=[],c=styleMakeCanvas(700*2,545*2),d=c.getContext('2d');
 for(const [i,list] of [['deepseek','gemini','gpt','claude'],['claude','gpt','deepseek','gemini'],['grok','doubao','minimax','kimi'],['qwen','glm','claude','deepseek']].entries()){
  applyRoster(list,true);canvas.width=1619;canvas.height=971;
  for(const [j,s]of slots.entries()){
    const k='desk'+j;
    Object.assign(s.position,{node:k,goal:k,x:POINTS[k][0],y:POINTS[k][1],sit:1,activity:'work',lastState:'coding',testingActivity:true,path:[]});
  }
  const plate=apartmentPlate('morning');drawRoomPlate(plate);
  const layers=littleRoomLayers(plate,slots.map(()=>'coding'),1.4,1.4);
  for(const [j,s]of slots.entries())layers.push([s.position.y,()=>paintRoomActor(s,j,'coding',1.4,0)]);
  layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
  d.drawImage(canvas,919,244,700,545,i%2*700,Math.floor(i/2)*545,700,545);
 }
 return c.toDataURL('image/jpeg',.97)
});save('atelier/work-corner-'+(process.argv[3]||'new')+'.jpg',out);
}finally{await b.close()}})()
