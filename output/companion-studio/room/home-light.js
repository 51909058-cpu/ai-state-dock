// Lighting in 800 × 480 painting coordinates. Dim daylight gently across
// adjoining masonry, leaves and fabrics. Only tiny moving particles use the
// glass polygons. A hard-edged wash would also tint the painted mullions.
const homeExposure={
  courtyard:{
    night:['#8989ac','#756893'],shade:[[247,167,201,149],[112,55,160,118],[635,14,330,85]],
    lights:[[671,194,60,62],[664,260,104,37],[51,231,58,42],[634,121,46,39],[136,88,30,31]],
    cool:[[434,87,60,50],[277,223,166,68],[253,407,218,48]]
  },
  bay:{
    night:['#938bc1','#8e7fa0'],shade:[[535,36,265,199]],
    lights:[[148,66,42,55],[716,55,47,62],[74,178,57,68],[103,229,121,30],[724,225,62,43],[396,402,116,39]],
    cool:[[531,102,177,98],[285,211,30,28],[439,359,264,36]]
  },
  attic:{
    night:['#b8a9d4','#9889ac'],shade:[[401,26,181,229],[420,318,151,126]],
    lights:[[123,231,78,79],[202,280,137,39],[168,35,55,52],[251,120,41,55],[594,120,43,56],
      [564,30,46,41],[699,310,62,34],[594,328,148,72]],
    cool:[[408,73,83,182]]
  },
  gemini:{
    night:['#9992cc','#856faa'],shade:[[363,45,306,261],[548,49,271,182]],
    lights:[[51,212,60,54],[88,263,107,29],[669,156,35,38],[114,59,51,47],[545,260,52,32]],
    cool:[[395,69,85,88],[367,224,121,99],[424,388,280,60],[737,249,87,105]]
  },
  duo:{
    night:['#ab99b8','#9283a1'],shade:[[400,109,256,159]],
    lights:[[246,200,82,119],[245,328,101,37],[282,43,56,69],[584,61,64,72],[772,205,61,72],
      [707,239,110,30],[407,326,115,51],[118,142,75,49],[678,102,67,40],[440,26,165,39]],
    cool:[[398,144,109,118],[393,389,180,43]]
  },
  quad:{
    night:['#baabcf','#8e83a4'],shade:[[712,97,244,173],[638,303,285,138]],
    lights:[[655,147,76,101],[669,226,133,42],[543,42,51,46],[506,185,82,109],[489,273,73,58],
      [393,286,55,67],[363,319,119,39],[174,197,56,65],[43,197,53,62],[113,235,99,36],
      [219,105,33,44],[426,15,56,49],[669,295,97,51]],
    cool:[[672,99,131,83],[384,206,127,68]]
  },
  grok:{
    night:['#c2b0e1','#aca1c6'],shade:[],
    lights:[[425,221,88,80],[426,310,151,35],[331,88,31,44],[514,83,34,42],[716,182,32,38],[640,237,74,18]],
    cool:[[171,97,91,108]]
  },
  minimax:{
    night:['#b697a2','#9e929e'],shade:[[86,15,224,164]],
    lights:[[237,116,42,49],[232,211,87,35],[542,200,135,135],[418,72,42,51],[481,67,41,48],[564,60,38,47],[663,48,36,40],[568,311,158,54]],
    cool:[[743,118,51,62]]
  },
  glm:{
    night:['#9b8fa9','#8c8195'],shade:[[115,127,294,234]],
    lights:[[90,49,41,45],[292,60,34,43],[486,46,29,35],[658,57,32,33],[453,208,126,40],[746,195,85,132],[586,282,84,41]],
    cool:[[155,201,77,110]]
  },
  qwen:{
    night:['#9891ad','#9b829c'],shade:[[576,100,347,187],[324,101,204,151]],
    lights:[[131,67,49,52],[304,48,63,62],[344,224,145,41],[76,285,54,65]],
    cool:[[610,105,139,90],[594,312,152,59]]
  },
  doubao:{
    night:['#8d87aa','#746e8b'],shade:[[106,50,404,221],[622,25,459,201]],
    lights:[[340,176,161,67],[545,291,144,56],[693,267,85,62],[150,248,97,85]],
    cool:[[296,81,74,73],[719,109,54,105]]
  },
  kimi:{
    night:['#c0b7ed','#afa3dd'],shade:[],
    lights:[[114,223,49,39],[142,287,83,27],[557,247,53,36],[736,326,29,40],[703,123,26,26]],
    cool:[[530,38,101,102],[434,185,177,74],[381,351,132,58]]
  }
};
// Restore the sunlit patch of sky in the round window before the moving
// flock, glass and time-of-day lighting. Coordinates use the 1619x971 plate.
function courtyardSky(){
 if(!courtyardSky.layer){
   const sky=document.createElement('canvas');sky.width=156;sky.height=104;
   const ctx=sky.getContext('2d');
   const light=ctx.createLinearGradient(60,0,68,104);
   light.addColorStop(0,'#a6c8f2');light.addColorStop(.34,'#b2d0f6');
   light.addColorStop(.65,'#c0d9f7');light.addColorStop(1,'#d2e5fb');
   ctx.fillStyle=light;ctx.fillRect(0,0,156,104);
   const beams=ctx.createLinearGradient(40,81,78,25);
   for(const [f,a] of [[0,0],[.32,0],[.43,.14],[.54,.32],[.61,.08],[.8,0],[1,0]])
     beams.addColorStop(f,'rgba(255,252,246,'+a+')');
   ctx.fillStyle=beams;ctx.fillRect(0,0,156,104);
   const mask=document.createElement('canvas');mask.width=156;mask.height=104;
   const paint=mask.getContext('2d');
   for(const [x,y,w,h] of [[51,63,38,26],[104,42,42,32]]){
     paint.save();paint.translate(x,y);paint.scale(w,h);
     const falloff=paint.createRadialGradient(0,0,0,0,0,1);
     falloff.addColorStop(0,'#fff');falloff.addColorStop(.79,'#fff');falloff.addColorStop(1,'#ffffff00');
     paint.fillStyle=falloff;paint.fillRect(-1,-1,2,2);paint.restore();
   }
   ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);
   courtyardSky.layer=sky;
 }
 g.save();g.scale(WIDTH/1619,HEIGHT/971);g.drawImage(courtyardSky.layer,482,235);g.restore();
}
function homeWeather(layout,sky,t,fade){
  if(layout.stationKey==='courtyard')courtyardSky();
  const settings=homeExposure[layout.stationKey];
  g.save();
  if(sky==='night'&&settings.shade.length){
    g.save();g.globalAlpha*=fade;g.globalCompositeOperation='multiply';
    g.scale(WIDTH/800,HEIGHT/480);
    for(const [x,y,w,h] of settings.shade)lightPool(x,y,w,'#344979ea','#596299b3',h/w);
    g.restore();
  }
  paintWindowReel(layout,t,sky,fade);
  g.restore();
}
function homeLight(layout,sky,fade){
  if(sky==='morning')return;
  const scene=homeExposure[layout.stationKey];
  g.save();g.scale(WIDTH/800,HEIGHT/480);
  g.globalCompositeOperation='multiply';
  if(sky==='night')g.globalAlpha*=fade;
  const base=g.createLinearGradient(342,0,420,480);
  const [top,bottom]=sky==='night'?scene.night:sky==='rain'?['#a6b8d1','#a1afc4']:['#ffc9a0','#c7999b'];
  base.addColorStop(0,top);base.addColorStop(1,bottom);
  g.fillStyle=base;g.fillRect(0,0,800,480);
  g.globalCompositeOperation='screen';
  if(sky==='sunset'){
    const [x,y,w,h]=layout.window.map((v,i)=>v*(i%2?480/ROOM_ANCHORS.master[1]:800/ROOM_ANCHORS.master[0]));
    lightPool(x+w/2,y+h*.7,287,'#ffac5664','#ff9c4827',.77);
  }
  if(sky==='night')for(const [x,y,w,h] of scene.cool)lightPool(x,y,w,'#a2caff40','#817dee1e',h/w);
  if(sky!=='night')g.globalAlpha*=.48;
  for(const [x,y,w,h] of scene.lights)lightPool(x,y,w,'#ffda8e82','#ffa85345',h/w);
  g.restore();
}
