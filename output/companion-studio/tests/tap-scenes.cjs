const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));
const out=await p.evaluate(()=>{
const images={},f=styleMakeCanvas(960,780),pen=f.getContext('2d');skyControl.value='morning';
let now=performance.now();
const frame=(n=1)=>{for(let i=0;i<n;i++)renderAt(now+=60)};
function tap(s){const key=rosterKey(s),box=hitAreas.find(a=>a.key===key);
 touchRoom(box.x+box.width/2,box.y+box.height*.35);
 if(tapSession)tapSession.at=now;
 if(s.reaction)s.reaction.start=now;if(reply)reply.until=now+2500;
}
for(const [idx,who]of [...Object.keys(CAST),'deepseek-amber','deepseek-dsh','gemini-starlight'].entries()){
 const [id,skin]=who.split('-');loadOutfits(skin?{[id]:skin}:{});applyRoster([id],true);
 let s=slots[0],a=s.position;setResidentState(s,'coding');
 Object.assign(a,{node:'desk0',goal:'desk0',x:POINTS.desk0[0],y:POINTS.desk0[1],sit:1,activity:'work',path:[],lastState:'coding'});
 frame(3);
 if(!idx)images.work=canvas.toDataURL();
 tap(s);frame(9);if(idx<3)images[who+'-focused']=canvas.toDataURL();
 tap(s);tap(s);frame(14);
 const x=Math.max(0,Math.min(608,s.drawnX*5/6-96)),y=Math.max(0,s.drawnTop*5/6-34);
 pen.drawImage(canvas,x,y,192,178,idx%5*192,Math.floor(idx/5)*190,192,178);
 if(idx<3)images[who+'-working']=canvas.toDataURL();
 s.reaction=null;setResidentState(s,'idle');Object.assign(a,{activity:'pcgame',lastState:'idle',nextAt:1e6});
 tapSession=null;frame();tap(s);tap(s);frame();if(idx===0)images.decline=canvas.toDataURL();
 tap(s);frame(9);if(idx<3)images[who+'-angry']=canvas.toDataURL();
 if(idx<5)pen.drawImage(canvas,x,y,192,178,idx*192,570,192,178);
}
images.sheet=f.toDataURL();return images
});for(const [key,v]of Object.entries(out))save('atelier/tap-'+key+'.png',v)
}finally{await b.close()}})()
