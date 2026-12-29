// Coordinates are traced on the 1619 × 971 art masters. The player shares one
// 960 × 576 world for movement, the display canvas and both room renderers.
const sx=x=>x*WIDTH/ROOM_ANCHORS.master[0], sy=y=>y*HEIGHT/ROOM_ANCHORS.master[1];
const scaleRect=([x,y,w,h])=>[sx(x),sy(y),sx(w),sy(h)];
const floorPlans={
  duo:{
    points:{desk0:[545,412],desk1:[1215,412],door0:[355,500],door1:[1055,498],west:[334,547],
      window:[793,516],east:[1126,556],water:[203,493],seat0:[718,705],seat1:[922,705],
      left:[527,682],right:[1110,685],cushion0:[645,635],cushion1:[989,635],south:[827,874],lowerWest:[463,852],lowerEast:[1125,849]},
    paths:'desk0-door0 door0-west west-water desk1-door1 door1-east west-window window-east west-left east-right left-cushion0 cushion0-seat0 right-cushion1 cushion1-seat1 left-lowerWest right-lowerEast lowerWest-south south-lowerEast',
    tv:[741,285,212,117],monitors:[],
    // Half-scale coordinates on the finished painting. Each polygon follows an opaque surface.
    cuts:[
      [542,[[193,216],[195,202],[202,191],[337,191],[340,201],[336,223],[334,270],[321,270],[322,222],[254,223],[253,268],[194,268]]],
      [542,[[242,164],[303,164],[303,196],[289,196],[289,211],[280,211],[280,195],[242,195]]],
      [542,[[204,196],[210,171],[218,158],[224,154],[233,166],[225,173],[218,168],[212,174],[209,196]]],
      [542,[[303,194],[308,176],[307,169],[314,164],[322,163],[332,169],[335,180],[331,184],[326,185],[326,198],[312,199]]],
      [542,[[528,193],[707,192],[716,207],[715,218],[710,222],[710,269],[697,270],[696,266],[651,267],[649,222],[553,222],[553,270],[537,271],[536,222],[532,216]]],
      [542,[[579,164],[641,164],[641,196],[627,196],[628,212],[619,212],[619,196],[579,196]]],
      [542,[[541,199],[548,171],[557,158],[562,155],[570,166],[563,172],[555,169],[550,175],[547,199]]],
      [542,[[674,168],[679,155],[685,152],[698,161],[706,169],[702,194],[706,201],[689,202],[695,195],[700,170],[688,163],[687,171]]],
      [542,[[648,196],[652,184],[649,177],[652,172],[659,170],[667,173],[674,178],[668,185],[666,199]]],
      [835,[[296,366],[299,338],[302,324],[310,322],[314,340],[349,340],[405,342],[412,340],[501,340],[506,322],[513,321],[518,333],[522,365],[518,404],[514,417],[505,417],[504,411],[314,412],[311,417],[302,417],[302,409]]],
      [664,[[345,308],[349,284],[365,284],[366,277],[375,272],[384,277],[384,284],[397,283],[398,277],[407,277],[412,284],[429,284],[429,257],[443,245],[464,258],[450,280],[455,284],[469,284],[475,300],[474,313],[469,315],[467,333],[459,333],[458,317],[363,317],[360,333],[352,333],[352,315]]]
    ].map(([depth,p])=>[depth,p.map(([x,y])=>[2*x,2*y])])
  }
};
const quadNav={points:POINTS,adjacent:ADJACENT,starts:initSpots,wander:WANDER_PLACES,stations:STATIONS};
const packImages=new Map();
let apartment='quad';
function polygon(vertices){
  const p=new Path2D();
  vertices.forEach(([x,y],i)=>i?p.lineTo(sx(x),sy(y)):p.moveTo(sx(x),sy(y)));
  p.closePath();return p;
}
function preparePlan(plan, starts=['west','east','south','window']){
  plan.obstacles??=floorBlocks[plan.art||'attic']||[];
  const points=Object.fromEntries(Object.entries(plan.points).map(([k,[x,y]])=>[k,[sx(x),sy(y)]]));
  const adjacent=Object.fromEntries(Object.keys(points).map(n=>[n,[]]));
  for(const edge of plan.paths.split(' ')){const [a,b]=edge.split('-');if(plan.obstacles&&!floorGeometry.routeClear([plan.points[a],plan.points[b]],plan.obstacles).ok)continue;
    adjacent[a].push(b);adjacent[b].push(a);}
  plan.nav={points,adjacent,starts,wander:starts,stations:Object.keys(points).filter(n=>/^desk\d$/.test(n)).map(n=>points[n])};
  plan.layers=plan.cuts.map(([depth,shape])=>[sy(depth),polygon(shape)]);
  // Only opaque foreground material belongs to this path. Spaces between
  // spindles must show the live character even as she moves or the sky changes.
  plan.seatBacks=new Map();
  for(const [node,site] of Object.entries(plan.anchors?.seats||{})){
    if(!site.backrest)continue;
    const mask=new Path2D();
    for(const part of site.backrest){
      const area=part.reduce((a,[x,y],i)=>{
        const [u,v]=part[(i+1)%part.length];return a+x*v-u*y;
      },0);
      // The two side armchairs have a reverse-wound opening. Keep both
      // contours in the same orientation used by their wood and shadow.
      mask.addPath(polygon(area<0&&!studyOuterSeats.includes(site)?[...part].reverse():part));
    }
    plan.seatBacks.set(node,mask);
  }
  if(plan.sofaOccupantCuts){
    const visible=new Path2D();
    visible.rect(0,0,WIDTH,HEIGHT);
    for(const arm of plan.sofaOccupantCuts)visible.addPath(polygon(arm));
    plan.sofaOccupantClip=visible;
  }
  plan.chairLayers=(plan.chairs||[]).map(({seat,depth,outline,front})=>({
    seat,depth:sy(depth),silhouette:polygon(outline),front:front&&polygon(front)
  }));
  plan.screenDepths=plan.monitorDepths?.map(depth=>depth==null?null:sy(depth));
  plan.screenClips=plan.monitorMasks?.map(mask=>mask&&polygon(mask));
  plan.discussionComputerCuts=plan.discussionComputers?.map(polygon);
  plan.geometry={tv:plan.tv&&scaleRect(plan.tv),monitors:plan.monitors.map(screen=>screen&&scaleRect(screen)),
    laptops:Object.fromEntries(Object.entries(plan.laptops||{}).map(([i,screen])=>[i,scaleRect(screen)]))};
}
Object.values(floorPlans).forEach(plan=>preparePlan(plan));
for(const [key,plan] of Object.entries(sharedLayouts))preparePlan(installStations(plan,key));
let soloLayout='courtyard';
const personalLayouts={gpt:'courtyard',deepseek:'bay',claude:'attic',gemini:'gemini',glm:'glm',qwen:'qwen',grok:'grok',doubao:'doubao',minimax:'minimax',kimi:'kimi'};
function soloLayoutFor(key){return key?(personalLayouts[residentArt(key)]||'courtyard'):'courtyard';}
for(const [key,layout] of Object.entries(soloLayouts)){
  installStations(layout,key);
  layout.cuts=layout.foreground||[];
  preparePlan(layout);
}
floorPlans.solo=soloLayouts.attic;
function currentSoloLayout(){return apartment==='solo'?soloLayouts[soloLayout]:null;}
function currentSharedLayout(){return sharedLayouts[apartment]||null;}
function photoLayout(){return currentSoloLayout()||currentSharedLayout();}
function roomPlan(){return photoLayout()||floorPlans[apartment];}
function seatFor(actor){
  return !actor.path.length||actor.sit>.001?roomPlan()?.seating?.[actor.node]:null;
}
function selectApartment(count){
  apartment=count<2?'solo':count===2?'duo':'quad';
  const nav=roomPlan()?.nav||quadNav;
  POINTS=nav.points; ADJACENT=nav.adjacent; STATIONS=nav.stations;
  initSpots=nav.starts; WANDER_PLACES=nav.wander;
}
function geometry(){return roomPlan()?.geometry||ROOM_GEOMETRY;}
function apartmentPlate(sky){
  const layout=currentSoloLayout();
  if(layout)return soloPlate(layout,slots[0].id,sky);
  const shared=currentSharedLayout();
  if(shared){
    const base=packImages.get(shared.art);
    return shared===sharedLayouts.quad?quadStudyPlate(base):base;
  }
  const base=apartment==='quad'?room.base:packImages.get(apartment==='duo'?'duo-furnished':'solo');
  return decoratedRoom(apartment,base,slots[0].id);
}
// Solo desk contacts. Room coordinates stay in the 1619x971 master;
// X landmarks are in the original 192px cells [side shoe, seated pelvis,
// rear shoe if present]. Y uses the existing floor / cushion seat markers.
// Other layouts and outfits keep their own original registration.
const soloDeskContact=Object.freeze({
  node:'desk0',approach:'deskSide',
  gemini:{gemini:[79.5,97,95.5],'gemini-starlight':[89,95,95]},
  attic:{claude:[86.5,96,97]}
});
function soloDeskProfile(slot){
  if(apartment!=='solo'||!slot?.id)return null;
  const c=soloDeskContact,a=slot.position;
  if(a.node!==c.node&&a.path[0]!==c.node&&a.node!==c.approach&&a.path[0]!==c.approach)return null;
 return c[soloLayout]?.[outfitKey(slot)]||null;
}
// A passer and an occupied sofa share the same aisle y in the floor graph.
// Sort by the occupied cushion only after contact; a stable array tie must
// not put a seated resident over the passer just because of roster order.
function sofaContactDepth(a,plan=roomPlan()){
  if(!plan?.sofaOccupantClip||!plan.leisure.sofa.includes(a.node))return null;
  const seat=plan.seating[a.node];
  const support=lerp(a.y,sy(seat[2]),seatEase((a.sit-.30)/.70));
  return support<sy(684)?support:null;
}
function paintRoomActor(slot,i,state,t,dt){
  const plan=roomPlan(),a=slot.position;
  // Release the occupant-only arms at the same threshold used by z sorting.
  if(sofaContactDepth(a,plan)===null)return paintActor(slot,i,state,t,dt);
  g.save();g.clip(plan.sofaOccupantClip,'evenodd');
  try{return paintActor(slot,i,state,t,dt);}
  finally{g.restore();}
}
function littleRoomLayers(plate,states,t,activityTime){
  const plan=roomPlan();
  const sideDesks=plan===sharedLayouts.quad?studyOuterSeats.map((_,i)=>
    slots.find(s=>s.id&&s.position.node==='desk'+i)?.position):null;
  const paintCut=clip=>()=>{
    g.save();g.clip(clip);g.drawImage(plate,0,0,WIDTH,HEIGHT);g.restore();
  };
  const layers=plan.layers.flatMap(([depth,clip],index)=>{
    // A rear desk is always sorted at its own depth, including when the
    // resident walks in from the side. Do not switch depth mid-turn.
    if(plan.backCuts?.has(index))return [];
    if(sideDesks){
      // Turning into the chair takes the skirt behind the solid table leg.
      // Keep the space beside it open for shoes, with the keyboard behind
      // the wrists. The same threshold applies when getting up.
      const a=sideDesks[studyLegs.indexOf(plan.cuts[index][1])];
      if(a&&a.sit>=.21)depth=a.y+.05;
    }
    return [[depth,paintCut(clip)]];
  });
  // Above the empty armchair cut at 654, below the hands on the 687 row.
  const keyDepth=sy(655);
  sideDesks?.forEach((a,i)=>{
    if(a?.sit>.45)layers.push([keyDepth,()=>paintStudyContact(i,a.sit)]);
  });
  loadCushions(plate,plan,layers);
  if(apartment==='solo')layers.push([-1,()=>paintRoomSignature(plan.stationKey,slots[0],states[0],t)]);
  if(currentSharedLayout())layers.push([-1,()=>paintCommons(plan,states,t)]);
  if(plan.stationKey==='minimax')layers.push([HEIGHT+1,()=>paintRoomSignature('minimax',slots[0],states[0],t,true)]);
  const chair=plan.anchors?.seats.desk0;
  if(chair?.dock==='bay-chair')bayChairLayers(plan,layers,chair,plan.seatBacks.get('desk0'));
  for(const [node,mask] of plan.seatBacks){
    const site=plan.anchors.seats[node];
    if(site.dock==='bay-chair')continue;
    if(site.layer==='backrest'){
      const depth=site.backDepth!==undefined?sy(site.backDepth):plan.layers[site.backCut][0];
      layers.push([depth,paintCut(mask)]);
      continue;
    }
    // Profile chairs are entered from the open side. Begin coverage as
    // the sitting pose replaces the standing pose, in either direction.
    const seated=slots.find(s=>s.id&&s.position.node===node);
    if(seated&&seated.position.sit>=seatedCel(site)){
      const side=sideDesks?studyOuterSeats.indexOf(site):-1;
      layers.push([seated.position.y+.1,side<0?paintCut(mask):()=>{
        g.save();g.scale(sx(1),sy(1));paintStudyArm(g,side);g.restore();
      }]);
    }
  }
  const fixedTray=plan.keyboardTray;
  if(fixedTray){
    const [x,y,w,mount]=fixedTray;
    layers.push([sy(y),()=>drawKeyboardTray(g,sx(x),sy(y),sx(w),sy(mount))]);
  }
  if(plan.surfaces){
    for(const name of ['music','water']){
      const surface=plan.surfaces?.[name];
      if(surface)layers.push([sy(surface[1]+36),()=>paintHomeActivity(surface,name,slots,t)]);
    }
  }
  for(const {seat,depth,silhouette,front} of plan.chairLayers){
    const occupant=slots.find(({id,position})=>id&&position.node===seat&&position.sit>.12);
    if(!front){
      // Empty side chairs can obscure a passer behind the discussion table.
      if(!occupant)layers.push([depth,paintCut(silhouette)]);
      continue;
    }
    if(occupant)layers.push([POINTS[seat][1]-.1,paintCut(silhouette)],[depth,paintCut(front)]);
    else layers.push([depth,paintCut(silhouette)]);
  }
  // Both screens now sit inside the table edge, behind the hands.
  const computerDepths=plan.discussionComputerCuts?.map((cut,i)=>{
    const depth=plan.screenDepths[i];
    layers.push([depth,paintCut(cut)]);
    return depth;
  });
  const match=pcGameMatch(slots,activityTime,t);
  slots.forEach((slot,i)=>{
    const playing=states[i]==='idle'&&seatedFor(slot,'pcgame');
    const discussing=slot.position.activity==='discuss';
    if(!slot.id||slot.position.path.length||slot.position.node!=='desk'+i||(!playing&&!WORK.has(states[i])))return;
    const monitor=plan.geometry.monitors[i],laptop=plan.geometry.laptops[i],accent=residentAccent(slot);
    const game=match?.members.includes(slot)?match:null;
    const gameTime=game?.visualTime??t;
    if(monitor)layers.push([computerDepths?.[i]??plan.screenDepths?.[i]??monitor[1]+monitor[3],()=>{
      const [x,y,w,h]=monitor;
      if(playing){
        g.save();g.globalCompositeOperation='screen';
        const pulse=.8+Math.sin(gameTime*2.8)*.18;
        g.globalAlpha=pulse;
        lightPool(x+w*.5,y+h+10,w*.86,'#a88cff76','#5a7fe735',.76);
        g.restore();
      }
      const clip=plan.screenClips?.[i];
      if(clip){g.save();g.clip(clip);}
      else if(sideDesks){g.save();g.beginPath();g.rect(x,y,w,h);g.clip();}
      if(playing&&plan.monitorMasks?.[i]?.length===4){
        const [[lx,ly],[rx,ry],,[bx,by]]=plan.monitorMasks[i];
        g.transform(sx(rx-lx),sy(ry-ly),sx(bx-lx),sy(by-ly),sx(lx),sy(ly));
        pcGameScreen(g,[0,0,1,1],gameTime,game);
        if(slot.id==='grok')paintGrokGameFeedback([0,0,1,1],gameTime);
      }else if(playing){
        pcGameScreen(g,monitor,gameTime,game);
        if(slot.id==='grok')paintGrokGameFeedback(monitor,gameTime);
      }else if(plan.discussionComputerCuts?.[i]&&plan.monitorMasks?.[i]){
        const [[lx,ly],[rx,ry],,[bx,by]]=plan.monitorMasks[i];
        // Leave a gutter at either end of the longest line of code.
        const width=Math.max(32,w);
        g.transform(sx(rx-lx)/width,sy(ry-ly)/width,sx(bx-lx)/h,sy(by-ly)/h,sx(lx),sy(ly));
        deskScreen(g,i,states[i],accent,discussing?0:t,[0,0,width,h]);
      }else if(plan.stationKey==='courtyard'&&states[i]==='coding'){
        pearlCodeScreen(g,monitor,accent,t);
      }else deskScreen(g,i,states[i],accent,discussing?0:t);
      if(clip||sideDesks)g.restore();
    }]);
    const controls=plan.surfaces?.['desk'+i];
    if(controls&&!discussing&&slot.position.sit>.995){
      const [x,y,w]=controls;
      const builtIn=sideDesks&&i<sideDesks.length;
      const depth=builtIn?keyDepth:
        Math.max(sy(y)+.5,computerDepths?.[i]??plan.screenDepths?.[i]??0);
      layers.push([depth,()=>{
        if(plan.anchors?.seats['desk'+i]?.layer==='profile')return;
        if(builtIn)paintStudyKeys(i,states[i],playing,t);
        else drawDeskTouch(g,sx(x),sy(y),sx(w),states[i],playing,t,i);
      }]);
    }
    if(laptop)layers.push([slot.position.y+1,()=>portableComputer(g,laptop,states[i],accent,t)]);
  });
  commonActionLayers(plan,layers,t);
  constellationLayers(plan,layers,t);
  if(plan.cardBackSeats)cardStoolLayers(plan,layers);
  const round=boardRound(activityTime,t);
  if(round&&plan.cardTable){
    const [x,y,depth]=plan.cardTable;
    // Arms cross the rim. People on the near side still occlude their
    // own hands, as well as any cards that pass behind them.
    layers.push([sy(depth)+.5,()=>{
      for(const s of slots)if(s.id&&playingAtSeat(s,'board'))paintTableHand(s,round,t);
      drawTableCards(g,sx(x),sy(y),round);
    }]);
  }
  if(plan.discussionSurface&&codingTogether?.members.some(slot=>!slot.position.path.length)){
    const [x,y,depth]=plan.discussionSurface;
    layers.push([sy(depth)+.5,()=>{
      g.save();g.translate(sx(x),sy(y));g.scale(1,.63);g.rotate(-.12);
      rect(g,-15,-8,30,16,1,'#f3e3c8','#7c6557',.8);
      line(g,-11,-3,10,-3,'#8a8498',.8);
      line(g,-11,1,7,1,'#8a8498',.8);
      line(g,-11,5,4,5,'#8a8498',.8);
      g.restore();
    }]);
  }
  return layers;
}

