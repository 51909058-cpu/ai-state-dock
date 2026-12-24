const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));


const data=await p.evaluate(mode=>{
 const ids=[...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight'];
 const phases=[.20,.213,.31,.415,.51,.60,.68,.77,.91,1];
 const w=111,h=71,out=styleMakeCanvas(w*phases.length,ids.length*h),d=out.getContext('2d');
 canvas.width=1600;canvas.height=960;
 for(const [r,id] of ids.entries()){
  const [key,skin]=id.split('-');loadOutfits(skin?{[key]:skin}:{});
  const i=mode==='quad'?2:0,ids2=i?[...Object.keys(CAST).filter(k=>k!==key).slice(0,2),key,'']: [key];
  if(i)ids2[3]=Object.keys(CAST).find(k=>!ids2.includes(k));
  applyRoster(ids2,true);for(const [j,s]of slots.entries())if(i!==j)s.id='';
  const s=slots[i],a=s.position,plan=roomPlan(),node='desk'+i,site=plan.anchors.seats[node];
  Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],activity:'work',direction:'away',approachView:'away',facing:-1,walkDistance:0,testingActivity:true});
  const plate=apartmentPlate('morning');
  for(const [k,p]of phases.entries()){
   a.sit=p;hitAreas=[];drawRoomPlate(plate);
   const t=.1+p,layers=littleRoomLayers(plate,slots.map(()=>'coding'),t,t);
   layers.push([a.y,()=>paintRoomActor(s,i,'coding',t,.04)]);
   layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
   const X=s.drawnX,Y=sy(site.support[1]),S=standardCharacterHeight(s,a.y);
   const y=lerp(a.y-S*.13,Y,seatEase((p-.30)/.48));
   const span=S*1.23;
   d.drawImage(canvas,(X-span/2)*1600/WIDTH,(y-span*.28)*960/HEIGHT,span*1600/WIDTH,span*h/w*960/HEIGHT,k*w,r*h,w,h);
  }
 }
 return out.toDataURL('image/jpeg',.96)
},process.argv[3]);save('flow-'+process.argv[3]+'-'+process.argv[4]+'.jpg',data);
}finally{await b.close()}})()
