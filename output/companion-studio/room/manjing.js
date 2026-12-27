// The scene stays on its original canvas, in its own 960×576 coordinate system.
// Only the desktop shell consumes landscape art. P4 captures the room canvas directly.
const manJing=(()=>{
const root=document.createElement('div');
root.id='demoUI';

const cinema=document.querySelector('#cinema');
const roster=()=>slots.filter(s=>s.id);
const selection=()=>roster().find(s=>rosterKey(s)===selectedResident)||roster()[0];
const sceneId=()=>apartment==='solo'?(roster()[0]?.id||'gpt'):apartment;
const castKey=()=>JSON.stringify([apartment,roster().map(s=>[rosterKey(s),s.id,outfitKey(s),nameOf(s)])]);
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const visibleSky=()=>skyControl.value==='auto'?skyAtHour(new Date().getHours()):skyControl.value;
let active=false,n=1,focus='gpt',hide=false,weather=0,signature='',lastID='',lastGame=null,lastTick=0;

const svgs={
 pulse:'<path d="M2 12h5l3-8 4 16 3-8h5"/>', monitor:'<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 21h8M12 18v3"/>',
 room:'<path d="m2 11 10-9 10 9M5 9v12h14V9M10 21v-7h4v7"/>',
 solo:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
 duo:'<circle cx="9" cy="8" r="4"/><path d="M2 20a7 6 0 0 1 14 0M16 5a3.5 3.5 0 0 1 0 7M17 15q5 0 5 5"/>',
 quad:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
 pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
 down:'<path d="m6 9 6 6 6-6"/>',close:'<path d="M5 5l14 14M5 19 19 5"/>',
 expand:'<path d="M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5"/>',
 sun:'<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6m12.8 12.8L20 20M4 20l1.6-1.6M18.4 5.6 20 4"/>',
 moon:'<path d="M20.5 14.2A9 9 0 0 1 9.8 3.5 9 9 0 1 0 20.5 14.2Z"/><path d="m17 2 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill="currentColor"/>',
 rain:'<path d="M6 15a4 4 0 1 1 .5-8 6 6 0 0 1 11.5 1 3.5 3.5 0 0 1 0 7H6Zm2 3-1 2m6-2-1 3m5-3-1 2"/>',
 sunset:'<path d="M2 17h20M6 21h12M5 14a7 7 0 0 1 14 0M12 2v2M3 6l2 2m16-2-2 2"/>',
 gear:'<path d="M9 3l1-1h4l1 3 2 1 3-.4 2 4-2 2v2l2 2-2 4-3-1-2 1-1 2h-4l-1-2-2-1-3 1-2-4 2-2v-2L2 10l2-4 3 .4L9 5Z"/><circle cx="12" cy="12" r="3.4"/>',
 palette:'<path d="M21.8 11c0 5-5 4-7 4-2 0-2 2-1 3 1 2 0 4-3 4a10 10 0 1 1 11-11Z"/><g fill="currentColor" stroke="none"><circle cx="6.6" cy="12" r="1.4"/><circle cx="9" cy="7.5" r="1.4"/><circle cx="14" cy="6.5" r="1.4"/><circle cx="17.8" cy="10.3" r="1.4"/></g>',
 pat:'<path d="M5.1 15 3 11c-.8-2 1-3 2.5-1.6L8 12 6 5c-.6-2 2-3 2.8-1l2.1 6L10 3c-.2-2 2.6-2.4 3-.3l1.1 6.8.4-5c.2-2.3 3-2.1 3 .3l-.2 6 1.1-3.2c.7-1.9 3.1-1 2.8.9L20 15c-1.9 9.8-11 8.4-14.9 0Z"/><path d="M8 12q3 1 3 4M1 17l2 2"/>',
 praise:'<path d="M12 21S2 14 2 8.5a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3C22 14 12 21 12 21Z"/><path class="hi" d="M6 9q0-2 2-2"/>',
 rps:'<path d="M7 12 4 4c-.8-2.2 2.4-3.1 3.5-1l4.1 7 3.2-7c1-2.4 4.6-1.4 3.7 1.4L16 11c3.2-1.7 5.6 1.8 4 6-2.4 7.4-14 6.4-15.5-1.5C4 13.6 5 12 7 12Z"/><path d="M7 12l5 1.6c2 .8 1.1 3.1-.4 3.1L9 16.4M16 11q-4 2 0 4"/>',
 rock:'<path d="M3 14V9q0-4 4-3 2-3 5-1 3-2 5 1 4-1 4 4v4c-.5 10-17 10-18 0ZM7 6v4m5-5v5m5-4v4M3 12h8q4 2-3 4"/>',
 cup:'<path d="M3 9h14v5a7 6 0 0 1-14 0ZM17 10h2a3 3 0 0 1 0 6h-2M7 5V3m5 2V3"/>',
 code:'<path d="M7 7 2 12l5 5m10 0 5-5-5-5M14 4l-4 16"/>',
 back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 cube:'<path d="M2 7 12 2l10 5v10l-10 5-10-5ZM2 7l10 5 10-5M12 12v10M7 4.5l10 5"/>',
 next:'<path d="m9 5 7 7-7 7"/>',
 prev:'<path d="m15 5-7 7 7 7"/>',
 more:'<path stroke-width="4" d="M5 12h.1m7 0h.1m7 0h.1"/>'
};
const icon=(key,size=21)=>'<svg aria-hidden="true" class="icon '+key+'" viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+svgs[key]+'</svg>';
const star='<svg viewBox="0 0 28 28" fill="currentColor" class="nova"><path d="M14 0C12 11 11 12 0 14c11 2 12 3 14 14 2-11 3-12 14-14C17 12 16 11 14 0Z"/></svg>';
const compass='<svg width="68" height="68" viewBox="0 0 80 80" fill="none" stroke="currentColor"><circle cx="40" cy="40" r="28"/><circle cx="40" cy="40" r="24" stroke-dasharray="1 3"/><path d="M40 1 46 34 78 40 46 46 40 79 34 46 2 40 34 34Z" fill="#182535"/><path d="M40 4v36L6 40l29-5Z M40 76V40h34l-29 5Z" fill="currentColor"/><path d="m16 16 17 13m14 0 17-13M16 64l17-13m14 0 17 13"/><circle cx="40" cy="40" r="6" fill="#152638"/><circle cx="40" cy="40" r="3" fill="currentColor"/></svg>';
const roomNames=['单人间','双人间','四人间'],weatherNames=['晴昼','黄昏','星夜','雨天'],skiesList=['morning','sunset','night','rain'],weatherIcons=['sun','sunset','moon','rain'];
const phrases={gpt:'我留了靠窗的位置，一起坐坐吗？',deepseek:'今天的米饭闻起来特别香！',claude:'书签夹好了，我们聊一会儿吧。',gemini:'云朵刚刚变成了一只猫，你看见了吗？'};
// The backdrop follows the room. The enamel on the frame follows the selected resident.
const worlds={deepseek:0,gpt:1,claude:2,kimi:3,gemini:4,grok:5,glm:6,qwen:7,minimax:8,doubao:9,duo:10,quad:11};
const gems={
 deepseek:['#a6f5ff','#178dc4','#103a64','海蓝贝壳','M9 26Q4 21 8 17Q10 14 14 14Q14 9 20 9Q24 4 28 9Q34 9 34 14Q44 15 39 26L28 37H20ZM24 12V33M16 15L21 33M10 20L18 31M32 15L27 33M38 20L30 31M20 38Q24 42 28 38'],
 gpt:['#fffdf3','#f9f6f0','#a07d4d','白金羽翼','M27 35Q42 28 43 8Q28 14 24 25Q20 14 5 8Q6 28 21 35L24 40ZM9 17L18 23M39 17L30 23M24 4L26 10L32 12L26 14L24 20L22 14L16 12L22 10Z'],
 claude:['#ffd391','#c26532','#663722','琥珀枫叶','M24 42L24 33L10 35L13 30L4 20L13 20L12 12L20 17L24 5L28 17L36 12L35 20L44 20L35 30L38 35L24 33V17M13 24L24 31L35 24'],
 gemini:['#f8ddff','#9868c7','#573374','紫晶猫爪','M14 22Q6 22 7 16Q10 11 14 17ZM34 22Q42 22 41 16Q38 11 34 17ZM21 16Q15 17 15 10T21 9ZM27 16Q33 17 33 10T27 9ZM12 30Q24 9 36 30Q40 41 24 36Q8 41 12 30Z'],
 glm:['#f7e6c5','#665e69','#29253a','鎏金花杯','M9 19H34Q35 31 28 35H16Q9 31 9 19ZM34 20Q46 17 40 26L33 29M6 38Q23 41 39 38M17 14C21 11 13 10 18 6M24 14C28 11 20 10 25 5'],
 qwen:['#adf5eb','#278990','#174b61','青瓷折扇','M5 21Q24 -2 43 21L24 38ZM12 16L24 38L36 16M20 13L24 38L28 13M21 40L27 40'],
 doubao:['#ffe6cf','#de6463','#843334','草莓花园','M11 17Q6 26 24 41Q42 26 37 17Q31 11 24 15Q17 11 11 17ZM24 14Q14 16 13 8L22 10L25 5L27 10L36 8Q33 16 24 14ZM17 21V23M24 22V24M31 21V23M21 28V30M27 28V30'],
 grok:['#ffa1ad','#913751','#32142d','绯红蝠翼','M23 19Q14 9 3 11Q10 15 7 24Q15 21 16 31Q22 29 24 40Q26 29 32 31Q33 21 41 24Q38 15 45 11Q34 9 25 19ZM24 13L21 7H27Z'],
 minimax:['#ffd5a8','#d87550','#6b372b','落日胶片','M7 24A17 17 0 1 0 41 24A17 17 0 1 0 7 24M21 16a3 3 0 1 1 6 0a3 3 0 1 1 -6 0M21 32a3 3 0 1 1 6 0a3 3 0 1 1 -6 0M13 24a3 3 0 1 1 6 0a3 3 0 1 1 -6 0M29 24a3 3 0 1 1 6 0a3 3 0 1 1 -6 0M24 41H44'],
 kimi:['#dfdeff','#716bb0','#352d62','银月星盘','M31 7A17 17 0 1 0 40 32A16 16 0 0 1 31 7ZM34 10L36 16L42 18L36 20L34 26L32 20L26 18L32 16Z']
};
let bordered=true,drift=!matchMedia('(prefers-reduced-motion: reduce)').matches;
function frameStyle(id){
 const [light,color,deep,,path]=gems[id];
 root.dataset.focus=id;root.dataset.size=n;
 for(const [k,v] of Object.entries({light,color,deep}))root.style.setProperty('--edge-'+k,v);
 root.classList.toggle('plain',!bordered);
 const corners='<svg viewBox="0 0 100 100"><path d="M1 93V27Q1 1 27 1H93L80 5H30Q5 5 5 30V80Z" fill="#ffdf99"/><path d="M7 66V40Q7 7 40 7H66L58 11Q12 10 11 58Z" fill="var(--edge-light)"/><path d="M21 9L9 21L-2 9L9 -2Z M4 85L7 92L4 100L1 92Z M85 4L92 1L100 4L92 7Z" stroke="#fce3a3" fill="var(--edge-color)"/><path fill="#fff7d4" d="M5 9L9 4L13 9L9 14Z"/></svg>';
 const coin='<svg viewBox="0 0 194 48"><path d="M2 24H192M29 24Q52 23 76 18M29 24Q52 25 76 30M165 24Q142 23 118 18M165 24Q142 25 118 30" fill="none" stroke="#ffe2a5"/><path d="M51 24L68 18L80 24L68 30ZM143 24L126 18L114 24L126 30Z" fill="var(--edge-light)" stroke="#c8994d"/><g transform="translate(73)"><circle cx="24" cy="24" r="22" fill="var(--edge-deep)" stroke="#ffe6ac" stroke-width="2"/><circle cx="24" cy="24" r="19" fill="none" stroke="#f6cc7e"/><path d="'+path+'" transform="translate(4.8 4.8) scale(.8)" fill="var(--edge-color)" fill-rule="evenodd" stroke="#fff0c7" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></g></svg>';
 qs('.mounting').innerHTML=corners.repeat(4)+'<div class="cameo">'+coin+'</div>';
}
function outside(){
 const scene=sceneId(),index=worlds[scene],sea=scene==='deepseek';
 root.dataset.room=scene;root.dataset.sky=skiesList[weather];root.classList.toggle('still',!drift);
 const bg=qs('.world');
 bg.dataset.sheet=Math.floor(index/4);
 bg.style.setProperty('--xp',index%2?'99.56%':'.44%');
 bg.style.setProperty('--yp',index%4>=2?'99.12%':'.88%');
 const mood=sea?'bubble':scene==='claude'?'maple':['qwen','gemini','gpt','doubao','glm','duo'].includes(scene)?'petal':'glint';
 const parts=Array.from({length:sea?36:22},(_,i)=>{
  const x=(i*13.53%17)+(i%2?81:1);
  const size=(sea?3:5)+i*7%9;
  return '<i class="'+mood+'" style="left:'+x+'%;width:'+size+'px;animation-duration:'+(9+i*11%16)+'s;animation-delay:-'+(i*5.79%25)+'s"></i>';
 }).join('');
 const fish='<svg viewBox="0 0 54 22"><path d="M1 3Q9 6 13 10Q22 2 29 5L24 1L35 4Q46 4 53 11Q41 20 29 17L20 20L25 16L13 12Q7 16 1 19L4 11Z"/></svg>';
 bg.innerHTML='<div class="land"></div><div class="land floor"></div><div class="tint"></div><div class="air">'+parts+(sea?'<span class="school">'+fish.repeat(5)+'</span><span class="school farSchool">'+fish.repeat(5)+'</span>':'')+'</div>';
}
const btn=(key,content,title,cls='')=>'<button type="button" class="'+cls+'" data-do="'+key+'" title="'+title+'" aria-label="'+title+'">'+content+'</button>';
const tool=(key,id,title)=>btn(key,icon(id),title,'tool');
const qs=key=>root.querySelector(key);
function locationTitle(){return roomPlan().name}
function portrait(s){
 const c=document.createElement('canvas'),d=c.getContext('2d');c.width=c.height=220;
 const master=portraitMaster(s).art,offset={gpt:2,gemini:4,deepseek:2,claude:0}[s.id]||0;
 d.drawImage(master,67-offset,30,256,256,0,0,220,220);return c.toDataURL();
}
const portraits={};
function pic(s){return '<img alt="" src="'+(portraits[outfitKey(s)]??=portrait(s))+'">'}
function navRooms(){
 return '<div class="roomtab">'+roomNames.map((text,i)=>btn('room'+i,icon(['solo','duo','quad'][i],18)+text,text,n===[1,2,4][i]?'active':'')).join('')+'</div>';
}
function navTime(){
 return btn('weather',icon(weatherIcons[weather],22)+'<time></time>'+icon('down',14),'切换窗景','time');
}
function tools(){
 const langLabel=I18n.lang==='en'?'中文':'EN';
 const langTitle=I18n.lang==='en'?'切换到中文':'Switch to English';
 return '<div class="toolsUI">'+navTime()+btn('lang','<span class="langMark">'+langLabel+'</span>',langTitle,'tool langTool')+tool('pure','expand','纯画面')+tool('settings','gear','偏好设置')+'</div>'
}
function peopleUI(){
 return '<div class="roster">'+(n===1?btn('earlier',icon('prev',18),'前一位住客','changeGuest'):'')+slots.filter(s=>s.id).map((s,i)=>btn('person'+i,
 '<span class="head">'+pic(s)+'<i></i></span><span class="pinfo"><strong>'+escape(nameOf(s))+'</strong><small></small></span><span class="trail">'+icon('next',17)+'</span>',n===1?'探访其他住客':escape(nameOf(s)),'who p'+i)).join('')+(n===1?btn('later',icon('next',18),'后一位住客','changeGuest'):'')+'</div>';
}
function summary(){
 return '<div class="summary"><div class="lineUI"><strong></strong><span class="status"></span></div><div class="talk"></div></div>';
}
function actions(playing=false){
 const keys=playing?['rock','rps','pat','close']:['pat','praise','rps'];
 return keys.map((k,i)=>{
   const text=(playing?['石头','剪刀','布','取消']:['摸摸头','夸夸','猜拳'])[i];
   return btn('act'+i,'<span class="gem">'+icon(k,27)+'</span><span>'+text+'</span><kbd>'+(i+1)+'</kbd>',text,'act a'+i);
 }).join('');
}
let lobby,page='room',prefs,previousPace='medium',statusTimer=0;
const byId=id=>document.getElementById(id);
const tabs=[['status','状态栏','pulse'],['room','工作室','room'],['panel','单片机','monitor']];
function frameUI(){
 root.className='demo A fusion';
 const nav=tabs.map(([key,label,glyph])=>btn('tab-'+key,icon(glyph,18)+'<span>'+label+'</span>',label,'paneKey')).join('');
 root.innerHTML='<div class="world" aria-hidden="true"></div><div class="wrap">'+
   '<div class="top"><div class="brandSlot"></div><nav aria-label="工作台页面" class="roomtab">'+nav+'</nav>'+tools()+'</div>'+
   '<section class="roomPane" aria-label="工作室"><div class="frame"><div class="glass"><div class="screen"></div><div class="marker">'+star+'</div></div><div class="mounting" aria-hidden="true"></div></div>'+
   '<div class="shelf"><div class="peopleSlot"></div>'+summary()+'<div class="actbox"></div>'+tool('routine','more','陪伴动作')+'</div></section>'+
   '<section class="statusPane pane" hidden><div class="paneTitle"><h2>住客近况</h2><span class="statusCount"></span>'+btn('staff',icon('duo',16)+'入住设置','入住设置','smallLink')+'</div>'+
   '<div class="localDesk"></div><div class="cards"></div><div class="belowStatus"></div><div class="sourceLine"></div></section>'+
   '<section class="panelPane" hidden><div class="device"><canvas id="panelCopy" width="800" height="480" aria-label="单片机画面预览"></canvas></div>'+
   '<div class="pane underDevice"><div class="paneTitle">'+icon('monitor',23)+'<h2>单片机屏幕</h2><span>800 × 480</span></div><div class="signal" role="status"></div></div></section>'+
   '<aside class="testRail pane" hidden><div class="paneTitle"><h2>动作测试</h2>'+btn('exitTest','退出测试','退出测试','smallLink')+'</div><div class="testSeats"></div></aside>'+
   '</div>'+btn('pure',icon('back',18)+'退出纯画面','退出纯画面','exitUI')+'<dialog class="modalUI"></dialog>';
 qs('.screen').append(canvas,byId('error'));
 qs('.belowStatus').append(document.querySelector('.presence'));
 qs('.sourceLine').append(byId('life-mode'),byId('quota-note'));
  lobby=localRoster(qs('.localDesk'),qs('[data-do=staff]'),pic,()=>refresh(performance.now(),true));
  qs('.underDevice').append(byId('display-tools'));
  if(typeof mountDisplayHint==='function')mountDisplayHint();
 const expand=qs('[data-do=pure].tool');
 expand.replaceWith(cinema);
 cinema.className='tool';cinema.title='放大画面';cinema.setAttribute('aria-label','放大画面');
 // The existing cinema handler writes textContent. Put its icon in the button's background.
 qs('.testRail').append(trialControls);
 buildPrefs();showPage('room');
}
function draw(){
 root.style.setProperty('--guests',n);
 root.classList.toggle('night',weather===2);
 qs('.brandSlot').innerHTML=btn('guests',compass+'<span><small>栖 光 工 作 室</small><b>'+escape(locationTitle())+icon('down',16)+'</b></span>','选择房间与住客','homeKey');
 qs('.peopleSlot').innerHTML=peopleUI();
 qs('.cards').innerHTML=roster().map((s,i)=>btn('inspect'+i,
  '<span class="face">'+pic(s)+'</span><span class="cardCopy"><strong>'+escape(nameOf(s))+'</strong><small></small></span><span class="dot"></span>',escape(nameOf(s))+' 的近况','residentTile')).join('')||'<p>还没有住客，点入住设置添加。</p>';
 qs('.time .icon').outerHTML=icon(weatherIcons[weather],22);
 outside();lastID='';lastGame=null;
}
function showPage(id){
 page=id;root.dataset.tab=id;
 for(const [key] of tabs){
   qs('.'+key+'Pane').hidden=key!==id;
   const link=qs('[data-do=tab-'+key+']');
   link.classList.toggle('active',key===id);
   if(key===id)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 }
 cinema.hidden=id==='status';
 if(id==='status'&&!selectedResident&&selection())chooseResident(rosterKey(selection()),false);
 monitor(id==='panel');
 window.scrollTo(0,0);syncRail();updateCards();
}
function updateCards(){
 if(page!=='status')return;
 lobby.update();
 let waiting=0;
 for(const [i,s] of roster().entries()){
   const state=tapState(s),el=qs('[data-do=inspect'+i+']');
   if(!el)continue;
   if(state==='waiting'&&!s.position.quota)waiting++;
   const source=liveMode&&!realtimeTrial&&(s.nativeId||s.message?.source);
   const native=source&&localClients.ready;
   const label=native&&s.message&&!localClients.only(s)&&!s.position.quota?modes[state][0]:brief(s,state)[0];
   txt(el.querySelector('strong'),native?localClients.display(source):nameOf(s));
   txt(el.querySelector('small'),!native&&source&&source.toLowerCase()!==nameOf(s).toLowerCase()?source+' · '+label:label);
   el.classList.toggle('observed',!!localClients.only(s));
   el.classList.toggle('urgent',!!serious(s,state));
   el.classList.toggle('working',WORK.has(state));
   el.setAttribute('aria-pressed',String(rosterKey(s)===selectedResident));
 }
 txt(qs('.statusCount'),roster().length+' 位入住  ·  '+waiting+' 位待确认');
}
let monitorEpoch=0,interval;
function monitor(on){
 const epoch=++monitorEpoch;
 clearTimeout(interval);
 if(!on)return;
 const view=qs('#panelCopy'),ctx=view.getContext('2d',{alpha:false}),signal=qs('.signal');
 const online=socketsAvailable&&!directFeed&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 let last=0,fresh=0;
 function sample(){
   if(!displaySession&&!captureBusy)mirrorFrame(slots.map(tapState));
   ctx.drawImage(displayFrame,0,0);
   txt(signal,online?'本机预览 · 当前没有可用投送帧':'本机预览 · 未读取实体屏，画面仅供对照');
 }
 async function tick(){
   if(epoch!==monitorEpoch)return;
   if(!document.hidden){
    if(!online)sample();
    else try{
      const res=await fetch('/studio/display/frame',{cache:'no-store',headers:last?{'X-Dock-After':String(last)}:{},signal:AbortSignal.timeout(1800)});
      if(epoch!==monitorEpoch)return;
      if(res.status===204){
        if(!last||performance.now()-fresh>1600){last=0;sample()}
      }else{
        if(!res.ok)throw Error();
        const packet=await res.arrayBuffer(),header=new DataView(packet);
        if(packet.byteLength<16||header.getUint32(0)!==0x41443235||header.getUint32(8)!==packet.byteLength-16)throw Error();
        const bitmap=await createImageBitmap(new Blob([packet.slice(16)],{type:'image/jpeg'}));
        try{
          if(epoch!==monitorEpoch)return;
          if(bitmap.width!==800||bitmap.height!==480)throw Error();
          ctx.drawImage(bitmap,0,0);last=header.getUint32(4);fresh=performance.now();
          txt(signal,'服务端投送帧 · 已收到画面，设备端显示尚未确认');
        }finally{bitmap.close()}
      }
    }catch{if(epoch===monitorEpoch){last=0;sample()}}
   }
   if(epoch===monitorEpoch)interval=setTimeout(tick,online?(last?110:450):90);
 }
 sample();interval=setTimeout(tick,100);
}
function testing(){return previewOnly?paceControl.value==='test'&&!lifePreview:realtimeTrial&&!lifePreview}
function syncRail(){
 const visible=page==='room'&&testing();
 root.classList.toggle('testing',visible);
 qs('.testRail').hidden=!visible;
 const group=byId('deskPeople'),parent=visible&&!prefs.open?qs('.testSeats'):byId('peopleHost');
 if(group.parentNode!==parent)parent.append(group);
 const quotaHost=visible&&!prefs.open?qs('.testRail'):lifeBar;
 if(quotaTrial.parentNode!==quotaHost)quotaHost.append(quotaTrial);
 txt(byId('toggleTest'),testing()?'退出测试':'进入测试');
 byId('toggleTest').disabled=previewOnly?paceControl.disabled:!realtimeTrialToggle;
}
function toggleTest(){
 if(lifePreview)stopLife();
 if(previewOnly){
   if(paceControl.disabled)return;
   if(paceControl.value==='test')paceControl.value=previousPace;
   else{previousPace=paceControl.value;paceControl.value='test'}
   paceControl.dispatchEvent(new Event('change',{bubbles:true}));
 }else realtimeTrialToggle?.click();
 if(prefs.open)prefs.close();
 showPage('room');
}
function buildPrefs(){
 prefs=document.createElement('dialog');prefs.id='work-config';
 prefs.setAttribute('aria-label','工作室设置');
 const groups=[['staff','住客与工位','duo'],['appearance','外观与窗景','palette'],['routine','陪伴动作','cup'],['voices','互动台词','praise'],['language','语言 / Language','cube'],['debug','调试与测试','code'],['license','素材与许可','cube']];
 prefs.innerHTML='<div class="configTop"><h2>'+icon('gear',19)+' 工作室设置</h2>'+tool('close','close','关闭设置')+'</div>'+
  '<div class="configGrid"><nav>'+groups.map(([k,v,i])=>btn(k,icon(i,17)+v,v)).join('')+'</nav>'+
  '<div class="configBody"><section data-group="staff"><h3>房间与住客</h3><div id="peopleHost"><div id="deskPeople"></div></div><h3>状态来源</h3><div class="bindHost"></div></section>'+
  '<section data-group="appearance"><h3>外观与窗景</h3><div class="appHost"></div><label class="toggle"><input type="checkbox" id="useRim">住客专属画框</label><label class="toggle"><input type="checkbox" id="useDrift">外景动效</label><h3>电视</h3><div class="movieHost"></div></section>'+
  '<section data-group="routine"><h3>陪伴动作</h3><div class="routineHost"></div></section>'+
  '<section data-group="language"><h3>语言 / Language</h3><p>界面文字切换后立即生效；剧情台词与角色语音保持原文。</p><div class="langChoices"><button type="button" data-do="lang-zh" aria-pressed="'+(I18n.lang!=='en')+'">中文</button><button type="button" data-do="lang-en" aria-pressed="'+(I18n.lang==='en')+'">English</button></div></section>'+
  '<section data-group="debug"><h3>调试与测试</h3><div class="debugHost"></div><p>测试时显示动作面板，退出后自动收起。</p><button id="toggleTest" type="button" data-do="test">进入测试</button></section>'+
  '<section data-group="license"><h3>素材与许可</h3><div class="legalHost"></div></section></div></div>';
 document.body.append(prefs);
 const to=(selector,...elements)=>prefs.querySelector(selector).append(...elements);
 const slotsTitle=controls.previousElementSibling;
 to('#deskPeople',slotsTitle,controls);
 to('#peopleHost',roomControl.closest('label'));
 to('.bindHost',info,demoButton.closest('.tools'));
 to('.appHost',themeChoice.closest('label'),skyControl.closest('label'),byId('furniture-setting'));
 to('.movieHost',document.querySelector('.tv-controls'));
 to('.routineHost',document.querySelector('.room-line'),lifeBar);
 to('.debugHost',byId('pace-setting'),byId('bay-send'),byId('bay-entry'),byId('bay-controls'));
 const credits=document.querySelector('main footer details');
 credits.open=true;to('.legalHost',credits);
 if(realtimeTrialToggle)realtimeTrialToggle.hidden=true;
 byId('test-action-title').textContent='直接试动作';
 byId('useRim').checked=bordered;byId('useDrift').checked=drift;
 prefs.onchange=e=>{
   if(e.target.id==='useRim'||e.target.id==='useDrift'){
     bordered=byId('useRim').checked;drift=byId('useDrift').checked;
     frameStyle(focus);root.classList.toggle('still',!drift);
     try{localStorage.setItem('qiguang.manjing.v1',JSON.stringify({bordered,drift}))}catch{}
   }
   if(e.target===paceControl&&testing()){prefs.close();showPage('room')}
 };
 prefs.onclick=e=>{
   const cmd=e.target.closest('[data-do]')?.dataset.do;
    if(cmd==='close')prefs.close();
    else if(cmd==='test')toggleTest();
    else if(cmd==='voices'){prefs.close();byId('dialogue-open').click()}
    else if(cmd==='lang-zh')I18n.set('zh');
    else if(cmd==='lang-en')I18n.set('en');
    else if(cmd)configure(cmd);
   else if(e.target.closest('[data-life],#quota-trial')){prefs.close();showPage('room')}
   else if(e.target===prefs){const b=prefs.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)prefs.close()}
 };
 prefs.onclose=()=>syncRail();
}
function configure(key){
 for(const pane of prefs.querySelectorAll('[data-group]'))pane.hidden=pane.dataset.group!==key;
 for(const b of prefs.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.do===key));
 if(!prefs.open)prefs.showModal();
 syncRail();prefs.querySelector('.configBody').scrollTop=0;
}