// Adapted from paint_sky_band in ZysinESP, ui-studio-v2, revision 7b0ae14.
// Night, sunset, morning and rain use the upstream three-stop sky palettes.
const skies={
  night:['#091124','#142347','#243a69'],sunset:['#2b1d47','#8b3f5e','#f29f67'],
  morning:['#5aa6e8','#97cef7','#e7f4ff'],rain:['#0c1522','#1b2c3d','#2d4459']
};
function skyAtHour(h){return h>=6&&h<17?'morning':h>=17&&h<20?'sunset':'night';}
function drawWeather(sky,t,fade,plate){
  const layout=photoLayout();
  if(layout){homeWeather(layout,sky,t,fade);return;}
  const [x,y,w,h]=windowLayouts[apartment].frame;
  g.save();
  g.transform(WIDTH/DISPLAY_ART_WIDTH,0,0,HEIGHT/DISPLAY_ART_HEIGHT,x*WIDTH/DISPLAY_ART_WIDTH,y*HEIGHT/DISPLAY_ART_HEIGHT);
  g.beginPath();
  g.rect(4,5,w/2-6,h-12);
  g.rect(w/2+2,5,w/2-6,h-12);
  g.clip();
  const grad=g.createLinearGradient(0,5,0,h-7);
  skies[sky].forEach((c,i)=>grad.addColorStop(i/2,c));
  g.globalCompositeOperation='screen';g.globalAlpha={night:0,sunset:.70,morning:.66,rain:.26}[sky];
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  g.globalCompositeOperation='source-over';g.globalAlpha=fade;
  if(sky==='night'){g.fillStyle='#09153375';g.fillRect(0,0,w,h);}
  g.restore();
}
function roomLight(sky,fade=1){
  const layout=photoLayout();
  if(layout){
    homeLight(layout,sky,fade);
    return;
  }
  if(sky==='night')return;
  g.save();
  g.globalCompositeOperation=sky==='rain'?'multiply':'soft-light';
  const grad=g.createLinearGradient(0,0,WIDTH,HEIGHT);
  const stops={morning:['#bfe6ff','#ffe8b8'],sunset:['#ffac78','#bca0dc'],rain:['#9cacc3','#b4c1d3']}[sky];
  grad.addColorStop(0,stops[0]);grad.addColorStop(1,stops[1]);g.fillStyle=grad;
  g.fillRect(0,0,WIDTH,HEIGHT);g.restore();
}

