const THEME_KEY='qiguang-theme';
const themeChoice=document.querySelector('#theme-choice');
function applyStudioTheme(value,persist=false){
  const next=value==='light'?'light':'dark';
  document.documentElement.dataset.theme=next;
  if(themeChoice)themeChoice.value=next;
  if(persist){try{localStorage.setItem(THEME_KEY,next);}catch{}}
}
try{applyStudioTheme(localStorage.getItem(THEME_KEY)==='dark'?'dark':'light',false);}catch{applyStudioTheme('light',false);}
themeChoice?.addEventListener('change',()=>applyStudioTheme(themeChoice.value,true));
window.addEventListener('storage',e=>{
  if(e.key===THEME_KEY&&(e.newValue==='light'||e.newValue==='dark'))applyStudioTheme(e.newValue,false);
});
const modes={
  busy:[I18n.t('处理中'),'#a7e4cd'],
  idle:[I18n.t('待机休息'),'#ccafd8'],waiting:[I18n.t('等待确认'),'#ffd1a0'],coding:[I18n.t('写代码'),'#a7e4cd'],
  compact:[I18n.t('压缩上下文'),'#c6bbff'],parallel:[I18n.t('并行任务'),'#ffc896'],
  done:[I18n.t('已完成'),'#acf5c9'],error:[I18n.t('出错'),'#ffb4bb'],unknown:[I18n.t('未知'),'#b5b0c5'],
  expired:[I18n.t('状态过期'),'#c0b6ad'],rest:[I18n.t('坐下休息'),'#ccafd8']
};
WORK.add('busy'); // share working motion without claiming this task is writing code
const demoStates=['idle','waiting','coding','compact','parallel','done','expired'];
const DEMO_INTERVAL=9500;
const DONE_DISPLAY_MS=3200;
const aliases={
  chatgpt:'gpt',codex:'gpt','codex-cli':'gpt','gpt-desktop':'gpt','claude-code':'claude',
  dsh:'deepseek','deepseek-harness':'deepseek','deepseek harness':'deepseek','deepseek_harness':'deepseek',deepseekharness:'deepseek',anthropic:'claude',google:'gemini',
  'antigravity':'gemini',zhipu:'glm',zcode:'glm','qwen-code':'qwen',moonshot:'kimi',
  volcengine:'doubao','minimax-code':'minimax'
};
const canvas=document.querySelector('#stage');
let g=canvas.getContext('2d');
g.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
const controls=document.querySelector('#slots'), info=document.querySelector('#mode');
const errorNote=document.querySelector('#error');
const demoButton=document.querySelector('#demo'), liveButton=document.querySelector('#live');
const directFeed=location.protocol==='file:'&&new URLSearchParams(location.search).get('live')==='1';
const socketsAvailable=directFeed||location.protocol==='http:' || location.protocol==='https:';
// The standalone bundle uses the same current layouts as the tray preview,
// even after leaving the optional bay station. Only HTTP has a sync endpoint.
const offlineStudio=location.protocol==='file:'&&!directFeed;
let previewOnly=offlineStudio||location.pathname==='/studio/preview';
const displayWorker=socketsAvailable&&previewOnly&&new URLSearchParams(location.search).get('display')==='1';
const activityPaces={low:1.85,medium:1.35,high:1,test:.18};
const paceControl=document.querySelector('#pace-choice');
document.querySelector('#pace-setting').hidden=displayWorker;
if(!previewOnly){
  paceControl.value='high';paceControl.disabled=false;
  paceControl.querySelector('[value="test"]').hidden=true;
}
const glowChoice=document.querySelector('#furniture-glow');
const glowSetting=document.querySelector('#furniture-setting');
const glowKey='studio.furnitureGlow.v1';
try{glowChoice.checked=localStorage.getItem(glowKey)==='1';}catch{}
glowChoice.addEventListener('change',()=>{
  try{localStorage.setItem(glowKey,glowChoice.checked?'1':'0');}catch{}
});
function testHints(){
  return !displayWorker&&!document.body.classList.contains('cinema')&&
    (realtimeTrial&&!lifePreview||previewOnly&&(location.pathname==='/studio/preview'||
      paceControl.value==='test'&&(!lifePreview||lifePreview.pace==='test')));
}
function durationScale(){
  const mode=lifePreview?.pace??(realtimeTrial?realtimeTrialPrevious?.pace:paceControl.value);
  return activityPaces[mode]||1;
}
// Fast test scheduling may skip idle gaps, but keep a full demonstration.
function completeCycle(seconds){
  return durationScale()===activityPaces.test?seconds/activityPaces.test:seconds;
}
let activityClock=0;
const residentPortraits=new Map(), messages=new Map();
const deskLights={
  solo:[[548,164]],duo:[[216,164],[681,166]],
  quad:[[505,170],[649,170],[505,274],[651,275]]
};
const tvMode=document.querySelector('#tv-mode'), tvVideo=document.querySelector('#tv-video');
const tvFile=document.querySelector('#tv-file'), videoNote=document.querySelector('#video-note');
tvMode.querySelector('[value="game"]').hidden=!previewOnly;
tvVideo.src=ROOM_VIDEO;
tvVideo.muted=true;
let videoObjectURL, tvPowered=false, room;
const slots=['gpt','claude','deepseek','gemini'].map((id,i) => ({
  id,state:'idle',position:newPosition(i)
}));
let start=performance.now(), demoStart=null;
let connected=false, liveMode=false, socket=null, retry=null,lastSeen=0;
liveButton.disabled=!socketsAvailable;
liveButton.hidden=previewOnly;
document.querySelector('#back').hidden=!socketsAvailable||previewOnly;
document.querySelector('#tv-file-button').addEventListener('click',()=>tvFile.click());
tvFile.addEventListener('change',()=>{
  const file=tvFile.files[0];
  if(!file) return;
  if(videoObjectURL) URL.revokeObjectURL(videoObjectURL);
  videoObjectURL=URL.createObjectURL(file);
  tvVideo.src=videoObjectURL;
  tvMode.value='on';
  tvPowered=false;
  videoNote.textContent=file.name;
});
tvVideo.addEventListener('error',()=>{
  videoNote.textContent='无法播放这段视频，可选择 MP4 或 WebM。';
});
window.addEventListener('pagehide',()=>{
  if(videoObjectURL) URL.revokeObjectURL(videoObjectURL);
},{once:true});

function updateTelevision(watching,playingGame,mode=tvMode.value) {
  const powered=Boolean(geometry().tv)&&(playingGame||mode==='on'||(mode==='auto'&&watching));
  const playClip=powered&&!playingGame&&(!!videoObjectURL||!screenArt.ready());
  if(tvPowered===playClip)return powered;
  tvPowered=playClip;
  if(playClip)tvVideo.play().catch(error=>{
    if(error.name!=='AbortError') videoNote.textContent='视频暂时无法播放。';
  });
  else tvVideo.pause();
  return powered;
}

