// The P4 sends events for the exact frame it displayed. Windows owns selection,
// dialogue, route planning and reservations. Never replay an event in another cast.
const panelInput=(()=>{
  const people=()=>slots.filter(s=>s.id);
  const focus=()=>people().find(s=>rosterKey(s)===selectedResident)||people()[0];
  function snapshot(areas){
    const cast=people().map(s=>[s,rosterKey(s)]);
    const x=([s,key])=>{
      const a=areas.find(item=>item.key===key);
      return a?a.x+a.width/2:(s.drawnX??s.position.x)*800/WIDTH;
    };
    return {areas,plan:roomPlan(),cast,order:[...cast].sort((a,b)=>x(a)-x(b)).map(([s])=>s)};
  }
  let feedback=null;
  const praise={
    gpt:'嘿嘿，这句话我要折进小纸鹤里！',claude:'那我把这句夹在最喜欢的书里。',
    deepseek:'听到夸奖，今天能多吃一碗！',dsh:'收到好评，自检结果一切正常。',
    gemini:'快看，连耳朵都高兴得翘起来了！',glm:'记下了，归到今天的好消息里。',
    qwen:'这笔夸奖，算你存进我的小金库了。',kimi:'你刚才那句话，我能写成一首歌。',
    grok:'哼，算你有眼光。再说一遍？',doubao:'嘿嘿，这句我想再听一遍！',
    minimax:'这段别剪掉，留到片尾当彩蛋！'
  };
  function mark(ctx,areas){
    const s=focus();
    if(!s)return;
    const body=areas.find(a=>a.key===rosterKey(s));
    if(!body)return;
    const {x,y,width:w,height:h}=body;
    const t=performance.now(),pulse=(Math.sin(t*.004)+1)/2;
    ctx.save();
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();
    for(const dx of [-1,1])for(const dy of [-1,1]){
      const left=x+w/2+dx*(w/2+2),top=y+h/2+dy*(h/2+2);
      ctx.moveTo(left-12*dx,top);ctx.lineTo(left,top);ctx.lineTo(left,top-12*dy);
    }
    ctx.lineWidth=5;ctx.strokeStyle='#382511aa';ctx.stroke();
    ctx.lineWidth=2.7;ctx.strokeStyle='#ffdf86';ctx.shadowColor='#ffba33';ctx.shadowBlur=3+4*pulse;ctx.stroke();
    const fx=feedback;
    if(fx&&fx.s===s&&fx.state===tapState(s)&&!s.position.quota&&t-fx.start<1450){
      const u=Math.max(0,(t-fx.start)/1450);
      ctx.globalAlpha=Math.min(1,5*(1-u));
      const cx=x+w/2,cy=y+h*.31;
      ctx.translate(cx+(cx>690?-1:1)*w*.48,cy-25*u);
      ctx.font='bold 24px "Segoe UI Symbol","Microsoft YaHei UI",sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      if(fx.kind==='feed'){
        ctx.rotate(-.5+u);ctx.fillStyle='#ffcc80';ctx.strokeStyle='#834431';ctx.lineWidth=2;
        ctx.beginPath();ctx.arc(0,0,12,.5,Math.PI*2-.5);ctx.lineTo(5,0);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.fillStyle='#783d25';
        for(const [a,b] of [[-6,1],[1,6],[0,-6],[12+u*5,12*u],[10+u*10,18*u]]) {
          ctx.beginPath();ctx.arc(a,b,1.9,0,Math.PI*2);ctx.fill();
        }
      }else{
        const glyph=fx.kind==='praise'?'♥':fx.kind==='knock'?'♪':'✦';
        ctx.strokeStyle='#492e2c';ctx.lineWidth=3;ctx.strokeText(glyph,0,0);
        ctx.fillStyle=fx.kind==='praise'?'#ff98ab':'#fff3be';ctx.fillText(glyph,0,0);
      }
    }
    ctx.restore();
  }
  function direct(s,target){
    const now=performance.now();
    if(!freeToDirect(s)||s.reaction||s.position.quota)return;
    const game=gameCue(s);
    if(game){tell(s,tapLine(s,game),now);return}
    const wasPicking=picking===s;
    if(!wasPicking)waitForPick(s,now,false);
    if(!issueOrder(s,target.node,target.action,now)&&!wasPicking)endDirection(s);
  }
  function touch(x,y,areas){
    const hit=residentAt(x,y,areas),s=focus();
    if(hit){chooseResident(hit,true);return}
    // The highlighted focus permits a one-tap furniture order, including the
    // first resident highlighted after boot before any explicit selection.
    // Keep the old second/third-tap rules for games and blank cancellation.
    if(s&&!picking&&freeToDirect(s)){
      const target=furnitureAt(roomTargets(s),x*WIDTH/800,y*HEIGHT/480);
      if(target){selectedResident=rosterKey(s);direct(s,target);return}
    }
    const key=selectedResident;
    touchRoom(x,y,areas);
    if(!selectedResident&&key)selectedResident=key;
  }
  function action(kind,cast){
    const s=focus();
    if(!s)return;
    if(kind==='prev'||kind==='next'){
      const i=(cast.indexOf(s)+(kind==='next'?1:-1)+cast.length)%cast.length;
      chooseResident(rosterKey(cast[i]),false);tapSession=null;feedback=null;return;
    }
    if(!['pat','praise','feed','knock'].includes(kind))return;
    selectedResident=rosterKey(s);
    const state=tapState(s);
    if(s.position.quota||picking||s.reaction||['waiting','error','expired','unknown','quota'].includes(state))return;
    const now=performance.now();
    if(!['idle','rest'].includes(state)){
      if(WORK.has(state)){
        if(kind==='knock')tell(s,'听见啦，等我敲完这几行。',now);
        // Acknowledge the gesture without changing the work pose or route.
        feedback={s,state,kind,start:now};
      }
      return;
    }
    if(kind==='feed'&&s.id==='deepseek'&&deskPersona(s)!=='dsh'){
      const pot=roomTargets(s).find(p=>p.action==='water');
      if(pot){direct(s,pot);return}
    }
    if(kind==='pat'&&livingEnabled){
      livingPlus.pat(s,now);
      feedback={s,state,kind,start:now};
      return;
    }
    const line=kind==='praise'?praise[deskPersona(s)]:
      kind==='feed'?'收到小点心啦，给你留一半！':
      kind==='knock'?'在呢，听见你敲门啦！':'轻轻摸一下就好啦。';
    tell(s,line,now);
    feedback={s,state,kind,start:now};
  }
  function receive(event,frame){
    const cast=people();
    if(!frame||frame.plan!==roomPlan()||cast.length!==frame.cast.length||
       frame.cast.some(([s,key],i)=>cast[i]!==s||rosterKey(s)!==key))return false;
    if(event.action)action(event.action,frame.order);
    else touch(event.x,event.y,frame.areas);
    refreshPresence();
    return true;
  }
  return {mark,snapshot,receive};
})();
