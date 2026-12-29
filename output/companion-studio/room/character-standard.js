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
// Units of the authored pose sheets per upright model. The back plates
// reuse the same registration for typing, turning and the hem cut. Extra
// opaque pixels on a new frame must never rescale a seated character.
function sheetSpan(key,image,metrics){
  const tag=residentStandardTags.get(image)||'';
  if(tag.startsWith('dragon/'))return 176;
  const pose=tag.slice(key.length+1);
  if(pose==='rear')return ({dsh:174,glm:174,kimi:174,doubao:172,minimax:169})[key]??175;
  if(pose==='turn')return 174;
  if(pose==='desk-rear')return key==='doubao'||key==='deepseek-amber'?174:175;
  if(pose==='desk-straight'&&['dsh','deepseek'].includes(key))return 174;
  if(pose.startsWith('seated')||pose==='desk-straight')return metrics.cell===240?224:175;
  if(pose==='cards')return ({dsh:174,glm:173,qwen:173,kimi:171,doubao:173,minimax:174})[key]??175;
  return metrics.restHeight;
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
 gpt:               [1.018,1.075,.90,1.13,1,1.145,1,1],
 claude:            [.97,1.04,.97,1,1.07,1.115,1.085,.99],
 gemini:            [1.08,.96,.94,1.18,1.10,1.115,1.08,.965],
 'gemini-starlight':[1,1.06,1,1.09,1.04,.99,1,1],
 glm:               [1.03,.92,.916,1,1.04,1.13,1,1],
 qwen:              [1,.97,.87,1,1,1.105,.94,1],
 kimi:              [1.02,1.04,.89,1,1.04,1.04,.93,1],
 grok:              [1.10,.85,.84,1,.96,.83,1.06,1],
 doubao:            [.95,1.13,.86,1,1.04,1.285,.96,1],
 minimax:           [1.02,.94,.90,1,1,.999,.94,1]
};
const deskBreadth={gpt:1.23,dsh:1.14,glm:1.12,qwen:1.09,kimi:1.10,grok:1.13,doubao:1.14,minimax:1.04};
const poseColumns={walk:0,rear:1,turn:1,water:2,'dock-sofa':3,seated:4,
 'seated-front':4,'seated-oblique':4,'seated-back':5,'desk-rear':6,'desk-straight':7};
function outfitBreadth(key,pose){
 if(pose==='desk-left')return deskBreadth[key]??1;
 return bodyProfiles[key]?.[poseColumns[pose]]??1;
}
// Standing registration is measured on each native walk sheet. The entire
// upper body stays rigid. A larger cuff can change the crop, never its scale.
// [span, planted sole y, x pivot] in source units.
const walkRegistration={
  gpt:[176,186,89],deepseek:[173,184,96],dsh:[173,185,96],
  'deepseek-amber':[175,185,96],claude:[173,184,96],gemini:[172,185,96],
  'gemini-starlight':[174,185,96],glm:[174,184,96],qwen:[173,184,96],
  kimi:[173,184,96],grok:[174,185,96],doubao:[164,175,96],minimax:[166,183,96]
};
function strideRig(key,art,index){
  const tag=residentStandardTags.get(art);
  if(tag!==key+'-walk'&&tag!=='dragon/walk-side')return null;
  const [span,sole,pivot]=walkRegistration[key];
  // Doubao's entire drawing (including both shoes) shifts on passing cels.
  const dy=key==='doubao'?[0,6,2,6][index/4]||0:0;
  return {span,sole:sole+dy,pivot};
}
// Animated rear strips have different registration from the single back
// drawings. A given sheet must keep one scale through the entire sit cycle.
const rearGaitBreadth={glm:1.14,qwen:1.30,kimi:1.04,grok:1.01,doubao:1.085,minimax:1.08};
function spriteBreadth(ctx,image){
 if(!ctx)return 1;
 const tag=residentStandardTags.get(image)||'';
 if(tag.startsWith('portrait/')||tag.endsWith('-portrait')||tag==='dragon/idle')return outfitBreadth(ctx.key,'water');
 if(tag===ctx.key+'-turn')return rearGaitBreadth[ctx.key]??outfitBreadth(ctx.key,'rear');
 if(tag==='dragon/walk-toward')return .98;
 const pose=tag.startsWith(ctx.key+'-')?tag.slice(ctx.key.length+1):
    ({'dragon/walk-side':'walk','dragon/walk-away':'rear','dragon/water':'water'})[tag];
 return outfitBreadth(ctx.key,pose);
}