// Canvas-space overlay rectangles share one occupied list, seeded with
// actual avatar bounds. Labels and bubbles no longer paint over neighbours.
function safeOverlay(x,top,width,height,occupied,kind){
  const dxs=kind==='bubble'?[0,38,-38,75,-75,114,-114,155,-155,198,-198,232,-232]:[0,39,-39,79,-79,119,-119];
  const dys=kind==='bubble'?[0,-29,-58,-87,29,-116,58,87,116,145,174,203]:[0,29,-29,58,-58,87,-87,-116,116];
  let best=null,score=Infinity;
  for(const dy of dys)for(const dx of dxs){
    const left=Math.max(8,Math.min(WIDTH-width-8,x+dx-width/2)),y=top+dy;
    if(y<12||y+height>HEIGHT-7)continue;
    if(occupied.some(r=>left<r.x+r.width+3&&left+width+3>r.x&&
      y<r.y+r.height+3&&y+height+3>r.y))continue;
    const cost=Math.abs(x-left-width/2)+Math.abs(dy)*.88;
    if(cost<score){best={x:left,y,width,height,kind};score=cost;}
  }
  if(!best&&kind==='badge-edge'){
    const starts=[12,HEIGHT-height-8,41,HEIGHT-height-37];
    for(const y of starts)for(let left=8;left+width<=WIDTH-8;left+=12){
      if(occupied.some(r=>left<r.x+r.width+3&&left+width+3>r.x&&
        y<r.y+r.height+3&&y+height+3>r.y))continue;
      const cost=Math.abs(x-left-width/2)+Math.abs(y-top)*.88;
      if(cost<score){best={x:left,y,width,height,kind:'badge'};score=cost;}
    }
  }
  if(best)occupied.push(best);
  return best;
}

function paintBadge(x,y,name,state,text,occupied,key,age=Infinity,stage=-1) {
  const [,color]=modes[state];
  g.font='650 13px "Microsoft YaHei UI",sans-serif';
  const title=g.measureText(name).width;
  g.font='12px "Microsoft YaHei UI",sans-serif';
  let contents=title+(text?g.measureText(text).width+35:29);
  let pos=safeOverlay(x,y,contents,26,occupied,'badge');
  if(!pos&&['waiting','error','done','unknown','expired'].includes(state))pos=safeOverlay(x,y,contents,26,occupied,'badge-edge');
  if(!pos&&text){
    text='';contents=title+29;
    pos=safeOverlay(x,y,contents,26,occupied,'badge');
  }
  if(!pos)pos=safeOverlay(x,y,contents,26,occupied,'badge-edge');
  if(!pos)return;
  y=pos.y;x=pos.x+contents/2;
  hitAreas.push({key,x:x-contents/2,y,width:contents,height:26});
  const needsAttention=state==='waiting'&&stage!==2||state==='error';
  const doneHot=state==='done'&&age<DONE_DISPLAY_MS/1000;
  const busyHot=state==='busy'&&age<0.9;
  const phase=performance.now()/(stage===1?520:165);
  // The overhead status badge is the notification surface: urgent states keep
  // a gentle pulse, a completed/busy transition pops once, and the same badge
  // grows a glow instead of opening an OS notification.
  const scale=stage===1?1.035:needsAttention?1.07+0.035*Math.sin(phase)
    :doneHot?1+0.16*Math.pow(1-age/(DONE_DISPLAY_MS/1000),2)
      :busyHot?1+0.08*(1-age/0.9):1;
  g.save();
  g.translate(x,y+13);g.scale(scale,scale);g.translate(-x,-(y+13));
  if(needsAttention||doneHot||busyHot){
    g.save();
    g.shadowColor=color;
    g.shadowBlur=needsAttention?18:11;
    g.globalAlpha=stage===1?.54+.1*Math.sin(phase):needsAttention?0.68+0.18*Math.sin(phase):0.62;
    rect(g,x-contents/2-3,y-3,contents+6,32,11,color+'55',color);
    g.restore();
  }
  rect(g,x-contents/2,y,contents,26,8,needsAttention?'#372d27f4':'#232330ec',
    needsAttention?color:selectedResident===key?'#fff0cd':'#9d8da578');
  g.textBaseline='middle';
  g.font='650 13px "Microsoft YaHei UI",sans-serif';
  g.fillStyle='#fff7fe';
  g.fillText(name,x-contents/2+9,y+13);
  ellipse(g,x-contents/2+title+(text?20:19),y+13,2.5,2.5,color);
  if(text){
    g.font='12px "Microsoft YaHei UI",sans-serif';
    g.fillStyle=color;
    g.fillText(text,x-contents/2+title+27,y+13);
  }
  g.restore();
}

function seatVerticalAnchor(seat){
  return !seat?1:seat[3]??(seat[0]==='back'?.87:.72);
}

function paintActor(slot,i,state,t,dt) {
  const inherited=residentStandardContext;
  const pose=seatFor(slot.position)?.[0];
  const facing=pose==='front'?'front':pose==='back'?'back':pose&&(pose.startsWith('away')||pose.startsWith('desk'))?'oblique':slot.position.direction==='away'?'back':'side';
  const m=g.getTransform(),a=slot.position;
  const world=[m.a*a.x+m.c*a.y+m.e,m.b*a.x+m.d*a.y+m.f];
  residentStandardContext={id:slot.id,key:outfitKey(slot),nominal:standardCharacterHeight(slot,a.y),facing,fold:0,slot,timeline:{t,world}};
  slot.uniformHeadTrace=null;
  try{
    return paintActorBody(slot,i,state,t,dt);
  }
  finally{residentStandardContext=inherited;}
}