const roomControl=document.querySelector('#room-choice'),skyControl=document.querySelector('#sky-choice');
const prefKey=location.protocol==='file:'?'companion-studio.'+(new URLSearchParams(location.search).get('live')==='1'?'live':'solo'):location.pathname==='/studio/preview'?'ai-dock.apartment-preview.v1':'ai-dock.apartment.v1';
const customResidents=new Map();
let mascotChoices={};
const skinOverrides=new Map();
const outfits={deepseek:{dsh:'DSH',amber:'“claude”？'},gemini:{starlight:'星轨睡衣'}};
const outfitChoices=new Map();
const slotOutfitChoices=new Map();
function loadOutfits(model){
  outfitChoices.clear();
  for(const [id,outfit] of Object.entries(model||{})){
    if(Object.hasOwn(outfits,id)&&Object.hasOwn(outfits[id],outfit))outfitChoices.set(id,outfit);
  }
}
function loadSlotOutfits(model){
  slotOutfitChoices.clear();
  const valid=Object.values(outfits).flatMap(choices=>Object.keys(choices));
  for(const [key,outfit] of Object.entries(model||{})){
    if(typeof key==='string'&&typeof outfit==='string'&&(outfit===''||valid.includes(outfit)))
      slotOutfitChoices.set(key,outfit);
  }
}
function outfitCode(subject){
  if(typeof subject==='string')return outfitChoices.get(subject)||'';
  const id=subject.id,key=rosterKey(subject);
  let outfit=slotOutfitChoices.get(key);
  if(outfit===undefined&&outfitChoices.has(id)){
    // Old saved outfits were keyed only by character id. When the same
    // character has two stations, that legacy setting belongs to the
    // original station (whose roster key equals its id), never to both.
    if(key===id||slots.filter(s=>s.id===id).length<=1)outfit=outfitChoices.get(id);
  }
  const code=outfit===undefined?(subject.autoOutfit||''):outfit;
  return code&&Object.hasOwn(outfits[id]||{},code)?code:'';
}
function outfitKey(subject){
  const id=typeof subject==='string'?subject:subject.id;
  const outfit=outfitCode(subject);
  if(id==='deepseek'&&outfit==='dsh')return 'dsh';
  return outfit?`${id}-${outfit}`:id;
}
function residentPoseImage(id,pose){
  return lockedResidentPose(outfitKey(id),pose);
}
function residentPortrait(id){
  const key=outfitKey(id);
  return packImages.get(key+'-portrait')||residentPortraits.get(key)||lockedResidentPose(key,'walk');
}
const rosterKey=s=>s.key??s.id;
function residentArt(key){
  if(!key.startsWith('@'))return key;
  const name=key.slice(1), preferred=skinOverrides.get(name.toLowerCase())||mascotChoices[name]||
    Object.entries(mascotChoices).find(([source])=>source.toLowerCase()===name.toLowerCase())?.[1];
  if(preferred==='dsh')return 'deepseek';
  return Object.hasOwn(CAST,preferred)?preferred:preferred==='zhipu'?'glm':Object.hasOwn(CAST,sourceCast(name))?sourceCast(name):name.toLowerCase()==='coopanion'?'deepseek':'gpt';
}
function registerSource(name,separate=false){
  if(typeof name!=='string'||!name.trim()||(!separate&&Object.hasOwn(CAST,sourceCast(name))))return;
  const key='@'+name;
  if([...customResidents.keys()].some(current=>current.toLowerCase()===key.toLowerCase()))return;
  customResidents.set(key,name);
  for(const section of controls.children)section.querySelector('select').add(new Option(name,key));
}
function readStudioPrefs(){
  try{return JSON.parse(localStorage.getItem(prefKey))||{};}catch{return {};}
}
function storeStudioPrefs(){
  if(displayWorker||baySeatMode)return;
  try{localStorage.setItem(prefKey,JSON.stringify({ids:slots.map(rosterKey).filter(Boolean),sky:skyControl.value,
    skins:Object.fromEntries(skinOverrides),outfits:Object.fromEntries(outfitChoices),
    slotOutfits:Object.fromEntries(slotOutfitChoices)}));}catch{}
}
function applyRoster(ids,resetPositions=false){
  if(ids.includes('dsh')){
    if(!ids.includes('deepseek'))outfitChoices.set('deepseek','dsh');
    ids=ids.map(id=>id==='dsh'?'deepseek':id);
  }
  const knownKeys=new Map([...customResidents.keys()].map(key=>[key.toLowerCase(),key]));
  const canonical=ids.filter(id=>typeof id==='string').map(id=>knownKeys.get(id.toLowerCase())||id);
  const selected=[...new Set(canonical.filter(id=>Object.hasOwn(CAST,id)||customResidents.has(id)))].slice(0,4);
  const previous=slots.slice(), oldRoom=apartment, oldLayout=soloLayout;
  if(resetPositions||previous.some((s,i)=>rosterKey(s)!==(selected[i]||''))){
    resetDirections();
    if(previewTrial)finishPreviewTrial(activityClock);
    if(gathering)finishGathering(slots,activityClock,6);
    codingTogether=null;discussionReadyAt=null;
  }
  soloLayout=soloLayoutFor(selected[0]);
  selectApartment(selected.length);
  resetPositions ||= apartment==='solo'&&oldLayout!==soloLayout;
  for(let i=0;i<4;i++){
    const key=selected[i]||'',id=residentArt(key),old=previous.find(s=>rosterKey(s)===key);
    if(old&&oldRoom===apartment&&previous[i]===old&&!resetPositions){
      slots[i]=old;
      if(old.id!==id){old.id=id;old.dragonAction=null;old.upperBody=null;old.performance=null;}
    }else{
      slots[i]={key,id,state:old?.state||'idle',pose:null,position:newPosition(i)};
    }
  }
  if(liveMode)syncLive();else renderControls();
  dailyJournal.observe();
  storeStudioPrefs();
}
roomControl.addEventListener('change',()=>{
  const count={solo:1,duo:2,quad:4}[roomControl.value];
  const ids=slots.map(rosterKey).filter(Boolean);
  const pool=[...new Set([...ids,'gpt','claude','deepseek','gemini',...Object.keys(CAST)])];
  applyRoster(pool.slice(0,count));
});
skyControl.addEventListener('change',storeStudioPrefs);

