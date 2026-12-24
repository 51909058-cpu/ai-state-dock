// Store by resident and stable cue id. The renderer receives plain text only.
// Changing a line never changes the event, its timing, or the real AI status.
const speechKey='companion-studio.dialogue.v1';
const cueGroups=[
 ['点击回应',[
   ['hello','打招呼','我在呢'],['busy','工作中','忙碌中'],['waiting','等确认','我等你确认'],
   ['done','任务完成','做完啦'],['error','遇到问题','我需要帮忙'],
   ['expired','状态过期','状态过期'],['unknown','尚未连接','还没收到状态']]],
 ['主动提醒',[
   ['confirm','等待确认','等你确认'],['help','请求帮助','需要帮忙']]],
 ['一起消遣',[
   ['inviteAll','招呼大家','大家来打一局？'],['accept','接受邀请','好呀，走吧。'],
   ['pass','想歇一会儿','我想先歇会儿。'],['saveSeat','留座','走，给你留个位。'],
   ['nextTime','改天再约','好，那下次。'],['play','出牌','我先出一张。'],
   ['follow','接牌','接你这张。'],['join','忙完加入','刚忙完，算我一个。'],
   ['deal','发牌','来，给你发牌。'],['cheer','游戏过关','过关啦！']]],
 ['交换手信',[
   ['mailBack','回信','收到了，等我回信。'],['mailKeep','收好信件','这封我要好好收着。']]]
];
const cueDefaults=Object.fromEntries(cueGroups.flatMap(([,group])=>group.map(([code,,line])=>[code,line])));
const musicPhrases=['我起个头。','我跟，慢半拍。','别急，拍子放轻。','这里加个和声。','跟上啦。','再来一段？','这个节拍真好。'];
const starPhrases=['这颗，连那颗。','像鱼，还挺圆。','眼睛别忘了点！','点完它就活了。'];
const voyagePhrases=['起锚，顺着风走！','前面有云，往上绕。','看，第三座灯塔！','到港啦，大家辛苦了。'];
const speechCatalogs=new Map(),speechEdits=new Map(),voiceBooks=new Map();
function legacyCatalog(id){
 if(speechCatalogs.has(id))return speechCatalogs.get(id);
 const rows=[],group=(title,items)=>{
   for(const [code,label,line] of items)rows.push({title,code,label,line,key:id+'/'+code});
 };
 const series=(title,prefix,lines)=>group(title,lines.map((v,i)=>[prefix+i,title+' · '+(i+1),v]));
 group(...cueGroups[0]);
 for(const [id,lines] of Object.entries(tapLines))series(tapTitles[id],'tap-'+id+'-',lines);
 group('专属动作',[
   ['routine',routines[id][0],routines[id][1]],
   ['story','讲故事',residentStories[id]],['letter','写手信',noteReplies[id]],
   ...(id==='deepseek'?[['dshStory','DSH 讲故事',residentStories.dsh],['dshLetter','DSH 写手信',noteReplies.dsh]]:[])
 ]);
 for(const data of cueGroups.slice(1))group(...data);
 group('发起邀请',[['board','打牌邀请',invitationLines.board],['console','双打邀请',invitationLines.console]]);
 series('沙发闲聊','chat',sofaConversations.flat());
 series('回应故事','reply',storyReplies);
 series('讨论代码','code',codingLines);
 series('音乐合奏','music',musicPhrases);
 series('连星成画','star',starPhrases);
 series('结伴领航','voyage',voyagePhrases);
 const result={rows,byLine:new Map(rows.map(r=>[r.line,r.key]))};
 speechCatalogs.set(id,result);return result;
}
const cleanSpeech=s=>typeof s==='string'?s.replace(/[\s\u0000-\u001f]+/gu,' ').trim():'';
const extraLabels={focus:'专注工作',drift:'工作走神',tea:'捧杯喝茶',rest:'坐下小憩',walk:'随意散步',watch:'看电视',routine:'专属动作',story:'讲故事',letter:'写手信',chat:'沙发闲聊',reply:'回应故事',code:'讨论代码',music:'音乐合奏',star:'拼星图',voyage:'结伴领航'};
function sceneOf(code){
  return code.replace(/^tap-(.+)-[0-9]+$/,'$1').replace(/[0-9]+$/,'').replace('dshStory','dsh.story').replace('dshLetter','dsh.letter');
}
function dialogueCatalog(id){
 if(voiceBooks.has(id))return voiceBooks.get(id);
 const old=legacyCatalog(id),rows=[],byLine=new Map(),scenes=new Map();
 const add=(actor,group)=>{
   for(const [cue,lines] of Object.entries(group)){
     const code=actor==='dsh'?'dsh.'+cue:cue;
     const legacy=old.rows.filter(r=>sceneOf(r.code)===code);
     const title=actor==='dsh'?'DSH 装扮':extraLabels[cue]?(cue==='focus'||cue==='drift'?'工作片刻':'生活与合住'):tapTitles[cue]?'点击回应':'与同伴互动';
     const label=(actor==='dsh'?'DSH · ':'')+(extraLabels[cue]||tapTitles[cue]||legacy[0]?.label||cue);
     const list=lines.map((line,i)=>{
       const key=legacy[i]?.key??id+'/'+code+'~'+i;
       const row={title,code,label,line,key,i};
       rows.push(row);byLine.set(line,key);return row;
     });
     for(const row of legacy)byLine.set(row.line,row.key);
     scenes.set(code,list);
   }
 };
 add(id,ROOM_VOICES[id]);
 if(id==='deepseek')add('dsh',ROOM_VOICES.dsh);
 const book={rows,byLine,scenes,old};
 voiceBooks.set(id,book);return book;
}
function readSpeech(){
 let saved;
 try{saved=JSON.parse(localStorage.getItem(speechKey))}catch{}
 speechEdits.clear();
 for(const id of Object.keys(CAST)){
   const book=dialogueCatalog(id);
   for(const row of [...book.old.rows,...book.rows]){
    const value=cleanSpeech(saved?.[row.key]);
    if(value&&[...value].length<=32&&value!==row.line)speechEdits.set(row.key,value);
   }
 }
}
// Bind a variant to an event, not an animation frame. A new visit advances
// that character's own counter even if a different activity came in between.
function sayScene(slot,code,event){
 const book=dialogueCatalog(slot.id);
 if(outfitKey(slot.id)==='dsh'&&book.scenes.has('dsh.'+code))code='dsh.'+code;
 const list=book.scenes.get(code);
 if(!list)return '';
 const memory=slot.spoken??=new Map();
 let turn=memory.get(code);
 if(event!=null&&(!turn||turn.event!==event)){
   turn={event,i:turn?(turn.i+1)%list.length:0};
   memory.set(code,turn);
 }
 const row=list[event==null?0:turn.i];
 return speechEdits.get(row.key)??row.line;
}
function customLine(slot,line,event){
 if(!line||!Object.hasOwn(CAST,slot?.id))return line;
 const book=dialogueCatalog(slot.id),key=book.old.byLine.get(line);
 if(!key)return line;
 const code=sceneOf(key.slice(key.indexOf('/')+1));
 if(speechEdits.has(key)&&!book.scenes.get(code)?.some(r=>r.key===key))return speechEdits.get(key);
 return sayScene(slot,code,event)||speechEdits.get(key)||line;
}
function mountDialogue(){
 const el=id=>document.getElementById('dialogue-'+id);
 const modal=el('box'),who=el('actor'),when=el('cue'),input=el('text'),preview=el('preview');
 const save=el('save'),reset=el('reset'),status=el('status'),edits=new Map();
 const variant=el('variant');
 let selected;
 readSpeech();
 for(const [id,[title]] of Object.entries(CAST))who.add(new Option(title,id));
 const actual=r=>speechEdits.get(r.key)??r.line;
 const revised=r=>edits.get(r.key)??actual(r);
 function refresh(){
   const text=cleanSpeech(input.value),valid=Boolean(text)&&[...text].length<32;
   preview.textContent=text||'…';
   el('count').textContent=[...input.value].length+' / 31';
   input.setAttribute('aria-invalid',String(!valid));
   reset.disabled=text===selected.line;
   save.disabled=!valid||!edits.size||[...edits.values()].some(v=>!v);
   status.textContent=!valid?'请填写台词，或恢复默认':edits.size?'已改 '+edits.size+' 条，保存后生效':'仅保存在本机';
   const book=dialogueCatalog(who.value);
   for(const opt of when.options){
     const list=book.scenes.get(opt.value);
     opt.textContent=list[0].label+(list.some(r=>revised(r)!==r.line)?' · 已改':'');
   }
   for(const opt of variant.options){
     const r=book.scenes.get(when.value)[opt.index];
     opt.textContent='台词 '+(opt.index+1)+(revised(r)!==r.line?' · 已改':'');
   }
 }
 function select(){
   if(selected&&edits.get(selected.key)==='')edits.delete(selected.key);
   const list=dialogueCatalog(who.value).scenes.get(when.value);
   const i=variant.selectedIndex;
   variant.replaceChildren(...list.map((_,n)=>new Option('台词 '+(n+1),String(n+1))));
   variant.selectedIndex=i>=0&&i<list.length?i:0;
   selected=list[variant.selectedIndex];input.value=revised(selected);refresh();
 }
 function switchActor(code){
   when.replaceChildren();
   let last=null;
   for(const [{title,label,code}] of dialogueCatalog(who.value).scenes.values()){
     if(last?.label!==title){last=document.createElement('optgroup');last.label=title;when.append(last)}
     last.append(new Option(label,code));
   }
   when.value=code;
   if(when.selectedIndex<0)when.selectedIndex=0;
   const c=el('portrait'),d=c.getContext('2d'),im=residentPortrait(who.value);
   d.clearRect(0,0,c.width,c.height);
   if(im)d.drawImage(im,0,0,Math.min(im.height,im.width),im.height,0,0,c.width,c.height);
   modal.style.setProperty('--dialogue-color',residentAccent(who.value));
   select();
 }
 function edit(){
   const text=cleanSpeech(input.value);
   if(text===actual(selected))edits.delete(selected.key);else edits.set(selected.key,text);
   refresh();
 }
 el('open').onclick=()=>{
   edits.clear();who.value=slots.find(s=>s.id&&rosterKey(s)===selectedResident)?.id||lifeActor()?.id||'gpt';
   variant.replaceChildren();switchActor('hello');modal.showModal();input.focus();input.select();
 };
 who.onchange=()=>switchActor(when.value);when.onchange=()=>{variant.selectedIndex=0;select()};variant.onchange=select;
 input.oninput=edit;
 reset.onclick=()=>{input.value=selected.line;edit();input.focus()};
 el('close').onclick=()=>modal.close();
 el('form').onsubmit=e=>{
   e.preventDefault();
   if(save.disabled)return;
   for(const id of Object.keys(CAST))for(const row of dialogueCatalog(id).rows){
     if(edits.has(row.key)){
       const value=edits.get(row.key);
       if(value===row.line)speechEdits.delete(row.key);else speechEdits.set(row.key,value);
     }
   }
   let stored=true;
   try{localStorage.setItem(speechKey,JSON.stringify(Object.fromEntries(speechEdits)))}catch{stored=false}
   edits.clear();refresh();refreshPresence();
   status.textContent=stored?'已保存，下一句就会用上':'本次已生效，无法写入本机';
 };
 window.addEventListener('storage',event=>{
   if(event.key!==speechKey&&event.key!==null)return;
   readSpeech();if(modal.open)select();
 });
}