function paintActorBody(slot,i,state,t,dt) {
  const actor=slot.position;
  const wave=state==='idle'&&canGreet(slot)&&responseFor(slot,'idle');
  const seat=quotaSeatView(actor,seatFor(actor));
  const site=seat&&roomPlan()?.anchors?.seats[actor.node];
  const rig=chairProfile(slot,site);
  slot.deskTrace=null;
  if(site?.dock==='pearl-chair')return paintPearlChairActor(slot,site,state,t);
  if(site?.dock==='bay-chair')return paintBayChairActor(slot,site,state,t);
  if(rig){
    slot.seatProp=null;slot.bayStoolTrace=null;actor.reactingOnFloor=false;
    updateUpperBody(slot,state,false,t,dt,i,false);
    return paintProfileDesk(slot,state,t,rig);
  }
  const dock=seat&&currentSoloLayout()?.docks?.[actor.node];
  const contactArt=seat?.[0]!=='front'&&dock&&dock!=='stool'&&residentPoseImage(slot,'dock-'+dock);
  const contact=contactArt&&spriteMetrics.get(contactArt);
  const progress=actor.sit;
  const {y}=actor;
  const sitPart=seatEase((progress-.30)/.70);
  const moveIn=dock==='stool'?seatEase(progress):sitPart;
  // Finish the lateral step before switching to the tucked work pose.
  // The up/down motion still follows the cushion contact curve.
  const slide=site?.layer==='side'?seatEase((progress-.09)/.56):moveIn;
  const x=seat?lerp(actor.x,sx(seat[1]),slide):actor.x;
  const naturalHeight=residentStandardContext.nominal;
  if(dock==='stool'&&(!actor.path.length||actor.sit>0)&&paintBayStool(slot,state,naturalHeight,seat,t))return;
  slot.bayStoolTrace=null;
  const height=naturalHeight;
  const last=contact?contact.frames.length-1:0;
  const contactCel=contact?Math.round(seatEase((progress-.47)/.53)*last):0;
  const endHeight=contact?spriteHeightAt(contact,last,height):height;
  const bodyHeight=contact?spriteHeightAt(contact,contactCel,height):height;
  const hipToFeet=endHeight*(1-seatVerticalAnchor(seat));
  // Settle both the drawing and hit box onto the loaded cushion.
  const softSeat=seatFabric(slot,site);
  const sink=cushionSink(softSeat,progress,height);
  // Small preparatory bend, then release the weight at cushion contact.
  // A progress-only curve retraces cleanly when a seat is vacated mid-move.
  const approach=seat?.[0]==='front'?seatEase((progress-.19)/.19)*(1-seatEase((progress-.38)/.23)):0;
  const settle=seat?.[0]==='front'?seatEase((progress-.73)/.16)*(1-seatEase((progress-.89)/.11)):0;
  const feet=seat?lerp(y,sy(seat[2])+hipToFeet,moveIn)+sink+height*(.012*approach+.008*settle):y;
  const genericSeat=seat&&!contact;
  const deskContact=genericSeat&&actor.node===soloDeskContact.node&&soloDeskProfile(slot);
  if(deskContact){
    // Explicit boot/hip registration already solves this hand-off. Reusing
    // the generic head-crop offset here dragged the planted feet on turns.
    slot.anchorMemory=null;
  }
  if(seat)actor.reactingOnFloor=false;
  if(!genericSeat||progress<.995){slot.handsPerformance=null;slot.seatProp=null;}
  const bend=genericSeat?seatedProjection(slot,seat[0],site?.role==='desk',height,seatedCel(site)):null;
  residentStandardContext.seatBend=bend;
  residentStandardContext.cushion=site?.role==='sofa'&&seat?.[0]!=='back';
  if(residentStandardContext.cushion&&seat[0]==='front')residentStandardContext.facing='front';
  slot.drawnHeight=bodyHeight;
  slot.drawnX=x;
  slot.drawnTop=feet-bodyHeight;
  slot.drawnBottom=feet;
  projectSeatBounds(slot,bend);
  const key=rosterKey(slot);
  hitAreas.push({key,x:x-height*.45,y:slot.drawnTop,width:height*.9,height:(bend?slot.drawnHeight:height)+13});
  const poseState=wave?'waiting':state;
  const replying=['chat','discuss','story'].includes(actor.activity)&&sharedActivityCue(slot);
  updateUpperBody(slot,poseState,wave,t,dt,i,replying);
  // Fade out the walking shadow as the cushion takes the weight.
  if(actor.sit<1){
    g.save();
    g.globalAlpha=1-seatEase(actor.sit);
    g.translate(x,y-1);
    g.transform(1,-.08,.28,1,0,0);
    g.scale(height*.37,height*.068);
    const shadow=g.createRadialGradient(0,0,0,0,0,1);
    shadow.addColorStop(0,'#24162b91');shadow.addColorStop(.50,'#29192949');shadow.addColorStop(1,'#29192900');
    g.fillStyle=shadow;g.fillRect(-1,-1,2,2);
    g.restore();
  }
  if(site){
    const cx=sx(site.support[0]),cy=sy(site.support[1])+1;
    // Locked quota poses reuse the baked shade for pixel-stable holds.
    if(quotaSeated(actor))paintQuotaShade(cx,cy,height*.36);
    else if(softSeat&&seat[0]==='back'){
      contactShade(cx,cy+sink-height*.116,height*.405,height*.125,cushionLoad(progress)*.68);
    }else if(residentStandardContext.cushion){
      const weight=seatEase((progress-.48)/.48);
      contactShade(cx,cy+sink+height*.024,height*.46,height*.098,weight*.69);
      contactShade(cx,cy+sink+height*.051,height*.32,height*.045,weight*.68);
    }else contactShade(cx,cy,height*.36,5,seatEase((progress-.70)/.27)*.8);
  }
  if(selectedResident===key&&!seat)ellipse(g,x,slot.drawnBottom+1,height*.34,6,'#ffe4b43d');
  g.save();
  g.translate(x,feet);
  if((state==='unknown'||state==='expired')&&!localClients.only(slot))g.globalAlpha=state==='expired'?.56:.70;
  const holdingCards=actor.activity==='board'&&!actor.path.length&&boardRound(activityClock,t);
  if(seat?.[0]==='front'&&progress>0&&progress<1){
    // Balance over the planted feet before the weight passes to the seat.
    const shift=seatEase((progress-.085)/.19)*(1-seatEase((progress-.275)/.28));
    g.rotate((actor.facing<0?-1:1)*(.028*shift-.009*settle));
  }
  if(seat&&progress<.21){
    const view=actor.approachView||walkView(actor);
    drawResidentWalk(slot,height,null,false,.25,{view,gait:false});
  }else if(contact){
    if(seat[0].endsWith('right'))g.scale(-1,1);
    fitSprite(contactArt,contactCel,height,dock==='desk'?residentStyle[slot.id].desk:.50);
  }else if(genericSeat&&seat[0]==='back'&&progress<.999){
    slot.anchorMemory=null;
    const single=['doubao','minimax'].includes(slot.id)||slot.id==='gpt'&&site.role==='desk';
    const plant=seatEase((progress-.26)/.56);
    const rise=height*(single?0:.018)*(1-plant);
    const dip=height*.018*Math.sin(plant*Math.PI);
    const edge=-hipToFeet-rise+dip;
    if(!single){
      const key=outfitKey(slot),desk=site.role==='desk';
      const lift=key==='gemini-starlight'?.026:desk?({claude:.061,deepseek:.096,dsh:.09,gemini:.045,
       'deepseek-amber':.113,glm:.065,qwen:.073,kimi:.082,grok:.09}[key]??.07):.081;
      const trail=seatEase((progress-.30)/.54);
      residentStandardContext.drape=height*(lift*(1-trail)-.009*Math.sin(trail*Math.PI));
      // Track the moving hem, including the length of the folds. A short
      // shoe should take just as long to emerge as a taller boot.
      const trim=desk?({claude:.055,deepseek:.063,dsh:.063,gemini:.113,
       'gemini-starlight':.051,'deepseek-amber':.027,glm:.086,qwen:.02,kimi:.019,grok:.021}[key]??.05):
       ({gpt:.039,gemini:.058,'gemini-starlight':.051,dsh:.061,glm:.086}[key]??.022);
      const v=Math.max(0,Math.min(1,(progress-.235)/.54));
      const q=lerp(v,seatEase(v),.28);
      const shoeGap=key==='claude'?.052*height*(1-q):0;
      const sole=edge+hipToFeet-residentStandardContext.drape-shoeGap+
        height*lerp(lift+.018,-trim,q);
      if(site.role==='card')cardStoolFootwork(slot,height,progress,sole);
      else rearFootwork(slot,height,progress,0,sole);
    }
    g.translate(0,edge);
    drawSeatedResident(slot,state,height,t,seat,holdingCards,seatEase((progress-.84)/.16));
    residentStandardContext.drape=0;
    paintMusic(slot,height,t);
  }else if(genericSeat&&(seat[0]==='front'||progress>=seatedCel(site))){
    const ready=seatEase((progress-.84)/.16);
    g.translate(0,-hipToFeet);
    drawSeatedResident(slot,state,height,t,seat,holdingCards,ready);
    paintMusic(slot,height,t);
  }else if(genericSeat){
    // A fitted desk seat needs a small knee preparation and a release
    // before the seated cel, not the full sofa crouch carried into the switch.
    residentStandardContext.fold=deskContact
      ?height*.018*seatEase((progress-.21)/.16)*(1-seatEase((progress-.39)/.19))
      :height*.088*seatEase((progress-.21)/.39);
    drawResidentWalk(slot,height,seat,false,.48);
  }else{
    actor.reactingOnFloor=Boolean(wave);
    if(!affection.floor(slot,height)&&!lifePhoto.floor(slot,state,height)){
      if(!drawResidentDetail(slot,state,height,t))drawResidentWalk(slot,height,null,false);
      paintPersonalFloor(slot,state,height,t);
    }
  }
  g.restore();
}

function canGreet(slot) {
  if(slot.position.quota)return false;
  const actor=slot.position;
  return !actor.social&&!actor.path.length&&!actor.node.startsWith('desk')&&!/^seat\d+$/.test(actor.node)
    &&!['water','tea','pet'].includes(actor.activity);
}

