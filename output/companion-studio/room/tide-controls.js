// P4 simulator shares the physical screen's frame checks. Volume and sleep stay local.
let tFrame=null, tVolume=4, tSnooze=false, tK4=null, tHeld=false, tVolBefore=4, tPick=[],tPickStamp='',tLocalStamp='';
const tGuides=__TIDE_GUIDES__;
function syncBoard(){
 const panel=qs('.panelPane');
 panel.classList.toggle('remoteFrame',!tFrame);
 for(const b of panel.querySelectorAll('[data-wire]'))if(b.disabled!==!tFrame)b.disabled=!tFrame;
}
function tPanelInput(kind){
 if(page!=='panel'||!tFrame)return;
 if(tSnooze){tSnooze=false;qs('.panelPane').classList.remove('tSleep');tideTapSound(765);return}
 if(kind==='mute'&&tFrame?.round)kind='cancel';
 if(kind==='mute'){if(tVolume){tVolBefore=tVolume;tVolume=0}else tVolume=tVolBefore||4}
 else if(kind==='up'||kind==='down')tVolume=Math.max(0,Math.min(7,tVolume+(kind==='up'?1:-1)));
 else panelInput.receive({action:kind},tFrame);
 if(['mute','up','down'].includes(kind))ambientAudio.setVolume(tVolume);
 if(tVolume&&!['knock','pat'].includes(kind))tideTapSound(370+tVolume*47);
 refresh(performance.now(),true);
}
function tBoard(){
 const panel=qs('.panelPane');
 const key=(name,action,c='')=>'<button type="button" class="'+c+'" data-wire="'+action+'">'+name+'</button>';
 panel.insertAdjacentHTML('beforeend',`<section class="tWire" aria-label="模拟单片机按键">
 <div class="tBoardTitle"><i></i>P4<span>模拟</span></div>
 <b class="tWireName"></b>
 <div class="wireVolume">${icon('sound',15)}${'<i></i>'.repeat(7)}</div>
 <div class="crossPad">
 ${key('+','up')}${key(icon('prev'),'prev')}${key('敲门','knock')}${key(icon('next'),'next')}${key('−','down')}
 </div>
 <div class="wireKeys">${['pat','praise','rps','mute'].map((a,i)=>key('<b>K'+(i+1)+'</b><span></span>',a,'wireKey')).join('')}</div>
 </section>`);
 const bar=qs('.underDevice'),hint=qs('#display-mode-hint');
 if(hint&&!hint.hidden){
   const help=document.createElement('details');
   help.className='castHelp';
   help.innerHTML='<summary>如何投屏</summary>';
   bar.append(help);help.append(hint);
   help.addEventListener('toggle',()=>{if(help.open)help.scrollIntoView({block:'nearest'})});
 }
 const k4=qs('[data-wire=mute]');
 k4.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||tSnooze||tFrame?.round)return;
 k4.setPointerCapture(e.pointerId);clearTimeout(tK4);tHeld=false;tK4=setTimeout(()=>{
 if(page!=='panel'||!tFrame||tFrame.round)return;
 tSnooze=true;tHeld=true;panel.classList.add('tSleep');tideTapSound(220);
 },2000)
 });
 for(const k of ['pointerup','pointercancel','lostpointercapture'])k4.addEventListener(k,()=>clearTimeout(tK4));
 panel.addEventListener('click',e=>{
 const area=e.target.closest('[data-wire]');
 if(area){if(area===k4&&tHeld){tHeld=false;return}
 tHeld=false;tPanelInput(area.dataset.wire)}
 });
 const view=qs('#panelCopy');
 view.addEventListener('click',e=>{
 if(!tFrame)return;
 if(tSnooze){tPanelInput('wake');return}
 const rect=view.getBoundingClientRect();
 panelInput.receive({x:Math.floor((e.clientX-rect.left)*800/rect.width),y:Math.floor((e.clientY-rect.top)*480/rect.height)},tFrame);
 });
}
function canChoose(){return !realtimeTrial&&!lifePreview}
function tLobbyUpdate(){
 const simple=!liveMode&&canChoose()&&qs('#guestPicker').hidden&&
   !root.hasAttribute('data-scene');
 root.classList.toggle('manualRoster',simple);
 qs('.tChooser').hidden=!simple;
 if(!simple)return;
 const persons=roster();
 const key=JSON.stringify(persons.map(rosterKey));
 if(key!==tLocalStamp){tLocalStamp=key;tPick=[...new Set(persons.map(item=>item.id))];tPickStamp=''}
 const pickKey=tPick.join('/')+'|';
 if(tPickStamp!==pickKey){
 tPickStamp=pickKey;txt(qs('.tipRoom'),'');
 const choose=qs('.tEnter');choose.disabled=!tPick.length;
 qs('.tPins').innerHTML=Array.from({length:4},(_,i)=>'<i class="'+(tPick[i]?'ticket':'')+'">'+(tPick[i]?pic({id:tPick[i]}):'+')+'</i>').join('');
 txt(qs('.tPickNo'),String(tPick.length)+' / 4');
 for(const c of qs('.tList').children){
 const idx=tPick.indexOf(c.dataset.cabin);c.setAttribute('aria-pressed',idx>=0);
 c.querySelector('.tBadge').textContent=idx===-1?'+':String(idx+1);
 }
 }
 for(const c of qs('.tList').children){
 const current=persons.find(item=>item.id===c.dataset.cabin);
 const b=c.querySelector('.tMini');b.hidden=!current;
 if(current)txt(b,brief(current,tapState(current))[0]);
 }
}
function tLobby(){
 const home=qs('.statusPane');
 const isDemo=document.documentElement.hasAttribute('data-public');
 // The distributable web demo has no local endpoint.
 if(isDemo)home.classList.add('demoOnly');

 home.insertAdjacentHTML('beforeend','<section class="tChooser"><div class="tTray"><strong>入住名单</strong><div class="tPins"></div><small class="tPickNo"></small><div class="tipRoom" role="status"></div><button class="tEnter">进入房间'+icon('next',17)+'</button></div><div class="tList">'+Object.keys(rosterAll).map(id=>'<button class="tCabin" type="button" data-cabin="'+id+'" aria-pressed="false"><span class="tMini"></span><i class="tBadge"></i><img class="tThumb" alt="" src="'+tGuides[id]+'"><div class="tSticker"><span>'+pic({id})+'</span><b>'+rosterAll[id]+'</b></div></button>').join('')+'</div></section>');
 qs('.tList').addEventListener('click',e=>{
 const b=e.target.closest('[data-cabin]');if(!b)return;
 const id=b.dataset.cabin;
 if(tPick.includes(id))tPick=tPick.filter(x=>x!==id);
 else if(tPick.length===4){const pins=qs('.tPins');pins.animate([{transform:'translateX(0)'},{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'translateX(0)'}],{duration:220});tideTapSound(210);txt(qs('.tipRoom'),'已选满');clearTimeout(tideToastId);tideToastId=setTimeout(()=>txt(qs('.tipRoom'),''),1600);return}
 else tPick.push(id);
 tLobbyUpdate();tideTapSound(440+tPick.length*72);
 });
 qs('.tPins').addEventListener('click',e=>{
 const pin=e.target.closest('i.ticket');if(!pin)return;
 const idx=[...pin.parentNode.children].indexOf(pin);tPick.splice(idx,1);tLobbyUpdate();tideTapSound(412);
 });
 qs('.tEnter').addEventListener('click',()=>{
 if(!tPick.length||liveMode||!canChoose())return;applyRoster(tPick);showPage('room');tideUpdateNow();tideTapSound(810);
 });
}
function tExtrasUpdate(s,round){
 if(page==='status')tLobbyUpdate();
 if(page==='panel'){
 const keyNames=round?['石头','剪刀','布','取消']:['摸头','夸夸','猜拳',tVolume?'静音':'开声'];
 txt(qs('.tWireName'),!tFrame?'仅查看':tSnooze?'休眠中':s?nameOf(s):'未入住');
 qs('.wireVolume').querySelectorAll('i').forEach((p,i)=>p.classList.toggle('on',i<tVolume));
 qs('.wireKeys').querySelectorAll('span').forEach((p,i)=>txt(p,keyNames[i]));
 }
}
