const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));


const data=await p.evaluate(()=>{
 const W=207,H=132,DX=440,DY=174;
 const sheet=styleMakeCanvas(3*DX+16,7*DY+80);
 const ctx=sheet.getContext('2d');
 ctx.fillStyle='#19272a';ctx.fillRect(0,0,sheet.width,sheet.height);
 ctx.fillStyle='#f8e6b8';ctx.font='bold 23px Microsoft YaHei';ctx.fillText('栖光工作室   /   背坐与收脚对照',18,34);
 ctx.fillStyle='#cee2df';ctx.font='16px Microsoft YaHei';ctx.fillText('每组左侧为完整原画，右侧为坐稳时的效果。末行是两间侧坐单人间与双人间的靠背椅。',20,61);
 const rows=[],original=rearSeatCel;
 canvas.width=1600;canvas.height=960;
 for(const [r,id] of [...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight','glm','qwen','kimi','grok','gpt','doubao','minimax','gpt'].entries()){
   const n=r===20?2:r>=13&&r!==17?1:4,i=r===17?3:n===4?2:0;const [key,skin]=id.split('-');loadOutfits(skin?{[key]:skin}:{});
   const ids=[key,...Object.keys(CAST).filter(k=>k!==key)].slice(0,n);
   [ids[0],ids[i]]=[ids[i],ids[0]];applyRoster(ids,true);
   for(const [j,s]of slots.entries())if(i!==j)s.id='';
   const s=slots[i],a=s.position,plan=roomPlan();
   const node=r>=30?'meetLeftSeat':'desk'+i,site=plan.anchors.seats[node];
   Object.assign(a,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],sit:1,activity:'work',direction:'left',approachView:'left',facing:-1,walkDistance:0,testingActivity:true});
   s.performance=null;s.anchorMemory=null;hitAreas=[];const h=standardCharacterHeight(s,a.y);
   const plate=apartmentPlate('morning');drawRoomPlate(plate);
   const X=(r%3)*DX+18,Y=Math.floor(r/3)*DY+77;
   const seatedBack=site.view==='back';
   const names={gpt:'GPT',claude:'Claude',deepseek:'DeepSeek',gemini:'Gemini',glm:'GLM',kimi:'Kimi',grok:'Grok',doubao:'豆包',qwen:'千问',minimax:'MiniMax'};
   const detail=skin?{dsh:' · DSH',amber:' · “claude”？',starlight:' · 星轨'}[skin]:'';
   ctx.fillStyle='#fff1d2';ctx.font='bold 16px Microsoft YaHei';ctx.fillText(names[key]+detail,X,Y+17);
   ctx.fillStyle='#acc9c6';ctx.font='14px Microsoft YaHei';ctx.fillText(n===4?'四人间后排 '+(i-1):n===2?'双人间 · 靠背椅':seatedBack?'单人间 · 背坐':'单人间 · 侧坐',X+W+5,Y+17);
   const x=Math.round(sx(site.support[0])*1600/WIDTH),y=Math.round(sy(site.support[1])*960/HEIGHT);
   const pics=[];let calls=0;
   for(let z=0;z<2;z++){
    rearSeatCel=(art,...args)=>{calls++;return z?original(art,...args):art};
    drawRoomPlate(plate);hitAreas=[];s.anchorMemory=null;
    const t=.7,layers=littleRoomLayers(plate,slots.map(()=>'coding'),t,t);
    layers.push([a.y,()=>paintRoomActor(s,i,'coding',t,0)]);
    layers.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
    ctx.drawImage(canvas,x-126,y-90,252,161,X+z*(W+5),Y+26,W,H);
    pics.push(ctx.getImageData(X+z*(W+5),Y+26,W,H).data);
   }
   let delta=0;for(let j=0;j<pics[0].length;j+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(pics[0][j+k]-pics[1][j+k])))>3)delta++;
   if((calls>0)!==seatedBack||(!seatedBack&&delta>0))throw new Error([id,n,calls,delta].join());
   rows.push({n,i,id,seatedBack,calls,delta});
 }
 rearSeatCel=original;
 return {rows,img:sheet.toDataURL('image/jpeg',.97)}
});
save('stool-compare.jpg',data.img);fs.writeFileSync('../evidence/stool-compare.json',JSON.stringify(data.rows,null,2));console.table(data.rows);
}finally{await b.close()}})()
