const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const report=await p.evaluate(()=>{
 const records=[],errors=[];
 const pad=styleMakeCanvas(1719,971),ctx=pad.getContext('2d',{willReadFrequently:true});
 const current=g;g=ctx;g.scale(1619/WIDTH,971/HEIGHT);
 try{
 for(const who of [...Object.keys(CAST),'deepseek-amber','deepseek-dsh','gemini-starlight']){
   const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});
   for(let i=0;i<4;i++){
     const all=Object.keys(CAST).filter(k=>k!==id);all.splice(i,0,id);applyRoster(all.slice(0,4),true);
     const slot=slots[i],node='desk'+i,v=roomPlan().anchors.seats[node],a=slot.position;
     Object.assign(a,{x:POINTS[node][0],y:POINTS[node][1],node,goal:node,sit:1,path:[],activity:'work',lastState:'coding',testingActivity:true});
     const [x,y]=v.support;
     for(const time of [.02,.39,1.42,2.17]){
     g.clearRect(0,0,1200,600);paintRoomActor(slot,i,'coding',time,.04);
     const pix=g.getImageData(x-155,y-250,310,350).data;
     let min=9999,max=0,top=999,bottom=0,under=0,palm=i===0?0:9999;
     for(let n=3;n<pix.length;n+=4)if(pix[n]>=160){
       const u=x-155+(n>>2)%310,w=y-250+Math.floor((n>>2)/310);
       min=Math.min(min,u);max=Math.max(max,u);top=Math.min(top,w);bottom=Math.max(bottom,w);
       if(w>y-31&&w<y-9)palm=i===0?Math.max(palm,u):Math.min(palm,u);
       if(Math.abs(u-v.surface[0])<=v.surface[2]&&Math.abs(w-v.surface[1])<=8)under++;
     }
     // Opaque artwork, measured before furniture clipping at master resolution.
     const row={who,i,time,min,max,top,bottom,under};
     records.push(row);
     if(max>=1619||min<=0||top>=y||under===0)errors.push(['bounds or contact',row]);
     if(i<2){
       const [tx,ty,span]=v.surface;
       if(Math.abs(palm-tx)>span||v.backrest.flat().some(([u,w])=>w<ty-8))
         errors.push(['palm or high arm',row,palm,tx,span]);
       const screen=roomPlan().monitorMasks[i].map(p=>p[0]);
       if(i===0?Math.min(...screen)<max:Math.max(...screen)>min)errors.push(['screen intersects',row]);
     }
     }
   }
 }
 }finally{g=current}
 const edge=(i,k,f)=>f(...records.filter(r=>r.i===i).map(r=>r[k]));
 const rearGap=edge(3,'min',Math.min)-edge(2,'max',Math.max);
 if(rearGap<1)errors.push(['rear seat overlap',rearGap]);
 return {samples:records.length,rearGap,rightMargin:1619-edge(1,'max',Math.max),errors,records};
});
fs.writeFileSync('../evidence/corner-check.json',JSON.stringify(report,null,2));
console.log(report.samples,report.rearGap,report.rightMargin,report.errors.slice(0,3));
if(report.errors.length||report.samples!==208)process.exitCode=1;
}finally{await b.close()}})()
