const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

await p.goto(pathToFileURL(require('path').resolve('../evidence/gallery.html')).href);
const files=['body-after.png',...['glm-coding','qwen-rest','kimi-tea','grok-coding','doubao-rest','minimax-signature','gpt-tea','deepseek-coding','claude-coding','gemini-signature','duo-mail','quad-voyage'].map(n=>'acts/'+n+'.jpg')];
const data=Object.fromEntries(files.map(f=>[f,'data:image/'+(f.endsWith('.png')?'png':'jpeg')+';base64,'+fs.readFileSync('../evidence/'+f).toString('base64')]));
const shots=await p.evaluate(async data=>{
 const read=async src=>{const i=new Image();i.src=data[src];await i.decode();return i};
 const surface=(w,h)=>{
   const c=document.createElement('canvas');c.width=w;c.height=h;
   const d=c.getContext('2d');d.fillStyle='#152523';d.fillRect(0,0,w,h);
   d.imageSmoothingQuality='high';return d
 };
 const label=(d,x,y,text,size=24,color='#fff4df')=>{
   d.fillStyle=color;d.font='600 '+size+'px Microsoft YaHei UI';d.fillText(text,x,y);
 };
 const d=surface(1496,1570);
 label(d,32,57,'栖光工作室　/　六间新居',34);
 const names=[['glm','GLM','狐铃点心局','coding'],['qwen','千问','烟雨问茶行','rest'],['kimi','Kimi','月弧观星台','tea'],['grok','Grok','夜蔷薇古堡','coding'],['doubao','豆包','草莓早安电台','rest'],['minimax','MiniMax','海螺摄影棚','signature']];
 for(const [i,[id,name,title,act]] of names.entries()){
   const x=28+i%2*732,y=86+Math.floor(i/2)*494;
   d.drawImage(await read('acts/'+id+'-'+act+'.jpg'),x,y,708,425);
   label(d,x,y+461,name+'  ·  '+title,23,'#d5e7cf');
 }
 const atelier=surface(1496,1570);
 label(atelier,32,57,'栖光工作室　/　从独处到合住',34);
 for(const [i,[id,title]] of [['gpt-tea','GPT  ·  白龙云上茶庭'],['deepseek-coding','DeepSeek  ·  鲸歌深海舱'],['claude-coding','Claude  ·  枫窗装帧阁'],['gemini-signature','Gemini  ·  棱镜猫画室'],['duo-mail','双人间  ·  树梢邮局'],['quad-voyage','四人间  ·  云港飞艇公会']].entries()){
   const x=28+i%2*732,y=86+Math.floor(i/2)*494;
   atelier.drawImage(await read('acts/'+id+'.jpg'),x,y,708,425);
   label(atelier,x,y+461,title,23,'#d5e7cf');
 }
 const b=surface(1132,672),img=await read('body-after.png');
 label(b,36,55,'DeepSeek　/　同一套正面画稿',31);
 const positions=[0,2,3,4,5];
 for(const [j,title] of ['走路','喝茶','吃白饭','正坐','工位'].entries())label(b,240+j*179,111,title,22,'#bfe9d7');
 for(const [i,row] of [0,2,1].entries()){
   label(b,36,227+i*172,['默认装扮','DSH','“claude”？'][i],24);
   for(const [j,col] of positions.entries())b.drawImage(img,col*146,32+row*160,146,142,188+j*179,136+i*172,171,166);
 }
 return [d.canvas.toDataURL('image/jpeg',.96),b.canvas.toDataURL(),atelier.canvas.toDataURL('image/jpeg',.96)]
},data);
save('atelier.jpg',shots[2]);save('homes.jpg',shots[0]);save('deepseek.png',shots[1]);
}finally{await b.close()}})()
