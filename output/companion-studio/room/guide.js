;(()=>{
  const byId=id=>document.getElementById(id);
  const guide=byId('resident-guide'),box=byId('guide-lightbox');
  const photos=[...guide.querySelectorAll('.guide-photo img')];
  let current=0;
  const show=i=>{
    current=(i+photos.length)%photos.length;
    const {src,alt}=photos[current];
    Object.assign(byId('guide-large'),{src,alt});
    byId('guide-caption').textContent=alt;
    byId('guide-number').textContent=(current+1)+' / '+photos.length;
    if(!box.open)box.showModal();
  };
  photos.forEach((photo,i)=>photo.closest('button').onclick=()=>show(i));
  byId('guide-prev').onclick=()=>show(current-1);
  byId('guide-next').onclick=()=>show(current+1);
  byId('guide-return').onclick=()=>box.close();
  box.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();show(current+(event.key==='ArrowLeft'?-1:1));
    }
  });
})();
