const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright-core');
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});try{
const o=process.argv[3]||'before', p=await b.newPage({offline:true}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;Math.random=()=>.37;});
await p.goto(pathToFileURL(path.resolve(process.argv[2])).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true');
const result=await p.evaluate(()=>{
const pics={},traces={}; const out=document.createElement('canvas');out.width=900;out.height=920;const ctx=out.getContext('2d');
function tile(name,crop,col,row,label=name){const w=180,h=178; const [cx,cy,cw,ch]=crop;ctx.fillStyle='#211e2a';ctx.fillRect(col*w,row*184,w,184);ctx.drawImage(canvas,cx,cy,cw,ch,col*w,row*184,w,h-20);ctx.font='13px Segoe UI';ctx.fillStyle='#fff';ctx.fillText(label,col*w+5,row*184+h-4);pics[name]=[cx,cy,cw,ch];}
function paint(states,t){hitAreas.length=0;const plate=apartmentPlate('morning');g.setTransform(5/6,0,0,5/6,0,0);drawRoomPlate(plate);
const layers=littleRoomLayers(plate,states,t,t);
slots.forEach((s,i)=>{if(s.id) layers.push([s.position.y,()=>paintRoomActor(s,i,states[i],t,1/60)]);});
layers.sort((x,y)=>x[0]-y[0]);layers.forEach(l=>l[1]());}
function setup(ids){applyRoster(ids,true);loadOutfits({});}
function park(s,node,activity,sit){
 const [x,y]=POINTS[node],a=s.position;Object.assign(a,{node,x,y,sit,activity,path:[],goal:node,nextAt:1e6,facing:1,direction:'right',lastState:'idle',approachView:'right'});return a;
}
['gpt','claude','gemini','grok','doubao'].forEach((who,col)=>{
setup([who]);const s=slots[0],a=park(s,'desk0','work',0); const seat=roomPlan().seating.desk0;
const x=sx(seat[1])/1.2,y=sy(seat[2])/1.2,crop=[Math.min(620,Math.max(0,Math.round(x)-90)),Math.max(0,Math.round(y)-108),180,158];
for(let k=0;k<=90;k++){a.sit=k/90;if(k===51||k===90){paint(['coding'],2+k/60);tile(who+'-'+k,crop,col,k===51?0:1);}}
traces[who]=s.uniformHeadTrace;
});
[['qwen','tea'],['deepseek','water'],['dsh','water']].forEach(([who,act],row)=>{
setup([who]);const s=slots[0],a=park(s,'water',act,0);
const frames=row===0?[0,.5,1.25,1.68,2.57]:[0,.65,1.43,1.85,2.79];
frames.forEach((age,col)=>{
paint(['idle'],7+age);tile(who+age,[Math.round(Math.max(0,Math.min(620,a.x/1.2-83))),Math.round(a.y/1.2-125),180,158],col,row+2,who+' '+age+'s');
});
});
setup(['gpt','claude','grok','qwen']);
slots.forEach((s,i)=>park(s,'desk'+i,'work',1)); paint(['coding','coding','coding','coding'],2);
const quad=document.createElement('canvas');quad.width=460;quad.height=345;quad.getContext('2d').drawImage(canvas,540,175,250,187,0,0,460,345);
return {sheet:out.toDataURL(),quad:quad.toDataURL(),traces};
});
for(const key of ['sheet','quad'])fs.writeFileSync(path.join(__dirname,o+'-'+key+'.png'),Buffer.from(result[key].split(',')[1],'base64'));
console.log(JSON.stringify({errors,traces:result.traces}));if(errors.length)process.exitCode=1;
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
