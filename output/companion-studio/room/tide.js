// Tide controller • the room canvas is the same one used for normal input.
let tideLast='',tideGame=0,tideClickAt=-Infinity, lastTideShot, tideToastId;
const tideShots=[];
const tideLogo=`<svg viewBox="0 0 66 58" width="60" height="54" aria-hidden="true"><circle cx="33" cy="18" r="12" fill="#ffab4a"/><g fill="#107b83"><path d="M3 38Q3 19 23 20C37 21 45 35 53 23C48 19 47 16 48 11Q54 11 57 17Q61 12 65 13C66 20 61 23 58 25Q47 49 19 48Q4 47 3 38Z"/><path d="M2 48q8-3 17 0q18 5 33-4q-15 15-35 8Q9 49 2 51Z"/><path d="M15 16c-7-4-7-8-4-9q4 0 4 9m3-2q0-10 5-8q3 3-5 8"/></g><circle cx="13" cy="33" r="2.5" fill="#fff"/><path d="M18 39q11 0 20-4M23 34l8 7l8-1" stroke="#fdf5de" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M21 32q0 9 12 10q-5-6-2-8Z" fill="#4ebfb4"/></svg>`;
const tideIcons={
 camera:'<path d="M3 9q0-2 2-2h2.7l1.7-3h5.2l1.7 3H19q2 0 2 2v9q0 2-2 2H5q-2 0-2-2Z"/><circle cx="12" cy="13" r="4.1"/><path d="M18.3 10h.01"/>',
 stack:'<rect x="6" y="3" width="15" height="15" rx="2.6"/><path d="m7 14 4-4 3.3 3.3 2.5-2.5 3.5 3.5M3 7v11q0 3 3 3h11"/><circle cx="16" cy="7" r="1.1"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 6q5 6 0 12"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5"/>',
 shot:'<path d="M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5"/>',
 tinyFish:'<path d="M2 8l5 4q6-8 15 0-8 8-15 0l-5 4 1-4Z"/><circle cx="17" cy="11.5" r=".6"/>'
};
Object.assign(svgs,tideIcons);
function tideTapSound(hz=580,shape='sine'){
 ambientAudio.effect('button',hz,shape);
}
function tideAudioState(muted,quiet){
 const b=qs('[data-tide=sound]');
 b.innerHTML=icon(muted||quiet?'mute':'sound');
 b.setAttribute('aria-pressed',String(muted));
 b.title=I18n.t(muted?'取消全部静音':'全部静音');
 b.setAttribute('aria-label',b.title);
}
const tideKey=(key,id,title,c='')=>'<button class="tk '+c+'" data-tide="'+key+'" type="button" aria-label="'+title+'" title="'+title+'">'+icon(id)+'</button>';
function tideNote(text,ms=1800){
 const b=qs('.tNotice');b.textContent=text;b.classList.add('up');clearTimeout(tideToastId);
 tideToastId=setTimeout(()=>b.classList.remove('up'),ms);
}
function tideCycle(step){
 if(!step||livingPlus.current?.round||!canChoose()&&n===1)return;
 if(n===1)run(step>0?'later':'earlier');
 else{
 const a=roster(),idx=a.indexOf(selection());
 if(a.length)run('person'+((idx+step+a.length)%a.length));
 }
 tideTapSound(450+step*95);tideUpdateNow();
}
function tideUpdateNow(){refresh(performance.now(),true)}
function tidePhoto(i){
 const item=tideShots[i]; if(!item)return;
 const d=qs('.photoUI');
 const go=(key,name)=>tideKey(key,name,key==='backShot'?'上一张':'下一张','paging');
 const print=item.print;
 const original='<a download="'+item.file+'" href="'+item.url+'">'+icon('shot',17)+(print?'原图（含状态）':'保存照片')+'</a>';
 d.innerHTML='<div class="photoHead"><strong>相册</strong><small>'+(i+1)+' / '+tideShots.length+'</small>'+
   (print?'<button type="button" data-photo-book>'+icon('journal',17)+'收藏册</button>':'')+tideKey('closeAlbum','close','收起相册')+'</div>'+
   '<div class="albumPic">'+go('backShot','prev')+'<img alt="房间快照" src="'+(print?.url||item.url)+'">'+go('nextShot','next')+'</div>'+
   '<footer><div class="photoInfo"><b>'+escape(item.title)+'</b><small>'+item.when+'</small></div>'+
   (print?'<button type="button" data-photo-png>'+icon('shot',17)+'保存合照</button><button type="button" data-photo-save>收藏合照</button>':original)+
   (item.card?'<button type="button" data-tide="instant">'+icon('stack',18)+'导出拍立得卡片</button>':'')+'</footer>'+
   (print?'<small role="status" data-photo-note></small><div class="photoOriginal"><small>原始照片可能包含昵称和状态文字。</small>'+original+'</div>':'<small>原始照片可能包含昵称和状态文字。</small>');
 if(print)lifePhoto.album(d,print);
 d.querySelectorAll('.paging').forEach(b=>b.hidden=tideShots.length===1);d.dataset.index=i;
 if(!d.open)d.showModal();
}
function tideInstant(card){
 if(!card||qs('#instant-card'))return;
 const panel=document.createElement('dialog');
 panel.id='instant-card';panel.setAttribute('aria-labelledby','instant-title');
 panel.innerHTML=`<div class="photoHead"><h2 id="instant-title">拍立得分享卡</h2>
   <button type="button" id="instant-close" aria-label="返回相册">${icon('prev',18)}返回相册</button></div>
  <div class="instantBody"><div class="instantPrint"></div>
   <div class="instantTools">
    <label><input type="checkbox" id="instant-summary"><span>包含今日数字摘要<small>仅显示次数与轮次</small></span></label>
    <label><input type="checkbox" id="instant-line"><span>附上今日一句<small>仅使用内置短句</small></span></label>
    <p>卡片不含自定义名称、状态文字或对话。</p>
    <a id="instant-download">${icon('shot',18)}保存卡片 PNG</a>
   </div>
  </div>`;
 root.append(panel);
 const download=qs('#instant-download');
 download.download='ai-state-dock-'+card.date+'.png';
 function update(){
   const preview=instantCard.render(card,{summary:qs('#instant-summary').checked,line:qs('#instant-line').checked});
   preview.id='instant-preview';preview.setAttribute('aria-label',I18n.t('卡片预览'));
   qs('.instantPrint').replaceChildren(preview);
   download.href=preview.toDataURL('image/png');
 }
 panel.onchange=update;
 panel.onclose=()=>panel.remove();
 qs('#instant-close').onclick=()=>panel.close();
 update();panel.showModal();
}
function tideSnap(){
 const t=performance.now();if(lastTideShot&&t-lastTideShot<420)return false;lastTideShot=t;
 const now=new Date(),url=canvas.toDataURL('image/png'),date=now.toLocaleDateString(), tm=now.toTimeString().slice(0,8);
 if(!url.startsWith('data:image'))return false;
 const delay=residentLife.enabled&&lifePhoto.begin(roster())?620:0;
 const card=dailyJournal.photo(captureJournalScene(),now,visibleSky());
 card.faces=roster().map(s=>portraitMaster(s).art);
 const signed=residentLife.enabled?lifePhoto.print(card,selection()&&deskPersona(selection()),now.getTime()):null;
 tideShots.push({url,card,print:signed,title:signed?locationTitle():[locationTitle(),...roster().map(nameOf)].join(' · '),when:date+'   '+tm,file:'ai-state-dock-'+now.getTime()+'.png'});
 if(tideShots.length>12)tideShots.shift();
 const print=qs('.tPrint');
 print.querySelector('img').src=signed?.url||url;print.querySelector('span').textContent=locationTitle()+'  ·  '+tm;
 print.hidden=false;print.getAnimations().forEach(a=>a.cancel());
 const anim=print.animate([{transform:'translateY(58px) rotate(8deg)',opacity:0},{transform:'translateY(-3px) rotate(3deg)',opacity:1,offset:.1},{transform:'rotate(4deg)',opacity:1,offset:.85},{transform:'translateY(20px) scale(.75)',opacity:0}],{delay,duration:3000,easing:'ease-out',fill:'backwards'});anim.onfinish=()=>print.hidden=true;
 qs('.glass').animate([{filter:'brightness(3.5) saturate(0)'},{filter:'none'}],{delay,duration:310});
 const count=qs('.albumCount');count.textContent=tideShots.length;count.hidden=false;ambientAudio.effect('shutter');
 return true;
}
function tideInteract(key,event){
 const d=qs('.photoUI'),at=Number(d.dataset.index);
 switch(key){
 case 'rotateBack':tideCycle(-1);return;
 case 'rotateNext':tideCycle(1);return;
 case 'snap':tideSnap();return;
 case 'album':if(tideShots.length)tidePhoto(tideShots.length-1);else if(residentLife.enabled)lifePhoto.book();else tideNote('按下橘色快门，留下第一张照片');break;
 case 'nextShot':case 'backShot':tidePhoto((at+(key==='backShot'?-1:1)+tideShots.length)%tideShots.length);break;
 case 'closeAlbum':d.close();break;
 case 'instant':tideInstant(tideShots[at]?.card);break;
 case 'sound':ambientAudio.toggleMute(event);return;
 case 'expand':return; // handled by the original cinema button
 case 'portrait': if(performance.now()-tideClickAt>200)run('guests');break;
 }
 tideTapSound();
}
function tideUpdate(s,status,message,round,force){
 if(!root.classList.contains('tide'))return;
 root.classList.toggle('midnight',weather===2||document.documentElement.dataset.theme==='dark');
 const stamp=[s&&outfitKey(s),s?.id,s&&nameOf(s),n,sceneId(),roster().map(rosterKey).join('|')].join('~');
 if(tideLast!==stamp){
 const old=tideLast;tideLast=stamp;
 const portrait=qs('.tPortrait');portrait.innerHTML=s?pic(s):tideLogo;
 txt(qs('.tName'),s?nameOf(s):'ai桌宠2.5D');
 txt(qs('.tTitle'),locationTitle());
 const unit=n===1?Object.keys(CAST):roster().map(rosterKey);
 const idx=unit.indexOf(n===1?s?.id:s&&rosterKey(s));
 qs('.tDial').style.setProperty('--angle',(-117+Math.max(0,idx)/Math.max(1,unit.length-1)*234)+'deg');
 qs('.tStations').innerHTML=unit.map((v,i)=>{
   const dot='<i '+(i===idx?'class="on"':'')+'></i>';
   if(n===1)return dot;
   return btn('person'+i,dot,escape(nameOf(roster()[i])),'station');
 }).join('');
 if(old)portrait.animate([{opacity:.15,transform:'translateY(8%) scale(.89)'},{opacity:1,transform:'none'}],{duration:270,easing:'cubic-bezier(.17,.86,.15,1.13)'});
 for(const [i,item] of [...qs('.tRooms').children].entries())item.setAttribute('aria-pressed',[1,2,4][i]===n);
 }
 const state=qs('.tState');txt(qs('.tState b'),status);state.classList.toggle('tUrgent',!!s&&serious(s,tapState(s)));
 const tip=I18n.t(message);
 if(state.title!==tip){state.title=tip;qs('.tFace').title=tip;}
 if(n>1)for(const [i,item] of roster().entries()){
   const station=qs('.tStations [data-do=person'+i+']');
   if(station){
     if(station.ariaPressed!==String(s===item))station.setAttribute('aria-pressed',String(s===item));
     station.classList.toggle('urgent',serious(item,tapState(item)));
   }
 }
 tExtrasUpdate(s,round);
 for(const b of root.querySelectorAll('.tSelect .tk'))b.disabled=!!round||(!canChoose()&&n===1);
 const game=round?'game':'day';
 if(tideGame!==game||force){tideGame=game;root.classList.toggle('tRPS',!!round);
 qs('.actbox').querySelectorAll('button').forEach((b,i)=>{b.title=I18n.t(b.getAttribute('aria-label'))+'  ['+(i+1)+']';});}
}
function placeCinema(){
 const room=page==='room';
 if(room){
   cinema.className='tk';cinema.dataset.tide='expand';
   qs('.tAux').append(cinema);
   cinema.innerHTML=icon('expand');
 }else{
   delete cinema.dataset.tide;cinema.className='tool';cinema.textContent='';
   qs('.toolsUI').insertBefore(cinema,qs('.toolsUI [data-do=settings]'));
 }
}
function installTide(){
 root.classList.add('tide');tLobby();tBoard();
 const glints=Array.from({length:34},(_,i)=>'<i style="--sz:'+(i%5*3+6)+'px;left:'+(i%2?95+(i*3.7%4):i*4.32%7)+'%;top:'+(54+i*17.23%30)+'%;--interval:'+(2.7+i*1.73%2.82)+'s;--delay:-'+i*.677+'s"></i>').join('');
 const seeds=Array.from({length:13},(_,i)=>'<b style="left:'+(1+7.9*i)+'%;--interval:'+(11+i*2%8)+'s;--delay:-'+(i*7.662%13)+'s"></b>').join('');
 root.insertAdjacentHTML('afterbegin','<div aria-hidden="true" class="tBreeze">'+glints+seeds+'</div>');
 const fin='<i></i>'.repeat(8);
 const top=qs('.top'),pane=qs('.roomPane'),glass=qs('.glass'),wrap=qs('.wrap');
 top.insertAdjacentHTML('afterbegin','<button class="tBrand" data-do="guests" aria-label="选择房间与住客">'+tideLogo+'<span><b>ai桌宠2.5D</b><small>ai-state-dock · v0.9</small></span></button>');
 const frame=qs('.frame'),box=document.createElement('div');box.className='tDisplay';pane.prepend(box);box.append(frame);
 box.insertAdjacentHTML('beforeend','<div class="tFoot"><button class="tWhere" data-do="guests">'+icon('pin',19)+'<b class="tTitle"></b>'+icon('down',15)+'</button><div class="tRooms">'+['单人','双人','四人'].map((name,i)=>btn('room'+i,icon(['solo','duo','quad'][i],17)+'<span>'+name+'</span>',name+'间','modeKey')).join('')+'</div><div class="tAudio">'+fin+'</div><div class="tAux">'+tideKey('sound','sound','全部静音')+'</div></div>');
 const tick=Array.from({length:61},(_,i)=>'<i class="'+(i%5===0?'lg':'')+'" style="--deg:'+(-120+i*4)+'deg"></i>').join('');
 pane.insertAdjacentHTML('beforeend','<section class="tPanel" aria-label="住客互动"><div class="tDial"><div class="ticks">'+tick+'</div><div class="tPointer"></div><button class="tFace" type="button" data-tide="portrait" aria-label="选择住客，左右滑动可切换"><span class="tOcean"><span class="tPortrait"></span></span></button><div class="tStations"></div></div><div class="tSelect">'+tideKey('rotateBack','prev','上一位住客')+'<div class="tID"><b class="tName"></b><span class="tState"><i></i><b></b></span></div>'+tideKey('rotateNext','next','下一位住客')+'</div><div class="tLine"></div><div class="tKeys"></div><div class="tPhotos"><button class="tk album" data-tide="album" aria-label="打开相册" title="查看本次的最近 12 张照片">'+icon('stack',22)+'<i class="albumCount" hidden></i></button><button class="tk capture" data-tide="snap" aria-label="拍一张照片" title="拍一张照片 [P]">'+icon('camera',24)+'<span>拍照</span></button></div></section>');
 placeCinema();
 qs('.tKeys').append(qs('.actbox'));
 pane.insertAdjacentHTML('beforeend','<button type="button" class="tPrint" data-tide="album" hidden><img alt="快照"><span></span></button><div class="tNotice" role="status"></div>');
 root.insertAdjacentHTML('beforeend','<dialog class="photoUI" aria-label="房间相册"></dialog>');
 if(residentLife.enabled)lifePhoto.mount(root,icon,tideSnap);
 wrap.insertAdjacentHTML('beforeend','<div class="tStuds" aria-hidden="true">'+('<i></i>'.repeat(4))+'</div>');
 const dial=qs('.tDial');let at=-1000,drag=null;
 dial.addEventListener('wheel',e=>{if(e.ctrlKey||!e.deltaY||page!=='room')return;e.preventDefault();if(performance.now()-at>280){at=performance.now();tideCycle(Math.sign(e.deltaY))}},{passive:false});
 const face=qs('.tFace');
 face.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;drag=[e.clientX,e.clientY];face.setPointerCapture(e.pointerId)});
 face.addEventListener('pointerup',e=>{if(!drag)return;const [x,y]=drag;drag=null;
 if(Math.abs(e.clientX-x)>26||Math.abs(e.clientY-y)>26){tideClickAt=performance.now();tideCycle(Math.abs(e.clientX-x)>Math.abs(e.clientY-y)?Math.sign(x-e.clientX):Math.sign(y-e.clientY))}});
 face.addEventListener('pointercancel',()=>drag=null);
 const album=qs('.photoUI');album.addEventListener('click',e=>{if(e.target===album)album.close()});
 root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.tide){tideInteract(b.dataset.tide,e);return}
 if(b.hasAttribute('data-do')){
 const index=['act0','act1','act2'].indexOf(b.dataset.do);
 if(index>=0){if(index||livingPlus.current?.round)tideTapSound([630,880,505][index]);qs('.tFace').animate([{transform:'scale(1)'},{transform:'scale(1.045)'},{transform:'scale(1)'}],{duration:320});}
 else tideTapSound(475);
 }
 });
 document.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
 if(album.open&&!qs('#instant-card')&&['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();tideInteract(e.key==='ArrowRight'?'nextShot':'backShot');return}
 if(document.querySelector('dialog[open]')||page!=='room'||hide)return;
 if(e.key.toLowerCase()==='p'){e.preventDefault();tideSnap()}
 if(e.key.toLowerCase()==='g')run('guests');
 });
}
