// One signal per occupied slot. They keep the same order even when the
// occupants exchange seats. Quiet rooms retain an unlit wax seal or rivet.
function commonSignal(state){
  if(state==='error')return '#ff7460';
  if(state==='waiting')return '#ffc354';
  if(state==='done')return '#88ffc6';
  if(WORK.has(state)||state==='busy')return '#7ce5ff';
  return null;
}
function paintCommons(plan,states,t){
  const mail=plan.stationKey==='duo';
  const party=gathering?.phase==='active';
  const signals=mail?[[40,181],[206,181]]:[[224,47],[316,47],[539,47],[619,47]];
  g.save();g.scale(WIDTH/800,HEIGHT/480);
  g.lineCap='round';g.lineJoin='round';
  const envelope=(x,y,ink,angle=0)=>{
    g.save();g.translate(x,y);g.rotate(angle);
    rect(g,-8,-5,16,10,1.1,'#ffe8b5','#99542a',.8);
    line(g,-7.5,4.5,0,-1,'#c88c58',.6);line(g,7.5,4.5,0,-1,'#c88c58',.6);
    line(g,-7,-4,0,1,'#b87544',1);line(g,7,-4,0,1,'#b87544',1);
    disc(g,0,.4,2.2,2.2,ink||'#b42e1a','#7e411c',.6);g.restore();
  };
  let lit=0;
  for(const [i,[x,y]] of signals.entries()){
    const replying=party&&gathering.beat?.active===slots[i]&&['mail','voyage'].includes(gathering.kind);
    const color=slots[i]?.id?(commonSignal(states[i])||(replying?'#fff7b6':null)):null;
    const stage=states[i]==='waiting'?waitingStage(slots[i]): -1;
    const pulse=stage===2?.22:.5+.5*Math.sin(t*(stage===0?3.5:1.8)+i);
    if(mail)envelope(x,y,color);
    else{
      line(g,x,y,x,y+8,'#d89b44',1);
      disc(g,x,y+9,4.7,4.7,'#81411e','#f6bb58',1);
      disc(g,x,y+9,3,3,color||'#ce8e3a','#5f361e',.5);
    }
    if(!color)continue;
    lit++;
    g.save();g.globalCompositeOperation='screen';g.globalAlpha=.61+.27*pulse;
    const h=y+(mail?0:9);
    windowGlow(x,h,15+6*pulse,15+4*pulse,color,.96);
    windowGlow(x,h,6.4,6.4,'#fffff5',.78);g.restore();
    if(states[i]==='done')glint(x+4,h-4,1.8+2*pulse,'#fff6cd');
  }
  if(mail){
    for(const [i,[x,y]] of [[281,43],[582,63],[239,201],[768,201]].entries()){
      windowGlow(x,y,25,36,'#fff0a2',.19+.14*Math.sin(t*1.25+i*2));
    }
    // Follow the two ends of the overhead mail line. Travel both ways.
    if((party||lit)&&gathering?.kind!=='mail'){
      const progress=(t/5.6)%1,side=Math.floor(t/5.6)%2;
      const u=side?1-progress:progress;
      const arc=q=>[329+141*q,85-94*q*(1-q)];
      g.save();g.globalAlpha=.92*Math.sin(progress*Math.PI);
      for(let j=1;j<8;j++){
        const q=u+(side?1:-1)*j*.029;
        if(q<0||q>1)continue;
        const [x,y]=arc(q);
        ellipse(g,x,y,1.35-j*.11,1.35-j*.11,'#fff4b9');
      }
      const [x,y]=arc(u);
      envelope(x,y,'#b53b25',Math.atan((2*u-1)*.65));g.restore();
    }
  }else{
    // Brass compass and the floating dock's approach beacons.
    g.save();g.translate(484.5,59.4);
    g.rotate(.56+.11*Math.sin(t*.72)+.045*Math.cos(t*1.37)+(party?.48:0)+lit*.12);
    for(const color of ['#b43c21','#dff5ef']){
      g.beginPath();g.moveTo(-2.8,0);g.lineTo(0,-18.7);g.lineTo(2.8,0);g.closePath();
      g.fillStyle=color;g.strokeStyle='#57270d';g.lineWidth=.8;g.fill();g.stroke();
      line(g,0,-15,0,-3,'#fff8ae',.6);g.rotate(Math.PI);
    }
    disc(g,0,0,2.7,2.7,'#fcca60','#703b14',1);g.restore();
    const stations=[[582,120],[601,114],[623,115],[662,97],[689,113],[713,134],[750,116],[740,94]];
    if(lit||party){
      const f=(t/(party?4:7))%1;
      for(let j=0;j<stations.length-1;j++){
        const [x,y]=stations[j],[u,v]=stations[j+1];
        for(let k=0;k<5;k++){
          const s=k/5,pulse=Math.max(0,1-4*Math.abs((j+s)/(stations.length-1)-f));
          disc(g,x+(u-x)*s,y+(v-y)*s,.65+1.3*pulse,.65+1.3*pulse,'#fff5bd','#7c4e36b0',.47);
        }
      }
      const [x,y]=stations.at(-1);glint(x,y,1.6+2.5*f,'#fff6cd');
    }
    windowGlow(397,286,20,27,'#ffdb85',.26+.112*Math.sin(t*3.2)+.028*Math.cos(t*9));
    windowGlow(654,147,38,22,'#ffe7a1',.18+.12*Math.sin(t*1.4));
  }
  g.restore();
}
