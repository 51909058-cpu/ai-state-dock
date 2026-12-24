// A single model scale for every pose. Solo close-up keeps the same proportions.
// Heights are the upright design measure, not the transparent end of hair or props.
const CHARACTER_STANDARD = Object.freeze({
  uprightLogical:124,
  soloScale:1.12 * 1.15,
  depthLogical:11,
  proportions:Object.freeze({gpt:1.00,claude:1.025,deepseek:1.00,gemini:1.015,glm:1.030,qwen:.995,kimi:.985,grok:.970,doubao:.955,minimax:.945,dsh:1.00})
});
let residentStandardContext=null;
const residentStandardTags=new WeakMap();
const residentStandardReference=new Map();
function standardCharacterHeight(slotOrId,y){
  const id=typeof slotOrId==='string'?slotOrId:slotOrId?.id;
  // Fix scale for the entire room. The desk reference preserves the
  // measured keyboard, footrest and chair masks even at fractional zoom.
  const reference=apartment==='solo'?sy(roomPlan().anchors.seats.desk0.floor[1]):385;
  const depth=Math.max(0,Math.min(1,(reference-225)/320));
  return (CHARACTER_STANDARD.uprightLogical+CHARACTER_STANDARD.depthLogical*(depth-.5))*
    (CHARACTER_STANDARD.proportions[id]??1)*(apartment==='solo'?CHARACTER_STANDARD.soloScale:1);
}
function standardArtTag(image,key){if(image)residentStandardTags.set(image,key);return image;}
function standardFacing(image,ctx){
  const k=residentStandardTags.get(image)||'';
  if(k.endsWith('-portrait')||k.startsWith('portrait/')||k.includes('waiting')||k.endsWith('-seated-front'))return 'front';
  if(k.endsWith('-desk-straight')||k.endsWith('-seated-back')||k.endsWith('-rear')&&!k.endsWith('-desk-rear')||k.endsWith('walk-away')||k.endsWith('/away'))return 'back';
  if(k.endsWith('-desk-rear')||k.endsWith('-seated-oblique')||k.endsWith('-dock-desk'))return 'oblique';
  if(k.endsWith('-rice')||k.endsWith('-pet'))return 'front';
  if(k.endsWith('-dock-sofa'))return ctx.facing;
  if(k.endsWith('-walk')||k.endsWith('-desk-left')||k.endsWith('-seated')||k.endsWith('-cards')||k.endsWith('walk-side')||k.endsWith('/side'))return 'side';
  return ctx.facing;
}
function standardReferenceWidth(ctx,angle){
  const k=ctx.key+'|'+angle;
  if(residentStandardReference.has(k))return residentStandardReference.get(k);
  let im;
  if(ctx.id==='gpt'&&angle==='side')im=dragonSheets.get('walk-side');
  else if(ctx.id==='gpt'&&angle==='back')im=dragonSheets.get('walk-away');
  const key=ctx.key;
  im??=angle==='back'?packImages.get(key+'-rear'):angle==='side'?packImages.get(key+'-walk'):
    angle==='oblique'?packImages.get(key+'-desk-rear')||packImages.get(key+'-seated-oblique'):
    packImages.get(key+'-portrait')||residentPortraits.get(key)||residentPortraits.get(ctx.id);
  if(!im&&angle==='oblique')im=packImages.get(key+'-walk');
  const m=spriteMetrics.get(im),samples=m?.frames.filter(f=>f?.headWidth>0).map(f=>f.headWidth).sort((a,b)=>a-b);
  const value=samples?.length?samples[Math.floor(samples.length/2)]/m.restHeight:0;
  if(value)residentStandardReference.set(k,value);
  return value;
}
function standardSpriteHead(image,frame,scale){
  const c=residentStandardContext;
  if(!c||!frame.headWidth||!Number.isFinite(c.nominal))return null;
  const angle=standardFacing(image,c);
  const reference=standardReferenceWidth(c,angle);
  if(!reference)return null;
  const target=reference*c.nominal,actual=frame.headWidth*scale;
  const ratio=actual/target;
  return {angle,target,actual,ratio};
}

// Proportions relative to each outfit's walking artwork, independent of
// room depth. One calibration per sheet, never fit to the current cel:
// tails, hair, spoons and moving sleeves are not body measurements.
// walk, rear, front tea/meal, sofa approach, sitting, rear sitting,
// angled keyboard, rear keyboard. Desk side profiles have their own pins.
const bodyProfiles={
 deepseek:          [1.05,1.08,.94,1.18,1.11,1.11,1.11,1],
 'deepseek-amber':  [1.04,1.065,.97,1.10,1,1,1,1],
 dsh:               [1.085,1.07,.94,1,1.115,1.225,1,1],
 gpt:               [1.018,1.075,.90,1.13,.986,1.145,.94,1],
 claude:            [.97,1.04,.97,1,1.07,1.115,1.085,.99],
 gemini:            [1.08,.96,.94,1.18,1.10,1.115,1.08,.965],
 'gemini-starlight':[1,1.06,1,1.09,1.04,.99,1,1],
 glm:               [1.03,1.09,.916,1,1.04,1.13,1,1],
 qwen:              [1,1.14,.87,1,1,1.105,.94,1],
 kimi:              [1.02,1.04,.89,1,1.04,1.04,.93,1],
 grok:              [1.10,1.01,.84,1,.96,.83,1.06,1],
 doubao:            [.95,1.085,.86,1,1.04,1.285,.96,1],
 minimax:           [1.02,1.08,.90,1,1,.999,.94,1]
};
const deskBreadth={gpt:1.23,dsh:1.14,glm:1.12,qwen:1.09,kimi:1.10,grok:1.13,doubao:1.14,minimax:1.04};
const poseColumns={walk:0,rear:1,turn:1,water:2,'dock-sofa':3,seated:4,
 'seated-front':4,'seated-oblique':4,'seated-back':5,'desk-rear':6,'desk-straight':7};
function outfitBreadth(key,pose){
 if(pose==='desk-left')return deskBreadth[key]??1;
 return bodyProfiles[key]?.[poseColumns[pose]]??1;
}
function spriteBreadth(ctx,image){
 if(!ctx)return 1;
 const tag=residentStandardTags.get(image)||'';
 if(tag.startsWith('portrait/')||tag.endsWith('-portrait')||tag==='dragon/idle')return outfitBreadth(ctx.key,'water');
 // Rear singles and the animated walking strips use different source
 // margins. Match the head at the same 120 px reference height.
 if(ctx.slot?.position.sit>0&&seatFor(ctx.slot.position)?.[0]==='back'){
   if(tag==='minimax-rear')return .94;
   if(tag==='doubao-rear')return 1.13;
 }
 if(tag==='dragon/walk-toward')return .98;
 if(tag==='qwen-turn')return 1.30;
 if(tag==='glm-turn')return 1.14;
 const pose=tag.startsWith(ctx.key+'-')?tag.slice(ctx.key.length+1):
    ({'dragon/walk-side':'walk','dragon/walk-away':'rear','dragon/water':'water'})[tag];
 return outfitBreadth(ctx.key,pose);
}
