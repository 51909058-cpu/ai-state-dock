const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));


const data=await p.evaluate(()=>{
 const shots={},rows={};
 const list=['gpt','deepseek','deepseek-amber','deepseek-dsh','claude','gemini','gemini-starlight','qwen','glm','grok','kimi','minimax','doubao'];
 const W=350,H=432;
 const sheet=styleMakeCanvas(W*4,H*4);
 const seq=styleMakeCanvas(584*3,480*4),q=seq.getContext('2d');
 const ctx=sheet.getContext('2d');
 const mode=['side','back','tea','desk0','seat0'];
 const d=1600/WIDTH;
 canvas.width=1600;canvas.height=960;
 function draw(s,act,v,t=1.65){
   const a=s.position,plan=roomPlan(),node=act==='tea'?'water':act==='side'||act==='back'?'south':act;
   const coding=act==='desk0',activity=act==='tea'?'tea':act==='desk0'?'work':act==='seat0'?'rest':'roam';
   const state=coding?'coding':'idle',seat=plan.seating[node];
   Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:seat||act==='tea'?[]:['west'],sit:v,activity,direction:act==='back'?'away':'left',approachView:'away',facing:-1,walkDistance:0,testingActivity:true});
   s.performance={action:activity,since:0};s.anchorMemory=null;
   hitAreas=[];const h=standardCharacterHeight(s,a.y);
   const plate=apartmentPlate('morning');drawRoomPlate(plate);
   const layers=littleRoomLayers(plate,[state],t,t);
   if(v>=0)layers.push([a.y,()=>paintRoomActor(s,0,state,t,0)]);
   layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
   return {x:Math.round((seat?sx(seat[1]):a.x)*d),y:Math.round((seat?sy(seat[2]):a.y)*d),h,m:s.uniformHeadTrace?.art,drawn:s.drawnHeight,top:s.drawnTop,bottom:s.drawnBottom}
 }
 for(const [r,who]of list.entries()){
   const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});applyRoster([id],true);
   const s=slots[0],a=s.position,plan=roomPlan();
   const records=[];
   if(!r){
     for(const [j,v] of [-1,0,.15,.30,.40,.48,.52,.59,.67,.77,.90,1].entries()){
       const {x,y}=draw(s,'desk0',v);
       q.drawImage(canvas,x-232,y-300,584,480,j%3*584,Math.floor(j/3)*480,584,480);
       if(v===1)shots.gpt=canvas.toDataURL('image/jpeg',.97);
     }
     shots.steps=seq.toDataURL('image/jpeg',.97)
   }
   const row=r%4;
   if(!row)ctx.clearRect(0,0,sheet.width,sheet.height);
   for(const [col,act]of ['side','back','desk0','seat0'].entries()){
     const v=draw(s,act,col>=2?1:0);
     ctx.drawImage(canvas,v.x-W/2,v.y-286,W,H,col*W,row*H,W,H);
     records.push(v);
   }
   rows[who]=records;
   if(row===3||r===list.length-1)shots['set'+Math.floor(r/4)]=sheet.toDataURL('image/jpeg',.97)
 }
 return {rows,shots}
});
const tag=process.argv[3]||'after';
for(const [k,pic]of Object.entries(data.shots))save('figure-'+tag+'-'+k+'.jpg',pic);
fs.writeFileSync('../evidence/figure-'+tag+'.json',JSON.stringify(data.rows,null,2));console.log(data.rows.gpt)
}finally{await b.close()}})()