const jobs={pause:'休息中',work:'写代码',tea:'喝茶',water:'吃白饭',pcgame:'打游戏',watch:'看电视',rest:'休息中',music:'听音乐',wander:'散步',pet:'陪猫玩',board:'打牌'};
const rosterAll={gpt:'GPT',deepseek:'DeepSeek',claude:'Claude',gemini:'Gemini',glm:'GLM',qwen:'千问',doubao:'豆包',grok:'Grok',minimax:'MiniMax',kimi:'Kimi'};
const txt=(el,v)=>{if(el.textContent!==v)el.textContent=v};
const serious=(s,state)=>s.position.quota||!localClients.only(s)&&['waiting','error','unknown','expired'].includes(state);
function brief(s,state){
 if(!s)return ['空工位','点击左上角选择住客。'];
 if(s.position.quota)return ['额度用完',quotaStatus(s)];
 if(localClients.only(s))return [localClients.label(s),'已检测到应用，收到真实任务状态后会自动跟随。'];
 if(serious(s,state))return [modes[state][0],residentLine(s,state)];
 const cue=livingPlus.current;
 const text=responseFor(s,state)?.message||(cue?.s===s&&cue.text);
 if(picking===s)return ['等你安排',text||'点家具指派，点空地继续原活动。'];
 if(freeToDirect(s,state)){
   const work=cue?.s===s&&affection.is(cue)?({pat:'被摸头',praise:'被夸夸',rps:'猜拳中'})[cue.kind]:null;
   const routine=riceVisit(s)?(s.position.path.length?'去盛饭':'吃白饭'):null;
   return [work||routine||(s.position.path.length?'散步中':jobs[s.position.activity])||'空闲中',text||phrases[s.id]||residentLine(s,state)];
 }
 return [modes[state]?.[0]||'未知',text||residentLine(s,state)];
}
function refresh(now,force=false){
 if(!active||root.hidden)return;
 // Avoid rebuilding controls on every animation frame or during a gesture.
 const s=selection(),key=castKey(),sky=skiesList.indexOf(visibleSky());
 const player=s?rosterKey(s):'';
 if(key!==signature||sky!==weather){
   signature=key;weather=sky;n=apartment==='solo'?1:apartment==='duo'?2:4;
   focus=s?.id||'gpt';draw();force=true;
 }
 const mark=qs('.marker'),body=s&&hitAreas.find(a=>a.key===player);
 mark.hidden=!body||hide||!selectedResident||!!reply||!!s?.moment||!!picking||!!livingPlus.current;
 if(!mark.hidden){mark.style.left=(body.x+body.width/2)/WIDTH*100+'%';mark.style.top=body.y/HEIGHT*100+'%'}
 const round=livingPlus.current?.round;
 if(!force&&lastID===player&&!!round===lastGame&&now>=lastTick&&now-lastTick<100)return;
 lastTick=now;focus=s?.id||'gpt';
 if(lastID!==player||force){frameStyle(focus);lastID=player}
 syncRail();updateCards();
 const date=new Date();
 txt(qs('time'),[date.getHours(),date.getMinutes()].map(v=>String(v).padStart(2,'0')).join(':'));
 const [status,message]=brief(s,s&&tapState(s));
 txt(qs('.summary strong'),s?nameOf(s):'栖光工作室');
 txt(qs('.summary .status'),status);
 qs('.summary .status').classList.toggle('alert',!!s&&serious(s,tapState(s)));
 txt(qs('.talk'),message);
 for(const [i,item] of roster().entries()){
   const b=qs('[data-do=person'+i+']');
   b.classList.toggle('picked',item===s);b.classList.toggle('busy',WORK.has(tapState(item)));
   b.classList.toggle('alert',serious(item,tapState(item)));b.setAttribute('aria-pressed',item===s);
   txt(b.querySelector('small'),brief(item,tapState(item))[0]);
 }
 if(!!round!==lastGame){qs('.actbox').innerHTML=actions(!!round);root.classList.toggle('game',!!round);lastGame=!!round}
 for(const [i,b] of [...root.querySelectorAll('.act')].entries())
   b.disabled=round?i!==3&&round.phase!=='pick':!s||!livingPlus.available(s,affection.kinds[i]);
}