const hobbies={
  gpt:['watch','云伴看电视'],
  claude:['rest','安静坐一会儿'],
  deepseek:['water','吃碗米饭'],
  dsh:['water','吃碗米饭'],
  gemini:['pet','陪猫玩'],
  glm:['rest','悄悄观察大家'],
  qwen:['tea','慢慢品茶'],
  kimi:['music','听一段小曲'],
  grok:['pcgame','挑战自己的纪录'],
  doubao:['tea','给大家添杯水'],
  minimax:['watch','看看这场戏怎么拍']
};

function hobbyLabel(slot,state){
  const h=hobbies[slot.id],a=slot.position;
  if(state==='idle'&&a.activity==='signature')return a.path.length?'去歇一会儿':routines[slot.id][0];
  if(a.activity==='musicCircle')return '即兴合奏';
  if(state==='idle'&&a.activity==='mail')return a.path.length?'去信笺沙发':'交换手信';
  if(state==='idle'&&a.activity==='voyage')return a.path.length?'去看航图':'结伴领航';
  if(a.activity==='stars')return '拼星图';
  if(state!=='idle'||a.social||a.path.length||!h||a.activity!==h[0])return null;
  if(slot.id==='claude'&&a.visit%2===0)return null;
  return h[1];
}

const RICE_MEAL_SECONDS=10.6;
function riceVisit({id,position:a}){
  return (id==='deepseek'||id==='dsh')&&a.activity==='water';
}