function paintDeskLights(states,t) {
  const layout=photoLayout();
  const lights=layout?(layout.taskLamps||[layout.lamp]):deskLights[apartment];
  const lit=new Set();
  lights.forEach((lamp,i)=>{
    if(!lamp||!slots[i].id||!WORK.has(states[i]))return;
    const [x,y]=lamp;
    if(lit.has(x))return;
    lit.add(x);
    const px=layout?sx(x):x*WIDTH/DISPLAY_ART_WIDTH,py=layout?sy(y):y*HEIGHT/DISPLAY_ART_HEIGHT;
    const radius=44+Math.sin(t*1.18+i)*1.3;
    const bloom=g.createRadialGradient(px,py,0,px,py,radius);
    bloom.addColorStop(0,'#ffdc8b9c');bloom.addColorStop(.37,'#ffd48d4a');
    bloom.addColorStop(1,'#ffd48d00');
    g.save();g.globalCompositeOperation='screen';g.fillStyle=bloom;
    g.fillRect(px-radius,py-radius,radius*2,radius*2);g.restore();
  });
}

function paintResidentCue(slot,state,t,now,occupied) {
  if(slot.position.quota)return;
  const {position:a}=slot, key=rosterKey(slot);
  const tap=tapSession?.slot===slot&&tapSession.state===state?tapSession:null;
  const line=tap?.line&&now-tap.at>=290&&now-tap.at<2750?customLine(slot,tap.line,tap):null;
  const response=responseFor(slot,state,now)||(line?{message:line}:null);
  const finished=state==='done'&&now-slot.visualSince<DONE_DISPLAY_MS;
  const sharedLine=sharedActivityCue(slot);
  if(sharedLine!==slot.lastSocial){slot.lastSocial=sharedLine;slot.socialEvent={}}
  const extra=livingEnabled&&(livingPlus.line(slot)||residentLife.line(slot));
  const moment=!extra&&!living.reserved(slot)&&!response&&!sharedLine&&!finished&&state!=='waiting'&&state!=='error'?slot.moment:null;
  const egg=living.line(slot);
  if(!(extra||egg||response||state==='waiting'||state==='error'||finished||sharedLine||moment))return;
  const stage=waitingStage(slot,state);
  const quiet=stage===2;
  const reminder=stage>0&&!response&&!extra&&!egg&&!sharedLine;
  const jumpTs=state==='waiting'&&!response&&!extra&&!egg&&!sharedLine?waitingWindow.stamp(slot):0;
  const arrow=jumpTs?18:0;
  const message=reminder&&quiet?waitLabel(stage)+' · '+elapsed(slot.since):
    response?.message||extra||egg||(moment?sayScene(slot,moment.code,moment):
    customLine(slot,state==='waiting'?cueDefaults.confirm:state==='error'?cueDefaults.help:finished?cueDefaults.done:sharedLine,sharedLine?slot.socialEvent:slot.visualSince));
  if(!message)return;
  if(livingEnabled)livingPlus.spoken(slot,message);
  const centerY=Math.max(28,(slot.reaction?-13:0)-(livingEnabled?livingPlus.headroom(slot):0)+(slot.drawnTop??a.y-106)-19+(quiet?0:2*Math.sin(2.8*t)));
  const accent=modes[state][1];
  g.save();
  g.font='600 13px "Microsoft YaHei UI",sans-serif';
  const portrait=response&&residentPortrait(slot);
  let lines=wrapResidentLine(message);
  if(reminder&&stage===1)lines=[...lines,waitLabel(stage)];
  const mark=reminder&&quiet?'sigh':finished&&!response&&!extra&&!egg?slot.finishKind:null;
  const heading=moment?.title?21:0;
  let height=25+(lines.length-1)*17+heading;
  let width=Math.max(88,...lines.map(line=>g.measureText(line).width+18))+(portrait?29:0)+(moment&&!heading?29:0)+(mark?22:0);
  width+=arrow;
  const targetX=(slot.drawnX??a.x)+(sharedLine?0:41);
  let pos=safeOverlay(targetX,centerY+13-height,width,height,occupied,'bubble');
  if(!pos&&(reminder||jumpTs)){
    // Four occupied desks can leave no room for a multi-line speech bubble.
    // Keep the short prompt, with the resident name if it has to move away.
    if(!quiet){
      lines=[waitLabel(stage)];height=25;width=g.measureText(lines[0]).width+18+arrow;
      pos=safeOverlay(targetX,centerY+13-height,width,height,occupied,'bubble');
    }
    if(!pos){
      lines=[nameOf(slot)+' · '+lines[0]];
      width=g.measureText(lines[0]).width+18+(mark?22:0)+arrow;
      pos=safeOverlay(targetX,centerY+13-height,width,height,occupied,'badge-edge');
    }
  }
  if(!pos){g.restore();return;}
  const x=pos.x+width/2,y=pos.y+height/2;
  // Only the initial wait and errors pulse. Later waits tap, then settle.
  const cueAge=Math.max(0,(now-(slot.visualSince??now))/1000);
  const urgent=stage===0||state==='error';
  const pop=state==='done'&&finished?1+0.22*Math.pow(1-cueAge/(DONE_DISPLAY_MS/1000),2):1;
  const cueScale=stage===1?1.035:urgent?1.1+0.04*Math.sin(now/165):pop;
  g.save();
  // A restrained double knock, then several seconds of stillness.
  const beat=now%5200;
  const lift=stage===1&&beat<720?3*Math.sin(beat*Math.PI/360)**2:0;
  if(lift)g.translate(0,-lift);
  g.translate(x,y);g.scale(cueScale,cueScale);g.translate(-x,-y);
  if(urgent||pop>1){
    g.save();
    g.shadowColor=accent;g.shadowBlur=urgent?28:16;
    g.globalAlpha=urgent?0.86+0.12*Math.sin(now/165):0.68;
    g.lineWidth=2;
    rect(g,pos.x-3,pos.y-3,width+6,height+6,13,accent+'55',accent);
    g.restore();
  }
  rect(g,pos.x,pos.y,width,height,11,'#222026ee',quiet?'#d0ad84a0':accent);
  if(mark)paintStatusMark(g,mark,pos.x+16,y,cueAge,accent);
  g.textAlign='center';g.textBaseline='middle';
  if(moment){
    const age=Math.max(0,(now-moment.start)/1000);
    g.save();g.translate(pos.x+17,heading?pos.y+15:y);
    thoughtGlyph(g,moment.id,age,accent,moment.code);
    if(heading){
      g.textAlign='left';g.fillStyle=accent;g.fillText(moment.title,18,0);
      for(let j=0;j<3;j++)ellipse(g,80+j*6,1-Math.sin(age*4-j)*1.6,1.5,1.5,accent);
    }
    g.restore();
  }
  lines.forEach((line,i)=>{
    g.fillStyle=reminder&&stage===1&&i===lines.length-1?'#fff6dd':accent;
    g.fillText(line,x-arrow/2+(portrait||moment&&!heading?13:mark?11:0),pos.y+13+i*17+heading);
  });
  if(jumpTs){
    const right=pos.x+width-10;
    g.strokeStyle=accent;g.lineWidth=1.7;g.lineCap='round';g.lineJoin='round';
    g.beginPath();g.moveTo(right-8,y+4);g.lineTo(right,y-4);
    g.moveTo(right-7,y-4);g.lineTo(right,y-4);g.lineTo(right,y+3);g.stroke();
  }
  if(portrait){
    const left=x-width/2+5;
    g.beginPath();g.arc(left+12,y,11,0,Math.PI*2);g.clip();
    g.fillStyle='#4b405f';g.fillRect(left,y-12,24,24);
    const crop=Math.min(portrait.width,portrait.height)*.71;
    g.drawImage(portrait,(portrait.width-crop)/2,0,crop,crop,left,y-12,24,24);
  }
  g.restore();
  g.restore();
  hitAreas.push(jumpTs?{key,jumpTs,x:x-width*cueScale/2,y:y-height*cueScale/2-lift,
    width:width*cueScale,height:height*cueScale}:{key,x:pos.x,y:pos.y,width,height});
}

