// Small objects on the painted desks. Their hit targets never take priority
// over a resident, a genuine status bubble, or directing someone to a seat.
const lifeKeepsakes=(()=>{
  // Bottom centre, spacing and size, in the room's 960 x 576 coordinate space.
  const desks={
    courtyard:[[520,310,24]],attic:[[338,337,23]],gemini:[[174,316,23]],bay:[[137,280,21]],
    grok:[[606,291,23]],kimi:[[260,348,23]],doubao:[[762,332,23]],qwen:[[272,253,22]],
    glm:[[563,261,23]],minimax:[[314,268,21]],
    duo:[[685,284,19],[874,284,19]],
    quad:[[703,372,16],[818,372,16],[606,274,17],[860,274,17]]
  };
  const cache=new Map(),bursts=new Map();
  let hits=[];
  function reset(){hits=[];cache.clear();bursts.clear()}
  function draw(d,key){
    const oval=(x,y,w,h,fill,stroke)=>{
      d.beginPath();d.ellipse(x,y,w,h,0,0,Math.PI*2);d.fillStyle=fill;d.fill();
      if(stroke){d.strokeStyle=stroke;d.stroke()}
    };
    const path=(points,fill,stroke)=>{
      d.beginPath();for(let i=0;i<points.length;i+=2)d.lineTo(points[i],points[i+1]);
      if(fill){d.closePath();d.fillStyle=fill;d.fill()}
      if(stroke){d.strokeStyle=stroke;d.stroke()}
    };
    const ink='#704637',white='#fff8e4',tea='#468985';
    d.save();d.lineJoin=d.lineCap='round';d.lineWidth=1.35;
    oval(0,0,13,2.7,'#512d262d');
    if(key==='tea'||key==='rice'){
      const rice=key==='rice';
      if(!rice)oval(10,-8,4,4,white,ink);
      oval(0,-1,6,2,tea,ink);oval(0,-7,10,6.2,white,ink);
      path([-9,-6,-3,-4,4,-4,9,-6],null,tea);
      oval(0,-11,10,3,white,ink);
      if(rice){
        oval(0,-12,9,5,white);
        for(const [x,y] of [[-6,-13],[2,-15],[5,-12],[-1,-12]])path([x,y,x+1,y-1],null,'#dec9a2');
        path([-5,-15,-2,-17,1,-14,-1,-12],'#6f975f');
      }else{
        oval(0,-11,8,2,'#c5803a');
        for(const x of [-3,3])path([x,-15,x-1,-18,x+1,-21],null,'#a5b7b2');
      }
    }else if(key==='pastry'||key==='snack'){
      oval(0,-3,13,3,white,tea);
      if(key==='pastry'){
        for(const [x,y] of [[4,-7],[-4,-10]]){
          oval(x,y+2,8,5,'#c97832',ink);oval(x,y,8,5,'#f5bf66',ink);
          for(const i of [-3,0,3])oval(x+i,y+i%2,.9,.9,'#8f5424');
        }
      }else{
        rect(d,-9,-12,18,9,3,'#ecae65',ink);
        rect(d,-9,-9,18,3,1,'#fff3da');oval(0,-13,9,3,white,ink);
        oval(1,-16,3.6,3.6,'#ef7060',ink);oval(-.2,-17,.9,.9,white);
      }
    }else if(key==='flower'){
      path([0,-4,0,-18],null,'#28674f');oval(-4,-10,4,2,'#68a26b');oval(4,-12,4,2,'#478874');
      for(let i=0;i<5;i++)oval(4*Math.sin(i*1.257),-18-4*Math.cos(i*1.257),3,3,'#ff9080',ink);
      oval(0,-18,3,3,'#ffd868',ink);oval(0,-4,6,4,'#88c4b2',ink);
      rect(d,-4,-9,8,3,1,white,tea);
    }else if(key==='warmer'){
      rect(d,-4,-20,8,6,1,white,ink);rect(d,-9,-16,18,16,6,'#df7263',ink);
      for(const x of [-3,0,3])path([x,-12,x,-5],null,'#ffd0a4');
    }else if(key==='photo'){
      d.rotate(-.12);rect(d,-10,-20,20,20,2,white,ink);rect(d,-8,-18,16,12,1,'#8cc6c7');
      oval(4,-15,2,2,'#fff4ae');path([-8,-8,-2,-14,3,-9,8,-11,8,-6,-8,-6],tea);
    }else{
      rect(d,-8,-4,16,4,2,'#bf8051',ink);
      path([0,-24,3,-17,11,-16,5,-10,6,-3,0,-7,-6,-3,-5,-10,-11,-16,-3,-17],'#ffd167',ink);
      path([-5,-14,-2,-15,0,-19],null,white);
    }
    d.restore();
  }
  function pieces(id){
    const r=residentLife.revision,entry=cache.get(id);
    if(entry?.r===r)return entry.list;
    const latest=residentLife.snapshot(id).memories,list=[];
    for(const type of ['gift','goalDone','photo']){
      const m=latest.find(v=>v.type===type);
      if(m)list.push(m);
    }
    cache.set(id,{r,list});return list;
  }
  function layers(list){
    hits=[];
    if(!residentLife.permitted())return;
    const positions=desks[roomPlan().stationKey];
    if(!positions)return;
    slots.forEach((s,i)=>{
      const id=residentLife.resident(s);
      if(!id||!positions[i]||!POINTS['desk'+i]||s.position.quota)return;
      const objects=pieces(id);
      if(!objects.length)return;
      const [cx,y,step]=positions[i];
      list.push([POINTS['desk'+i][1]-.09,()=>{
        objects.forEach((m,j)=>{
          const x=cx+(j-(objects.length-1)/2)*step,k=step/29;
          hits.push({id,m,x,y,size:step});
          g.save();g.translate(x,y);g.scale(k,k);draw(g,m.type==='gift'?m.detail:m.type);g.restore();
        });
      }]);
    });
  }
  function touch(x,y){
    if(!residentLife.permitted()||picking)return false;
    const hit=hits.find(v=>Math.abs(x-v.x)<v.size/2&&Math.abs(y-v.y+v.size*.39)<v.size*.6);
    if(!hit)return false;
    lifeBook.open(hit.id,'memories',hit.m.id);return true;
  }
  function celebrate(id){bursts.set(id,performance.now())}
  function paint(now,occupied){
    if(!bursts.size)return;
    for(const [id,start] of bursts){
      const u=(now-start)/1400,s=residentLife.slot(id);
      if(!s||u>1||s.state!=='idle'||!residentLife.permitted()||focusMode.quiet){bursts.delete(id);continue}
      if(u<0||matchMedia('(prefers-reduced-motion: reduce)').matches)continue;
      g.save();g.globalAlpha=Math.sin(Math.PI*u);
      for(const sign of [-1,1])for(let i=0;i<3;i++){
        const x=(s.drawnX??s.position.x)+sign*(44+u*18+i*6),y=(s.drawnTop??s.position.y-130)+50-i*15-36*u;
        if(occupied.some(r=>x>r.x&&x<r.x+r.width&&y>r.y&&y<r.y+r.height))continue;
        g.save();g.translate(x,y);g.scale(.38,.38);draw(g,'goalDone');g.restore();
      }
      g.restore();
    }
  }
  return {layers,touch,paint,draw,celebrate,reset};
})();
