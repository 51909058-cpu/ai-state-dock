const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert');
process.chdir(path.resolve(__dirname,'../evidence'));
const read=k=>JSON.parse(fs.readFileSync(k+'.json','utf8').replace(/^\uFEFF/,''));
const paths=read('paths'),actions=read('actions'),stress=read('stress'),states=read('states').summary,live=read('feed');
const windows=read('window-check'),dialogue=read('dialogue'),journeys=read('journeys'),quota=read('quota-check'),native=read('live-check');
const rates=read('journeys-rates'),extra=read('stress-extra'),traffic=[...stress,...extra];
const anchor=read('anchor-check'),backs=read('backrests');
const bay=read('bay-chair'),homes=read('homes-check'),guide=read('guide-check'),details=read('details-check'),skies=read('skies');
const model=JSON.parse(fs.readFileSync('../room/anchors.json','utf8'));
const base=fs.readFileSync('../tests/map-template.html','utf8');
fs.writeFileSync('anchors.html',base.replace('/*DATA*/null',JSON.stringify(model)));
const plans=Object.values(model.rooms);
const corner=read('corner-check');
const taps=read('clicks'),devices=read('input-views'),clip=read('click-film');
assert(!taps.errors.length&&taps.cases.length===18&&taps.routes.length>=32&&taps.routes.every(r=>r.ok));
assert(devices.length===4&&devices.every(d=>!d.errors.length)&&devices.some(d=>d.touch&&d.cinema));
assert(['work','board'].every(k=>clip.chapters.some(c=>c.kind===k&&c.seen.length===1&&c.seen[0]==='angry')));
assert(corner.samples===208&&!corner.errors.length&&corner.rearGap>0&&corner.rightMargin>0);
assert(quota.tests.every(t=>t.n>=3?t.view==='back'&&t.rear:t.view==='front'&&!t.rear));
const prior=read('body-before'),now=read('body-after'),wardrobe=read('wardrobe');
const spread=frames=>{const widths=frames.filter(Boolean).map(f=>f[3]);return Math.max(...widths)-Math.min(...widths)};
const body=Object.fromEntries(Object.entries(now).map(([key,frames])=>[key,{
  before:spread(prior[key==='deepseek-dsh'?'dsh':key]),after:spread(frames),tea:frames[2][3],rice:frames[3]?.[3],sofa:frames[4][3]
}]));
assert(Object.keys(body).length===13&&Object.values(body).every(row=>row.after<row.before&&row.after<=4&&(!row.rice||row.tea===row.rice)));
assert(wardrobe.blue===0&&wardrobe.frames>=165&&Object.values(wardrobe.outfits).every(n=>n===0));
assert(bay.frames===438&&bay.records.length===48&&!bay.errors.length&&bay.transitions.length===6);
assert(bay.records.every(x=>x.left>0&&x.right>0&&x.gaps>0&&x.posts>0&&x.leaks===0&&x.leftLeaks===0&&x.center<.02));
assert(bay.transitions.every(x=>x.cross===0&&x.worst<6));
assert(homes.routes===942&&homes.desks===10&&homes.seats===10&&!homes.errors.length);
assert(guide.detached&&guide.views.length===4&&guide.views.every(x=>!x.overflow&&x.safe&&x.cited===10&&x.photos===12)&&guide.switched.length===10&&!guide.network.length);
assert(Object.keys(details.details).length===12&&details.signals.length===24&&!details.errors.length&&details.cameras.length===3&&details.stools.length===4);
assert(skies.length===48&&new Set(skies.map(x=>x.id+x.sky)).size===48);
assert(windows.length===12&&windows.every(row=>row.changedFrames>=183&&row.difference>75&&row.seams.length===4&&row.seams.every(n=>n===0)));
assert(quota.tests.length===6&&!quota.errors.length&&quota.restored&&quota.bridge);
assert(native.ready&&native.connected&&native.projected&&native.quota&&native.simulated.locked&&native.simulated.sat&&native.simulated.released);
assert(dialogue.reset&&Object.keys(dialogue.residents).length===10&&dialogue.checked.saved===5);
assert(journeys.total===28&&rates.total===364);
for(const log of [journeys,rates])assert(!log.errors.length&&log.overlaps===0&&log.cases.every(c=>c.finished&&!c.conflict&&c.min>=19&&c.held<=7));
assert(Object.values(traffic).every(r=>r.stall<=5));
assert(Object.keys(dialogue.residents).reduce((n,id)=>n+dialogue.residents[id].count,0)===1497);
assert(traffic.length===45&&traffic.every(x=>x.home&&x.stall<=10&&!x.overlap&&x.min>=19));
const resume=read('resume');
assert(!resume.errors.length&&resume.rates.length===3&&resume.off===0&&resume.glow>0&&resume.labels>0);
const marks=read('mark-only');
assert(marks.length===13&&marks.every(r=>r.layers.length===3&&r.layers.every((l,i)=>l.identical&&l.overlay===(i===2))));
const hems=read('stool-compare'),moments=read('moments');
assert(hems.length===21&&hems.filter(r=>!r.seatedBack).length===2&&hems.every(r=>r.seatedBack?r.calls===2:!r.calls&&!r.delta));
assert(hems.filter(r=>r.n===4&&['grok','deepseek-amber','gemini-starlight'].includes(r.id)).every(r=>r.delta===0));
assert(moments.length===13&&moments.every(m=>m.rotated&&m.line.length<32)&&moments.some(m=>m.who==='deepseek'&&m.stage==='深度思考'));
const flow=read('flow-current');
assert(flow.result.rows===312&&flow.result.sideFrames>3600&&!flow.result.sideDiff.length);
assert(flow.result.rear===194&&!flow.result.leaks);
assert(flow.all.filter(r=>r.back).every(r=>r.samples.some(([p,n])=>p===1&&!n)&&r.samples.some(([p,n])=>p<.8&&n>0)));
const report={
 seatFlow:flow.result,
 stool:{comparisons:hems.length,unchangedControls:hems.filter(r=>!r.seatedBack&&!r.delta).length},
 moments:{outfits:moments.length,thresholdSeconds:60},
 clicks:{resumeChecks:resume.checks,teaSeconds:resume.rates.map(r=>r.seconds),unchangedActorFrames:marks.length*3,scenarios:taps.cases.length,checks:taps.checks,journeys:taps.routes.length,errors:taps.errors.length,viewports:devices.length,film:clip.count},
 study:{samples:corner.samples,rearGap:corner.rearGap,rightMargin:corner.rightMargin,errors:corner.errors.length},
 liveHost:native,quota:{ordinaryRear:quota.tests.filter(t=>t.rear).length,scenarios:quota.tests.length,simulated:true,persisted:quota.restored,errors:quota.errors.length},
 dialogue:{characters:Object.keys(dialogue.residents).length,lines:Object.values(dialogue.residents).reduce((n,r)=>n+r.count,0),reset:dialogue.reset},
 windows:{rooms:windows.length,frameRate:24,framesPerLoop:192,seamTests:windows.length*4,errors:0},
 journeys:{cases:journeys.total,frameRates:new Set(rates.cases.map(c=>c.dt)).size,additionalCases:rates.total,steps:journeys.steps+rates.steps,overlaps:journeys.overlaps+rates.overlaps,wait:+Math.max(rates.maxStall,journeys.maxStall).toFixed(3)},
 stressCombined:{runs:traffic.length,totalFrames:traffic.reduce((n,r)=>n+r.frames,0),longestWait:Math.max(...traffic.map(x=>x.stall)),returned:traffic.filter(r=>r.home).length,conflicts:traffic.reduce((n,r)=>n+r.overlap,0)},

 bay:{samples:bay.frames,checks:bay.checks,static:bay.records.length,transition:bay.frames-bay.records.length,
   errorCount:bay.errors.length,leaks:bay.records.reduce((n,r)=>n+r.leaks+r.leftLeaks,0),maxCenterDrift:Math.max(...bay.records.map(x=>x.center))},
 layouts:{rooms:homes.homes.length,edges:homes.edges,routes:homes.routes,walkSteps:homes.frames,issues:homes.errors.length,lighting:skies.length},
 guide:{standalone:guide.detached,locations:guide.switched.length,viewportChecks:guide.views.length,externalRequests:guide.network.length,links:guide.views[0].links},
 animatedRooms:Object.keys(details.details).length,
 guideSha256:crypto.createHash('sha256').update(fs.readFileSync('../住客性格与房间图鉴.html')).digest('hex'),
 body,dsh:{frames:wardrobe.frames,blue:wardrobe.blue},
 backrests:{chairs:backs.chairs,frames:backs.frames,checks:backs.probes,errors:backs.errors.length},
 anchors:{rooms:plans.length,seats:plans.reduce((n,r)=>n+Object.keys(r.seats).length,0),standing:plans.reduce((n,r)=>n+Object.keys(r.stations).length,0),samples:anchor.samples,checks:anchor.checks,passed:anchor.passed},
 sha256:crypto.createHash('sha256').update(fs.readFileSync('../room/AI-2.5D-工作间.html')).digest('hex'),
 seats:paths.length,seatsPassed:paths.filter(s=>s.seated&&s.returned&&s.resolvedSprite&&fs.existsSync(s.evidence)).length,
 trials:actions.length,trialsPassed:actions.filter(s=>s.success&&s.resumed&&!s.conflict&&fs.existsSync('acts/'+s.who+'-'+s.act+'.jpg')).length,
 stress:{runs:stress.length,totalFrames:stress.reduce((n,x)=>n+x.frames,0),doubleOccupied:stress.reduce((n,x)=>n+x.overlap,0),returned:stress.filter(x=>x.home).length,minGap:Math.min(...stress.map(x=>x.min)),maxWait:Math.max(...stress.map(x=>x.stall))},
 states,live};
