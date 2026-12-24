const WIDTH=960, HEIGHT=576;
let STATIONS=[[652,243],[811,243],[652,371],[811,371]];

function rect(g,x,y,w,h,r,color,stroke) {
  g.beginPath();g.roundRect(x,y,w,h,r);
  if(color){g.fillStyle=color;g.fill();}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke();}
}
function line(g,x,y,x2,y2,color,w=1) {
  g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.strokeStyle=color;g.lineWidth=w;g.stroke();
}
function ellipse(g,x,y,rx,ry,color) {
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill();
}
function drawRoomLabel(g,text,x,y) {
  g.font='600 13px "Microsoft YaHei UI",sans-serif';
  const width=g.measureText(text).width+19;
  rect(g,x,y,width,23,5,'#554035e8','#94765c');
  g.textBaseline='middle';g.fillStyle='#fff1d7';g.fillText(text,x+9,y+12);
}
