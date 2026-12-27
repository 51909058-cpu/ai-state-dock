function mountPanelPreview(){
 const el=id=>document.getElementById(id);
 let shown,sleep=false,muted=false,level=4,audio,hold=null;
 el('glass').append(displayFrame);
 function reset(){
   const n=Number(el('cast').value);
   selectedResident='';shown=null;
   applyRoster(n===1?['deepseek']:['gpt','deepseek','claude','gemini'].slice(0,n),true);
   for(const s of slots)if(s.id){
     setResidentState(s,'idle');
     // Give the preview a stationary first shot before normal roaming.
     Object.assign(s.position,{lastState:'idle',activity:'pause',nextAt:activityClock+18,path:[]});
   }
 }
 function ding(){
   if(muted||!window.AudioContext)return;
   audio??=new AudioContext();audio.resume();
   const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
   osc.frequency.value=988;gain.gain.setValueAtTime(.012*level,t);
   gain.gain.exponentialRampToValueAtTime(.0001,t+.38);
   osc.connect(gain).connect(audio.destination);osc.start();osc.stop(t+.4);
 }
 function power(off){sleep=off;displayFrame.style.opacity=off?'0':'1'}
 function run(action){
   if(action==='wake'){power(false);ding();return}
   if(sleep){power(false);return}
   if(action==='mute'&&shown?.round){panelInput.receive({action:'cancel'},shown);return}
   if(action==='mute'){muted=!muted;ding();return}
   if(action==='up'||action==='down'){
     if(action==='up'){if(!muted)level=Math.min(7,level+1);muted=false}
     else if(!muted){if(level>1)level--;else muted=true}
     ding();return;
   }
   if(action==='knock')ding();
   panelInput.receive({action},shown);
 }
 function begin(action){
   if(sleep||action!=='mute'||shown?.round){run(action);return}
   if(hold)return;
   hold={used:false,timer:setTimeout(()=>{hold.used=true;power(true)},2000)};
 }
 function end(cancel=false){
   if(!hold)return;
   clearTimeout(hold.timer);if(!hold.used&&!cancel)run('mute');hold=null;
 }
 for(const b of document.querySelectorAll('#p4 [data-command]')){
   b.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);begin(b.dataset.command)};
   b.onpointerup=()=>{if(b.dataset.command==='mute')end()};
   b.onpointercancel=()=>end(true);
   b.onclick=e=>{if(!e.detail)run(b.dataset.command)};
 }
 const keys={ArrowLeft:'prev',ArrowRight:'next',ArrowUp:'up',ArrowDown:'down',' ':'knock',1:'pat',2:'praise',3:'rps',4:'mute'};
 window.addEventListener('keydown',e=>{
   if(e.target.tagName==='SELECT'||!Object.hasOwn(keys,e.key))return;
   e.preventDefault();if(!e.repeat||['up','down'].includes(keys[e.key]))begin(keys[e.key]);
 },true);
 window.addEventListener('keyup',e=>{if(e.key==='4')end()});
 window.addEventListener('blur',()=>end(true));
 displayFrame.onpointerup=e=>{
   if(sleep){power(false);return}
   const rect=displayFrame.getBoundingClientRect();
   panelInput.receive({x:(e.clientX-rect.left)*800/rect.width,y:(e.clientY-rect.top)*480/rect.height},shown);
 };
 el('cast').onchange=()=>{reset();el('cast').blur()};
 reset();
 window.previewPanel=states=>{
   shown=panelInput.snapshot(mirrorFrame(states));
   const labels=shown.round?['石头','剪刀','布','取消']:['摸摸头','夸夸','猜拳','静音 / 打烊'];
   document.querySelectorAll('#p4 .keys button').forEach((b,i)=>{
     if(b.lastChild.data!==labels[i])b.lastChild.data=labels[i];
   });
   const s=slots.find(v=>v.id&&rosterKey(v)===selectedResident)||slots[0];
   el('focus-name').textContent=sleep?'已打烊　·　点画面亮屏':'当前焦点　'+nameOf(s);
   el('volume').textContent=muted?'静音':'音量　'+'●'.repeat(level)+'○'.repeat(7-level);
 };
}