const cards=[...paths.map(x=>[x.who,x.room,x.node,x.evidence]),...actions.map(x=>[x.who,'act',x.act,'acts/'+x.who+'-'+x.act+'.jpg'])];
const page=`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>栖光 · 动作与座位</title>
<style>*{box-sizing:border-box}body{background:#16231f;color:#f4eddf;font:16px system-ui;margin:4vw auto;width:min(94%,1300px)}a{color:#ffdc9e;text-decoration:none}nav,header{display:flex;gap:16px;align-items:center;flex-wrap:wrap}h1{margin-right:auto}nav{position:sticky;top:0;background:#16231ff5;padding:16px 0}select{border:1px solid #6f8379;border-radius:10px;color:inherit;background:#203b33;padding:9px 14px;font:inherit}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr));gap:13px}main.wide{grid-template-columns:repeat(auto-fill,minmax(min(100%,365px),1fr))}main a{background:#25372f;border-radius:12px;overflow:hidden;font-size:14px;padding-bottom:10px;text-align:center}img{display:block;width:100%;margin-bottom:10px}p{color:#b9cabc;line-height:1.7}</style>
<header><h1>栖光 · 动作与座位</h1><a href="../seat-flow.mp4">背坐与起身慢放</a><a href="stool-compare.jpg">裙摆与板凳</a><a href="front-seats.jpg">正面坐姿</a><a href="atelier/think-deepseek.jpg">深度思考</a><a href="../clicks.mp4">点选与互动</a><a href="atelier/control-angry.jpg">打牌被打断</a><a href="atelier/control-working.jpg">工作时的怒气符号</a><a href="atelier.jpg">从独处到合住</a><a href="homes.jpg">六间新居</a><a href="../windows.mp4">窗外八秒</a><a href="atelier/dialogue.png">台词设置</a><a href="atelier/sofa-1.jpg">额度彩蛋</a><a href="atelier/sofa-4.jpg">四人间沙发</a><a href="atelier/work-corner-new.jpg">四个工位</a><a href="../bay-chair.mp4">海湾入座</a><a href="body-after.png">体型对照</a><a href="anchors.html">坐标图</a><a href="../chairs.mp4">椅背近景</a><a href="../studio.mp4">看实录</a><a href="../room/AI-2.5D-工作间.html">打开工作室 ↗</a></header>
<p>座位图在坐稳后截取，含桌沿、椅背和沙发前景。动作图取自试演开始阶段。点图可查看原尺寸。<br>在图集中选择 duo、trio 或 quad 查看合住动作。<a href="tea.png">查看捧杯动作分解</a>　<a href="bay-chair.png">三套造型入座</a>　<a href="bay-layers.png">扶手与椅背分层</a>　<a href="layout/night-homes.jpg">六间夜景</a>　<a href="layout/night-atelier.jpg">另六间夜景</a></p>
<nav><select id="mode"><option value="solo">单人间座位</option><option value="duo">双人间座位</option><option value="quad">四人间座位</option><option value="act">动作试演</option></select><select id="who"></select><span id="count"></span></nav><main></main>
<script>
const rows=${JSON.stringify(cards)},mode=document.querySelector('#mode'),who=document.querySelector('#who'),grid=document.querySelector('main');
function show(){const filtered=rows.filter(x=>x[1]===mode.value&&(!who.value||x[0]===who.value));document.querySelector('#count').textContent=filtered.length+' 张';grid.className=mode.value==='act'?'wide':'';grid.innerHTML=filtered.map(([id,m,n,url])=>'<a target="_blank" href="'+url+'"><img loading="lazy" src="'+url+'">'+id+' · '+n+'</a>').join('')}
function sync(){const prev=who.value;who.replaceChildren(new Option('全部角色',''));for(const id of new Set(rows.filter(x=>x[1]===mode.value).map(x=>x[0])))who.add(new Option(id,id,false,id===prev));show()}
mode.onchange=sync;who.onchange=show;sync()</script></html>`;
fs.writeFileSync('gallery.html',page);
assert(backs.chairs===7&&backs.frames===224&&backs.probes>=2473&&!backs.errors.length);
assert(!anchor.errors.length&&anchor.checks===anchor.passed&&anchor.seats===312);
assert(report.seats===312&&report.seatsPassed===312&&report.trials===151&&report.trialsPassed===151);
assert(states.checksPassed===464&&states.fail===0&&report.stress.returned===9&&!report.stress.doubleOccupied&&report.stress.minGap>=19&&report.stress.maxWait<=10);
assert(live.start.connected&&live.end.connected&&live.auto.connected&&!live.auto.realtimeTrial&&!live.errors.length);

fs.writeFileSync('report.json',JSON.stringify(report,null,2));
console.log(report);
