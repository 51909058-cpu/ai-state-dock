// Knee rig. Coordinates refer to the unscaled 200-unit portrait.
// Each tile is 56 units square at 4x, with its sole registered at (28,49).
// The traced hem stays in front of the new leg layer even during lift-off.
let kneeSheet;
const frontJoints={
 // tile, leg axis, centre hem, central fold, foot spacing, swing, lining, mask
 gpt:[0,96,170,12,1.3, 2,'#92799c','M77 170 Q96 169 115 170 L115 184 H77Z'],
 deepseek:[1,90,171,12,4, 2,'#292742','M69 171 Q90 173 111 171 L111 184 H69Z'],
 claude:[2,93,174,12,1, -1,'#543023','M74 173 Q94 175 112 174 V183 H74Z'],
 gemini:[3,93,153,0,2, 1.6,'#372452','M75 155 L83 151 L91 153 L108 150 L111 154 V184 H75Z'],
 glm:[4,99,156,3,0, -1.5,'#211c2d','M86 157 Q89 153 99 156 Q109 152 111 157 L112 168 L111 181 H85 L85 163Z'],
 grok:[5,100,144,3,0, 1.6,'#48112a','M86 148 Q90 140 99 144 Q110 140 114 148 L113 166 V182 H86 L85 165Z'],
 doubao:[6,101.5,140,1,0, -1.6,'#4960ac','M82 148 Q88 135 101 140 Q114 134 121 148 L118 154 L122 170 L121 183 H81 L81 169 L84 154Z'],
 qwen:[7,98,153,3,0, 1.4,'#827399','M85 154 Q88 149 99 153 Q108 149 111 154 L112 170 L111 182 H84 L84 164Z'],
 minimax:[8,99,144,1,0, 1,'#934949','M81 151 Q89 137 99 144 Q108 137 117 151 L114 152 V158 L118 170 V183 H80 V170 L84 158 V152Z'],
 kimi:[9,98.5,152,3,0, -1.2,'#5a537e','M85 154 Q91 148 98 152 Q107 148 112 154 L113 164 V182 H84 V163Z'],
 'deepseek-amber':[10,97.5,155,5,1, 1,'#593226','M84 154 Q98 157 112 154 L114 183 H82Z'],
 dsh:[11,90,171,12,4, 2,'#2a292c','M69 171 Q90 173 111 171 L111 184 H69Z'],
 'gemini-starlight':[12,94,138,0,0, -1,'#503466','M76 136 Q94 139 112 136 L114 163 V183 H74 V163Z']
};
const jointProfiles=new Map();
function lapInsert(ctx,front,sw,sh){
 if(!front||sw!==400||sh!==400||!kneeSheet)return null;
 const spec=frontJoints[ctx.key];
 if(!spec)return null;
 if(!jointProfiles.has(ctx.key)){
   const [tile,axis,hem,tuck,gap,swing,lining,path]=spec;
   jointProfiles.set(ctx.key,{tile,axis,hem,tuck,gap,swing,lining,mask:new Path2D(path)});
 }
 const sit=ctx.slot.position.sit;
 // The skirt follows the pelvis. The ankles settle a little later.
 const k=seatEase((sit-.40)/.54),follow=seatEase((sit-.53)/.47);
 return {profile:jointProfiles.get(ctx.key),k,follow,transfer:seatEase((sit-.32)/.22)};
}
function cutStandingFeet(d,pad,p){
 d.save();d.translate(pad,pad);d.scale(2,2);
 d.globalCompositeOperation='destination-out';d.fill(p.mask);d.restore();
}
function paintKnees(d,insert,pad,loss,master){
 const {profile:p,k,follow,transfer}=insert;
 const sole=180-loss/2;
 // Mix in one isolated transparent tile with both soles aligned. One draw
 // goes behind the dress, so opaque fabric never gets a second pair on top.
 const tile=styleMakeCanvas(112,112),q=tile.getContext('2d');
 q.scale(2,2);q.translate(28-p.axis,49-180);
 if(transfer<1){
   q.save();q.globalAlpha=1-transfer;q.clip(p.mask);
   q.drawImage(master,0,0,200,200);q.restore();
 }
 if(transfer>0){
   q.globalCompositeOperation='lighter';q.globalAlpha=transfer;
   // Rotate from the knee, keeping decorated cuffs and shoes rigid.
   const swing=p.swing*follow+Math.sin(Math.PI*follow)*2.15;
   const gap=p.gap*(1-seatEase((follow+.03)*1.38));
   q.translate(p.axis,180);
   q.translate(swing,0);q.rotate(-swing/Math.max(24,180-p.hem+p.tuck));
   const dx=(p.tile%4)*224,dy=Math.floor(p.tile/4)*224;
   if(gap>.05){
     q.drawImage(kneeSheet,dx,dy,112,224,-28-gap,-49,28,56);
     q.drawImage(kneeSheet,dx+112,dy,112,224,gap,-49,28,56);
   }else q.drawImage(kneeSheet,dx,dy,224,224,-28,-49,56,56);
 }
 d.save();d.translate(pad,pad);d.scale(2,2);
 d.globalCompositeOperation='destination-over';
 d.drawImage(tile,p.axis-28,sole-49,56,56);
 if(p.lining&&transfer>0){
   const x=p.axis,y=sole-(180-p.hem);
   const broad=p.hem>165;
   const w=broad?23:16;
   const hem=y+(broad?-3:p.hem<150?4:3);
   d.globalAlpha=transfer;
   const lining=d.createLinearGradient(0,y-8,0,hem+2);
   lining.addColorStop(0,'#21182c');lining.addColorStop(1,p.lining);
   d.beginPath();d.ellipse(x,hem-9,w,8,0,0,2*Math.PI);
   d.fillStyle=lining;d.fill();
 }
 d.restore();
}
