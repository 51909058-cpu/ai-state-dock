// Local /usage projection. Never retain the payload or copy it to room
// preferences, display snapshots, logs, labels or resident dialogue.
const deskContext=(()=>{
  // Bottom centre and width on each 1619 × 971 desk painting, in desk order.
  const desks={
    courtyard:[[996,525,57]],attic:[[644,570,65]],gemini:[[383,535,56]],bay:[[157,475,58]],
    grok:[[1111,490,60]],kimi:[[533,590,55]],doubao:[[1388,564,56]],qwen:[[560,429,55]],
    glm:[[1050,441,56]],minimax:[[619,455,45]],
    duo:[[1236,480,43],[1582,480,40]],
    quad:[[1270,628,41],[1318,628,41],[1111,464,48],[1552,464,50]]
  };
  const records=new Map();
  const active=()=>liveMode&&connected&&!offlineStudio&&!directFeed&&!previewOnly&&
    !replayServer&&!baySeatMode&&phaseEnabled();
  const valid=s=>s.id&&s.message?.source&&!['unknown','expired'].includes(s.state);
  const flight=1550;
  function forget(s){
    records.get(s)?.button?.remove();
    records.delete(s);
  }
  function clear(){for(const s of records.keys())forget(s);}
  function hint(s,record){
    record.button?.remove();
    record.button=null;
    const i=slots.indexOf(s),spot=desks[roomPlan().stationKey]?.[i];
    if(!record.level||!spot)return;
    const [x,y,w]=spot;
    const label=I18n.t(record.level===2?'上下文即将用满':'上下文接近上限');
    const b=document.createElement('button');
    b.type='button';b.className='desk-context';
    b.setAttribute('aria-label',I18n.t('工位提示')+' '+(i+1)+' · '+label);
    b.setAttribute('aria-expanded','false');
    b.dataset.hint=label;
    b.style.left=(x-w/2)*100/1619+'%';b.style.top=(y-44)*100/971+'%';
    b.style.width=w*100/1619+'%';b.style.height=46*100/971+'%';
    b.style.setProperty('--align',x<330?'0%':x>1260?'100%':'50%');
    b.onclick=()=>b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'));
    b.onblur=()=>b.setAttribute('aria-expanded','false');
    b.onkeydown=e=>{if(e.key==='Escape')b.blur()};
    canvas.parentElement.append(b);
    record.button=b;
  }
  function update(ledger,quotaRecovered=false,wall=Date.now(),now=performance.now()){
    if(!active()||!Array.isArray(ledger?.sources))return clear();
    const bindings=liveSources();
    for(const s of slots){
      const source=bindings.get(s);
      if(!valid(s)||!source||s.message.source!==source){forget(s);continue}
      // The ledger identifies a source, not an avatar, alias, account or
      // thread. An absent/ambiguous row is not evidence of recovery.
      const matches=ledger.sources.filter(row=>row?.source===source);
      const row=matches.length===1?matches[0]:null;
      const percent=row?.context?.percent,stamp=row?.observed_at;
      const limit=row?.context?.limit_tokens;
      if(!Number.isFinite(percent)||percent<0||percent>100||
         limit!==undefined&&(!Number.isSafeInteger(limit)||limit<=0)||
         !Number.isSafeInteger(stamp)||stamp<=0||stamp>wall+300000||wall-stamp>48*3600000){
        forget(s);continue;
      }
      const old=records.get(s);
      if(old&&stamp<old.stamp)continue;
      const limits=Array.isArray(row.limits)?row.limits:[];
      let empty=false,resetAt=Infinity,reported=false;
      for(const item of limits){
        if(!Number.isFinite(item?.used_percent)||item.used_percent<0)continue;
        const end=Number.isSafeInteger(item.resets_at)?item.resets_at*1000:Infinity;
        if(end<=wall)continue;
        reported=true;
        empty||=item.used_percent>=100;
        resetAt=Math.min(resetAt,end);
      }
      const restored=quotaRecovered&&isCodexSource(source)||
        old&&(old.resetAt<=wall||old.empty&&reported&&!empty);
      // A quota report and the context file can update at different times.
      // Do not re-show stale paper on the next poll of the same record.
      const suppressed=restored||old?.suppressed&&stamp===old.stamp;
      const level=suppressed?0:percent>=95?2:percent>=80?1:0;
      const tidy=old&&(restored||old.level&&!level);
      const record={source,stamp,level,empty,resetAt,suppressed,button:old?.button,
        until:tidy?now+flight:level?0:old?.until||0};
      records.set(s,record);
      if(old?.level!==level)hint(s,record);
    }
  }
  function layers(list,now){
    if(!records.size)return;
    if(!active())return clear();
    const plan=roomPlan();
    for(const [s,r] of records){
      const i=slots.indexOf(s),spot=desks[plan.stationKey]?.[i];
      if(!spot||!valid(s)||s.message.source!==r.source){forget(s);continue}
      if(!r.level&&now>=r.until)continue;
      // Under the sitter, above the desk surface. Decorative only: never
      // change paths, portrait pixels, the camera transform or quota locks.
      list.push([POINTS['desk'+i][1]-.08,()=>{
        const [x,y,w]=spot;
        g.save();g.translate(sx(x),sy(y));g.scale(sx(w)/48,sy(w)/48);
        if(r.level)paper(r.level);else crane(1-(r.until-now)/flight);
        g.restore();
      }]);
    }
  }
  function polygonFill(ink,...points){
    g.fillStyle=ink;g.beginPath();
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    g.closePath();g.fill();
  }
  function paper(level){
    const high=level===2,count=high?8:4;
    const dark=high?'#9d4c2c':'#865332';
    ellipse(g,1,0,27,5,'#321c1d61');
    g.lineJoin='round';
    for(let i=0;i<count;i++){
      const y=-2-i*3,x=(i%3-1)*1.25;
      g.save();g.translate(x,y);
      rect(g,-22,-6,44,7,1.5,i%2?'#f5dba8':'#ffe9bf',dark);
      line(g,-20,-1,17,-1,'#cf9e69',.8);
      g.restore();
    }
    g.translate(0,-3*count);
    if(high){g.shadowColor='#ffba64';g.shadowBlur=7;}
    polygonFill(high?'#ffe4a3':'#fff4d5',[-23,0],[22,0],[18,-14],[-18,-14]);
    g.strokeStyle=high?'#ffac4e':dark;g.lineWidth=1.5;g.stroke();
    g.shadowBlur=0;
    for(let i=0;i<3;i++)line(g,-13,-10+i*3,5+i%2*6,-10+i*3,'#95634699',1.4);
    polygonFill(high?'#bc5636':'#367973',[9,-4],[16,-4],[16,8],[12,5],[9,8]);
    line(g,10,-3,15,-3,'#fff4c9',1.2);
  }
  function crane(u){
    if(u<0||u>=1)return;
    g.globalAlpha*=1-seatEase((u-.52)/.48);
    const flap=Math.sin(u*Math.PI*5);
    ellipse(g,0,0,18*(1-u),3*(1-u),'#43272655');
    g.translate(-9*Math.sin(Math.PI*u),-9-55*seatEase(u));
    g.rotate(-.12+.12*flap);
    polygonFill('#cc9b65',[-15,-3],[-22,-11],[3,-1],[7,7]);
    polygonFill('#ffecbb',[-6,2],[6,-13-8*flap],[12,0]);
    polygonFill('#fff8dc',[2,6],[14,-13],[22,-9],[15,-9],[10,3]);
    polygonFill('#f6c377',[-13,0],[11,-2],[4,8]);
    polygonFill('#fffbea',[4,8],[-5,-4],[-18,-15+9*flap],[-10,2]);
  }
  return {update,layers,forget,clear};
})();