function residentTime(slot,t){
  const a=slot.position;
  const action=a.path.length?'walk':a.activity;
  if(slot.performance?.action!==action)slot.performance={action,since:t};
  return t-slot.performance.since;
}

function cleanStrideFrame(phase){
  return 4*(Math.floor(4*phase+.5)%4);
}
function drawResidentWalk(slot,height,seat=null,greeting=false,free=1,turned=null,detail=null){
  const {position:a,id}=slot;
  const moving=turned?.gait??(a.path.length>0&&a.sit<.23&&(!seat||a.sit<=.001));
  const formal=seat?.[0];
  const local=soloDeskProfile(slot);
  let view=turned?.view??(moving?walkView(a):null);
  // The last planted frame belongs to the departing leg, not to a stale
  // approachView. Once the first step moves, walkView owns facing as usual.
  if(!seat&&a.sit<.21&&a.path.length&&roomPlan()?.seating?.[a.node]&&
     Math.hypot(a.x-POINTS[a.node][0],a.y-POINTS[a.node][1])<.01){
    const target=navAt(a.path[0]);
    if(target){
      const dx=target[0]-a.x,dy=target[1]-a.y;
      if(Math.hypot(dx,dy)>.01)view=dy<0&&Math.abs(dx)<-dy*.64?'away':
        dy>0&&Math.abs(dx)<dy*.62&&id==='gpt'?'toward':dx<0?'left':dx>0?'right':a.facing<0?'left':'right';
    }
  }
  const rear=view?view==='away':formal?formal==='back'||formal.startsWith('away-'):a.direction==='away';
  const toward=view==='toward'&&id==='gpt';
  const right=view?view==='right'||view==='toward'&&a.facing>0:formal?formal.endsWith('right'):a.facing>0;
  const sip=detail&&!moving&&!rear?sipArtwork(slot):null;
  const art=sip?.base||(id==='gpt'?dragonSheets.get(rear?'walk-away':toward?'walk-toward':'walk-side'):
    (rear&&moving&&residentStyleRearWalk(slot))||residentPoseImage(slot,rear?'rear':'walk'));
  const frames=spriteMetrics.get(art)?.frames.length||1;
  // walkDistance is cumulative world distance. Rescaling the whole journey
  // by this frame's depth can reverse the legs on long diagonal walks.
  // Use the outfit's fixed mid-depth stride; perspective affects size only.
  const stride=(id==='grok'?76:52)*standardCharacterHeight(id,385)/120;
  const phase=(turned?.phase??a.walkDistance/stride)*Math.PI*2;
  const fraction=(phase/(Math.PI*2))%1;
  let frame=moving?Math.floor(fraction*frames):rear?0:Math.round(frames*.25);
  // The 16-cel strips contain baked crossfades, with two pairs of
  // shoes in passing cels. Sample clean contacts on the same stride.
  if(moving&&frames===16)frame=cleanStrideFrame(fraction);
  const bob=moving?(id==='grok'?.48:.8)*(Math.cos(phase*2)-1)*free:0;
  g.save();
  g.translate(rear&&moving?Math.sin(phase)*.92*free:0,bob);
  g.rotate(free*(moving?Math.sin(phase)*(rear?.024:.014)*(id==='grok'?.68:1):(slot.upperBody?.lean||0)*.6));
  // One outfit stays in frame; a greeting never swaps the whole model
  // to an unrelated portrait.
  if(!rear&&!toward&&right)g.scale(-1,1);
  const gm=spriteMetrics.get(art),gf=gm?.frames[frame];
  const fitWidth=null,fitHeight=height;
  let registration=rear||toward?.50:.45;
  if(local&&!toward&&gf&&gm.cell===192&&(!rear||local[2]!=null)){
    // Transfer the last stride to a measured boot, not the center of the
    // cropped hair. The same source pivot survives the horizontal flip.
    const [x,y]=POINTS[soloDeskContact.node];
    const lock=seatEase(1-Math.hypot(a.x-x,a.y-y)/44);
    registration=lerp(registration,(local[rear?2:0]-gf.left)/(gf.right-gf.left),lock);
  }
  const bounds=fitSprite(art,frame,fitHeight,registration,1,fitWidth);
  if(detail&&bounds)detail(bounds);
  g.restore();
}

