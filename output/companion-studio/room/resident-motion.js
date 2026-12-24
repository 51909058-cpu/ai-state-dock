// A short run of keys, a pause, then another run. Compaction leaves longer pauses.
function deskInputTime(time,index,state,playing) {
  const offset=time+index*.61;
  if(playing)return offset;
  const cycle=state==='parallel'?2.28:state==='compact'?3.82:2.94;
  const active=state==='compact'?1.02:cycle-.66;
  return offset%cycle<active?offset:-1;
}

function deskKeystroke(time,index,state,playing,hand) {
  const input=deskInputTime(time,index,state,playing);
  if(input<0)return 0;
  const rate=playing?6:state==='compact'?2:state==='parallel'?7:5;
  const phase=(input*rate+hand*.47)%1;
  return phase<.36?Math.sin(Math.PI*phase/.36)**2:0;
}

// Visible hand positions in the cropped typing and relaxed seated drawings.
const seatedHands={
  gpt:[[.075,.53],[.325,.637]],claude:[[.078,.53],[.345,.653]],
  deepseek:[[.064,.53],[.322,.660]],dsh:[[.075,.53],[.281,.663]],
  gemini:[[.072,.53],[.276,.657]],glm:[[.074,.54],[.333,.654]],
  qwen:[[.126,.54],[.347,.656]],kimi:[[.111,.54],[.338,.648]],
  grok:[[.176,.55],[.367,.674]],doubao:[[.079,.53],[.320,.678]],
  minimax:[[.079,.55],[.332,.671]]
};

// The same chair contact point fits residents with very different hair and tails.
const residentStyle={
  gpt:{seat:.53,desk:.54,rear:.50,energy:.70},
  claude:{seat:.51,desk:.53,rear:.50,energy:.68},
  deepseek:{seat:.44,desk:.52,rear:.46,energy:.88},
  dsh:{seat:.45,desk:.51,rear:.48,energy:.74},
  gemini:{seat:.47,desk:.52,rear:.50,energy:1.10},
  glm:{seat:.54,desk:.55,rear:.51,energy:.63},
  qwen:{seat:.54,desk:.55,rear:.50,energy:.60},
  kimi:{seat:.53,desk:.53,rear:.49,energy:.80},
  grok:{seat:.55,desk:.56,rear:.50,energy:1.03},
  doubao:{seat:.48,desk:.51,rear:.49,energy:1.12},
  minimax:{seat:.54,desk:.53,rear:.50,energy:1.00}
};

function updateUpperBody(slot,state,greeting,time,dt,index,replying) {
  const a=slot.position;
  const pose=slot.upperBody??={lean:0,since:time};
  const activity=greeting?'greet':a.path.length?'walk':a.activity;
  if(pose.activity!==activity||pose.state!==state){
    pose.activity=activity;
    pose.state=state;
    pose.since=time;
  }
  const age=time-pose.since;
  const phase=time+index*.73;
  const breathing=.007*Math.sin(phase*1.25);
  let angle=breathing;
  if(activity==='walk'||activity==='work'||activity==='pcgame'||activity==='deskWait')angle=0;
  else if(activity==='board')angle-=.013*(a.cardReach||0);
  else if(replying)angle+=.024*Math.sin(phase*3.3);
  else if(greeting||state==='waiting')angle+=.032*Math.sin(age*5)*Math.exp(-age*1.8);
  else if(state==='done')angle+=.048*Math.sin(age*5.6)*Math.exp(-age*1.9);
  else if(activity==='watch'||activity==='rest')angle+=.012*Math.sin(phase*.6);
  angle+=personalReaction(slot,state,activity,age,phase);
  pose.lean=lerp(pose.lean,angle,1-Math.exp(-dt*10));
}
