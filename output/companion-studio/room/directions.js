// Original front art is kept for arriving, stopped and approaching poses.
// ZysinESP supplies four hand-drawn profiles. Oblique and rear poses use color and shape
// from the matching original image so every selectable character can turn.
const hairTones={
  gpt:['#9c90ac','#d4c8dc','#f7f0ff'], claude:['#8f3f27','#cc693c','#ef9a62'],
  deepseek:['#253b75','#425da0','#6d8bc4'], gemini:['#423573','#70539e','#ba88c8'],
  glm:['#222137','#3d4059','#73778d'], qwen:['#363e78','#6376b0','#9cabdf'],
  kimi:['#8b8cad','#c9c9e7','#f7f7ff'], grok:['#916139','#c79462','#ffe0a2'],
  doubao:['#3c4f8b','#6269b8','#a6a9ef'], minimax:['#ab4a43','#da7964','#ffb28e']
};

function turnedImage(source,id,rear) {
  const canvas=document.createElement('canvas');
  canvas.width=source.width;canvas.height=source.height;
  const g=canvas.getContext('2d');
  const [shade,color,shine]=hairTones[id];
  const [,accent,joints]=CAST[id], [x,neck]=joints.neck;
  const [,head]=joints.head;
  const crown=head-.21, bottom=Math.min(.78,neck+.20);
  g.drawImage(source,0,0);
  g.save();g.scale(canvas.width,canvas.height);
  if(rear) {
    g.beginPath();g.moveTo(x-.14,neck-.01);
    g.quadraticCurveTo(x-.19,neck+.06,x-.20,joints.hip[1]+.06);
    g.quadraticCurveTo(x,joints.hip[1]+.15,x+.19,joints.hip[1]+.05);
    g.quadraticCurveTo(x+.16,neck+.06,x+.14,neck);
    g.closePath();
    g.fillStyle=shade;g.fill();g.strokeStyle=accent;g.lineWidth=.009;g.stroke();
    const fill=g.createLinearGradient(x,crown,x,bottom);
    fill.addColorStop(0,shine);fill.addColorStop(.5,color);fill.addColorStop(1,shade);
    g.beginPath();g.moveTo(x-.232,head-.02);
    g.bezierCurveTo(x-.244,crown,x+.24,crown-.03,x+.237,head-.02);
    g.bezierCurveTo(x+.246,neck+.08,x+.20,bottom-.01,x+.125,bottom+.01);
    g.quadraticCurveTo(x+.02,bottom-.02,x-.02,bottom+.01);
    g.quadraticCurveTo(x-.19,bottom+.06,x-.216,neck+.10);
    g.quadraticCurveTo(x-.24,neck,x-.232,head-.02);
    g.fillStyle=fill;g.fill();
    g.lineWidth=.007;g.strokeStyle=shade;g.stroke();
    for(let i=0;i<5;i++){
      const dx=(i-2)*.065;
      g.beginPath();g.moveTo(x+dx*.54,crown+.045+Math.abs(dx)*.21);
      g.quadraticCurveTo(x+dx*1.2,head-.012,x+dx*.9,neck+.035);
      g.quadraticCurveTo(x+dx*.72,neck+.112,x+dx*1.12,bottom-.023);
      g.strokeStyle=i%2 ? shine+'a8' : shade+'99';g.stroke();
    }
  } else {
    // Hide the far profile eye behind the nearer side of the hair.
    const fill=g.createLinearGradient(x,head-.09,x+.22,neck+.09);
    fill.addColorStop(0,shine);fill.addColorStop(.55,color);fill.addColorStop(1,shade);
    g.beginPath();g.moveTo(x+.025,head-.079);
    g.quadraticCurveTo(x+.13,head-.15,x+.225,head-.019);
    g.bezierCurveTo(x+.235,head+.051,x+.214,neck+.14,x+.12,neck+.17);
    g.quadraticCurveTo(x+.185,neck+.08,x+.101,neck+.037);
    g.quadraticCurveTo(x-.006,head+.113,x+.025,head-.079);
    g.fillStyle=fill;g.fill();g.strokeStyle=shade;g.lineWidth=.007;g.stroke();
    g.beginPath();g.moveTo(x+.08,head-.082);
    g.quadraticCurveTo(x+.199,head-.033,x+.137,neck+.095);
    g.strokeStyle=shine+'ae';g.stroke();
  }
  g.restore();
  g.globalCompositeOperation='destination-in';
  g.drawImage(source,0,0);
  return canvas;
}
