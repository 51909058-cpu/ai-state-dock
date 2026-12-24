const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));


const data=await p.evaluate(()=>{
 const ids=[...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight'];
 const c=styleMakeCanvas(3*384,13*144),d=c.getContext('2d'),rows=[];
 d.fillStyle='#475851';d.fillRect(0,0,c.width,c.height);d.imageSmoothingEnabled=false;
 for(const [j,id]of ids.entries())for(let z=0;z<3;z++){const i=j*3+z;
  const [key,skin]=id.split('-');loadOutfits(skin?{[key]:skin}:{});
  const art=key==='gpt'&&z===0?dragonSheets.get('walk-away'):residentPoseImage(key,['rear','seated-back','desk-straight'][z]);
  if(!art)continue;
  const m=spriteMetrics.get(art),f=m.frames[0],w=m.cell,h=art.height;
  rows.push({id,tag:residentStandardTags.get(art),w,h,n:m.frames.length,rect:[f.left,f.right,f.top,f.bottom]});
  d.save();d.translate(z*384,j*144);d.drawImage(art,32,h-64,160,64,0,16,320,128);
  d.fillStyle='#fff'; d.font='13px monospace';d.fillText(residentStandardTags.get(art)+' '+w+' '+m.frames.length,3,13);
  for(let n=0;n<192;n+=10){
    d.fillStyle='#ffea8966';d.fillRect((n-32)*2,16,1,128);if(n>0&&n<65)d.fillRect(0,144-n*2,320,1);
    d.fillStyle='#ffea89';if(n>0&&n<65)d.fillText(h-n,320,144-n*2);if(n%20===0)d.fillText(n,(n-32)*2,142)
  }
  d.restore();
 }
 return {img:c.toDataURL(),rows}
});
save('rear-sources.png',data.img);console.log(JSON.stringify(data.rows));
}finally{await b.close()}})()
