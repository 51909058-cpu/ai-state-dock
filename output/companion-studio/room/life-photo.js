// The room keeps its own pose, depth and light pipeline. Only the clean
// shutter repaint may enter a signed print or the local photo book.
const lifePhoto=(()=>{
 const motifs={
   gpt:['#f8cb69','M1 10L8 8 11 1 14 8 21 10 14 13 11 21 8 13Z','星星也入镜了'],
   claude:['#e48659','M5 2H17V20L11 16 5 20Z M8 6H14M8 9H12','这一页夹在这里'],
   deepseek:['#85d6e8','M2 6L7 10Q14 3 21 11Q14 19 7 12L2 16Z M16 10H16.5','鱼鳍没出框吧'],
   dsh:['#8be5ba','M2 4H20V18H2Z M5 7L8 10 5 13M11 14H16','镜头自检通过'],
   gemini:['#e4a1df','M2 8V2L8 6H14L20 2V8Q23 19 11 19Q-1 19 2 8Z M7 11V12M15 11V12M10 14L11 15 12 14','画个猫爪当签名'],
   glm:['#f8d98f','M5 2H19V20H5Z M3 6H7M3 11H7M3 16H7M10 8H16M10 12H14','合照，收入手账'],
   qwen:['#8ad8b9','M2 9H17Q17 19 10 19Q2 19 2 9Z M17 10Q24 11 16 15M7 6Q10 5 7 2M12 6Q15 5 12 2','这一盏留给今天'],
   kimi:['#cfbcff','M8 16V4L19 2V14Q13 20 13 15Q13 12 19 12M8 14Q2 14 2 17Q2 21 8 16M8 8L19 6','把这一拍留住'],
   grok:['#f5989d','M4 15L2 5 7 10 11 2 15 10 20 5 18 15Z M4 19H18','王冠没歪，准了'],
   doubao:['#fc9e82','M11 20Q-3 10 3 5Q7 1 11 6Q15 1 19 5Q25 10 11 20Z','笑得软乎乎'],
   minimax:['#ecb385','M2 10H20V19H2Z M2 10L1 6 19 2 20 6Z M6 5L10 8M12 4L16 7M6 14H16','这一条，过！']
 };
 const paths=new Map();
 function mark(ctx,id,x,y,k){
   const [fill,shape]=motifs[id];
   if(!paths.has(id))paths.set(id,new Path2D(shape));
   ctx.save();ctx.translate(x,y);ctx.scale(k,k);ctx.translate(-11,-11);
   ctx.lineJoin=ctx.lineCap='round';
   ctx.lineWidth=4;ctx.strokeStyle='#fffbed';ctx.stroke(paths.get(id));
   ctx.fillStyle=fill;ctx.fill(paths.get(id));
   ctx.lineWidth=1.5;ctx.strokeStyle='#5e4948';ctx.stroke(paths.get(id));ctx.restore();
 }
 const poses=new WeakMap(),hold=820;
 function available(s,state){
   const a=s.position;
   return s.state==='idle'&&state==='idle'&&tapState(s)==='idle'&&!a.quota&&!a.riseFromQuota&&!a.sit&&!seatFor(a)&&
     !s.directive&&!s.reaction&&!a.social&&!living.reserved(s)&&livingPlus.current?.s!==s&&
     !['water','tea','pet','signature'].includes(a.activity);
 }
 function begin(people){
   const since=performance.now();
   let ready=false;
   for(const s of people)if(available(s,s.visualState??s.state)){
     poses.set(s,{since,id:deskPersona(s)});
     ready=true;
   }
   return ready;
 }
 function posing(s,state){
   const pose=poses.get(s);
   if(!pose)return false;
   if(performance.now()-pose.since<hold&&pose.id===deskPersona(s)&&available(s,state))return true;
   poses.delete(s);return false;
 }
 function floor(s,state,height){
   if(!posing(s,state))return false;
   const {since,id}=poses.get(s),u=(performance.now()-since)/hold;
   // Use exactly the front master and its planted foot pivot. Never slide
   // residents across another actor, their furniture or their hit target.
   const side=s.position.x>WIDTH/2?-1:1,smile=Math.sin(Math.PI*u);
   g.save();g.rotate(side*(.016+.029*smile)*(1-seatEase((u-.74)/.26)));
   drawFrontArt(s,standingFront(s),height);
   mark(g,id,-side*height*.38,-height*(.86+.045*smile),height/119);
   g.restore();return true;
 }
 function caption(id,day){
   if(!id)return '留住这一刻';
   if(!residentLife.permitted())return motifs[id][2];
   const {goal,memories,mood}=residentLife.snapshot(id);
   if(goal?.enabled&&goal.done)return '今天的小事，打勾';
   const note=memories.find(m=>m.day===day&&['pat','praise','gift','duet'].includes(m.type));
   if(note)return {pat:'发梢还蓬蓬的',praise:'夸奖也定格啦',gift:'小礼物，收好啦',duet:'把笑声也拍下来'}[note.type];
   if(mood==='sleepy')return '哈欠也拍进去了';
   if(mood==='rainy')return '心里飘着小雨';
   return motifs[id][2];
 }
 let lastStamp=0;
 function print(card,selected,time){
   const id=card.ids.includes(selected)?selected:card.ids[0];
   residentLife.photo(card.ids);
   const line=I18n.t(caption(id,card.date));
   const c=styleMakeCanvas(800,540),d=c.getContext('2d');
   d.fillStyle='#fff9e9';d.fillRect(0,0,c.width,c.height);
   d.drawImage(card.image,0,0,800,480);
   d.fillStyle='#e5d5b9';d.fillRect(0,480,800,1);
   d.textBaseline='middle';d.fillStyle='#316965';d.font='600 16px "Segoe UI","Microsoft YaHei",sans-serif';
   d.fillText('ai桌宠2.5D',22,511);
   if(id){
     mark(d,id,193,510,1.1);
     d.fillStyle='#725a49';d.fillText(id==='dsh'?'DSH':CAST[id][0],214,511);
   }
   d.textAlign='right';d.fillStyle='#736353';
   d.font='15px Consolas,monospace';d.fillText(card.date.replaceAll('-','.'),516,511);
   d.fillStyle='#caa881';d.fillRect(531,500,1,21);
   d.fillStyle='#274e4c';
   d.font=I18n.lang==='en'?'italic 24px "Segoe Print",Georgia,serif':'bold 22px KaiTi,STKaiti,"Kaiti SC",serif';
   d.fillText(line,777,512,232);
   const stamp=lastStamp=Math.max(time,lastStamp+1);
   return {url:c.toDataURL('image/png'),stamp,temporary:residentLife.transient};
 }

 // Open only at an explicit save or book visit. No raw album fields, names,
 // text, cards or settings enter storage. Each entry is an integer key + PNG.
 const limit=30,cache=new Map(),pinned=new Set();
 let connection;
 function open(temporary){
   if(temporary||residentLife.transient)return null;
   return connection??=new Promise((resolve,reject)=>{
     const request=indexedDB.open('qiguang.photo-book',1);
     request.onupgradeneeded=()=>request.result.createObjectStore('prints');
     request.onerror=request.onblocked=()=>reject();
     request.onsuccess=()=>{
       const db=request.result;
       db.onversionchange=()=>{db.close();connection=null};
       resolve(db);
     };
   }).catch(()=>null);
 }
 function archive(db,action,key,blob){
   if(!db){
     if(action==='keys')return [...cache.keys()];
     if(action==='read')return cache.get(key);
     if(action==='remove')return cache.delete(key);
     if(cache.size>=limit&&!cache.has(key))return 'full';
     cache.set(key,blob);return 'temporary';
   }
   return new Promise((resolve,reject)=>{
     const update=action==='save'||action==='remove';
     const tx=db.transaction('prints',update?'readwrite':'readonly'),store=tx.objectStore('prints');
     let result;
     tx.oncomplete=()=>resolve(result);
     tx.onabort=tx.onerror=()=>reject();
     if(action==='save'){
       // Count and insert in a single transaction, even across two tabs.
       const count=store.count();
       count.onsuccess=()=>{
         if(count.result>=limit){result='full';return}
         store.add(blob,key);result='saved';
       };
     }else{
       const req=action==='keys'?store.getAllKeys():action==='read'?store.get(key):store.delete(key);
       req.onsuccess=()=>result=req.result;
     }
   });
 }
 let root,icon,takePhoto;
 function mount(host,svg,snap){
   root=host;icon=svg;takePhoto=snap;
   const key=root.querySelector('.tPhotos .album');
   key.title=I18n.t('本次相册与收藏册');
 }
 function take(){return residentLife.enabled&&!!takePhoto?.()}
 function album(panel,print){
   const save=panel.querySelector('[data-photo-save]'),note=panel.querySelector('[data-photo-note]');
   const saved=()=>{save.disabled=true;save.textContent=I18n.t('已收藏')};
   if(pinned.has(print.stamp))saved();
   panel.querySelector('[data-photo-book]').onclick=()=>book(key=>{
     if(key!==print.stamp)return;
     save.disabled=false;save.textContent=I18n.t('收藏合照');note.textContent='';
   },print.temporary);
   panel.querySelector('[data-photo-png]').onclick=()=>{
     const a=document.createElement('a');a.download='ai-state-dock-'+print.stamp+'.png';a.href=print.url;a.click();
   };
   save.onclick=async()=>{
     save.disabled=true;
     try{
       const binary=atob(print.url.split(',')[1]),data=new Uint8Array(binary.length);
       for(let i=0;i<binary.length;i++)data[i]=binary.charCodeAt(i);
       const db=await open(print.temporary);
       const result=await archive(db,'save',print.stamp,new Blob([data],{type:'image/png'}));
       if(result==='full'){note.textContent=I18n.t('收藏册已满，请先移除一张。');return}
       pinned.add(print.stamp);saved();
       note.textContent=I18n.t(result==='temporary'?'本次收藏仅在此页保留。':'合照已收藏在这台设备上。');
     }catch{note.textContent=I18n.t('无法收藏，请直接保存合照。')}
     finally{save.disabled=pinned.has(print.stamp)}
   };
 }
 async function book(onRemove,temporary){
   const panel=document.createElement('dialog');
   panel.id='photo-book';panel.setAttribute('aria-label',I18n.t('收藏册'));
   panel.innerHTML=`<div class="photoHead"><strong>收藏册</strong><small></small>
     <button type="button" data-book="close" aria-label="收起收藏册">${icon('close')}</button></div>
     <p role="status"></p><div class="bookPreview" hidden><img alt="收藏的合照">
     <footer><button type="button" data-book="back" aria-label="上一张">${icon('prev')}</button>
       <button type="button" data-book="next" aria-label="下一张">${icon('next')}</button>
       <a>保存合照</a><button type="button" data-book="remove">移除</button></footer></div>`;
   root.append(panel);
   const find=q=>panel.querySelector(q),note=find('p'),view=find('.bookPreview');
   const button=key=>find('[data-book="'+key+'"]');
   let keys=[],index=0,src,pending=0,confirm=false,db;
   function release(){if(src)URL.revokeObjectURL(src);src=null}
   function error(){note.textContent=I18n.t('暂时无法打开收藏册。')}
   function ask(value){
     confirm=value;button('remove').textContent=I18n.t(value?'确认移除':'移除');
   }
   async function show(i){
     const request=++pending;
     ask(false);
     if(!keys.length){
       release();view.hidden=true;find('small').textContent='0 / '+limit;
       note.textContent=I18n.t('还没有收藏。拍照后，在相册中点「收藏合照」。');return;
     }
     index=(i+keys.length)%keys.length;
     const key=keys[index];
     button('back').disabled=button('next').disabled=keys.length<2;
     button('remove').disabled=true;
     try{
       const photo=await archive(db,'read',key);
       if(!panel.open||request!==pending)return;
       if(!(photo instanceof Blob)||photo.type!=='image/png')throw Error();
       release();src=URL.createObjectURL(photo);
       find('small').textContent=(index+1)+' / '+keys.length;
       find('img').src=src;
       find('a').href=src;find('a').download='ai-state-dock-'+key+'.png';
       button('remove').disabled=false;view.hidden=false;
     }catch{error()}
   }
   panel.onclose=()=>{release();panel.remove()};
   button('close').onclick=()=>panel.close();
   button('next').onclick=()=>show(index+1);
   button('back').onclick=()=>show(index-1);
   panel.onkeydown=e=>{
     if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
       e.preventDefault();e.stopPropagation();show(index+(e.key==='ArrowLeft'?-1:1));
     }
   };
   button('remove').onclick=async()=>{
     if(!confirm){ask(true);return}
     const key=keys[index];
     button('remove').disabled=true;
     try{
       await archive(db,'remove',key);
       pinned.delete(key);
       onRemove?.(key);
       keys=keys.filter(k=>k!==key);show(Math.min(index,keys.length-1));
     }catch{button('remove').disabled=false;error()}
   };
   panel.showModal();
   try{
     db=await open(temporary);
     note.textContent=I18n.t(db?'仅本机保存，最多 30 张。':'本次收藏仅在此页保留。');
     keys=(await archive(db,'keys')).filter(Number.isSafeInteger).sort((a,b)=>b-a);
     await show(0);
   }catch{error()}
 }
 return {mount,take,begin,posing,floor,print,album,book};
})();
