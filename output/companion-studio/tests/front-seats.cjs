const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));


const data=await p.evaluate(()=>{
 const W=350,H=300;
 const sheet=styleMakeCanvas(W*3,H*2);
 const ctx=sheet.getContext('2d');
 const rows=[];
 canvas.width=1600;canvas.height=960;
 for(const [r,id] of ['glm','qwen','kimi','grok','doubao','minimax'].entries()){
   const n=1,i=0;const [key,skin]=id.split('-');loadOutfits(skin?{[key]:skin}:{});
   const ids=[key,...Object.keys(CAST).filter(k=>k!==key)].slice(0,n);
   [ids[0],ids[i]]=[ids[i],ids[0]];applyRoster(ids,true);
   for(const [j,s]of slots.entries())if(i!==j)s.id='';
   const s=slots[i],a=s.position,plan=roomPlan();
   const node='seat0',site=plan.anchors.seats[node];
   Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],sit:1,activity:'rest',direction:'left',approachView:'left',facing:-1,walkDistance:0,testingActivity:true});
   s.performance=null;s.anchorMemory=null;hitAreas=[];const h=standardCharacterHeight(s,a.y);
   const plate=apartmentPlate('morning');drawRoomPlate(plate);
   const t=.7,layers=littleRoomLayers(plate,slots.map(()=>'idle'),t,t);
   layers.push([a.y,()=>paintRoomActor(s,i,'idle',t,0)]);
   layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
   const x=Math.min(1400,Math.round(sx(site.support[0])*1600/WIDTH)),y=Math.round(sy(site.support[1])*960/HEIGHT);
   ctx.drawImage(canvas,x-190,y-268,380,326,(r%3)*W,Math.floor(r/3)*H,W,H);
   rows.push({n,i,art:s.uniformHeadTrace?.art,body:s.uniformHeadTrace?.body,h});
 }
 return {rows,img:sheet.toDataURL('image/jpeg',.97)}
});
save('front-seats.jpg',data.img); console.log(data.rows);
}finally{await b.close()}})()
