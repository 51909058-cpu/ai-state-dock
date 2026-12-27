const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
try{const p=await browser.newPage({offline:true,viewport:{width:1440,height:940}});p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
await p.goto(pathToFileURL(process.argv[2]).href);
await p.waitForFunction(()=>canvas.dataset.ready==='true',null,{polling:100,timeout:16000});
const fs=require('fs');const shots=await p.evaluate(()=>{
const looks=['gpt','deepseek','claude','gemini','glm','grok','doubao','qwen','minimax','kimi','deepseek-amber','deepseek-dsh','gemini-starlight'];

// Export registered, transparent lower-leg cels. Each 56 x 56 unit tile has
// its axis at 28 and sole at 49. Never sample the face, sleeves or held props.
const sheet=styleMakeCanvas(896,896),d=sheet.getContext('2d');
const traces={
 glm:[99, 'M87 156 Q92 153 99 156 Q104 153 110 156 L111 161 L111 169 L110 176 Q110 182 99 180 Q87 182 87 175 L86 164Z'],
 grok:[100,'M87 147 Q91 140 100 144 Q109 140 113 147 L112 156 L111 164 L113 167 L112 176 Q112 181 100 180 Q87 181 87 175 L86 164 L88 163Z'],
 doubao:[101.5,'M84 144 Q92 135 101 141 Q113 134 119 146 L118 156 L121 168 Q122 181 108 180 L101 179 Q81 182 82 169 L84 156Z'],
 qwen:[98,'M85 155 Q87 150 97 153 L101 153 Q108 149 111 156 L110 161 L111 164 L110 175 Q109 182 98 179 Q85 182 85 173 L84 164 L85 162Z'],
 minimax:[99,'M84 149 Q91 137 99 145 Q108 136 115 150 L113 151 L113 160 L117 170 Q116 181 109 180 L99 179 Q85 182 81 172 L84 162 L85 153Z'],
 kimi:[98.5,'M86 152 Q94 149 98 153 Q104 148 111 153 L112 161 L113 164 L111 176 Q109 182 98 179 Q85 182 85 174 L84 164 L85 160Z']
};
const custom={
 // axis, bottom, scaleX, scaleY, original pose, outline
 gpt:[77,184,1,26/27,'dock-sofa','M65 160 Q72 155 77 159 Q82 155 90 163 L93 179 Q92 186 78 184 L77 182 Q74 187 61 183 L63 164Z'],
 deepseek:[79,184,34/32,25/29,'dock-sofa','M65 161 Q69 153 77 157 Q84 153 92 163 L95 183 Q90 188 80 184 L78 182 Q72 188 63 183 L65 176Z'],
 gemini:[75,184,33/32,31/29,'dock-sofa','M62 159 Q68 153 74 157 Q81 153 86 161 L90 182 Q88 186 78 184 L75 182 Q71 187 60 183Z'],
 claude:[65,231,.84,.75,'seated','M52 180 Q55 169 65 176 Q76 172 82 184 L82 200 L79 214 L80 221 Q74 233 60 230 Q49 232 47 226 L50 216 L52 205Z'],
 'deepseek-amber':[87.5,184,1,1,'seated-front','M75 141 Q80 135 89 140 Q98 134 105 143 L104 156 L103 161 L105 166 L104 177 Q101 187 89 184 Q70 187 70 177 L71 167 L74 161Z'],
 'gemini-starlight':[92.5,184,.96,.97,'seated-front','M74 142 Q80 135 92 140 Q104 133 112 144 L114 163 L113 172 L111 181 Q107 186 92 184 Q75 186 74 177 L71 169 L73 153Z']
};
custom.dsh=custom.deepseek;
const keys=[];
for(const [i,look] of looks.entries()){
 const [id,skin]=look.split('-');loadOutfits(skin?{[id]:skin}:{});applyRoster([id],true);
 const s=slots[0],key=outfitKey(s);keys.push(key);
 d.save();d.translate(i%4*224,Math.floor(i/4)*224);d.scale(4,4);
 d.beginPath();d.rect(0,0,56,56);d.clip();d.translate(28,49);
 if(traces[key]){
    const [axis,path]=traces[key]; d.translate(-axis,-180);d.clip(new Path2D(path));
    relaxedPortrait(d,key);
 }else{
    const [axis,bottom,w,h,pose,path]=custom[key],art=residentPoseImage(s,pose);
    d.scale(w,h);d.translate(-axis,-bottom);d.clip(new Path2D(path));
    d.drawImage(art,art.height-art.width,0);
 }
 d.restore();
}
return {keys,png:sheet.toDataURL().split(',')[1]}
});console.log(shots.keys);fs.writeFileSync(process.argv[3],Buffer.from(shots.png,'base64'));}finally{await browser.close()}})()
