const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const data=await p.evaluate(()=>{
 const c=styleMakeCanvas(1200,720),d=c.getContext('2d');d.fillStyle='#695e54';d.fillRect(0,0,c.width,c.height);
 const rows=[];
 for(const [i,skin] of ['','dsh','amber'].entries()){
  loadOutfits({deepseek:skin});
  for(const [j,[key,n]] of [['desk-rear',0],['desk-rear',3],['dock-desk',8],['dock-desk',0],['seated-oblique',0]].entries()){
   const art=residentPoseImage('deepseek',key);if(!art)continue;
   const m=spriteMetrics.get(art),f=m.frames[n]||m.frames[0],w=f.right-f.left,h=f.bottom-f.top,x=240*j,y=240*i;
   rows.push([skin,key,n,f.left,f.top,f.right,f.bottom,Math.round(f.headCenter),m.restHeight,m.cell]);
   d.drawImage(art,f.start,0,m.cell,art.height,x,y,240,240);
   for(let p=0;p<240;p+=20){d.fillStyle='#ffffff72';d.fillRect(x+p,y,1,240);d.fillRect(x,y+p,240,1)}
  }
 }
 return {pic:c.toDataURL(),rows}
});save('layout/bay-poses.png',data.pic);console.log(data.rows.map(r=>r.join(' ')).join('\n'));
}finally{await b.close()}})()
