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
    return {areas,round:livingPlus.current?.round,plan:roomPlan(),cast,order:[...cast].sort((a,b)=>x(a)-x(b)).map(([s])=>s)};
  }
  let feedback=null;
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
      ctx.strokeStyle='#492e2c';ctx.lineWidth=3;ctx.strokeText('♪',0,0);
      ctx.fillStyle='#fff3be';ctx.fillText('♪',0,0);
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
    if(kind==='feed')kind='rps'; // pre-upgrade K3 wire code
    if(!['pat','praise','rps','knock'].includes(kind))return;
    selectedResident=rosterKey(s);
    if(kind!=='knock'){livingPlus.perform(s,kind);return}
    const state=tapState(s),now=performance.now();
    if(s.position.quota||picking||s.reaction)return;
    if(WORK.has(state))tell(s,'听见啦，等我敲完这几行。',now);
    else if(['idle','rest'].includes(state))tell(s,'在呢，听见你敲门啦！',now);
    else return;
    ambientAudio.effect('knock');
    feedback={s,state,kind,start:now};
  }
  function receive(event,frame){
    const cast=people();
    if(!frame||frame.plan!==roomPlan()||cast.length!==frame.cast.length||
       frame.cast.some(([s,key],i)=>cast[i]!==s||rosterKey(s)!==key))return false;
    // A delayed paper/cancel from a completed round must never start a
    // second game or become a pat. Reject input based on the displayed frame.
    const round=livingPlus.current?.round;
    if(frame.round!==round)return false;
    const move=['pat','praise','rps','cancel'].indexOf(event.action==='feed'?'rps':event.action);
    if(round&&move>=0)livingPlus.playKey(move);
    else if(event.action==='cancel')return false;
    else if(event.action)action(event.action,frame.order);
    else touch(event.x,event.y,frame.areas);
    refreshPresence();
    return true;
  }
  return {mark,snapshot,receive};
})();
