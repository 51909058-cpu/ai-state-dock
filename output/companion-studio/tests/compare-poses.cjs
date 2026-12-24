const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});try{
const p=await b.newPage({offline:true,viewport:{width:1360,height:900}});p.on('pageerror',e=>{console.error(e);process.exitCode=1});await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',null,{polling:100,timeout:15000});
const save=(f,s)=>fs.writeFileSync('../evidence/'+f,Buffer.from(s.split(',')[1],'base64'));

const artDir=require('path').resolve(require('path').dirname(process.argv[2]),'assets/apartments');
const aa=Object.fromEntries(['gpt','qwen','kimi','glm','minimax','doubao','grok','dsh'].map(w=>[w,'data:image/webp;base64,'+fs.readFileSync(artDir+'/'+w+'-desk-left.webp','base64')]));
let result=await p.evaluate(async aa=>{
 const ctx=styleMakeCanvas(4*330,4*320).getContext('2d');
 canvas.width=1600;canvas.height=960;
 const shots=[];
 for(const [j,id] of Object.keys(aa).entries()){
 const other=new Image();other.src=aa[id];await other.decode();measureSprite(other);
 const dragon=id==='gpt';
 applyRoster([id],true);
 const slot=slots[0],a=slot.position,seat=roomPlan().seating.desk0;
 Object.assign(a,{node:'desk0',goal:'desk0',activity:'work',lastState:'coding',testingActivity:true,sit:1,x:POINTS.desk0[0],y:POINTS.desk0[1]});
 const plate=apartmentPlate('morning');
 const H=standardCharacterHeight(slot,a.y),rear=residentPoseImage(id,'desk-rear'),dock=residentPoseImage(id,'dock-desk');
 const sets=dragon?[
   [dock,1260,559,.54,1,0,1],[dock,1247,556,.54,1,-.10,1],[dock,1239,552,.54,1,-.17,1],[dock,1256,549,.54,1,-.15,1],
   [rear,1260,563,.54,1,0,.92],[rear,1240,562,.54,1,-.04,.92],[rear,1245,562,.54,1,-.14,.92],[rear,1254,558,.54,1,-.09,.94],
   [rear,1254,550,.54,.9,0,1],[rear,1245,550,.54,.9,-.04,1],[rear,1247,546,.54,.92,-.14,1],[rear,1257,550,.54,.92,-.11,.98],
   [other,1256,558,.50,.88,0,1],[other,1243,555,.50,.88,-.07,1],[other,1247,551,.50,.86,-.12,1.02],[other,1243,555,.50,.86,-.08,1.06]
  ]:[
   [rear,1420,562,soloDeskContact.reading[id][1]/192,.75,0,1],
   [rear,1425,569,soloDeskContact.reading[id][1]/192,.87,.045,1],
   [other,1420,571,.5,.87,.02,1],
   [other,1420,566,.5,.87,.07,1.06]
  ];
 for(let k=0;k<sets.length;k++){
   const [im,x,y,anchor,vert,rotation,size]=sets[k],m=spriteMetrics.get(im);
   drawRoomPlate(plate);
   const ls=littleRoomLayers(plate,['coding'],0,0);ls.filter(([d])=>d<a.y).sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw());
   g.save();g.translate(sx(x),sy(y));g.rotate(rotation);if(dragon)g.scale(-1,1);
   residentStandardContext={id,slot,key:id,nominal:H,facing:'oblique'};
   fitSprite(im,im===dock?8:0,H*size,anchor,vert);
   residentStandardContext=null;g.restore();
   const X=Math.round(sx(seat[1])/.6-165),Y=Math.round(sy(seat[2])/.6-221);
   ctx.drawImage(canvas,X,Y,330,320,k%4*330,(dragon?Math.floor(k/4):(j-1)%4)*320,330,320);
 }
 if(j===0||j===4||j===7)shots.push(ctx.canvas.toDataURL('image/jpeg',.96));
 }
 return shots
},aa);
for(const [i,pic] of result.entries())save('contact/select-'+i+'.jpg',pic)
}finally{await b.close()}})()
