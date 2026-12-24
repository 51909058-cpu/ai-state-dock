const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));


const data=await p.evaluate(()=>{
 const ids=[...Object.keys(CAST),'deepseek-dsh','deepseek-amber','gemini-starlight','glm','qwen','kimi','grok'];
 const c=styleMakeCanvas(3*480,6*192),d=c.getContext('2d'),rows=[];
 d.fillStyle='#475851';d.fillRect(0,0,c.width,c.height);d.imageSmoothingEnabled=false;
 for(const [i,id]of ids.entries()){
  const [key,skin]=id.split('-');loadOutfits(skin?{[key]:skin}:{});
  const art=key==='gpt'?dragonSheets.get('walk-away'):i>=13||['doubao','minimax'].includes(key)?residentPoseImage(key,'rear'):residentPoseImage(key,'desk-straight')||residentPoseImage(key,'seated-back');
  const m=spriteMetrics.get(art),f=m.frames[0],w=m.cell,h=art.height;
  rows.push({id,tag:residentStandardTags.get(art),w,h,n:m.frames.length,rect:[f.left,f.right,f.top,f.bottom]});
  d.save();d.translate(i%3*480,Math.floor(i/3)*192);d.drawImage(art,32,h-56,160,56,0,16,480,168);
  d.fillStyle='#fff'; d.font='13px monospace';d.fillText(id+' '+w+' '+h+' '+m.frames.length,3,13);
  for(let n=0;n<192;n+=5){
    d.fillStyle='#ffea8966';d.fillRect((n-32)*3,16,1,168);if(n>0&&n<=56)d.fillRect(0,184-n*3,480,1);
    d.fillStyle='#ffea89';if(n>0&&n<=56)d.fillText(h-n,0,184-n*3);if(n%10===0)d.fillText(n,(n-32)*3,190)
  }
  d.restore();
 }
 return {img:c.toDataURL(),rows}
});
save('hem-close.png',data.img);console.log(JSON.stringify(data.rows));
}finally{await b.close()}})()
