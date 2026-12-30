// Optional, click-to-play recordings. Nothing is imported, opened or played
// on a state change. Keep only the bytes, never the original file name.
const lifeClips=(()=>{
  const labels={pat:'摸摸头',waiting:'等你确认',error:'遇到问题',goal:'完成小事'};
  const t=key=>I18n.t(key);
  async function recording(file){
    if(!file?.size||file.size>2*1024*1024||!/^audio\//.test(file.type))return null;
    const blob=file.slice(0,file.size,file.type),url=URL.createObjectURL(blob),audio=new Audio();
    try{
      const seconds=await new Promise(resolve=>{
        const timer=setTimeout(()=>resolve(0),4000);
        const done=n=>{clearTimeout(timer);resolve(n)};
        audio.onloadedmetadata=()=>done(audio.duration);
        audio.onerror=()=>done(0);audio.preload='metadata';audio.src=url;
      });
      return seconds>0&&seconds<=10?blob:null;
    }finally{audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url)}
  }
  function controls(el,persona,event,editable){
    const list=el.querySelector('select'),status=el.querySelector('[role=status]');
    const play=el.querySelector('[data-clip=play]');
    let pending=0,speaking=false;
    for(const [key,label] of Object.entries(labels))list.add(new Option(t(label),key));
    list.value=event;
    const key=()=>list.value+'/'+persona();
    const note=label=>status.textContent=t(label);
    const done=()=>{speaking=false;play.textContent=t('播放录音')};
    function cancel(){pending++;arrivalVoice.stopClip();done();note('')}
    list.onchange=cancel;
    el.closest('dialog')?.addEventListener('close',cancel,{once:!editable});
    play.onclick=async e=>{
      if(!e.isTrusted||!residentLife.permitted())return;
      if(speaking){cancel();return}
      const token=++pending;
      try{
        const clip=await arrivalVoice.store(key());
        if(!el.isConnected||token!==pending)return;
        if(!(clip instanceof Blob)){note('还没有这段录音，可在声音设置中添加。');return}
        if(!arrivalVoice.listen(persona(),clip,done,()=>note('这段声音暂时无法播放'))){
          note('请先解除静音');return;
        }
        speaking=true;note('');play.textContent=t('停止播放');
      }catch{note('暂时无法读取本机录音')}
    };
    if(!editable)return;
    document.querySelector('#greeting-persona').addEventListener('change',cancel);
    const file=el.querySelector('input');
    el.querySelector('[data-clip=add]').onclick=()=>file.click();
    file.onchange=async()=>{
      if(!file.files.length||!residentLife.permitted())return;
      cancel();
      const target=key(),token=pending,src=file.files[0];file.value='';
      try{
        const blob=await recording(src);
        if(token!==pending)return;
        if(!blob){note('请选择 10 秒以内、2 MB 以下的本地音频');return}
        await arrivalVoice.store(target,blob);
        note(residentLife.transient?'录音仅在本页可用':'已保存到本机');
      }catch{note('浏览器未能保存这段录音')}
    };
    el.querySelector('[data-clip=remove]').onclick=async()=>{
      if(!residentLife.permitted())return;
      cancel();
      try{await arrivalVoice.store(key(),null);note('已删除这段录音')}
      catch{note('暂时无法读取本机录音')}
    };
  }
  function make(host,editable){
    const el=document.createElement('details');el.className='lifeClip';
    el.innerHTML='<summary>互动录音 · 仅点按播放</summary>'+
      (editable?'<p>沿用上方住客选择。每个情境可导入一段本机录音，最长 10 秒、最大 2 MB。</p>':'')+
      '<div class="lbRow"><select aria-label="录音情境"></select><button type="button" data-clip="play">播放录音</button></div>'+
      (editable?'<div class="lbRow"><input type="file" accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/webm" hidden>'+
      '<button type="button" data-clip="add">导入录音</button><button type="button" data-clip="remove">删除录音</button></div>':'')+
      '<p role="status"></p>';
    host.append(el);return el;
  }
  function mount(host){
    controls(make(host,true),()=>document.querySelector('#greeting-persona').value,'pat',true);
  }
  function context(host,id,p){
    const state=residentLife.slot(id)?.state;
    const event=['waiting','error'].includes(state)?state:p.goal.enabled&&p.goal.done?'goal':'pat';
    controls(make(host,false),()=>id,event,false);
  }
  return {mount,context};
})();
