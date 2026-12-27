// Offline rehearsal only. Live transport is excluded at build time.
function mountCareLab(){
 // Supersample the original scene for the close-up, without changing room units.
 canvas.width=1920;canvas.height=1152;
 const root=document.querySelector('#care'),people=root.querySelector('.people');
 const stage=root.querySelector('#theatre'),d=stage.getContext('2d');
 const poses=[...root.querySelectorAll('.poses button')],actions=[...root.querySelectorAll('.actions button')];
 const skins=[['gpt','GPT'],['claude','Claude'],['gemini','Gemini'],['gemini-starlight','Gemini','星轨睡衣'],
   ['deepseek','DeepSeek'],['deepseek-dsh','DeepSeek','DSH'],['deepseek-amber','DeepSeek','“claude”？'],['grok','Grok'],
   ['glm','GLM'],['qwen','千问'],['kimi','Kimi'],['doubao','豆包'],['minimax','MiniMax']];
 let person=4,pose=0,action=0,s,started=0,until=0,active=false;
 function select(list,index){Array.from(list).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))}
 function play(index){
   action=index;select(actions,index);
   livingPlus.labFree(s);
   const now=performance.now();
   if(!livingPlus.perform(s,affection.kinds[index],now))return;
   const c=livingPlus.current;
   started=now;until=c.end;active=true;
   root.querySelector('.saying').textContent='「 '+c.text+' 」';
   root.dataset.scene=person+'-'+pose+'-'+action;
 }
 function choose(){
   select(people.children,person);select(poses,pose);
   const [look,title,variant]=skins[person],[id,skin]=look.split('-');
   loadSlotOutfits({});loadOutfits(skin?{[id]:skin}:{});
   resetDirections();applyRoster(pose<2?[id]:[id,id==='claude'?'gpt':'claude'],true);
   s=slots[0];
   if(slots[1])slots[1].id='';
   setResidentState(s,'idle');
   const node=['south','seat0','seat0','seat3'][pose];
   Object.assign(s.position,{node,goal:node,x:POINTS[node][0],y:POINTS[node][1],path:[],sit:pose?1:0,activity:pose?'rest':'pause',testingActivity:true,lastState:'idle',nextAt:1e9});
   s.after=null;s.anchorMemory=null;s.patCount=0;
   root.querySelector('.title').textContent=title+(variant?' · '+variant:'');
   livingPlus.labFree(s);
   active=false;renderAt(performance.now());play(action);
 }
 for(const [i,[look,title,variant]] of skins.entries()){
   const [id,skin]=look.split('-');loadOutfits(skin?{[id]:skin}:{});
   const img=portraitMaster({id}).art;
   const b=document.createElement('button'),icon=document.createElement('canvas'),name=document.createElement('b');
   icon.width=82;icon.height=92;icon.getContext('2d').drawImage(img,68,31,264,296,0,0,82,92);
   name.textContent=title;
   if(variant){const v=document.createElement('small');v.textContent=variant;name.append(v)}
   b.append(icon,name);people.append(b);b.onclick=()=>{person=i;choose()};
 }
 function controls(){
   const c=livingPlus.current,q=c?.round;
   const labels=q?['石头','剪刀','布','取消']:['摸摸头','夸夸','猜拳','取消'];
   const notes=q?['K1','K2','K3','K4']:['K1 · 轻轻顺毛','K2 · 好评','K3 · 8 秒出拳','K4'];
   actions.forEach((b,i)=>{
     b.hidden=i===3&&!q;b.disabled=!!q&&i<3&&q.phase!=='pick';
     if(b.firstChild.data!==labels[i])b.firstChild.data=labels[i];
     if(b.lastChild.textContent!==notes[i])b.lastChild.textContent=notes[i];
   });
   if(q){select(actions,q.player??-1);until=c.end}
   const saying=root.querySelector('.saying');
   const line=c?'「 '+c.text+' 」':'按 K3 或点猜拳，和我玩一局吧。';
   if(saying.textContent!==line)saying.textContent=line;
 }
 function press(i){
   if(!livingPlus.playKey(i)&&i<3)play(i);
   controls();
 }
 actions.forEach((b,i)=>b.onclick=()=>press(i));
 window.addEventListener('keydown',e=>{
   if(!e.repeat&&/^[1-4]$/.test(e.key)&&!e.ctrlKey&&!e.altKey&&!e.metaKey)press(+e.key-1);
 });
 poses.forEach((b,i)=>b.onclick=()=>{pose=i;choose()});
 window.carePreview=now=>{
   if(!s)return;
   controls();
   const h=standardCharacterHeight(s,s.position.y),z=canvas.width/WIDTH;
   const H=h*1.73,W=H*stage.width/stage.height;
   const left=Math.max(0,Math.min(WIDTH-W,s.drawnX-W*.5));
   const top=Math.max(0,Math.min(HEIGHT-H,s.drawnTop-h*.50));
   d.drawImage(canvas,left*z,top*z,W*z,H*z,0,0,stage.width,stage.height);
   root.querySelector('#fill').style.transform='scaleX('+Math.min(1,Math.max(0,(now-started)/(until-started||1)))+')';
   if(active&&now>=until)active=false;
 };
 skyControl.value='morning';choose();
}