function roomMotionState(slot,state,now){
  // Reuse the original work/discussion motion, but keep the event name and
  // all visible text honest for a task that did not explicitly say "code".
  // Free movement is visual only. A process is not proof of an idle
  // model. Keep the authoritative state unknown and never unlock a task.
  if(state==='unknown'&&localClients.only(slot)&&!slot.message)return 'idle';
  return state==='busy'?'coding':state==='done'&&now-slot.visualSince>=DONE_DISPLAY_MS?'idle':state;
}

function paintRoomLayers(plate,motionStates,seconds,dt,now){
  const legacyQuad=apartment==='quad'&&!currentSharedLayout();
  const layers=legacyQuad?[
    [260,()=>drawOccluder(g,room,5)],
    [432,()=>drawOccluder(g,room,6)],
    [347,()=>drawOccluder(g,room,7)],
    [550,()=>drawOccluder(g,room,9)],
    [551,()=>drawOccluder(g,room,10)],
    [307,()=>drawOccluder(g,room,11)],
    [285,()=>drawOccluder(g,room,12)]
  ]:littleRoomLayers(plate,motionStates,seconds,activityClock);
  if(legacyQuad) STATIONS.forEach(([,y],i)=>{
    layers.push([y+42,()=>drawOccluder(g,room,i+1)]);
  });
  if(now!=null){
    deskContext.layers(layers,now);
    lifeKeepsakes.layers(layers);
  }
  slots.forEach((slot,i)=>{
    if(slot.id) layers.push([sofaContactDepth(slot.position)??slot.position.y,()=>living.actor(slot,()=>paintRoomActor(slot,i,motionStates[i]==='rest'?'idle':motionStates[i],seconds,dt))]);
  });
  layers.sort((a,b)=>a[0]-b[0]);
  layers.forEach(([,draw])=>draw());
}

// Repaint only the room and posed residents on demand. Never copy the live
// canvas: its labels, dialogue and video may contain private information.
// This path must not tick simulation, interactions, timers or journal events.
function captureJournalScene(){
  const image=styleMakeCanvas(canvas.width,canvas.height);
  const now=renderAt.previous??performance.now(),seconds=(now-start)/1000;
  const sky=renderAt.sky??(skyControl.value==='auto'?skyAtHour(new Date().getHours()):skyControl.value);
  const dusk=Math.min(1,(now-(renderAt.skySince??now-650))/650),fade=dusk*dusk*(3-2*dusk);
  const states=slots.map(s=>s.visualState??s.state);
  const motion=states.map((state,i)=>roomMotionState(slots[i],state,now));
  const stage=g,areas=hitAreas,party=gathering,cue=livingPlus.current;
  // Pose renderers update registration, hand contacts, bounds and the
  // current card deal. Keep actor identity for social and affection poses.
  const restore=slots.map(s=>[s,{...s}]);
  if(cue)restore.push([cue,{...cue}]);
  try{
    g=image.getContext('2d');
    hitAreas=[];
    if(party)gathering={...party};
    for(const s of slots){
      const a=s.position;
      s.position={...a};
      if(a.quota){
        // Retain the seat orientation but omit the quota-specific face.
        s.position.riseFromQuota=a.node;
        s.position.quota=false;
      }
      if(s.upperBody)s.upperBody={...s.upperBody};
      if(s.anchorMemory)s.anchorMemory={...s.anchorMemory};
    }
    const plate=apartmentPlate(sky);
    drawRoomPlate(plate);
    drawWeather(sky,seconds,fade,plate);
    if(sky!=='night'||!currentSharedLayout())paintDeskLights(states,seconds);
    const {powered,playingGame}=renderAt.media||{};
    // Only built-in painted reels and games are eligible for the card.
    television(g,{readyState:0},powered&&(playingGame||!videoObjectURL),playingGame,seconds);
    paintRoomLayers(plate,motion,seconds,0,null);
    roomLight(sky,fade);
  }finally{
    g=stage;hitAreas=areas;gathering=party;
    for(const [item,before] of restore){
      for(const key of Object.keys(item))if(!Object.hasOwn(before,key))delete item[key];
      Object.assign(item,before);
    }
  }
  return image;
}

function renderAt(now) {
  const seconds=(now-start)/1000;
  const frameTime=Math.max(0,(now-(renderAt.previous ?? now))/1000);
  const dt=Math.min(.09,frameTime);
  // Only deadlines use scaled time. Travel, pose, props and gestures use seconds / dt.
  const pace=durationScale();
  glowSetting.hidden=displayWorker||testHints();
  if(!previewOnly)paceControl.disabled=realtimeTrial&&!lifePreview;
  activityClock+=Math.min(.25,frameTime)/pace;
  renderAt.previous=now;
  const sky=skyControl.value==='auto'?skyAtHour(new Date().getHours()):skyControl.value;
  if(renderAt.sky!==sky){
    renderAt.skySince=renderAt.sky===undefined?now-650:now;
    renderAt.sky=sky;
  }
  const dusk=Math.min(1,(now-renderAt.skySince)/650);
  const lightFade=dusk*dusk*(3-2*dusk);
  hitAreas=[];
  const plate=baySeatMode?baySeatPlate(dt):apartmentPlate(sky);
  if(baySeatMode)deskContext.clear();
  drawRoomPlate(plate);
  drawWeather(sky,seconds,lightFade,plate);
  focusMode.paintLight();
  syncQuotaResidents();
  if(previewOnly||realtimeTrial)updatePreviewTrial(activityClock,seconds);
  const rotation=demoStart===null?null:Math.max(0,Math.floor((now-demoStart)/DEMO_INTERVAL));
  const states=slots.map((slot,i)=>{
    if(slot.position.quota)return 'rest';
    if(previewTrial?.members.includes(slot))return previewTrial.state;
    return rotation===null||liveMode||previewTrial?slot.state:demoStates[(i+rotation)%demoStates.length];
  });
  if(sky!=='night'||!currentSharedLayout())paintDeskLights(states,seconds);
  const motionStates=states.map((state,i)=>{
    const slot=slots[i];
    if(slot.visualState!==state) {
      slot.visualState=state;
      slot.visualSince=state==='done'&&slot.finishKind==='past'?now-DONE_DISPLAY_MS:now;
    }
    return roomMotionState(slot,state,now);
  });
  updateDirections(states,now);
  // A reconnected snapshot may still say "done". Preserve its status, but
  // do not count it as another finish in the optional celebration hooks.
  living.begin(now,states.map((st,i)=>st==='done'&&slots[i].finishKind==='past'?'idle':st),sky);
  if(livingEnabled){livingPlus.frame(now);livingPlus.windowArt()}
  if(baySeatMode){
    syncBaySeat(slots[0],motionStates[0]);
  }else{
    slots.forEach((slot,i)=>{
      if(slot.id) {
        const greeting=states[i]==='idle'&&canGreet(slot)&&responseFor(slot,'idle',now);
        if(slot.directive?.mode!=='pick'&&!living.paused(slot)&&!livingPlus.still(slot)&&!lifePhoto.posing(slot,states[i]))updatePosition(slot,i,motionStates[i],slots,activityClock,(greeting&&!slot.directive)?0:dt);
      }
    });
    const shared=currentSharedLayout();
    const mediaTrial=['watch','console','voyage'].includes(previewTrial?.kind);
    const mediaMode=mediaTrial?'auto':tvMode.value;
    updateSharedActivities(shared,slots,motionStates,activityClock,mediaMode,paceControl.value==='test',Math.random,seconds,!previewTrial);
    const media=sharedMedia();
    const watching=shared?Boolean(media):slots.some(slot=>slot.id&&slot.position.activity==='watch'&&!slot.position.path.length);
    const playingGame=mediaMode==='game'||(mediaMode==='auto'&&media==='console');
    const powered=updateTelevision(watching,playingGame,mediaMode);
    television(g,tvVideo,powered,playingGame,seconds);
    renderAt.media={powered,playingGame};
    paintRoomLayers(plate,motionStates,seconds,dt,now);
  }
  roomLight(sky,lightFade);
  living.paint();
  if(livingEnabled)livingPlus.paint();
  const shared=currentSharedLayout();
  const badges=slots.map((slot,i)=>({slot,state:states[i],motionState:motionStates[i]}))
    .filter(({slot})=>slot.id&&residentPortraits.has(slot.id))
    .sort((a,b)=>Number(Boolean(a.slot.position.path.length))-Number(Boolean(b.slot.position.path.length)));
  const occupied=hitAreas.map((r)=>({...r,kind:'actor'}));
  paintFurnitureGlow(now);
  paintAngerMarks(now,occupied);
  if(testHints()&&(picking||tapSession?.interact&&now-tapSession.at<3150))occupied.push({x:150,y:8,width:660,height:43});
  for(const {slot,state,motionState} of badges){
    const actor=slot.position;
    const seated=state==='rest'&&!actor.path.length&&currentSharedLayout();
    const atCardTable=shared?.cardBackSeats&&actor.activity==='board'&&!actor.path.length&&gathering?.phase==='active';
    if(slot.directive?.mode==='pick')continue;
    const label=localClients.only(slot)?'运行中':riceVisit(slot)?(actor.path.length?'去盛饭':'吃白饭'):actor.quota?'额度用完':(baySeatMode||['waiting','error','busy','expired','unknown'].includes(state))?modes[state][0]:seated||atCardTable?'':hobbyLabel(slot,motionState)||activityText(actor,motionState);
    const fitted=actor.sit>.6&&currentSoloLayout()?.docks?.[actor.node];
    const chairSeat=fitted==='bay-chair';
    const profileChair=fitted==='pearl-chair';
    const badgeY=profileChair?Math.max(actor.y,sy(785))+15:chairSeat?Math.max(actor.y,sy(744))+15:baySeatMode?slot.drawnBottom+14:atCardTable&&!shared.cardBackSeats.includes(actor.node)?slot.drawnTop-28:
      (fitted?slot.drawnBottom:Math.max(actor.y,slot.drawnBottom))+14;
    paintBadge(slot.drawnX??actor.x,badgeY,nameOf(slot),state,I18n.t(label),occupied,rosterKey(slot),
      Math.max(0,(now-(slot.visualSince??now))/1000),waitingStage(slot,state));
  }
  stepMoments(now,states);
  living.cues();
  residentLife.frame(now);
  lifeKeepsakes.paint(now,occupied);
  lifeCollection.frame(states);
  const cueOrder=badges.slice().sort((a,b)=>Number(['waiting','error'].includes(b.state))-Number(['waiting','error'].includes(a.state)));
  for(const {slot,state} of cueOrder)paintResidentCue(slot,state,seconds,now,occupied);
  if(now-(renderAt.presenceAt||0)>350){
    renderAt.presenceAt=now;
    refreshPresence(states);
  }
  paintTapGuide(now);
  hitAreas=cameraHits(hitAreas);
  waitingWindow.refresh();
  updateLife(now,states);
  manJing.refresh(now);
  captureDisplay(now,states);
}

