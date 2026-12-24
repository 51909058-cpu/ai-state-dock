const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const artDir=require('path').resolve(require('path').dirname(process.argv[2]),'assets/apartments');
const aa=Object.fromEntries(['gpt','qwen','kimi','glm','minimax','doubao','grok','dsh'].map(w=>[w,'data:image/webp;base64,'+fs.readFileSync(artDir+'/'+w+'-desk-left.webp','base64')]));
let result=await p.evaluate(async aa=>{
 const c=styleMakeCanvas(480*4,480*2),d=c.getContext('2d');d.fillStyle='#6e655a';d.fillRect(0,0,c.width,c.height);
 const rows=[];
 for(const [j,id] of Object.keys(aa).entries()){
 const other=new Image();other.src=aa[id];await other.decode();measureSprite(other);
 const dragon=id==='gpt';
 const walk=dragon?dragonSheets.get('walk-side'):residentPoseImage(id,'walk');
 const rear=dragon?dragonSheets.get('walk-away'):residentPoseImage(id,'rear');
 const F=(im,n=0)=>{let m=spriteMetrics.get(im),i=m.frames[n];return [m.restHeight,i.left,i.top,i.right,i.bottom,Math.round(i.headCenter),i.headWidth]};
 rows.push([id,F(other),F(walk,Math.round(spriteMetrics.get(walk).frames.length*.25)),F(rear)]);
 d.save();d.translate(j%4*480,Math.floor(j/4)*480);d.scale(2,2);d.drawImage(other,0,0);
 for(let x=20;x<240;x+=20){
   d.strokeStyle='#fff7';d.lineWidth=.33;d.beginPath();d.moveTo(x,0);d.lineTo(x,240);d.moveTo(0,x);d.lineTo(240,x);d.stroke();
   d.fillStyle='#fff';d.font='7px Consolas';d.fillText(x,x-3,10);d.fillText(x,1,x+1);
 }
 d.restore();
 }
 return {grid:c.toDataURL(),rows}
},aa);
console.log(JSON.stringify(result.rows));
save('contact/source-guide.png',result.grid)
}finally{await b.close()}})()
