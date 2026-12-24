// Screen-space feedback only. The actor is always drawn by the regular
// pose and furniture layers, including during rapid clicks.
function paintAngerMarks(now,occupied){
  for(const slot of slots){
    const fx=slot.reaction;
    if(!slot.id||slot.position.quota||fx?.kind!=='angry')continue;
    const h=standardCharacterHeight(slot,slot.position.y);
    const x=Math.min(WIDTH-23,(slot.drawnX??slot.position.x)+h*.35);
    const y=Math.max(25,(slot.drawnTop??slot.position.y-h)+h*.045);
    puffMark(x,y,Math.max(0,now-fx.start)/1000);
    occupied.push({kind:'mark',x:x-22,y:y-22,width:44,height:44});
  }
}
function puffMark(x,y,age){
  g.save();g.translate(Math.min(WIDTH-22,x),Math.max(25,y));g.rotate(.17+.09*Math.sin(age*16));
  const k=.84+.1*Math.sin(12*age)+.29*Math.sin(Math.min(1,age/.28)*Math.PI);
  g.scale(k,k);g.lineCap='round';
  for(let i=0;i<4;i++){
    g.rotate(Math.PI/2);
    g.beginPath();g.moveTo(4,-16);g.quadraticCurveTo(3,-4,16,-4);
    g.lineWidth=8;g.strokeStyle='#fff4d6';g.stroke();g.lineWidth=4.7;g.strokeStyle='#ea392b';g.stroke();
  }
  g.restore();
}