function sourceCast(source) {
  const key=source.toLowerCase();
  return Object.hasOwn(aliases,key)?aliases[key]:key;
}
function classify({state,text}) {
  if (state==='busy') {
    if (/压缩上下文|整理上下文|context.?compact|compact(ing|ion)?\b/i.test(text || '')) return 'compact';
    if (/多任务|并行|子任务|parallel|multi.task|sub.?agent/i.test(text || '')) return 'parallel';
    if (/写代码|敲代码|编写代码|编程|写程序|\bcoding\b|writing code/i.test(text || '')) return 'coding';
    return 'busy';
  }
  return Object.hasOwn(modes,state)?state:'unknown';
}
// A costume is not an event source. Roster keys keep their own explicit
// source binding, even if several sources can use the same skin.
const bindingKey=prefKey+'-source-bindings-v1';
const sourceBindings=new Map();
try{
  for(const [key,value] of Object.entries(JSON.parse(localStorage.getItem(bindingKey))||{})){
    if(key==='dsh'&&!sourceBindings.has('deepseek')&&typeof value==='string'&&value.length<=64)sourceBindings.set('deepseek',value);
    if(Object.hasOwn(CAST,key)&&typeof value==='string'&&value.length<=64)sourceBindings.set(key,value);
  }
}catch{}
function defaultSource(slot){
  const key=rosterKey(slot);
  return customResidents.get(key)||(key==='gpt'?'codex':key);
}
function autoSource(slot){
  const canonical=defaultSource(slot);
  const usable=m=>m&&!['expired','unknown'].includes(m.state);
  if(usable(messages.get(canonical)))return canonical;
  // Fallback only when canonical data is absent or unavailable. Source order
  // in the server snapshot is registration order, never a cross-clock contest.
  const candidates=[...messages.values()].filter(m=>sourceCast(m.source)===rosterKey(slot));
  return candidates.find(usable)?.source??(messages.has(canonical)?canonical:candidates[0]?.source??canonical);
}
function customSource(key){
  const name=customResidents.get(key);
  if(!name)return undefined;
  // Custom entries historically collapse spelling/case variants into one
  // registered name. This is not an alias contest between different products.
  let chosen;
  for(const m of messages.values()){
    if(m.source.toLowerCase()!==name.toLowerCase())continue;
    if(!chosen||m.ts>chosen.ts)chosen=m;
  }
  return chosen?.source??name;
}
function liveSources(){
  const allocated=new Set(),result=new Map();
  // A fixed custom source has precedence over saved overrides, then defaults.
  const rank=s=>customResidents.has(rosterKey(s))?0:sourceBindings.has(rosterKey(s))?1:2;
  for(const slot of slots.filter(s=>s.id).sort((a,b)=>rank(a)-rank(b))){
    const key=rosterKey(slot);
    const source=localClients.resolve(customSource(key)??sourceBindings.get(key)??autoSource(slot));
    if(!source||allocated.has(source))continue;
    result.set(slot,source);allocated.add(source);
  }
  return result;
}
function renderBindings(){
  const bindings=liveSources();
  const used=new Set(bindings.values());
  for(const [i,slot] of slots.entries()){
    const select=controls.children[i]?.querySelector('.source-binding');
    if(!select)continue;
    select.parentElement.hidden=!liveMode||!slot.id||customResidents.has(rosterKey(slot));
    if(select.parentElement.hidden)continue;
    const bound=bindings.get(slot)||'',fallback=defaultSource(slot);
    const options=[...new Set([' ','',fallback,bound,...messages.keys(),...[...localClients.ids].map(localClients.resolve)])];
    const signature=JSON.stringify([options,bound,[...used]]);
    if(select.dataset.signature!==signature){
      select.dataset.signature=signature;
      select.replaceChildren(...options.map(name=>{
        const opt=new Option(name===' '?'自动 · '+(bound||'未绑定'):name||'未绑定',name);
        opt.disabled=!!name&&name!==bound&&used.has(name);
        return opt;
      }));
    }
    select.value=sourceBindings.has(rosterKey(slot))?bound:' ';select.disabled=realtimeTrial;
  }
}
function syncLive() {
  if(realtimeTrial)return; // Cache the socket while only this page is testing.
  const bindings=liveSources();
  for(const slot of slots){
    // DSH is a source, not merely a global costume choice. Its DeepSeek
    // station gets the black-haired DSH artwork by default; a Coopanion
    // station that selected the ordinary DeepSeek avatar stays blue.
    slot.nativeId=localClients.active(bindings.get(slot));
    const autoOutfit=localClients.product(bindings.get(slot))==='dsh'&&slot.id==='deepseek'?'dsh':'';
    if(slot.autoOutfit!==autoOutfit){
      slot.autoOutfit=autoOutfit;
      Object.assign(slot,{anchorMemory:null,upperBody:null,performance:null,dragonAction:null,bayStoolTrace:null});
      living.changed(slot);
    }
    const chosen=messages.get(bindings.get(slot));
    setResidentState(slot,connected&&chosen?classify(chosen):'unknown',chosen);
  }
  renderControls();
  refreshPresence();
}
let replayServer=false;
function connect() {
  if(!liveMode) return;
  const ws=new WebSocket(location.protocol==='file:'?'ws://127.0.0.1:8765/ui/ws':(location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/ui/ws');
  socket=ws;
  ws.addEventListener('open',()=>{
    if(socket!==ws) return;
    lastSeen=performance.now();
    connected=true;
    info.textContent='状态台已连接';
    syncLive();
  });
  ws.addEventListener('message',event=>{
    if(socket!==ws) return;
    lastSeen=performance.now();
    try {
      const m=JSON.parse(event.data);
      if(typeof m?.replay==='boolean'){
        replayServer=m.replay;
        info.textContent=replayServer?'本机回放 · 非真实 AI 状态':'状态台已连接';
        if(replayServer)displayToggle.textContent='开始本机投送测试';
      }
      if(m?.display_input&&queueDisplayInput(m.display_input))renderAt(performance.now());
      if(m?.mascot_choices){
        mascotChoices=m.mascot_choices;
        applyRoster(slots.map(rosterKey));
      }
      if(m?.presence)updatePresenceInfo(m.presence);
      if(!m || typeof m.source!=='string' || typeof m.state!=='string') return;
      const prior=messages.get(m.source);
      if(!Number.isSafeInteger(m.ts)||m.ts<0||(prior&&m.ts<=prior.ts))return;
      registerSource(m.source);
      messages.set(m.source,m);
      syncLive();
    } catch (err) { console.warn('忽略无效状态消息',err); }
  });
  ws.addEventListener('close',()=>{
    if(socket!==ws) return;
    socket=null; connected=false; messages.clear();
    deskContext.clear();presenceBySource={};
    info.textContent='连接断开，正在重连';
    syncLive();
    retry=setTimeout(connect,2000);
  });
}
// A standalone file can attach to loopback in place. Keep the device worker
// and the server's synchronized rehearsal page on their original transports.
function setLive(enabled) {
  if(enabled===liveMode)return;
  if(offlineStudio&&!baySeatMode){
    if(lifePreview)stopLife();
    if(realtimeTrial)setRealtimeTrial(false);
    if(previewTrial||pendingTrial){pendingTrial=null;finishPreviewTrial(activityClock,true)}
    previewOnly=!enabled;
    if(enabled){
      quotaDemo=false;restoreQuota();
      if(paceControl.value==='test')paceControl.value='high';
    }
    paceControl.querySelector('[value="test"]').hidden=enabled;
    tvMode.querySelector('[value="game"]').hidden=enabled;
    if(enabled&&tvMode.value==='game')tvMode.value='auto';
    syncQuotaResidents();
  }
  liveMode=enabled;
  liveButton.setAttribute('aria-pressed',String(enabled));
  clearTimeout(retry);
  if(enabled) {
    setDemo(false); info.textContent='正在连接状态台';
    syncLive();
    connect();
  } else {
    localClients.reset();
    deskContext.clear();
    const previous=socket;
    socket=null; connected=false; messages.clear();
    if(previous) previous.close();
    slots.forEach(slot=>setResidentState(slot,'idle'));
    presenceBySource={};
    info.textContent='手动预览';
    renderControls();
    refreshPresence();
  }
}
function setDemo(enabled) {
  demoStart=enabled?performance.now():null;
  dailyJournal.observe();
  demoButton.setAttribute('aria-pressed',String(enabled));
  demoButton.textContent=enabled?'停止状态演示':'播放状态演示';
    if (!liveMode) info.textContent=enabled?'状态演示 · 自动切换':previewOnly?'测试预览 · 模拟状态':'手动预览';
  renderControls();
}
function renderControls() {
  for(const [i,slot] of slots.entries()) {
    const [character,state,skin,outfit]=controls.children[i].querySelectorAll('select');
    const custom=customResidents.get(rosterKey(slot));
    skin.parentElement.hidden=!custom;
    skin.value=custom?(skinOverrides.get(custom.toLowerCase())||''):'';
    const wardrobe=outfits[slot.id];
    outfit.parentElement.hidden=!wardrobe;
    if(outfit.dataset.resident!==slot.id){
      outfit.dataset.resident=slot.id;
      outfit.replaceChildren(new Option('默认装扮',''),
        ...Object.entries(wardrobe||{}).map(([key,label])=>new Option(label,key)));
    }
    outfit.value=outfitCode(slot);
    character.value=rosterKey(slot);
    for(const option of character.options) option.disabled=Boolean(option.value&&slots.some(other=>other!==slot&&rosterKey(other)===option.value));
    state.value=slot.state;
    state.disabled=!slot.id || slot.position.quota || liveMode || demoStart!==null;
  }
  renderBindings();
  roomControl.value=apartment;
  const roomName=document.querySelector('#room-name');
  roomName.hidden=apartment!=='solo';
  roomName.textContent=soloLayouts[soloLayout]?.name||'枫窗装帧阁';
  tvMode.closest('.tv-controls').hidden=!geometry().tv;
  document.querySelector('#occupancy').textContent=slots.filter(s=>s.id).length+' / 4 位';
  renderTrialControls();
}
function mountControls() {
  for(const [i,slot] of slots.entries()) {
    const section=document.createElement('div');
    section.className='slot';
    const code=document.createElement('strong');
    code.textContent=String(i+1).padStart(2,'0');
    const character=document.createElement('select'), state=document.createElement('select');
    character.setAttribute('aria-label','工位 '+(i+1)+' 角色');
    state.setAttribute('aria-label','工位 '+(i+1)+' 状态');
    character.add(new Option('空工位',''));
    for(const [id,[name]] of Object.entries(CAST)) character.add(new Option(name,id));
    for(const [key,[label]] of Object.entries(modes)){
      if(offlineStudio||(key!=='rest'||previewOnly)&&(key!=='busy'||!previewOnly))state.add(new Option(label,key));
    }
    character.addEventListener('change',()=>{
      const ids=slots.map(rosterKey);
      ids[i]=character.value;
      applyRoster(ids);
    });
    state.addEventListener('change',()=>{
      if(previewTrial||pendingTrial)requestPreviewAction('stop');
      setResidentState(slots[i],state.value);refreshPresence();
    });
    const skinLabel=document.createElement('label'),skin=document.createElement('select');
    skinLabel.className='resident-skin';
    skinLabel.append('形象',skin);
    skin.setAttribute('aria-label','工位 '+(i+1)+' 自选形象');
    skin.add(new Option('跟随状态台（默认）',''));
    for(const [id,[name]] of Object.entries(CAST))skin.add(new Option(name,id));
    skin.addEventListener('change',()=>{
      const name=customResidents.get(rosterKey(slots[i])).toLowerCase();
      if(skin.value)skinOverrides.set(name,skin.value);else skinOverrides.delete(name);
      applyRoster(slots.map(rosterKey));
    });
    const outfitLabel=document.createElement('label'),outfit=document.createElement('select');
    outfitLabel.className='resident-skin';
    outfitLabel.append('装扮',outfit);
    outfit.setAttribute('aria-label','工位 '+(i+1)+' 装扮');
    outfit.addEventListener('change',()=>{
      // Outfits belong to this station, not to every station that uses the
      // same character. An empty explicit value means plain/base artwork.
      slotOutfitChoices.set(rosterKey(slots[i]),outfit.value);
      living.changed(slots[i]);
      Object.assign(slots[i],{anchorMemory:null,upperBody:null,performance:null,dragonAction:null,bayStoolTrace:null});
      storeStudioPrefs();
      refreshPresence();
    });
    section.append(code,character,state,skinLabel,outfitLabel);
    if(!previewOnly||offlineStudio){
      const label=document.createElement('label'),binding=document.createElement('select');
      label.hidden=true;label.className='resident-skin';binding.className='source-binding';
      binding.setAttribute('aria-label','工位 '+(i+1)+' 实时来源');
      label.append('来源',binding);section.append(label);
      binding.addEventListener('change',()=>{
        const key=rosterKey(slots[i]);
        if(binding.value===' ')sourceBindings.delete(key);
        else sourceBindings.set(key,binding.value);
        try{localStorage.setItem(bindingKey,JSON.stringify(Object.fromEntries(sourceBindings)));}catch{}
        if(liveMode)syncLive();
      });
    }
    controls.append(section);
  }
  renderControls();
}
demoButton.addEventListener('click',()=>{
  if(liveMode) setLive(false);
  setDemo(demoStart===null);
});
liveButton.addEventListener('click',()=>setLive(!liveMode));

async function init() {
  const loadImage=async (src,measure=null,registered=false,useFirstHeight=false)=>{
    const image=new Image();
    image.src=src;
    await image.decode();
    if(measure!==null)measureSprite(image,measure||Math.round(image.width/image.height),registered,useFirstHeight);
    return image;
  };
  await Promise.all([
    loadImage(FRONT_KNEES).then(image=>{kneeSheet=image}),
    ...[RELAXED_ROW_0,RELAXED_ROW_1].map(async (src,i)=>{relaxedSheets[i]=await loadImage(src)}),
    ...Object.entries(APARTMENT_ART).map(async ([key,src])=>packImages.set(key,
      standardArtTag(await loadImage(src,/(?:-walk|-rear|-turn|-rice|-pet|-portrait|-cards|-bench|-desk-straight|-desk-rear|-desk-left|-dock-(?:desk|sofa)|-seated(?:-back|-front|-oblique)?)$/.test(key)?0:null,
        /(?:-cards|-desk-rear|-dock-(?:desk|sofa))$/.test(key), /-dock-(?:desk|sofa)$/.test(key)), key))),
    ...Object.entries(DRAGON_ART).map(async ([key,src])=>dragonSheets.set(key,standardArtTag(await loadImage(src,0),'dragon/'+key))),
    Promise.all(Object.entries(ROOM_ART).map(async ([key,src])=>[key,await loadImage(src)]))
      .then(pairs=>{room=Object.fromEntries(pairs);}),
    ...Object.entries(SPRITES).map(async ([id,src])=>residentPortraits.set(id,standardArtTag(await loadImage(src,1),'portrait/'+id)))
  ]);
  {
    prepareGraphiteWhale();
    roomControl.options[0].textContent='单人间';
    roomControl.options[1].textContent='双人间 · '+sharedLayouts.duo.name;
    roomControl.options[2].textContent='四人间 · '+sharedLayouts.quad.name;
  }
  mountBayEntry();
  mountControls();
  mountTrialControls();
  renderTrialControls();
  mountPresence();
  if(livingEnabled)livingPlus.mount();
  mountDisplay();
  mountLife();
  const saved=displayWorker||baySeatMode?{}:readStudioPrefs();
  loadOutfits(saved.outfits);
  loadSlotOutfits(saved.slotOutfits);
  for(const [name,id] of Object.entries(saved.skins||{})){
    if(id==='dsh'&&!outfitChoices.has('deepseek'))outfitChoices.set('deepseek','dsh');
    if(id==='dsh')skinOverrides.set(name.toLowerCase(),'deepseek');
    if(Object.hasOwn(CAST,id))skinOverrides.set(name.toLowerCase(),id);
  }
  registerSource('coopanion');
  if(['auto',...Object.keys(skies)].includes(saved.sky))skyControl.value=saved.sky;
  if(baySeatMode){
    await openBaySeat(loadImage);
  }else if(Array.isArray(saved.ids)){
    for(const id of saved.ids)if(typeof id==='string'&&id.startsWith('@'))registerSource(id.slice(1),true);
    applyRoster(saved.ids,true);
  }else if(previewOnly) {
    skyControl.value='morning';
    applyRoster([offlineStudio&&!document.querySelector('#lab,#p4,#care-lab')?'deepseek':'gpt']);
  }else applyRoster(slots.map(rosterKey),true);
  if(socketsAvailable&&!previewOnly&&!directFeed)fetch('/state').then(r=>r.json()).then(all=>{
    for(const name of Object.keys(all))registerSource(name);
    renderControls();
  }).catch(()=>{});
  info.textContent=previewOnly?'测试预览 · 模拟状态':'手动预览';
  if(socketsAvailable&&!previewOnly) setLive(true);
  if(previewOnly&&!baySeatMode){
    if(offlineStudio)paceControl.disabled=false;
    else mountPreviewSync(loadImage);
  }
  if(previewOnly&&baySeatMode&&!offlineStudio)mountBaySync();
  mountQuota();
  mountDialogue();
  await manJing.mount();
  canvas.dataset.ready='true';
  let nextSourceFrame=-Infinity;
  const refresh=now=>{
    if (socket?.readyState===WebSocket.OPEN && now-lastSeen>26000) socket.close();
    // The resident renderer targets the authored 24 fps, regardless of a
    // 60/144/240 Hz monitor or uncapped headless compositor. Non-publishing
    // viewers retain the original native-rate requestAnimationFrame path.
    if(displayWanted){
      // While publishing, draw the source frame at the same cadence as the
      // transfer. This is the lightweight display mode: no extra animation
      // frames are produced only to throw them away.
      const period=displayPeriod;
      if(now+.5>=nextSourceFrame){
        nextSourceFrame=nextSourceFrame+period>now?nextSourceFrame+period:now+period;
        renderAt(now);
      }
      const delay=nextSourceFrame-performance.now()-9;
      if(delay>2){setTimeout(()=>requestAnimationFrame(refresh),delay);return;}
    }else{
      nextSourceFrame=-Infinity;renderAt(now);
    }
    requestAnimationFrame(refresh);
  };
  if(!displayWorker)requestAnimationFrame(refresh);
}
init().catch(err=>{
  errorNote.hidden=false;
  errorNote.textContent=err.message;
  info.textContent='预览加载失败';
  demoButton.disabled=liveButton.disabled=true;
  console.error(err);
});

// Prefer a natural pause near the middle. Keep punctuation on its own clause.
const residentWrapCache=new Map();
function wrapResidentLine(text){
 const cached=residentWrapCache.get(text);
 if(cached)return cached;
 let lines=[text];
 if(g.measureText(text).width>226){
   const chars=Array.from(text);
   let best=Infinity;
   for(let i=1;i<chars.length;i++){
     const a=chars.slice(0,i).join(''),b=chars.slice(i).join('');
     const left=g.measureText(a).width,right=g.measureText(b).width;
     if(Math.max(left,right)>226)continue;
     const score=Math.abs(left-right)+(/^[，。！？…、；：」”）]/.test(b)?500:0)-(/[，。！？…、；：]$/.test(a)?80:0);
     if(score<best){best=score;lines=[a,b]}
   }
   if(best===Infinity){
     lines=[''];
     for(const c of chars){
       if(g.measureText(lines.at(-1)+c).width>226)lines.push('');
       lines[lines.length-1]+=c;
     }
   }
 }
 if(residentWrapCache.size>=256)residentWrapCache.clear();
 residentWrapCache.set(text,lines);return lines;
}