function drawSeatedResident(slot,state,height,t,seat,round,ready=1){
  const {position:a,id}=slot;
  if(quotaSeated(a)&&seat?.[0]==='front')return frontSeat(slot,height,seatVerticalAnchor(seat));
  const facing=seat?.[0]||'back';
  const side=facing==='left'||facing==='right'||facing.startsWith('desk-');
  const contact=roomPlan()?.surfaces?.[a.node];
  const desk=/^desk\d$/.test(a.node);
  const playing=a.activity==='pcgame';
  const working=WORK.has(state)&&a.activity==='work';
  const keyboard=desk&&contact;
  const board=round&&contact&&playingAtSeat(slot,'board');
  const consoleGame=playingAtSeat(slot,'console');
  const card=board&&slot===round.player?boardCardMotion(round.part):null;
  const reach=(card?.reach||0)*ready;
  const mirror=facing.endsWith('right');
  const tapAge=ready>0&&a.sit>=.995?seatHandsAge(slot,keyboard&&(working||playing)?playing?'game':'type':'other',t):0;
  const tap=keyboard&&(working||playing)?deskKeystroke(tapAge,0,state,playing,0)*ready*seatEase((tapAge-.12)/.29):0;
  const pose=quotaSeated(a)?null:slot.upperBody;
  const variation=residentStyle[id]||residentStyle.gpt;
  const sitting=side?'seated':facing==='front'?'seated-front':facing.startsWith('away-')?'seated-oblique':'seated-back';
  const normal=residentPoseImage(slot,sitting)||residentPoseImage(slot,'seated-back');
  // Only the actual seat angle selects the work art. A shared room must
  // not inherit any property from the first resident's personal room.
  const typingArt=keyboard?residentPoseImage(slot,facing==='back'?'desk-straight':'desk-rear'):null;
  const centered=facing==='front'||Boolean(typingArt&&facing==='back');
  // Register oblique desk sheets on the cushion, leaving room for hair
  // behind the sitter. The far-side Gemini cel has its own cropped margin.
  const deskInset=typingArt&&apartment==='quad'
    ?a.node==='desk1'?.05:a.node==='desk0'?(outfitKey(slot)==='gemini'?-.025:-.05):0
    :0;
  const anchor=centered ? .50 : typingArt ? variation.desk+deskInset : side ? variation.seat : variation.rear;
  g.save();
  if(mirror)g.scale(-1,1);
  if(!keyboard)g.rotate(-.019*reach+(pose?.lean||0)*.65*variation.energy*ready);
  const rearSeat=facing==='back';
  const bobbed=rearSeat&&['doubao','minimax'].includes(id);
  // Only the first and last exposures have single, clean hands.
  const dealt=side&&board&&residentPoseImage(slot,'cards');
  const drawArt=bobbed?residentPoseImage(slot,'rear'):typingArt||dealt||normal;
  const frames=spriteMetrics.get(drawArt)?.frames.length||1;
  const frame=dealt&&card&&!card.released&&reach>.38?frames-1:frames>1?Math.round((frames-1)*tap):0;
  const local=keyboard&&soloDeskProfile(slot), metrics=spriteMetrics.get(drawArt);
  const f=metrics?.frames[frame];
  const support=local&&f&&metrics.cell===192
    ?(metrics.registered?local[1]/metrics.cell:(local[1]-f.left)/(f.right-f.left)):dealt?.55:anchor;
  if(!board&&!consoleGame)slot.seatProp=null;
  if(consoleGame&&ready>0)paintConsoleHands(slot,height,t,ready);
  if(bobbed)g.translate(0,seatEase((a.sit-.26)/.55)*(height*(id==='doubao'?.094:.090)+tap*.6));
  // Asymmetric tails and the two short coats have different hip pins on
  // the rear sheet. Keep every sheet at its authored size throughout.
  if(rearSeat&&roomPlan().cardBackSeats?.includes(a.node)){
    const pin=cardSeatPins[outfitKey(slot)];
    if(pin){
      const k=seatEase((a.sit-.30)/.70);
      g.translate(sx(pin[0])*k,sy(pin[1])*k);
    }
  }
  const cel=rearSeat&&!(keyboard&&id==='gpt')?rearSeatCel(drawArt,bobbed?a.sit:1):drawArt;
  if(keyboard&&rearSeat&&id==='gpt'&&currentSharedLayout())dragonDeskBack(height,seat,a.sit,tap);
  else if(facing==='front')frontSeat(slot,height,seatVerticalAnchor(seat));
  else{
    // Match the original shoulder seams, independent of the pose's
    // total height. GPT's three-quarter drawing has 45 source units
    // across the shoulders. Its portrait spans 37 * .90 on the 160 grid.
    const pivot=seatVerticalAnchor(seat);
    const zoom=dealt?dealScale[outfitKey(slot)]??1:
      residentStandardTags.get(drawArt)==='gpt-seated'?224/216:1;
    const size=height*zoom,extra=size-height;
    let bend=residentStandardContext?.seatBend;
    if(bend&&extra>0){
      // Only the thigh folds further. Keep the crown and soles planted
      // at the hand-off, then follow the chair's original settle curve.
      bend={...bend,drop:bend.drop+extra*pivot,lift:bend.lift+extra*(1-pivot)};
    }else if(bend&&extra<0){
      // These close-ups have part of the knee bend drawn into the art.
      const k=Math.max(0,1+extra/(bend.drop+bend.lift));
      bend=k?{...bend,drop:bend.drop*k,lift:bend.lift*k}:null;
    }
    const bounds=fitSprite(drawArt,frame,size,support,pivot,null,cel,bend);
    if(dealt&&bounds&&frame>0)registerDeal(slot,dealt,f,bounds,round.turn);
  }
  g.restore();
}


