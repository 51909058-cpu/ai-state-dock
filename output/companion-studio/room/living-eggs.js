// All clocks and cooldowns are local to this page. ?eggs=0 disables the overlay.
const living=(()=>{
 const enabled=livingEnabled;
 const {timeWeather:weather,stateTransitions:events,coPresentDuets:duets,
   outfitAndStatusFixes:extras,clickableProps}=LIVING_DATA;
 const plaque=extras.quotaPlacard,cool=new Map(),turns=new Map();
 const urgent=s=>['waiting','error','unknown','expired'].includes(s);
 const idle=s=>['idle','rest'].includes(s);
 const choose=(k,list)=>{
   const n=turns.get(k)||0;turns.set(k,n+1);return list[n%list.length]
 };
 let now=0,sky,date,people=[],quiet=false,prop=null,duet=null,nextPair=0,scene;
 const mode=s=>s.eggState;
 const seenWindow=new Map();
 function windowId(k){
   const day=new Date(date);
   if(k==='lateNight'&&day.getHours()<5)day.setDate(day.getDate()-1);
   return day.toDateString()+(k==='meal'&&day.getHours()>=17?'pm':'');
 }
 const member=s=>people.includes(s);
 const title=s=>deskPersona(s);
 const edited=(s,key)=>dialogueCatalog(s.id).scenes.get(title(s)==='dsh'&&ROOM_VOICES.dsh[key]?'dsh.'+key:key)?.some(r=>speechEdits.has(r.key));
 const busy=s=>s.reaction||responseFor(s,mode(s),now)||sharedActivityCue(s)||
   (tapSession?.slot===s&&tapSession.interact&&now-tapSession.at<2750);
 function changed(s){
   if(!enabled)return;
   s.eggSkin=outfitKey(s);s.checkPending=s.eggSkin==='dsh';
   s.swap=s.eggSkin==='deepseek-amber';s.lamp=null;s.after=null;s.teaVisit=false;
   prop=duet=null;
 }
 function bubble(s,kind,text,ttl=3400){
   s.after={kind,text,start:now,end:now+ttl,state:mode(s)};
   s.lastEvent={kind,at:now};
 }
 function begin(t,states,light){
   if(!enabled)return;
   now=t;sky=light;date=new Date();
   people=slots.filter(s=>s.id);
   if(scene!==people[0]||duet&&(!member(duet.a)||!member(duet.b))){
     scene=people[0];prop=duet=null;nextPair=t+10000;
   }
   for(const [i,s] of slots.entries())if(s.id){
     const a=s.position,st=states[i],prev=mode(s);
     s.eggState=st;
     if(s.eggSkin!==outfitKey(s)){
       const fresh=s.eggSkin===undefined;changed(s);if(fresh)s.swap=false;
     }
     if(s.lastEvent&&t-s.lastEvent.at>30000)s.lastEvent=null;
     if(st==='error'&&prev!=='error')s.errorAt=t;
     if(t-s.errorAt>events.errorToDoneWindowSec*1000)s.errorAt=undefined;
     if(s.after&&(s.after.state!==st||t>=s.after.end))s.after=null;
     if(['expired','unknown'].includes(st))s.errorAt=undefined;
     if(st==='done'&&prev!=='done'&&s.errorAt!=null){
       residentLife.recovered(s);
       if(!edited(s,'done'))bubble(s,'fixed',events.errorToDone[title(s)],DONE_DISPLAY_MS);
       s.errorAt=undefined;
     }
     if(s.reaction?.kind==='angry')s.angryAt=s.reaction.start+s.reaction.duration+events.angryCooldownDelaySec*1000;
     if(s.wasLocked&&!a.quota&&a.riseFromQuota&&a.sit>=.999&&!urgent(st)){
       bubble(s,'recover',choose('quota',events.quotaRecoveredGpt));
       s.recoverState=s.state;
     }
     s.wasLocked=!!a.quota;
     if(!quotaSeated(a))s.plaqueAt=null;
     if(urgent(st)||a.quota){s.angryAt=null;s.lamp=null;s.after=null}
     if(s.checkPending&&(st==='busy'||WORK.has(st))&&roomPlan().stationKey==='bay'){
       s.lamp=t;s.checkPending=false;
     }
   }
   quiet=!picking&&!people.some(s=>urgent(mode(s))||s.position.quota||busy(s));
   if(!quiet){
     prop=duet=null;
     for(const s of people){s.after=null;s.swap=false;s.lamp=null}
   }
   if(prop&&(!member(prop.s)||t>=prop.at+2500||mode(prop.s)!==prop.state))prop=null;
 }
 const paused=s=>enabled&&quiet&&s.after?.kind==='recover'&&now-s.after.start<600&&
   idle(mode(s))&&s.state===s.recoverState&&!s.directive;
 function actor(s,draw){
   if(!paused(s))return enabled?livingPlus.actor(s,draw):draw();
   const phase=(now-s.after.start)/600;
   g.save();g.translate(1.7*Math.sin(phase*Math.PI*2),3*Math.sin(phase*Math.PI));
   try{return draw()}finally{g.restore()}
 }
 function windows(d,sky){
   const m=d.getHours()*60+d.getMinutes(),day=d.getDay();
   return [sky==='rain'&&'rain',day===1&&m>=420&&m<720&&'monday',
     day===5&&m>=1020&&m<1380&&'friday',m>=360&&m<600&&'morning',
     ((m>=690&&m<780)||(m>=1050&&m<1170))&&'meal',(m>=1410||m<300)&&'lateNight'].filter(Boolean);
 }
 function eligible(s){
   return member(s)&&idle(mode(s))&&!s.directive&&!s.position.social&&!s.position.quota&&!busy(s);
 }
 function pair(){
   if(duet&&now>=duet.end&&eligible(duet.a)&&eligible(duet.b))
     residentLife.together([duet.a,duet.b],'duet');
   if(duet&&(now>=duet.end||!eligible(duet.a)||!eligible(duet.b)))duet=null;
   if(duet||people.length<2||now<nextPair||previewTrial)return;
   const options=[];
   for(const script of [...residentLife.sequels(people),...duets.scripts]){
     // Duet roles belong to residents. Costumes only change the solo voice.
     const a=script.one||people.find(s=>s.id===script.a),b=script.two||people.find(s=>s.id===script.b);
     if(a===b)continue;
     const key=[script.a,script.b].sort().join('/');
     if(a&&b&&eligible(a)&&eligible(b)&&!(now<cool.get(key)))options.push({script,a,b,key});
   }
   if(!options.length)return;
   const {key}=options[Math.floor(Math.random()*options.length)];
   duet={...choose(key,options.filter(x=>x.key===key)),at:now,end:now+duets.replyDelayMs+duets.displayDurationMs};
   cool.set(key,now+duets.pairCooldownSec*1000);nextPair=now+35000;
 }
 function cues(){
   if(!enabled)return;
   if(!quiet||people.some(busy)){
     duet=prop=null;for(const s of people){s.after=null;s.swap=false;if(s.moment)delete s.moment.aside}
     return;
   }
   // An explicit prop click can still play. Discard idle lines instead of
   // queuing the whole room's chatter for the end of a session.
   if(focusMode.quiet||residentLife.quiet()){
     duet=null;nextPair=now+10000;
     for(const s of people){s.after=null;s.swap=false;s.angryAt=null}
     return;
   }
   for(const s of people){
     const a=s.position,st=mode(s),id=title(s);
     if(s.swap){if(id==='deepseek'&&st!=='done'&&!s.after)bubble(s,'dress',extras.claudeDressSwapLine);s.swap=false}
     if(s.angryAt!=null&&now>=s.angryAt){
       if(now-s.angryAt<4000&&(idle(st)||st==='busy'||WORK.has(st))&&!s.after)bubble(s,'calm',events.angryCooldown[id]);
       s.angryAt=null;
     }
     const tea=s.eggSkin==='deepseek-amber'&&people.length===1&&st==='idle'&&
       ['tea','water'].includes(a.activity)&&!a.path.length;
     if(tea&&!s.teaVisit&&!s.after&&!edited(s,'tea')&&Math.random()<.3)bubble(s,'spoon',extras.claudeDressIdleLine);
     s.teaVisit=tea;
   }
   if(people.some(s=>s.moment&&(s.moment.code==='focus'||edited(s,s.moment.code)))){
     duet=prop=null;for(const s of people)s.after=null;return;
   }
   if(people.some(s=>s.after||mode(s)==='done'&&now-s.visualSince<DONE_DISPLAY_MS)){duet=prop=null;return}
   if(livingPlus.speaking()){duet=null;return}
   if(residentLife.speaking)return;
   pair();
   if(duet||prop)return;
   for(const s of people){
     const m=s.moment;
     if(!m||m.checked||(!idle(mode(s))&&m.code!=='drift'))continue;
     m.checked=true;
     if(Math.random()>=.30)continue;
     const pool=weather.lines[title(s)];
     for(const k of windows(date,sky)){
       const key=s.id+'/'+k;
       if(!pool?.[k]||now<cool.get(key))continue;
       if(k!=='rain'){
         const window=windowId(k);
         if(seenWindow.get(key)===window)continue;
         seenWindow.set(key,window);
       }
       m.aside=pool[k];cool.set(key,now+weather.cooldownMinutesPerResident*60000);break;
     }
   }
 }
 function lineFor(s){
   if(!enabled||!quiet||busy(s))return;
   if(s.after)return s.after.text;
   if(duet){
     const t=now-duet.at;
     if(s===duet.a&&t<duets.displayDurationMs)return duet.script.lineA;
     if(s===duet.b&&t>=duets.replyDelayMs&&t<duets.replyDelayMs+duets.displayDurationMs)return duet.script.lineB;
     return;
   }
   return prop?.s===s?prop.text:s.moment?.aside;
 }
 function touch(x,y){
   const s=slots[0];
   if(!enabled||picking||apartment!=='solo'||!s?.id||urgent(tapState(s))||s.position.quota)return false;
   const t=performance.now();
   for(const item of clickableProps){
     if(item.room!==roomPlan().stationKey||item.owner!==title(s))continue;
     for(const [cx,cy] of item.points||[[item.x,item.y]]){
       if(Math.hypot(x*800/WIDTH-cx,y*480/HEIGHT-cy)>item.r)continue;
       const key=item.prop+cx;
       if(t<cool.get(key)||busy(s)||s.after)return true;
       prop={s,item,x:cx,y:cy,at:t,state:tapState(s),text:choose(key,item.lines)};
       residentLife.signal(title(s),'prop');
       cool.set(key,t+item.cooldownSec*1000);return true;
     }
   }
   return false;
 }
 const active=(room,id)=>enabled&&quiet&&prop?.item.room===room&&(!id||prop.item.owner===id)&&now-prop.at<1000;
 function effect({item,x,y,at}){
   const u=(now-at)/1000,h=Math.sin(u*Math.PI);
   if(u<0||u>=1)return;
   g.save();g.globalAlpha=.16+.84*h;g.lineCap='round';
   const gold='#ffe89b',dot=(x,y,r,c=gold)=>ellipse(g,x,y,r,r,c);
   const ring=(x,y,r)=>{g.strokeStyle=gold;g.lineWidth=1.4;g.beginPath();g.arc(x,y,r,0,7);g.stroke()};
   const flash=Math.sin(u*Math.PI*2)**2;
   switch(item.owner){
     case 'gpt':ring(x,y,8+23*u);ring(x,y,3+14*u);break;
     case 'claude':case 'glm':
       g.shadowBlur=10;g.shadowColor=gold;ring(x,y,item.r-4);
       if(item.owner==='glm')ellipse(g,x,194,20,8,'#ffcb6480');break;
     case 'deepseek':
       ellipse(g,x,y-2*h,16,4,'#fff3d8');ellipse(g,x,y-6-2*h,4,2,'#825136');
       for(let i=-1;i<=1;i++){
         g.strokeStyle='#fffbea';g.lineWidth=3;g.beginPath();g.moveTo(x+i*7,y-5);
         g.bezierCurveTo(x+i*8+9,y-13,x+i*8-8,y-18,x+i*7,y-20-u*21);g.stroke()
       }break;
     case 'dsh':g.fillStyle='#b9fffb';for(let i=0;i<3;i++)g.fillRect(x+7*i-7,y-14-24*u-i*3,3,3);break;
     case 'gemini':
       ['#ff9595',gold,'#adffd4','#83ddff','#bc99ff'].forEach((c,i)=>line(g,x,y,536,133+i*4,c,3));
       for(let j=0;j<3;j++){
         const a=562+j*28,b=174-j*21;dot(a,b,4);for(let i=-1;i<=1;i++)dot(a+i*4,b-7+Math.abs(i),1.7)
       }break;
     case 'grok':
       ellipse(g,x,y+8,26*h,36*h,'#ffaf3077');
       for(let i=0;i<12;i++)dot(x+Math.sin(i*5)*26,y-u*(32+3*i),1.6);
       g.translate(90+148*u,85-12*h);g.fillStyle='#331f42';g.beginPath();g.moveTo(0,4);
       for(const k of [-1,1]){g.lineTo(k*11,-5*Math.sin(u*28));g.lineTo(k*6,5);g.lineTo(0,3)}g.fill();break;
     case 'minimax':
       dot(x,y,4*flash,'#ff3636');if(u<.12){g.globalAlpha=1;g.strokeStyle='#fff';g.strokeRect(x-18,y-13,36,26)}break;
     case 'kimi':
       g.font='bold 16px serif';g.fillStyle=gold;
       for(let i=0;i<6;i++){const v=(u-i*.11)/.42;if(v>0&&v<1)g.fillText('♪',x-41+i*16,y-16*Math.sin(v*Math.PI))}break;
     case 'qwen':
       for(let i=0;i<14;i++)dot(x+Math.cos(i)*28,y-12*u+Math.sin(i)*12,1.4);
       g.fillStyle=gold;g.font='bold 15px sans-serif';g.fillText('+0',x,y-30*u);break;
     case 'doubao':
       dot(x,y,4*flash,'#ff3737');
       if(u<.8)for(let i=0;i<6;i++)line(g,465+i*5,263,465+i*5,250,'#ffd989',3);
   }
   g.restore();
 }
 function paint(){
   if(!enabled)return;
   const name=roomPlan().stationKey;
   g.save();g.scale(WIDTH/800,HEIGHT/480);
   for(const s of people){
     const a=s.position;
     if(!quotaSeated(a)||!plaque.rooms.includes(name)||people.some(o=>o!==s&&urgent(mode(o))))continue;
     s.plaqueAt??=now;
     const age=now-s.plaqueAt-plaque.appearDelayMs;
     if(age<0)continue;
     g.save();g.globalAlpha=seatEase(age/180);
     const x=name==='courtyard'?366:a.node==='seat0'?268:515,y=name==='courtyard'?309:290;
     g.translate(x,y);g.rotate(-.045);
     rect(g,-9,-11,18,25,3,'#996839');rect(g,-52,-25,104,23,4,plaque.style.bg,plaque.style.border,1.25);
     g.textAlign='center';g.textBaseline='middle';g.font='bold 11px KaiTi, Microsoft YaHei UI';
     g.fillStyle='#704121';g.fillText(plaque.placardText,0,-13);g.restore();
   }
   if(quiet){
     if(prop)effect(prop);
     const s=people[0];
     if(name==='bay'&&s?.lamp!=null&&now-s.lamp<1200){
       const i=Math.floor((now-s.lamp)/400);
       if((now-s.lamp)%400<275)ellipse(g,198+i*6,228,2,2,'#98fff5');
     }
     if(name==='doubao'&&windows(date,sky).includes('morning')){
       g.save();g.globalAlpha=.65+.26*Math.sin(now/870);g.shadowBlur=7;g.shadowColor='red';
       ellipse(g,685,182,2.7,2.7,'#ff4136');g.restore()
     }
   }
   g.restore();
   if(quiet)for(const s of people){
     const e=s.after;if(e?.kind!=='spoon')continue;
     const u=(now-e.start)/1200;
     if(u>=1)continue;
     const h=standardCharacterHeight(s,s.position.y),x=s.drawnX+h*.32,y=s.drawnTop+h*.28;
     g.save();g.globalAlpha=Math.sin(u*Math.PI);
     g.translate(x+h*.12*(1-u),y+h*.27);g.rotate(-.6*u);
     line(g,0,0,0,18,'#ffdda3',3);ellipse(g,0,-4,5,7,'#ffefd1')
     g.restore();
   }
 }
 function reserved(s){
   return enabled&&quiet&&(duet||prop||people.some(o=>o.after))&&
     !(s.moment&&(s.moment.code==='focus'||edited(s,s.moment.code)));
 }
 return {edited,begin,paused,actor,cues,reserved,line:lineFor,changed,touch,active,paint,windows,
   get duet(){return duet},get prop(){return prop}};
})();
