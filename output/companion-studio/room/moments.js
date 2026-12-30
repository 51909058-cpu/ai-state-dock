// Scene time is measured in wall seconds. No synthetic status is sent to the host.
const livingEnabled=new URLSearchParams(location.search).get('eggs')!=='0';
const deskThoughts={
 gpt:'理清思路',claude:'再校一遍',deepseek:'深度思考',gemini:'灵感闪回',
 glm:'整理线索',qwen:'盘算中',kimi:'串联前文',grok:'反向推演',
 doubao:'小声复述',minimax:'脑内分镜',dsh:livingEnabled?LIVING_DATA.outfitAndStatusFixes.dshDeskTitle:'深度思考'
};
const deskPersona=s=>outfitKey(s)==='dsh'?'dsh':s.id;
let nextAside=0;
function stepMoments(now,states){
 if(!livingEnabled)return;
 const candidates=[];
 for(const [i,s] of slots.entries()){
   const a=s.position,state=states[i],id=s.id&&deskPersona(s);
   if(focusMode.quiet||residentLife.quiet()||residentLife.speaking||!s.id||a.quota||!deskThoughts[id]){s.moment=null;s.rhythm=null;continue}
   const coding=(state==='coding'||state==='busy')&&a.activity==='work'&&a.node==='desk'+i&&!a.path.length&&a.sit>=.995;
   const leisure=['idle','rest'].includes(state)&&!a.social&&!a.pendingGoal&&!a.courtesy&&s.directive?.mode!=='pick';
   const key=coding?'work':!leisure?'':a.path.length?(a.activity==='roam'?'walk':''):
     (['rest','watch'].includes(a.activity)&&a.sit<.98?'':riceVisit(s)||['signature','pet'].includes(a.activity)?'routine':
       ['tea','water'].includes(a.activity)?'tea':['watch','rest'].includes(a.activity)?a.activity:'');
   let rhythm=s.rhythm;
   if(!rhythm||rhythm.key!==key||rhythm.id!==id||now<rhythm.start){
     s.moment=null;
     rhythm=s.rhythm={key,id,start:now,due:now+(coding?60000:key==='tea'?480:key==='walk'?1350:1550),count:0};
   }
   if(!key)continue;
   if(s.moment&&(now>=s.moment.end||s.reaction||picking===s||responseFor(s,state,now)))s.moment=null;
   if(now<rhythm.due||s.moment||s.reaction)continue;
   if(!coding&&living.reserved(s))continue;
   if(!coding&&now<(s.nextMurmur||0)&&!previewTrial&&!s.directive)continue;
   if(coding||now>=nextAside||previewTrial||s.directive)candidates.push({s,rhythm,coding,i});
 }
 if(!candidates.length||picking||slots.some(s=>s.id&&(s.moment||s.reaction||responseFor(s,tapState(s),now))))return;
 candidates.sort((a,b)=>Number(b.coding)-Number(a.coding)||a.rhythm.due-b.rhythm.due);
 const {s,rhythm:r,coding,i}=candidates[0];
 const code=coding?(r.count%3===1?'drift':'focus'):r.key;
 const duration=coding?6500:code==='walk'?3200:4450;
 s.moment={id:r.id,code,start:now,end:now+duration,title:coding?deskThoughts[r.id]:''};
 r.count++;r.due=coding?now+47000+(i*7+r.count*11)%23*1000:Infinity;
 if(!coding){s.nextMurmur=now+29000+i*1900;nextAside=now+13000}
}
// Tiny animated vignettes live inside the thought bubble, never on the body.
function thoughtGlyph(ctx,id,t,ink,code){
 const d=ctx,sw=Math.sin(t*3),phase=t%2/2;
 d.save();d.strokeStyle=ink;d.fillStyle=ink;d.lineWidth=1.55;d.lineCap='round';d.lineJoin='round';
 const path=(...pts)=>{d.beginPath();for(let i=0;i<pts.length;i+=2)d.lineTo(pts[i],pts[i+1]);d.stroke()};
 const dot=(x,y,r)=>{d.beginPath();d.arc(x,y,r,0,Math.PI*2);d.fill()};
 const arc=(x,y,r,a,b)=>{d.beginPath();d.arc(x,y,r,a,b);d.stroke()};
 if(id==='dsh'&&livingEnabled){
   d.strokeRect(-11,-8,22,16);path(-8,-5,-5,-2,-8,1);path(-3,1,2,1);
   for(let i=0;i<3;i++){d.save();d.globalAlpha*=i===Math.floor(phase*3)?1:.27;dot(i*6-6,5,1.6);d.restore()}
 }else if(id==='deepseek'||id==='dsh'){
   if(code==='drift'||code==='routine'){
     arc(0,1,8,0,Math.PI);path(-8,1,8,1);arc(0,1,6,Math.PI,Math.PI*2);
     for(const i of [-1,0,1])path(i*4,-7,i*4+sw,-9);
   }else{
     d.translate(0,sw*1.3);path(-9,-4,-3,-3,0,0,4,-3,9,-4,6,1,1,3,0,7,-1,3,-6,1,-9,-4);
     for(let i=0;i<2;i++){let q=(phase+i/2)%1;arc(4*Math.sin(q*5),-3-7*q,1.6-q,0,7)}
   }
 }else if(id==='gpt'){
   d.rotate(-.2+sw*.15);path(-9,-5,10,-8,3,8,-1,2,-5,5,-4,0,-9,-5);path(-4,0,10,-8,-1,2);
 }else if(id==='claude'){
   d.strokeRect(-8,-9,15,18);
   for(let j=0;j<3;j++){const y=j*5-5;path(-1,y,4,y);if(j<=phase*3)path(-6,y,-5,y+1,-3,y-1)}
 }else if(id==='gemini'){
   d.rotate(sw*.24);dot(0,4,4);
   for(let i=0;i<4;i++){dot((i-1.5)*4.6,Math.abs(i-1.5)*3-7,1.7)}
 }else if(id==='glm'){
   for(let j=0;j<3;j++){let x=-7+(2-j)*2+(j===Math.floor(phase*3)?sw*2:0);d.strokeRect(x,j*6-8,12,4);dot(x+2,j*6-6,.6)}
 }else if(id==='qwen'){
   d.translate(0,7);d.rotate(sw*.25);arc(0,0,15,3.98,5.44);
   for(let j=0;j<6;j++){let u=3.98+j*.292;path(0,0,15*Math.cos(u),15*Math.sin(u))}
 }else if(id==='kimi'){
   d.translate(0,sw*2);path(-5,5,-5,-6,7,-9,7,2);dot(-7,5,3);dot(5,2,3);
 }else if(id==='grok'){
   const y=sw*5;path(-11,y,-3,0,-2,-4,0,-1,2,-4,3,0,11,y,8,5,5,3,0,8,-5,3,-8,5,-11,y);
 }else if(id==='doubao'){
   for(let j=-2;j<=2;j++){const h=2+Math.abs(Math.sin(t*4+j))*6;path(4*j,-h,4*j,h)}
 }else{
   d.strokeRect(-8,-3,16,11);path(-5,2,5,2);d.translate(-8,-4);d.rotate(-.34*(1+sw));d.strokeRect(0,-3,16,3);
   for(let j=2;j<=14;j+=5)path(j,-3,j+2,0);
 }
 d.restore();
}
