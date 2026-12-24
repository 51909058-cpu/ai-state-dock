const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const grid=await p.evaluate(()=>{
 const crops=[
  ['gpt',1150,420,230,180,5],['qwen',1330,400,280,220,4],
  ['claude',1080,400,190,180,4],['gemini',1160,480,280,230,3],
  ['duo',1240,450,340,150,3],['quad',1040,500,580,210,2]
 ];
 return crops.map(([id,x,y,w,h,z])=>{
 applyRoster(id==='duo'?['gpt','claude']:id==='quad'?['gpt','claude','gemini','deepseek']:[id],true);
 const plate=apartmentPlate('morning');
 const c=styleMakeCanvas(w*z,h*z),d=c.getContext('2d');d.setTransform(z,0,0,z,-x*z,-y*z);
 d.drawImage(plate,0,0,1619,971);
 d.font='bold '+(13/z)+'px Consolas';d.lineWidth=.7/z;
 for(let i=x;i<x+w;i+=10){
 d.fillStyle='#172129';d.fillRect(i-4,y,9,5);d.fillStyle='#f7ffff';d.fillText(i,i-3.5,y+4);
 d.strokeStyle=i%50?'#6ff8':'#3ff';d.beginPath();d.moveTo(i,y+5);d.lineTo(i,y+h);d.stroke()
 }
 for(let j=y+10;j<y+h;j+=10){
 d.fillStyle='#203031';d.fillRect(x,j-4,10,6);d.fillStyle='#fff';d.fillText(j,x+.5,j);
 d.strokeStyle=j%50?'#aff7':'#3ff';d.beginPath();d.moveTo(x+10,j);d.lineTo(x+w,j);d.stroke()
 }
 return [id,c.toDataURL(),plate.width,plate.height]
 })
});
for(const [id,url,w,h] of grid){save('contact/grid-'+id+'.png',url);console.log(id,w,h)}
}finally{await b.close()}})()
