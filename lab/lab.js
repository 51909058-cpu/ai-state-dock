function mountLab(){
 if(!livingEnabled){
   document.getElementById('caption').hidden=true;
   const link=document.createElement('a');
   link.href='?eggs=1';link.textContent='彩蛋已关闭 · 点击重新开启';link.style.color='#ffdfa4';
   document.getElementById('lab').replaceChildren(link);
   return;
 }
 const el=id=>document.getElementById(id),actor=el('actor'),pair=el('pair'),action=el('tryit');
 const names={gpt:'GPT',claude:'Claude',deepseek:'DeepSeek',dsh:'DSH',gemini:'Gemini',glm:'GLM',grok:'Grok',kimi:'Kimi',qwen:'千问',minimax:'MiniMax',doubao:'豆包'};
 const scripts=LIVING_DATA.coPresentDuets.scripts;
 const groups={
  互动:[
   ['pat','摸摸头','长按头顶 0.6 秒，或点「帮我摸」。每次手动摸头间隔 4 秒。'],
   ['horn','第三次反转','前两次躲开，第三次害羞。点击「再摸一次」可循环比较三次反应。','grok'],
   ['prop','戳戳家具','点击金色圆圈里的摆件。切换住客，试遍每个房间的机关。'],
   ['cat','陪猫玩','注意小猫所在的一侧。Gemini 会在到达后转向猫。','gemini'],
   ['rice','嘴角米粒','刚吃完饭回到工位。点一下 DeepSeek，提醒她擦掉米粒。','deepseek'],
   ['scroll','三折长卷','Kimi 又写了三页序章。卷轴展开后会自动收起。','kimi'],
   ['return','抓包现场','模拟切走 3 分钟后回来。换一位住客，听听她在偷偷做什么。'],
   ['long','久别重逢','模拟离开半小时，Claude 的茶已经凉过一轮。','claude']
  ],
  日常:[
   ['focus','工位走神','已跳过 60 秒工作等待。换住客可比较工位标题和专属图标。'],
   ['dsh','终端自检','DSH 首次开工，留意桌边小黑鲸。随后显示并行排查。','dsh'],
   ['dress','换件礼服','DeepSeek 换上“claude”？礼服，听她怎么解释。','deepseek'],
   ['spoon','礼服喝茶','单独喝茶时，礼服版 DeepSeek 想起了一件事。','deepseek'],
   ['fixed','终于修好','模拟一次出错后顺利完成。'],
   ['final','终稿 2','模拟当天第 4 次完成，跳过随机抽取。'],
   ['calm','消消气','连续三次打扰工作，等怒气符号消退，听她怎么说。'],
   ['fri','周五加班','周五 17 点刚开始工作。可换 Claude、DeepSeek 或 DSH。','claude deepseek dsh']
  ],
  同住:[
   ['pair','双人小剧场','两位住客相隔 1.4 秒接话。可选择全部 18 组剧本。'],
   ['yawn','哈欠传染','深夜里，邻座也忍不住跟着打了个哈欠。'],
   ['shades','墨镜后排','四人间一起看电视，Grok 坐在沙发边上。','grok'],
   ['shift','换班啦','上一位刚下班。换人看看新住客有什么话说。','claude grok kimi deepseek'],
   ['solo','单人歇业','GPT 已在沙发上坐定。等半秒看立牌，再点「恢复额度」。','gpt'],
   ['duo','双人歇业','两人合住时也会出现沙发立牌，模拟恢复后消失。','gpt'],
   ['quad','四人歇业','四人间保持普通背坐，不显示立牌。','gpt']
  ],
  时令:[
   ['morning','早晨电台','早上八点。豆包房间右侧电台的红灯会轻轻呼吸。'],
   ['meal','吃饭时间','模拟中午十二点的饭点闲聊。'],
   ['rain','听雨','窗外开始下雨，听听住客怎么说。'],
   ['lateNight','熬夜提醒','模拟凌晨一点，听一句深夜问候。'],
   ['monday','周一开工','周一早上十点的专属吐槽。'],
   ['friday','周五傍晚','周五傍晚，休息时和开工时的反应不同。'],
   ['snow','圣诞慢雪','模拟 12 月 24 日，雪花只在窗内轻落。'],
   ['year','跨年纸花','模拟公历年末最后一秒跨入元旦，四位住客一起庆祝。','gpt'],
   ['cranes','五日纸鹤','模拟连续五天打开 GPT 房间。留意圆窗左下角的五只纸鹤。','gpt']
  ]
 };
 const all=Object.values(groups).flat(),weather=LIVING_DATA.timeWeather.lines;
 scripts.forEach((v,i)=>pair.add(new Option(String(i+1).padStart(2,'0')+'　'+names[v.a]+' × '+names[v.b],i)));
 const pad=n=>String(n).padStart(2,'0');
 let current=0,preferred='gemini',jobs=[],round=0;
 const later=(ms,fn)=>jobs.push(setTimeout(fn,ms));
 const tick=()=>renderAt(performance.now());
 const force=fn=>{const old=Math.random;try{Math.random=()=>0;fn()}finally{Math.random=old}};
 function place(s,node,activity,sit=0){
   Object.assign(s.position,{node,goal:node,activity,path:[],x:POINTS[node][0],y:POINTS[node][1],sit,lastState:s.state,testingActivity:true,nextAt:1e9,pendingGoal:null,courtesy:null});
 }
 function button(parent,label,fn,active){
   const b=document.createElement('button');b.innerHTML=label;b.onclick=fn;b.setAttribute('aria-pressed',String(active));parent.append(b)
 }
 function choose(index){
   current=index;const item=all[current],k=item[0];
   el('tabs').replaceChildren();el('choices').replaceChildren();
   for(const [title,items] of Object.entries(groups)){
     const on=items.includes(item);
     button(el('tabs'),title,()=>choose(all.indexOf(items[0])),on);
     if(on){
       el('chapter').textContent=title+'　/　'+pad(index+1);
       for(const v of items)button(el('choices'),'<span>'+pad(all.indexOf(v)+1)+'</span>'+v[1],()=>choose(all.indexOf(v)),item===v);
     }
   }
   el('count').textContent=pad(index+1)+' / '+all.length;
   const ids=item[3]?.split(' ')||Object.keys(names).filter(id=>!(k in weather.gpt||k==='monday')||weather[id]?.[k]);
   actor.replaceChildren(...ids.map(id=>new Option(names[id],id)));
   actor.value=k==='morning'?'doubao':ids.includes(preferred)?preferred:ids[0];
   actor.disabled=ids.length===1;actor.parentElement.hidden=k==='pair';el('pairbox').hidden=k!=='pair';
   play();
 }
 function reset(){
   jobs.forEach(clearTimeout);jobs=[];round=0;
   action.hidden=true;action.disabled=false;action.onclick=null;
   document.querySelectorAll('.mark').forEach(e=>e.remove());
   if(previewTrial||lifePreview||pendingTrial)stopLife();
   if(quotaDemo)quotaTrial.click();
   resetDirections();selectedResident='';labMemory.clear();
   setLabTime(new Date(2026,11,16,14));skyControl.value='morning';
   living.labReset();livingPlus.labReset();nextAside=0;
 }
 function extra(label,fn){action.hidden=false;action.textContent=label;action.onclick=fn}
 function setup(ids){
   loadOutfits(ids.includes('dsh')?{deepseek:'dsh'}:{});
   applyRoster(ids.map(id=>id==='dsh'?'deepseek':id),true);
   for(const s of slots)if(s.id){
     setResidentState(s,'idle');
     const a=s.position;Object.assign(a,{lastState:'idle',activity:'pause',goal:a.node,nextAt:1e9,testingActivity:true});
   }
   tick();living.labQuiet();return slots[0]
 }
 function pat(s,n){
   action.disabled=true;livingPlus.labPat(s,n);
   const r=canvas.getBoundingClientRect(),h=standardCharacterHeight(s,s.position.y);
   const data={bubbles:true,pointerId:81,isPrimary:true,button:0,clientX:r.left+s.drawnX*r.width/WIDTH,clientY:r.top+(s.drawnTop+.2*h)*r.height/HEIGHT};
   canvas.dispatchEvent(new PointerEvent('pointerdown',data));
   later(660,()=>{canvas.dispatchEvent(new PointerEvent('pointerup',data));action.disabled=false;tick()});
 }
 function play(){
   reset();
   const [k,title,help]=all[current],id=actor.value;
   el('which').textContent=title;el('hint').textContent=help;
   const duo=scripts[+pair.value],party=['gpt','claude','deepseek','gemini'];
   if(k==='shift')setup(['gpt']);
   const ids=k==='pair'?[duo.a,duo.b]:k==='yawn'?[id,id==='gemini'?'gpt':'gemini']:k==='shades'?['grok',...party.slice(1)]:k==='duo'?party.slice(0,2):['quad','year'].includes(k)?party:[id];
   el('duo-skin-box').hidden=k!=='pair'||!ids.includes('deepseek');
   if(!el('duo-skin-box').hidden)ids[ids.indexOf('deepseek')]=el('duo-skin').value;
   const s=k==='shift'?null:setup(ids);
   const state=v=>{setResidentState(s,v);tick()};
   const desk=()=>{setResidentState(s,'coding');place(s,'desk0','work',1);tick()};
   const focus=()=>{s.rhythm.due=0;tick()};
   const date=(d,h)=>{setLabTime(new Date(2026,11,d,h));skyControl.value=h>=20||h<6?'night':h>=17?'sunset':'morning'};
   if(k==='pat'||k==='horn'){
     const again=()=>{round=k==='horn'?(s.patCount||2)%3+1:round+1;pat(s,round)};
     extra(k==='horn'?'再摸一次':'帮我摸',again);
     if(k==='horn')again();
   }else if(k==='prop'){
     const item=LIVING_DATA.clickableProps.find(v=>v.owner===id);
     const points=item.points||[[item.x,item.y]];
     el('hint').textContent='试试点一下「'+item.prop+'」。'+help;
     for(const [x,y] of points){
       const m=document.createElement('div');m.className='mark';m.style.cssText='left:'+x/8+'%;top:'+y/4.8+'%;width:'+item.r/4+'%';canvas.parentElement.append(m)
     }
     extra('触发机关',()=>{const [x,y]=points[round++%points.length];living.touch(x*WIDTH/800,y*HEIGHT/480);tick()});
   }else if(k==='cat'){place(s,'pet','pet');tick()}
   else if(k==='rice'){livingPlus.labRice(s);desk();extra('提醒她',()=>chooseResident('deepseek',true))}
   else if(k==='scroll'){livingPlus.labRoll(s)}
   else if(k==='return'||k==='long'){livingPlus.labBack(k==='long'?1800000:181000);tick()}
   else if(k==='focus'||k==='dsh'){desk();later(k==='dsh'?1350:120,focus)}
   else if(k==='dress'||k==='spoon'){
     outfitChoices.set('deepseek','amber');living.changed(s);
     if(k==='spoon'){s.swap=false;place(s,'water','tea');tick();living.labTea(s)}
   }else if(k==='fixed'){state('error');later(750,()=>state('done'))}
   else if(k==='final'){state('coding');livingPlus.labFinal(s);force(()=>state('done'))}
   else if(k==='calm'){desk();for(let i=0;i<3;i++)tapResident(s,true);tick();later(2850,()=>{s.angryAt=null;living.labCalm(s)})}
   else if(k==='fri'){date(18,17);desk()}
   else if(k==='pair'){
     slots[0].position.facing=1;slots[1].position.facing=-1;living.labPair(+pair.value);
   }
   else if(k==='yawn'){date(16,1);livingPlus.labNight();force(tick)}
   else if(k==='shades'){
     slots.forEach((v,i)=>{place(v,'seat'+i,'watch',1);v.position.social=true});
     gathering={kind:'watch',members:slots.slice(),phase:'active',started:activityClock,realStarted:(performance.now()-start)/1000,until:activityClock+31};tick()
   }else if(k==='shift')force(()=>setup([id]));
   else if(['solo','duo','quad'].includes(k)){
     quotaTrial.click();place(s,roomPlan().anchors.quotaSofa[0],'quota',1);s.position.lastState='quota';tick();
     extra('恢复额度',()=>{quotaTrial.click();tick();action.hidden=true})
   }else if(k==='snow'){date(24,19)}
   else if(k==='year'){setLabTime(new Date(2026,11,31,23,59,59));skyControl.value='night';tick();later(1010,tick)}
   else if(k==='cranes'){for(let i=1;i<=4;i++){date(16+i,14);tick()}}
   else{
     date(k==='monday'?14:k==='friday'?18:16,({morning:8,monday:10,lateNight:1,friday:17})[k]||12);
     if(k==='rain')skyControl.value='rain';tick();living.labWeather(s,k)
   }
   tick();
 }
 el('again').onclick=play;el('next').onclick=()=>choose((current+1)%all.length);
 actor.onchange=()=>{preferred=actor.value;play()};pair.onchange=play;el('duo-skin').onchange=play;
 for(const b of document.querySelectorAll('[data-stop]'))b.onclick=()=>{
   jobs.forEach(clearTimeout);jobs=[];action.hidden=true;
   document.querySelectorAll('.mark').forEach(m=>m.remove());
   if(quotaDemo)quotaTrial.click();
   resetDirections();setResidentState(slots[0],b.dataset.stop);tick();
   el('which').textContent=b.textContent;el('hint').textContent='当前为模拟状态。点「重播」返回刚才的彩蛋。';
 };
 choose(0)
}
