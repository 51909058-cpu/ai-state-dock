const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
try{const p=await browser.newPage({offline:true,viewport:{width:1440,height:940}});p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);
await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100,timeout:16000});
const fs=require('fs');const shots=await p.evaluate(()=>{
const looks=['gpt','deepseek','claude','gemini','glm','grok','doubao','qwen','minimax','kimi','deepseek-amber','deepseek-dsh','gemini-starlight'];

const check=(v,why)=>{if(!v)throw Error(why)};
const sheet=styleMakeCanvas(370,405);
g=sheet.getContext('2d',{willReadFrequently:true});
const tiles=new Set(),seen=new Set(),issues=[];let current,painted=0,frames=0,delta=0;
const paint=paintKnees;
paintKnees=(d,layer,...args)=>{
 check(layer.profile.tile===frontJoints[current][0],current+' wrong layer');
 tiles.add(layer.profile.tile);painted++;
 // Count soles on the isolated leg tile. Hair, tails and skirt fringe can
 // also reach the floor in the composite and are intentionally excluded.
 const draw=d.drawImage;
 d.drawImage=function(tile,...rest){
  const px=tile.getContext('2d').getImageData(0,90,112,13).data;
  let runs=0,space=5;
  for(let x=0;x<112;x++){
   let found=false;
   for(let y=0;y<13;y++)if(px[(y*112+x)*4+3]>172){found=true;break}
   if(found){if(space>=4)runs++;space=0}else space++;
  }
  if(!runs||runs>2)issues.push([current,'sole count',runs,layer.k]);
  return draw.call(this,tile,...rest);
 };
 try{return paint(d,layer,...args)}finally{d.drawImage=draw}
};
for(const look of looks){
 const [id,skin]=look.split('-');loadOutfits(skin?{[id]:skin}:{});
 applyRoster([id,...Object.keys(CAST).filter(k=>k!==id)].slice(0,4),true);
 const s=slots[0];current=outfitKey(s);seen.add(current);
 const a=s.position,plan=roomPlan();
 for(const node of ['seat4','seat5']){
  const seat=plan.seating[node],h=standardCharacterHeight(s,POINTS[node][1]);
  check(seat[0]==='front','fixture is not a front seat');
  Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],activity:'rest',direction:'right',approachView:'right',facing:1,testingActivity:true,lastState:'idle',nextAt:1e7});
  setResidentState(s,'idle');s.performance=null;s.anchorMemory=null;
  const refs=new Map();let last;
  for(let frame=0;frame<=64;frame++){
   const index=32-Math.abs(frame-32);a.sit=index/32;
   const scale=236/h;
   g.resetTransform();g.clearRect(0,0,370,405);
   g.setTransform(scale,0,0,scale,185-sx(seat[1])*scale,253-sy(seat[2])*scale);
   // A cache hit can reuse the previous seat's final lift-off cel.
   // Exercise and count the actual layer composition on every sample.
   sofaSurfaces.delete(seatedMaster(s));hitAreas=[];painted=0;paintActor(s,0,'idle',1.6,0);
   check(painted===(a.sit>.3?1:0),look+' '+node+' '+a.sit+' wrong number of leg layers '+painted);
   check(Math.abs(h-standardCharacterHeight(s,a.y))<.001,'nominal changed');
   const body=[s.drawnX,s.drawnTop,s.drawnHeight,s.drawnBottom];
   check(body.every(Number.isFinite),'invalid anchors');
   if(last)delta=Math.max(delta,...body.map((x,i)=>Math.abs(x-last[i])));
   if(refs.has(index))check(refs.get(index).every((x,i)=>Math.abs(body[i]-x)<.001),look+' inconsistent reversal');
   else refs.set(index,body);
   if(painted){
    const mid=185+Math.round((s.drawnX-sx(seat[1]))*scale);
    const y=253+Math.round((s.drawnBottom-sy(seat[2]))*scale);
    const pixels=g.getImageData(mid-47,y-7,94,12).data;
    if(!pixels.some((value,i)=>i%4===3&&value>172))issues.push([look,node,index,'sole missing']);
   }
   frames++;last=body;
  }
 }
}
check(tiles.size===13&&seen.size===13,'incomplete wardrobe');
check(delta<6,'anchor jumped '+delta);
check(!issues.length,JSON.stringify(issues.slice(0,8)));
return {outfits:tiles.size,frontSeats:2,frames,maxAnchorDelta:delta,shoeIssues:issues.length};
});console.log(shots);}finally{await browser.close()}})()