function drawResidentDetail(slot,state,height,t){
  const a=slot.position;
  if(state!=='idle'||!atStation(a)){
    if(slot.performance)slot.performance=null;
    return false;
  }
  const age=residentTime(slot,t);
  if(a.activity==='signature'){paintRoutine(slot,height,age);return true;}
  if(a.activity==='pet'&&slot.id==='gemini')return drawOriginalCat(slot,height,age);
  // Keep the same front body for both props, including alternate outfits.
  if(riceVisit(slot)&&(frontMeal(slot,height,age)||paintRiceSheet(slot,height,age)))return true;
  if(!['water','tea'].includes(a.activity))return false;
  // GPT ships a dedicated front-facing water cycle (raise, eyes closed, sip,
  // lower). Play that instead of attaching a cup to her mid-stride cel.
  if(slot.id==='gpt'&&paintDragonDrink(slot,height,age,t))return true;
  if(paintFrontTea(slot,height,age))return true;
  // Remain in the same standing cel. Attach the animated arm and prop to
  // that cel's measured silhouette in its own (possibly mirrored) space.
  drawResidentWalk(slot,height,null,false,.35,{view:a.facing<0?'left':'right',gait:false},bounds=>{
    if(riceVisit(slot))drawRiceMeal(slot,height,a.facing<0?-1:1,age,bounds);
    else paintResidentDrink(slot,height,age,bounds,a.activity);
  });
  return true;
}

