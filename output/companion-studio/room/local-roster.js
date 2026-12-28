// WebView2 supplies only product IDs. Keep these observations separate
// from the authoritative event stream and never generate status messages.
const localClients=(()=>{
 const title={claude:'Claude',chatgpt:'ChatGPT',gemini:'Gemini',deepseek:'DeepSeek',kimi:'Kimi',qwen:'Qwen',grok:'Grok',glm:'GLM',minimax:'MiniMax',doubao:'豆包',codex:'Codex',dsh:'DSH',coopanion:'Coopanion',antigravity:'Antigravity',opencode:'OpenCode',hermes:'Hermes',
   cursor:'Cursor',windsurf:'Windsurf',trae:'TRAE',codebuddy:'CodeBuddy',kiro:'Kiro',lingma:'通义灵码',copilot:'Copilot',
   ollama:'Ollama','lm-studio':'LM Studio','cherry-studio':'Cherry Studio',chatbox:'Chatbox',jan:'Jan',gpt4all:'GPT4All',
   anythingllm:'AnythingLLM',perplexity:'Perplexity',poe:'Poe',mistral:'Mistral',comfyui:'ComfyUI',openclaw:'OpenClaw',
   zcode:'Z Code',yuanbao:'腾讯元宝',aider:'Aider',cline:'Cline',goose:'Goose',iflow:'iFlow',crush:'Crush',
   'open-webui':'Open WebUI',metaso:'秘塔AI',tabbyml:'TabbyML'};
 const display=key=>Object.hasOwn(title,key)?title[key]:key;
 const ids=new Set();
 let last=0,mounted=false;
 const aliases=new Map(Object.entries({
   'codex-cli':'codex','claude-code':'claude','gemini-cli':'gemini','qwen-code':'qwen',
   'deepseek harness':'dsh','deepseek-harness':'dsh',deepseekharness:'dsh',deepseek_harness:'dsh',
   'minimax-code':'minimax','kimi-cli':'kimi','lmstudio':'lm-studio','cherrystudio':'cherry-studio'
 }));
 // Source aliases are narrower than character aliases. Do not conflate
 // Codex with ChatGPT, DSH with DeepSeek, or Gemini with Antigravity.
 function product(name){
   const key=(name||'').toLowerCase();
   return aliases.get(key)||key;
 }
 function active(name){
   const id=product(name);
   return ids.has(id)?id:'';
 }
 const usable=m=>m&&!['expired','unknown'].includes(classify(m));
 function resolve(name){
   if(!name||usable(messages.get(name)))return name;
   const id=product(name);
   if(!mounted)return name;
   let fallback=name;
   for(const m of messages.values()){
     if(product(m.source)!==id)continue;
     if(usable(m))return m.source;
     if(!messages.has(name))fallback=m.source;
   }
   return fallback;
 }
 // Use the same key while the corresponding socket source starts or stops.
 function key(name){
   const id=active(name);
   return id&&resolve(id)===name?id:name;
 }
 function replace(next){
   if(next.size===ids.size&&[...next].every(id=>ids.has(id)))return;
   ids.clear();
   for(const name of next){ids.add(name);registerSource(name)}
   if(liveMode)syncLive();
 }
 function mount(){
   if(mounted||!directFeed||!window.chrome?.webview?.addEventListener)return;
   mounted=true;
   window.chrome.webview.addEventListener('message',e=>{
     const m=e.data;
     if(!liveMode||m?.type!=='running-clients'||!Array.isArray(m.sources)||m.sources.length>128||
        m.sources.some(id=>typeof id!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(id)))return;
     last=Date.now();
     replace(new Set(m.sources));
   });
   setInterval(()=>{if(last&&Date.now()-last>16500)reset()},2500);
 }
 function reset(){last=0;replace(new Set())}
 function only(s){
   return liveMode&&!realtimeTrial&&s?.nativeId&&!s.position.quota&&
     (s.state==='unknown'||s.state==='expired');
 }
 function label(s){
   return s.state==='expired'?'运行中 · 状态过期':s.message?'运行中 · 状态未知':'运行中 · 未接入';
 }
 return {mount,display,reset,active,resolve,key,ids,only,label,product,get ready(){return last>0}};
})();
function localRoster(host,staff,pic,redraw){
 localClients.mount();
 const supported=!document.documentElement.hasAttribute('data-public')&&(offlineStudio||!previewOnly);
 host.innerHTML='<div class="localBar"><span role="status"></span><button type="button" id="localConnect"></button></div>'+
   '<div id="guestPicker" hidden><div class="pickGrid"></div><div class="pickFoot"><span aria-live="polite"></span>'+
   '<button type="button" id="clearPicks">清空</button><button type="button" id="admit">确认入住</button></div></div>';
 const find=q=>host.querySelector(q),panel=find('#guestPicker'),grid=find('.pickGrid'),connectBtn=find('#localConnect');
 const save=find('#admit'),clear=find('#clearPicks'),notice=find('.localBar span'),count=find('.pickFoot span');
 let open=liveMode,dirty=false,picks=[],revision='',prior=liveMode;
 const online=()=>connected?[...messages.values()].filter(m=>m.source.trim()&&
    !['unknown','expired'].includes(classify(m))):[];
 const current=()=>{
   if(!liveMode)return slots.map(rosterKey).filter(Boolean);
   const bindings=liveSources();
   return slots.map(s=>localClients.key(bindings.get(s))).filter(Boolean);
 };
 const selected=()=>slots.filter(s=>s.id);
 const nameFor=id=>CAST[id]?.[0].split(' ')[0]||customResidents.get(id)||id;
 function options(){
   if(!liveMode)return [...new Set([...selected().map(rosterKey),...Object.keys(CAST)])].map(key=>
     ({key,id:residentArt(key),label:nameFor(key),hint:''}));
   const sources=new Map(online().map(m=>[localClients.key(m.source),m]));
   for(const id of localClients.ids)if(!sources.has(id))sources.set(id,null);
   return [...sources].map(([key,m])=>{
     const canonical=sourceCast(key),id=Object.hasOwn(CAST,canonical)?canonical:residentArt('@'+key);
     const state=m?classify(m):'';
     const label=localClients.display(key);
     const old=messages.get(localClients.resolve(key));
     const hint=m?modes[state][0]:localClients.label({state:old?.state,message:old});
     return {key,id,label,hint,state};
   });
 }
 function render(force=false){
   if(prior!==liveMode){prior=liveMode;dirty=false;open=liveMode;force=true}
   const list=options(),assigned=current(),available=new Set(list.map(item=>item.key));
   const busy=realtimeTrial||!!lifePreview;
   if(!dirty)picks=assigned.filter(k=>available.has(k));
   // Drop vanished sources even during an edit. Never silently replace a pick.
   picks=picks.filter(k=>available.has(k));
   const stamp=JSON.stringify([open,liveMode,connected,localClients.ready,busy,list,picks,assigned,replayServer,slots.map(s=>s.id&&outfitKey(s))]);
   if(!force&&revision===stamp)return;
   revision=stamp;
   staff.setAttribute('aria-controls',panel.id);staff.setAttribute('aria-expanded',String(open));
   staff.textContent=open?'收起设置':'入住设置';
   panel.hidden=!open;
   connectBtn.hidden=!supported;
   connectBtn.disabled=busy;
   connectBtn.textContent=liveMode?'断开连接':'连接本机 AI';
   const reporting=list.filter(x=>x.state).length;
   const native=liveMode&&localClients.ready;
   notice.textContent=busy?'请先退出动作测试，再更换住客':!supported?'同步试演 · 手动选择住客':
      !liveMode?'离线预览 · 连接后可选择本机 AI':
      native?'可选 '+list.length+' 个 · '+reporting+' 个有状态 · '+(list.length-reporting)+' 个仅检测到进程'+
          (!connected?' · 等待状态服务':replayServer?' · 回放中':''):
      !connected?directFeed&&window.chrome?.webview?'正在检测本机 AI…':'等待状态服务 · 无服务时请打开「栖光实时陪伴.exe」检测进程':
      (replayServer?'本机回放':'已连接本机')+' · '+(list.length?list.length+' 个活跃来源':'暂未收到有效状态');
   host.classList.toggle('linked',liveMode&&(connected||native));
   host.classList.toggle('nativeScan',native);
   if(!open)return;
   const focus=document.activeElement?.dataset.pick;
   grid.replaceChildren(...list.map(({key,id,label,hint,state})=>{
     const b=document.createElement('button'),i=picks.indexOf(key);
     b.type='button';b.dataset.pick=key;b.className='sourcePick';b.classList.toggle('observed',liveMode&&!state);
     b.setAttribute('aria-pressed',String(i>=0));b.title=label;
     b.disabled=busy||i<0&&picks.length>=4;
     const person=liveMode?{id,key:sourceCast(key)===id?id:'@'+key,autoOutfit:key.toLowerCase()==='dsh'?'dsh':''}:{id,key};
     const avatar=document.createElement('span');avatar.className='face';avatar.innerHTML=pic(person);
     const text=document.createElement('span'),name=document.createElement('strong'),detail=document.createElement('small');
     name.textContent=label;
     detail.textContent=state&&label!==nameFor(id)&&key!=='dsh'&&!native?nameFor(id)+' · '+hint:hint;
     b.title=label+(liveMode?' · '+hint+' · '+nameFor(id):'');
     if(state==='waiting'||state==='error')detail.className='attention';
     text.append(name,detail);
     const index=document.createElement('span');index.textContent=i<0?'':String(i+1);
     b.append(avatar,text,index);return b;
   }));
   if(focus)[...grid.children].find(b=>b.dataset.pick===focus)?.focus({preventScroll:true});
   count.textContent='已选 '+picks.length+' / 4'+(picks.length===4?' · 取消一位即可更换':' · 按选择顺序入住');
   clear.disabled=busy||!picks.length;
   save.disabled=busy||!picks.length;
 }
 function toggle(){open=!open;dirty=false;render(true)}
 connectBtn.onclick=()=>{
   if(connectBtn.disabled)return;
   setLive(!liveMode);
   render(true);redraw();
 };
 grid.onclick=e=>{
   const b=e.target.closest('button');
   if(!b||b.disabled)return;
   const key=b.dataset.pick;
   dirty=true;
   if(picks.includes(key))picks=picks.filter(v=>v!==key);
   else if(picks.length<4)picks.push(key);
   render(true);
 };
 clear.onclick=()=>{dirty=true;picks=[];render(true)};
 save.onclick=()=>{
   const wanted=picks.slice();
   render();
   if(save.disabled||!wanted.length||wanted.length>4||wanted.some(k=>!picks.includes(k)))return;
   let ids=wanted;
   if(liveMode){
     const used=new Set();
     ids=wanted.map(source=>{
       const id=sourceCast(source);
       if(Object.hasOwn(CAST,id)&&!used.has(id)){
         used.add(id);sourceBindings.set(id,source);return id;
       }
       // Two independent clients may use the same character (e.g. Codex
       // and ChatGPT). Only the first occupies the built-in roster key.
       registerSource(source,true);
       return [...customResidents.keys()].find(k=>k.toLowerCase()==='@'+source.toLowerCase());
     });
     try{localStorage.setItem(bindingKey,JSON.stringify(Object.fromEntries(sourceBindings)))}catch{}
   }
   applyRoster(ids);
   if(!ids.includes(selectedResident))chooseResident(ids[0],false);
   dirty=false;open=false;
   redraw();render(true);
 };
 return {update:render,toggle};
}