function dialog(which){
 const modal=qs('.modalUI');let heading,contents;
 const option=(cmd,key,title,sub,current)=>btn(cmd,key+'<b>'+title+'</b><small>'+sub+'</small>',title,'option '+(current?'current':''));
 const guestList='<div class="soloList">'+Object.keys(rosterAll).map(id=>btn('visit'+id,pic({id})+'<b>'+rosterAll[id]+'</b>',rosterAll[id],id===focus?'here':'')).join('')+'</div>';
 if(which==='guests'){ heading='房间与住客';contents=navRooms()+'<h3>探访单人房</h3>'+guestList;
 }else if(which==='weather'){
   heading='窗外景色';contents=option('auto',icon('sun'),'跟随电脑时间','',skyControl.value==='auto')+weatherNames.map((v,i)=>option('sky'+i,icon(weatherIcons[i]),v,'',i===weather&&skyControl.value!=='auto')).join('');
 }
 modal.innerHTML='<div class="lineUI"><h2>'+heading+'</h2>'+tool('dismiss','close','关闭')+'</div>'+contents;
 if(!modal.open)modal.showModal();
 modal.onclick=e=>{if(e.target===modal){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}};
}
function run(cmd){
 const modal=qs('.modalUI');
 if(cmd==='weather'||cmd==='guests'){dialog(cmd);return}
 if(modal.open)modal.close();
 if(cmd.startsWith('tab-')){showPage(cmd.slice(4));return}
 if(cmd.startsWith('inspect')){const item=roster()[+cmd.slice(7)];if(item)chooseResident(rosterKey(item),false);updateCards();return}
  if(cmd==='staff'){lobby.toggle();return}
  if(cmd==='lang'){I18n.toggle();return}
  if(cmd==='settings'||cmd==='routine'){configure(cmd==='settings'?'staff':cmd);return}
 if(cmd==='exitTest'){toggleTest();return}
 if(cmd==='pure'){cinema.click();return}
 if(cmd==='dismiss')return;
 if(cmd.startsWith('room')||cmd.startsWith('visit'))showPage('room');
 if(cmd==='auto'||cmd.startsWith('sky')){
   skyControl.value=cmd==='auto'?'auto':skiesList[+cmd.slice(-1)];
   skyControl.dispatchEvent(new Event('change'));
 }else if(cmd.startsWith('room')){
   roomControl.value=['solo','duo','quad'][+cmd.slice(-1)];roomControl.dispatchEvent(new Event('change'));
 }else if(cmd.startsWith('visit')||cmd==='earlier'||cmd==='later'){
   const list=Object.keys(CAST);
   const id=cmd.startsWith('visit')?cmd.slice(5):list[(list.indexOf(focus)+list.length+(cmd==='later'?1:-1))%list.length];
   if(Object.hasOwn(CAST,id))applyRoster([id]);
 }else if(cmd.startsWith('person')){
   if(n===1){dialog('guests');return}
   const item=roster()[+cmd.slice(6)];if(item)chooseResident(rosterKey(item),false);
 }else if(cmd.startsWith('act')){
   const s=selection(),i=+cmd.slice(-1);
   if(!livingPlus.playKey(i)&&i<3&&s)livingPlus.perform(s,affection.kinds[i]);
   refreshPresence();
 }
 refresh(performance.now(),true);
}
async function mount(){
 if(displayWorker||baySeatMode||document.querySelector('#lab,#p4,#care-lab')||!document.title.includes('AI 陪伴工作室'))return;
 try{
   const prefs=JSON.parse(localStorage.getItem('qiguang.manjing.v1'));
   if(typeof prefs?.bordered==='boolean')bordered=prefs.bordered;
   if(typeof prefs?.drift==='boolean')drift=prefs.drift;
 }catch{}
 const styles=document.createElement('style');
 styles.textContent=MANJING_ART.map((src,i)=>'#demoUI [data-sheet="'+i+'"] .land{background-image:url("'+src+'")}').join('');
 document.head.append(styles);
 const main=document.querySelector('main');
 main.before(root);
 main.hidden=true;frameUI();
 root.addEventListener('click',e=>{const key=e.target.closest('[data-do]')?.dataset.do;if(key)run(key)});
 document.addEventListener('keydown',e=>{
   if(root.hidden||e.defaultPrevented||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('select,input,textarea,[contenteditable]')||document.querySelector('dialog[open]'))return;
   if(e.key==='Escape'&&!hide&&livingPlus.current?.round){run('act3');return}
   if(/^[1-4]$/.test(e.key)){run('act'+(+e.key-1));return}
   if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
   e.preventDefault();
   if(n===1)run(e.key==='ArrowRight'?'later':'earlier');
   else{const list=roster(),i=list.indexOf(selection());if(list.length)run('person'+(i+list.length+(e.key==='ArrowRight'?1:-1))%list.length)}
 });
 new MutationObserver(()=>{
   hide=document.body.classList.contains('cinema');
   root.classList.toggle('pure',hide);
   if(!root.hidden)window.scrollTo(0,0);
 }).observe(document.body,{attributes:true,attributeFilter:['class']});
 active=true;document.body.classList.add('manjing');refresh(performance.now(),true);
}
return {mount,refresh};
})();