// A single exposure contains the moving hand, the ears under it and the
// answering head tilt. The in-between cels in these strips are double exposures.
const catVisitPins={
  gemini:             {axis:111,scale:.878,palm:50,headWidth:108},
  'gemini-starlight': {axis:105,scale:.87,palm:49,headWidth:100}
};
function drawOriginalCat(slot,height,age){
  const key=outfitKey(slot),pins=catVisitPins[key],art=residentPoseImage(slot,'pet');
  if(!art||!pins)return false;
  const t=Math.max(0,age)%2.75;
  const frame=t<.30?0:t<.78?4:t<1.2?8:t<1.64?12:t<2.05?8:t<2.46?12:0;
  const a=slot.position,surface=roomPlan()?.surfaces?.[a.node];
  const dx=surface?sx(surface[0])-a.x:0;
  const dir=dx?Math.sign(-dx):a.facing>0?-1:1;
  const u=height/160,cell=art.height;
  // The pat and head tilt are already in the original drawing. Preserve
  // the whole pose and register every exposure on the knees and paws.
  const xScale=pins.scale*u;
  const offset=dx?Math.max(-9*u,Math.min(9*u,(pins.axis-pins.palm)*xScale-Math.abs(dx))):0;
  const left=offset-pins.axis*xScale;
  const top=-184*xScale;
  g.save();
  g.scale(dir,1);
  contactShade(left+36*xScale,0,33*xScale,5*u,.72);
  contactShade(left+49*xScale,0,14*xScale,2.3*u,.7);
  contactShade(offset,0,29*xScale,3*u,.62);
  g.drawImage(art,frame*cell,0,cell,cell,left,top,cell*xScale,cell*xScale);
  g.restore();
  const crown=top+spriteMetrics.get(art).frames[frame].top*xScale;
  slot.drawnX=a.x+dir*offset;
  slot.drawnTop=a.y+crown;
  slot.drawnBottom=a.y;
  slot.drawnHeight=-crown;
  slot.uniformHeadTrace={art:key+'-pet',angle:'front',frame,nominal:height,rendered:pins.headWidth*xScale,
    body:[dir*offset-63*u,crown,126*u,-crown]};
  // Keep the resident's marker over her head. Only the lower left (or
  // mirrored right) of the hit silhouette extends out to the cat.
  const area=hitAreas.at(-1);
  if(area?.key===rosterKey(slot)){
    Object.assign(area,{x:slot.drawnX-63*u,y:slot.drawnTop,width:126*u,height:slot.drawnHeight+6});
    const catX=a.x+dir*(left+34*xScale);
    hitAreas.push({key:area.key,x:catX-32*u,y:a.y-62*u,width:64*u,height:64*u});
  }
  return true;
}
