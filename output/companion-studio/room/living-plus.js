// Optional, page-local reactions. The room controller still owns every route and timer.
const livingPlus=(()=>{
 const welcome={
   gpt:'回来啦！……桌角这只新纸鹤是顺手折的。',claude:'回来了？顺手把你的草稿边角压平了。',
   deepseek:'……我刚才在巡检锅气！没偷闻！',dsh:'自检完毕。终端保持静默，等你回来。',
   gemini:'哇你回来得太突然——光点刚被我吓跑！',glm:'！没睡！在闭目默背分类目录！',
   qwen:'咳，方才没照青花瓷，在核今日账目呢。',kimi:'……刚没拿长笛当吉他。你看错了。',
   grok:'哼，本小姐没在排练台词，才没有！',doubao:'诶刚才偷哼走调那段……没录上吧！',
   minimax:'咳，没自拍！在给主位测光线呢！'
 };
 const reunion={claude:'离开挺久，茶已经凉过一轮了。'};
 const pats={
   gemini:['呼噜……再往耳根后蹭一点！'],glm:['……发型乱了，别乱揉。','就准五秒，计时开始！'],
   grok:['本小姐的角是能随便摸的吗！','……仅此一次，不许到处讲。'],
   deepseek:['嗯嗯再顺两下，顺完该开饭咯！'],dsh:['手感确认完毕。可以去干活了。'],
   claude:['……礼貌提醒，我不是猫。'],gpt:['嗯？被当成大猫顺毛了呀。'],
   qwen:['乱了发簪，回头要收润发费。'],kimi:['……还行。别把音准揉偏了。'],
   doubao:['嘿嘿好舒服！音量条都抖啦。'],minimax:['别摸帽檐！帽子歪了不连戏！']
 };
 const finals={
   claude:'这版叫……‘真的最后一版’。',gpt:'标了‘终稿’，但愿明天别叫‘终稿2’。',
   minimax:'第五版剪完，文件名快写不下了！',glm:'已归档：最终_最终_确认版。',
   deepseek:'又改一版，饭都热了三回啦！',dsh:'版本号递增。又得跑一遍自检。',
   gemini:'又一版！猫都学会按保存啦。',grok:'本小姐宣布，这回真的杀青了！',
   kimi:'再改下去，序章就要出续集了。',doubao:'收工音效都播了四遍啦！',qwen:'这版也记账，再改就要另起一册了。'
 };
 const friday={dsh:'周五傍晚动生产……确认清楚再推。',claude:'都这点了还改？……行，我陪你核最后一遍。',deepseek:'周五加班！今晚得加两个煎蛋！'};
 const shift={claude:'……上一位又留了半杯茶？',grok:'终于想起把本小姐请出来了？',kimi:'刚才……没打算换掉我吧？开玩笑的。',deepseek:'接班接班！待会儿记得叫我吃饭！'};
 const idle=st=>st==='idle'||st==='rest';
 const blocked=()=>!!picking||slots.some(s=>s.id&&(s.position.quota||
   [s.eggState,tapState(s)].some(st=>['waiting','error','quota','expired','unknown'].includes(st))));
 const key=s=>rosterKey(s)+'/'+deskPersona(s);
 const cooldown=new Map(),counts=new Map(),fridays=new Set(),rounds=new WeakSet();
 const ready=(k,t)=>!(t<cooldown.get(k));
 let now=0,day,previous,hiddenAt,away=0,cue,crane,hold,suppress,shiftAt=0;
 function show(s,kind,text,ms,variant=false){
   cue={s,kind,text,at:now,end:now+ms,state:s.eggState,variant,skin:outfitKey(s.id)};
 }
 function visibility(){
   if(document.hidden){
     hiddenAt??=Date.now();away=0;cancelHold();return;
   }
   if(hiddenAt!=null){away=blocked()?0:Date.now()-hiddenAt;hiddenAt=null}
 }
 function welcomeBack(people,elapsed){
   if(elapsed<180000)return;
   const options=people.filter(s=>idle(s.eggState)&&!s.directive&&ready('back/'+key(s),now));
   const s=options.find(s=>rosterKey(s)===selectedResident)||options[0];
   if(!s)return;
   const id=deskPersona(s);
   show(s,'return',elapsed>=1800000&&reunion[id]||welcome[id],3500);
   cooldown.set('back/'+key(s),now+600000);
   if(id==='gpt')crane={s,end:now+20000};
 }
 function cancelHold(){
   clearTimeout(hold?.timer);hold=null;
 }
 function canPat(s){
   return slots.includes(s)&&!blocked()&&idle(tapState(s))&&idle(s.eggState)&&!s.reaction&&ready('pat/'+key(s),performance.now());
 }
 function stroke(){
   if(!hold||hold.used)return;
   const {s,at,skin}=hold,t=performance.now();
   if(!canPat(s)||skin!==outfitKey(s.id)){cancelHold();return}
   if(t-at<600){clearTimeout(hold.timer);hold.timer=setTimeout(stroke,600-(t-at));return}
   hold.used=true;
   pat(s,t);
 }
 function pat(s,t=performance.now()){
   if(!livingEnabled||!canPat(s))return false;
   const id=deskPersona(s),k='pat/'+key(s);
   const n=t-(s.lastPat??-Infinity)<20000&&s.patId===id?s.patCount+1:1;
   s.lastPat=t;s.patId=id;s.patCount=n;
   const variant=id==='grok'?n%3===0:id==='glm'&&n>1;
   cooldown.set(k,t+4000);
   tapSession=null;reply=null;
   now=t;show(s,'pat',pats[id][Number(variant)],2900,variant);return true;
 }
 function down(e){
   suppress=null;
   if(e.button!==0||(!e.isPrimary&&e.isTrusted)||hold)return;
   const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*WIDTH/r.width,y=(e.clientY-r.top)*HEIGHT/r.height;
   const target=residentAt(x,y),s=slots.find(v=>v.id&&rosterKey(v)===target);
   if(!s||!canPat(s))return;
   const h=standardCharacterHeight(s,s.position.y);
   if(!(Math.abs(x-s.drawnX)<=h*.31&&y>=s.drawnTop&&y<=s.drawnTop+h*.35))return;
   hold={s,skin:outfitKey(s.id),id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),timer:setTimeout(stroke,600)};
 }
 function move(e){
   if(hold&&!hold.used&&hold.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>10)cancelHold();
 }
 function up(e){
   if(!hold||hold.id!==e.pointerId)return;
   move(e);
   if(hold&&performance.now()-hold.at>=600)stroke();
   if(hold?.used){
     e.stopImmediatePropagation();e.preventDefault();
     suppress={id:e.pointerId,x:e.clientX,y:e.clientY,until:performance.now()+750};
   }
   cancelHold();
 }
 function mount(){
   document.addEventListener('visibilitychange',visibility);
   canvas.addEventListener('pointerdown',down);
   window.addEventListener('pointermove',move,true);
   window.addEventListener('pointerup',up,true);
   window.addEventListener('pointercancel',e=>{if(hold?.id===e.pointerId)cancelHold()},true);
   window.addEventListener('blur',cancelHold);
   canvas.addEventListener('contextmenu',e=>{if(hold)e.preventDefault()});
   canvas.addEventListener('click',e=>{
     if(suppress&&performance.now()<=suppress.until&&(e.pointerId==null||e.pointerId===suppress.id)&&
        Math.hypot(e.clientX-suppress.x,e.clientY-suppress.y)<=10){
       e.preventDefault();e.stopImmediatePropagation();
     }
     suppress=null;
   },true);
 }
 function tap(s,count,t){
   cue=null;
   if(count!==1||blocked()||outfitKey(s.id)!=='deepseek'||!(s.grainUntil>t))return false;
   s.grainUntil=0;tell(s,'哇！嘴角沾米粒怎么不早说！',t);return true;
 }
 function grain(s,i){
   const a=s.position;
   if(outfitKey(s.id)!=='deepseek'){s.mealAt=null;s.grainUntil=0;return}
   if(riceVisit(s)&&atStation(a)){
     s.mealAt??=now;s.grainUntil=0;
   }else if(s.mealAt!=null){
     // A completed bowl, never merely a route to the cooker.
     if(s.mealEnd==null)s.mealEnd=now;
     if(s.mealEnd-s.mealAt<10240)s.mealAt=null;
     else if(a.node==='desk'+i&&!a.path.length&&a.sit>=.995){
       s.grainUntil=now+120000;s.mealAt=null;
     }
   }
   if(s.mealAt==null)s.mealEnd=null;
 }
 function scroll(s){
   if(!ready('scroll',now))return;
   s.scrollAt=now;cooldown.set('scroll',now+90000);
 }
 function spoken(s,message){
   if(s.id==='kimi'&&!blocked()&&/雷霆大回复|三页序章/.test(message))scroll(s);
 }
 function rearRow(s){
   const a=s.position,team=gathering;
   if(apartment!=='quad'||!team||team.phase!=='active'||rounds.has(team)||!idle(s.eggState)||
      !['watch','board'].includes(team.kind)||a.path.length||s.directive)return;
   // The TV sofa has one row. Its two outer seats are the side views.
   const seats=roomPlan().social[team.kind];
   const spectator=!team.members.includes(s)&&!a.sit&&seats.some(n=>{
     const p=POINTS[n];return Math.hypot(a.x-p[0],a.y-p[1])<100&&team.members.some(v=>v.position.node===n)
   });
   const edge=team.kind==='watch'?[seats[0],seats.at(-1)]:seats.slice(0,2);
   if(!spectator&&!(team.members.includes(s)&&a.activity===team.kind&&a.sit>=.995&&edge.includes(a.node)))return;
   rounds.add(team);show(s,'shades','哼，后排视野才广，本小姐懒得挤。',2200);cue.team=team;
 }
 // Calendar decorations use local civil dates. Only a date and streak persist.
 const visitKey='studio.cranes.v1';
 let visitDay,streak=0,lastMinute='',snow=false,confetti=null;
 function calendar(d,stop){
   const month=d.getMonth()+1,n=d.getDate(),minute=[month,n,d.getHours(),d.getMinutes()].join('/');
   snow=!stop&&month===12&&(n===24||n===25);
   if(stop||confetti!=null&&now-confetti>=3000)confetti=null;
   else if(lastMinute==='12/31/23/59'&&minute==='1/1/0/0')confetti=now;
   lastMinute=minute;
   if(stop||displayWorker||roomPlan().stationKey!=='courtyard'||visitDay===day||document.hidden)return;
   visitDay=day;
   const iso=offset=>new Date(Date.UTC(d.getFullYear(),month-1,n+offset)).toISOString().slice(0,10);
   const lastDate=iso(0);streak=1;
   try{
     const old=JSON.parse(localStorage.getItem(visitKey));
     if(Number.isInteger(old?.streak)&&old.streak>0){
       if(old.lastDate===lastDate){streak=Math.min(5,old.streak);return}
       if(old.lastDate===iso(-1))streak=Math.min(5,old.streak+1);
     }
     localStorage.setItem(visitKey,JSON.stringify({lastDate,streak}));
   }catch{} // Private windows can still show today's first crane.
 }
 function windowArt(){
   const layout=photoLayout();
   if(!layout||blocked())return;
   if(snow&&layout.window){
     const [x,y,w,h]=scaleRect(layout.window);
     g.save();g.clip(glassClip(layout),'evenodd');
     for(let i=0;i<22;i++){
       const u=(now/(10500+i*330)+i*.382)%1;
       ellipse(g,x+w*((i*.618)%1)+8*Math.sin(6*u+i),y+h*u,1+i%3*.38,1+i%3*.38,'#ffffffdc');
     }
     g.restore();
   }
   if(layout.stationKey==='courtyard'){
     for(let i=0;i<streak;i++)paper((153+i*18)*WIDTH/800,(253-i*1.3)*HEIGHT/480,.75);
   }
 }
 function yawn(people,date){
   if(people.length<2||previewTrial||!ready('yawn',now)||!living.windows(date,'').includes('lateNight')||
      people.some(s=>!idle(s.eggState)||s.position.social||s.directive||s.moment||sharedActivityCue(s)))return;
   cooldown.set('yawn',now+45000);
   if(Math.random()>=.22)return;
   const [a,...others]=people,distToA=s=>Math.hypot(s.position.x-a.position.x,s.position.y-a.position.y);
   show(a,'yawn','哈——欠……',3300);
   cue.neighbor=others.sort((x,y)=>distToA(x)-distToA(y))[0];cooldown.set('yawn',now+180000);
 }
 function frame(t){
   now=t;
   const people=slots.filter(s=>s.id),date=new Date(),today=date.toDateString();
   if(day!==today){day=today;counts.clear();fridays.clear()}
   const elapsed=away;away=0;
   const stop=blocked(),old=previous;
   previous=people.map(s=>({key:rosterKey(s),source:s.message?.source??sourceBindings.get(rosterKey(s))}));
   if(cue&&(!people.includes(cue.s)||cue.skin!==outfitKey(cue.s.id)||cue.state!==cue.s.eggState||
     now>=cue.end||cue.team&&(cue.team!==gathering||cue.team.phase!=='active')))cue=null;
   if(crane&&(!people.includes(crane.s)||now>=crane.end))crane=null;
   calendar(date,stop);
   if(cue?.neighbor&&(!people.includes(cue.neighbor)||people.some(s=>!idle(s.eggState)||s.directive||s.position.social)))cue=null;
   if(stop){
     cue=crane=null;
     if(!hold?.used)cancelHold();
     for(const s of people){s.grainUntil=0;s.mealAt=s.mealEnd=s.scrollAt=null}
   }
   const interrupt=people.some(s=>s.reaction||responseFor(s,s.eggState,t)||s.after||
     tapSession?.slot===s&&tapSession.interact&&t-tapSession.at<2750);
   if(interrupt||living.prop&&cue?.kind!=='pat')cue=null;
   const free=!stop&&!interrupt&&!living.prop&&(!living.duet||now>=living.duet.end);
   let replacement=null;
   for(const [i,s] of people.entries()){
     const id=deskPersona(s),st=s.eggState,prev=s.plusState,k=key(s);
     const change=old&&(!old.some(v=>v.key===previous[i].key)||old.some(v=>v.key===previous[i].key&&v.source!==previous[i].source));
     s.plusState=st;
     if(!stop)grain(s,slots.indexOf(s));
     if(hold?.s===s&&!hold.used&&!idle(st))cancelHold();
     if(st==='error'||s.position.quota||['unknown','expired'].includes(st))counts.delete(k);
     if(st==='done'&&prev!=null&&prev!=='done'){
       const n=(counts.get(k)||0)+1;counts.set(k,n);
       if(free&&n===4&&!living.edited(s,'done')&&Math.random()<.45)show(s,'final',finals[id],DONE_DISPLAY_MS);
     }
     if(!free||cue||sharedActivityCue(s))continue;
     if(['coding','busy'].includes(st)&&!['coding','busy'].includes(prev)&&prev!=null&&
        friday[id]&&date.getDay()===5&&date.getHours()>=17&&!fridays.has(k)){
       fridays.add(k);show(s,'friday',friday[id],3200);
     }
     if(change&&idle(st)&&shift[id]&&now>=shiftAt)replacement=s;
     if(id==='kimi'&&idle(st)&&!s.directive&&ready('drift',now)){
       cooldown.set('drift',now+28000);
       if(Math.random()<.12)scroll(s);
     }
   }
   if(!free||cue)return;
   welcomeBack(people,elapsed);
   if(!cue&&replacement&&Math.random()<.32){
     show(replacement,'shift',shift[deskPersona(replacement)],2800);shiftAt=t+30000;
   }
   const grok=people.find(s=>s.id==='grok');
   if(!cue&&grok&&!sharedActivityCue(grok))rearRow(grok);
   if(!cue)yawn(people,date);
 }
 function still(s){
   return cue?.s===s&&cue.kind==='pat'&&now-cue.at<480&&!s.position.social&&!s.directive&&
     (deskPersona(s)==='claude'||deskPersona(s)==='dsh'||s.id==='grok'&&cue.variant);
 }
 function actor(s,draw){
   if(!cue||cue.s!==s)return draw();
   const u=(now-cue.at)/900,id=deskPersona(s);
   if(u<0||u>=1)return draw();
   const wave=Math.sin(u*Math.PI),twice=Math.sin(u*2*Math.PI)**2;
   const h=standardCharacterHeight(s,s.position.y),x=s.drawnX??s.position.x,y=s.drawnBottom??s.position.y;
   g.save();g.translate(x,y);
   if(cue.kind==='return'&&id==='deepseek'&&apartment==='solo'){
     g.translate(Math.sign((POINTS.water?.[0]??WIDTH)-x)*3*wave,-3*wave);
   }else if(cue.kind==='pat'){
     if(id==='gemini')g.rotate(.033*wave*Math.sin(4*Math.PI*u));
     if(id==='grok'&&!cue.variant)g.translate((x<WIDTH/2?1:-1)*5*wave,0);
     if(id==='deepseek')g.scale(1+.013*wave,1-.025*wave);
     if(id==='gpt')g.translate(0,.022*h*twice);
     if(id==='kimi')g.translate(0,3*wave);
     if(id==='doubao')g.translate(0,-4*twice);
     if(id==='minimax')g.rotate(.04*wave);
   }
   g.translate(-x,-y);
   try{return draw()}finally{g.restore()}
 }
 function paper(x,y,size){
   g.save();g.translate(x,y);g.scale(size,size);
   const tri=(color,...p)=>{
     g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
     g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#91623d';g.lineWidth=.55;g.stroke()
   };
   tri('#ffe9bb',-11,-13,4,-3,0,0);tri('#fffbec',-6,-3,14,-7,1,0);
   tri('#fffdf5',-3,-3,6,-15,3,-1);tri('#ebbc7b',-3,-2,-10,-10,-7,-2);
   tri('#fff7db',-10,-10,-14,-7,-8,-8);g.restore();
 }
 function patArt(id,h,u,variant){
   const w=Math.sin(u*Math.PI),gold='#ffe382';
   g.globalAlpha*=Math.min(1,w*3);
   switch(id){
     case 'gemini':
       g.shadowColor='#985211';g.shadowBlur=3;
       for(let i=0;i<3;i++)glint((i-1)*21,-5-14*w+5*Math.sin(7*u+i),5+2*w,gold);
       break;
     case 'glm':
       if(variant){
         g.translate(h*.23,h*.77);g.rotate(.48*Math.sin(11*u));
         for(const [c,r] of [['#544259',8],['#ffdcb6',5]]){
           g.beginPath();g.moveTo(0,0);g.bezierCurveTo(26,2,9,-19,22,-24);g.strokeStyle=c;g.lineWidth=r;g.lineCap='round';g.stroke()
         }
       }break;
     case 'grok':
       if(variant){
         const s=cue.s,face=seatFor(s.position)?.[0];
         if(face==='front')for(const k of [-1,1])ellipse(g,k*h*.13,h*.37,7,3,'#ff708a99');
         else if(face!=='back'&&s.position.direction!=='away')ellipse(g,Math.sign(s.position.facing)*h*.135,h*.41,7,3,'#ff708a99');
       }else{
         g.translate(-h*.28,h*.48);g.rotate(.38*Math.sin(u*21));
         g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-9,-18,-24,-11);
         g.lineTo(-18,-2);g.quadraticCurveTo(-11,-7,-10,4);g.lineTo(0,0);g.fillStyle='#553564';g.fill();
       }break;
     case 'deepseek':
       for(let i=0;i<3;i++){g.strokeStyle='#bbf5ff';g.lineWidth=1.5;g.beginPath();g.arc(h*.3+6*Math.sin(6*u+i),h*.35-35*u-i*8,3+i,0,7);g.stroke()}
       break;
     case 'gpt':glint((cue.s.position.facing>0?-1:1)*h*.31,h*.74,7*w,gold);break;
     case 'qwen':
       for(let i=0;i<3;i++){g.strokeStyle='#fff8cb';g.beginPath();g.arc(-h*.22,12,13+i*5,3+u,4.6+u);g.stroke()}
       break;
     case 'doubao':
       for(let i=-2;i<=2;i++)line(g,i*6,-4,i*6,-9-8*Math.abs(Math.sin(i+12*u)),gold,3);
   }
 }
 function paint(){
   if(blocked())return;
   if(crane){
     const [x,y]=({solo:[322,244],duo:[381,212],quad:[546,210]})[apartment];
     paper(x*WIDTH/800,y*HEIGHT/480,1.15);
   }
   for(const s of slots){
     if(!s.id||!Number.isFinite(s.drawnTop))continue;
     const h=standardCharacterHeight(s,s.position.y);
     g.save();g.translate(s.drawnX,s.drawnTop);
     if(confetti!=null){
       const u=(now-confetti)/3000;
       for(let i=0;i<13;i++){
         const v=(u*1.3-i*.022);
         if(v<0||v>1)continue;
         g.save();g.globalAlpha*=Math.sin(v*Math.PI);
         g.translate((i-6)*9+8*Math.sin(i+v*7),-55+h*.88*v);g.rotate(i+v*8);
         g.fillStyle=['#ffca69','#ff819e','#97eada','#ded2ff'][i%4];g.fillRect(-2,-3,4,6);g.restore();
       }
     }
     if(s.grainUntil>now){
       const rear=seatFor(s.position)?.[0]==='back'||s.position.direction==='away';
       g.save();g.translate(h*(rear?.276:.18)*(s.position.facing>0?1:-1),h*(rear?.36:.4));g.rotate(-.42);
       ellipse(g,0,0,2.15,3.4,'#956444');ellipse(g,0,0,1.65,2.9,'#fffef4');g.restore()
     }
     if(s.scrollAt!=null&&now-s.scrollAt<1800){
       const u=(now-s.scrollAt)/1800,k=seatEase(Math.min(u,1-u)*4);
       g.translate(-h*.3,-14);g.scale(k,1);
       for(let j=-1;j<=1;j++){
         rect(g,j*14-7,-9,14,18,1,j?'#fff1cd':'#e8c89b','#b88155',.9);
         for(let i=0;i<3;i++)line(g,j*14-4,i*4-4,j*14+3,i*4-4,'#b88661',.8)
       }
       for(const n of [-21,21])rect(g,n-2,-12,4,24,2,'#995f47'); 
     }
     if(cue?.s===s){
       const age=now-cue.at;
       if(cue.kind==='pat'&&age>=0&&age<1450)patArt(deskPersona(s),h,age/1450,cue.variant);
       if(cue.kind==='yawn'){
         g.fillStyle='#f2e6ff';g.font='bold 17px serif';
         g.fillText('z',h*.27,-3-16*((age%1100)/1100));
       }
       if(cue.kind==='shades'){
         g.translate(0,-12);g.rotate(-.1);
         line(g,-24,-4,24,-4,'#241e39',3);
         for(const x of [-11,11]){rect(g,x-9,-5,18,13,5,'#211c32','#ffd590');line(g,x-5,2,x,-3,'#fff6ce',1.5)}
       }
     }
     g.restore();
   }
 }
 // Reserve room above the silhouette for stars, z's and paper folds.
 function headroom(s){
   if(s.scrollAt!=null&&now-s.scrollAt<1800)return 26;
   if(cue?.s!==s)return 0;
   if(cue.kind==='yawn'||cue.kind==='shades')return 23;
   return cue.kind==='pat'&&['gemini','qwen','doubao'].includes(s.id)?26:0;
 }
 function lineFor(s){
   if(cue?.neighbor===s&&now-cue.at>=1200&&!blocked())return '……别传染我啊！';
   return cue?.s===s&&!blocked()&&!s.after&&(!sharedActivityCue(s)||cue.kind==='pat')?cue.text:null;
 }
 return {mount,frame,still,pat,headroom,actor,paint,windowArt,spoken,tap,line:lineFor,speaking:()=>!!cue,get current(){return cue},get season(){return {snow,confetti,streak}}};
})();
