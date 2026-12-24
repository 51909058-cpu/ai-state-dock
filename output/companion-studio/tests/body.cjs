const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const data=await p.evaluate(()=>{
 const list=['deepseek','deepseek-amber','deepseek-dsh','gpt','claude','gemini','gemini-starlight','glm','qwen','kimi','grok','doubao','minimax'];
 const W=146,H=160,labels=['走路','背面','喝茶','吃饭','单人沙发','单人工位','侧坐','背坐','侧工位','背工位'];
 const c=styleMakeCanvas(W*labels.length,H*list.length+32),d=c.getContext('2d');
 d.fillStyle='#47514e';d.fillRect(0,0,c.width,c.height);d.textAlign='center';d.fillStyle='#fff';d.font='16px Microsoft YaHei';labels.forEach((s,i)=>d.fillText(s,W*(i+.5),22));
 const rows={};canvas.width=800;canvas.height=480;
 for(const [r,who] of list.entries()){
  const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});rows[who]=[];
  for(const [i,act] of ['walk','rear','tea','water','seat0','desk0','seat0','seat3','desk0','desk0'].entries()){
   if(i===3&&!['deepseek','dsh'].includes(id))continue;
   applyRoster([id,...Object.keys(CAST).filter(x=>x!==id)].slice(0,i===8?4:i>=6?2:1),true);
   const s=slots[0],a=s.position,plan=roomPlan(),node=i<2?'south':i<4?'water':act;
   const coding=act.startsWith('desk'),activity=i<2?'roam':i<4?act:coding?'work':'rest';
   Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:i<2?['west']:[],sit:i>=4?1:0,activity,direction:i===1?'away':'left',facing:-1,walkDistance:0,testingActivity:true});
   s.performance={action:activity,since:0};s.anchorMemory=null;
   hitAreas=[];const z=120/standardCharacterHeight(s,a.y);
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,800,480);
   const x=i>=4?sx(plan.seating[node][1]):a.x;
   g.setTransform(z,0,0,z,160-z*x,220-z*a.y);
   paintActor(s,0,coding?'coding':'idle',1.65,0);
   const src=g.getImageData(0,0,320,280).data;
   let l=320,t=280,b=0,h=0;
   for(let k=3;k<src.length;k+=4)if(src[k]>155){const x=(k>>2)%320,y=Math.floor(k/1280);l=Math.min(l,x);h=Math.max(h,x);t=Math.min(t,y);b=Math.max(b,y)}
   if(b<t)throw Error(who+act);
   const box=[l,t,h,b],widths=[];
   for(let y=t;y<=b;y++){let L=h,R=l;for(let x=l;x<=h;x++)if(src[4*(320*y+x)+3]>155){L=Math.min(x,L);R=Math.max(x,R)}widths.push(R-L+1)}
   // Hidden footwear shortens the visible rectangle. Use the same 120 px
   // reference height that set the canvas transform for every action.
   const span=(a,b)=>{let part=widths.slice(Math.round(a*120),Math.round(b*120)).sort((a,b)=>a-b);return part[Math.floor(part.length/2)]};
   rows[who][i]=[s.uniformHeadTrace?.art||act,h-l+1,b-t+1,span(.25,.41),span(.53,.69),span(.69,.81)];
   const left=i*W,top=r*H+32;
   d.fillStyle=(r+i)%2?'#736d69':'#686569';d.fillRect(left,top,W,H);
   d.drawImage(canvas,Math.round((h+l-W)/2),t-4,W,H,left,top,W,H);
   d.fillStyle='#fff';d.font='12px Consolas';d.fillText(i===0?who:rows[who][i].slice(3).join(' / '),left+W/2,top+155);
  }
 }
 return {rows,grid:c.toDataURL()}
});
const tag=process.argv[3]||'after';save('body-'+tag+'.png',data.grid);fs.writeFileSync('../evidence/body-'+tag+'.json',JSON.stringify(data.rows,null,2));console.log(data.rows.deepseek)
}finally{await b.close()}})()
