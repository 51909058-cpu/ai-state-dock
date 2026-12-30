// Four keepsakes per resident. Only the bit mask and completed counts leave
// this module. No puzzle, hidden card order or dialogue is persisted.
const lifeCollection=(()=>{
  const t=label=>I18n.t(label);
  const shelves={
    gpt:['星光纸鹤架','纸鹤',['初雪','晨霞','薄荷','晚星'],[
      '我把雪花藏进翅膀了，展开就看得见。',
      '折痕有点红……朝霞映的，真的。',
      '这一只飞得低，刚好停在你手心。',
      '这颗星星是纸折的，不用许愿也能带走。']],
    claude:['装帧阁校样','书签',['春笺','夏笺','秋笺','冬笺'],[
      '嗯，夹在花瓣这一页，等它干透。',
      '书脊晒暖了，读起来也有蝉声。',
      '红笔先搁在这里。落叶替我画了句号。',
      '这真是最后一遍了。茶还温着呢。']],
    deepseek:['电饭锅菜单','白饭',['青豆饭','菌菇饭','青豆加蛋','菌菇加蛋'],[
      '大肥鱼，青豆都排好队等着下锅啦！',
      '香菇吸饱汤汁了，我先浮上来尝一口。',
      '蛋黄盖在饭上，像海里的小太阳！',
      '两份都装好啦。大的那碗……一人一半？']],
    dsh:['三灯自检台','三灯',['回波','脉冲','校时','巡航'],[
      '回波清晰。可以小声说话了。',
      '脉冲稳定。黑鲸刚甩了一下尾巴。',
      '校时结束。留一分钟看水纹。',
      '巡航灯已亮。静默，继续守夜。']],
    gemini:['棱镜追光','棱镜',['猫耳','尾尖','爪印','小铃'],[
      '看，光长出了两只毛茸茸的耳朵！',
      '尾巴一勾，居然画出了彗星！',
      '猫踩在画纸上的印子，极其有灵气！',
      '这串光点我给猫画成铃铛啦！']],
    glm:['桃酥分类簿','桃酥',['芝麻','核桃','花生','杏仁'],[
      '唔，芝麻不是墨点……差点擦掉了。',
      '核桃的纹路已登记，像两片小树叶。',
      '花生碎捡好啦，手账里不会有油印了。',
      '最甜那块归你，我在目录里标了星。']],
    qwen:['茶舍题扇','团扇',['茉莉','龙井','桂花','乌龙'],[
      '这杯茉莉等风来，扇子先借你。',
      '一扇春山一盏茶，算熟客的小赠礼。',
      '桂香收进扇面里，今年秋色有余了。',
      '焙火的香气正好，这笔账记作暖意。']],
    kimi:['月光唱片铺','唱片',['窗边','夜航','银沙','薄云'],[
      '这一页，记下窗台上一小格月光。',
      '船行得慢，月亮也跟着慢半拍。',
      '翻到背面，还有潮水留下的细纹。',
      '最后一拍藏进了云里……留白也好。']],
    grok:['古堡壁炉','壁炉',['小火','暖焰','烘烤','篝火'],[
      '区区几根松枝……倒挺暖和的。',
      '哼，小蝙蝠都凑过来了。给你也让个座。',
      '栗子熟了，准你先挑最大的。',
      '本小姐宣布，今晚的火光归你指挥！']],
    doubao:['点心小铺','点心',['云朵糕','蜜桃糕','栗子糕','牛乳糕'],[
      '好软呀，咬一口会不会飘起来？',
      '蜜桃那块弹回来啦，像在跟你打招呼！',
      '这块栗子藏得满满的，一起掰开吧！',
      '牛奶香都跑出来啦，快趁热分享！']],
    minimax:['分镜剪辑台','场记板',['一朵花','夜归','老电影','雨过'],[
      '花开那一帧，留足三秒，过！',
      '灯亮得正好，这条可以收工！',
      '胶片这一转，刚好接上片尾。漂亮！',
      '雨滴给镜头擦了层光，这条进正片！']]
  };
  // Reuse the same tiny drawings for the matching deck and the shelf stamps.
  // All SVG fragments are literals, never interpolated from user input.
  const art={
    cat:'<path fill="#ffefd0" d="M10 32 8 10 23 19Q32 16 41 19L56 10 54 32Q63 55 32 56 1 55 10 32Z"/><path fill="#df9966" d="M27 18h10l-2 9h-6Z"/><path d="M18 36q3-6 7 0m14 0q3-6 7 0M26 43q3 5 6 0 3 5 6 0M13 40 3 38m10 6-10 3m48-7 10-2m-10 6 10 3M31 40h2l-1 3Z"/>',
    gpt:'<path fill="#fcf7e3" d="M4 17 14 15 30 32 38 12 43 31 60 24 39 47 24 44 16 23Z"/><path fill="currentColor" d="m19 28 13 6 17-1-17 21Z"/><path d="m14 15 7 5 9 12 3 2 6 13M5 17l11 6 3 5M32 34l6-22"/><path fill="#edac57" d="m50 6 2 5 4 2-4 2-2 5-2-5-4-2 4-2Z"/>',
    claude:'<path fill="#faf5d9" d="M8 14q11-5 24 2 11-7 24-2v39q-12-5-24 1-14-6-24-1Z"/><path d="M32 16v38M13 24l12 1m-12 5 12 1m12-1 12-1M13 37l12 1m12-2 12-1M13 43l12 1m12-1 12-1"/><path fill="currentColor" d="M38 12q7-4 12-3v21l-6-5-6 6Z"/>',
    deepseek:'<path fill="#fffdf0" d="M7 32q-4-8 4-10 1-6 10-6 4-8 11-4 7-4 12 4 9 0 9 7 7 1 4 9Z"/><path fill="currentColor" d="M7 31h50q-2 15-15 19v5H22v-5Q9 46 7 31Z"/><path d="M22 50h20M13 26l3-2m12 1 2 1m13-3 3 1m-22-6 2 1m11-2-1 2"/><path stroke="#fff8da" d="M12 35q5 1 8 4 4-4 9-4 5 0 8 4 4-4 12-4"/>',
    dsh:'<rect fill="#455769" x="7" y="10" width="50" height="36" rx="7"/><path fill="currentColor" d="M22 46h19l4 7H18Z"/><rect x="11" y="14" width="42" height="27" rx="4" fill="#e7f7e0"/><path d="m16 19 4 4-4 3m9 0h10"/><circle fill="#fac681" cx="20" cy="34" r="4"/><circle fill="#e9957d" cx="32" cy="34" r="4"/><circle fill="#61ba9f" cx="44" cy="34" r="4"/>',
    gemini:'<path fill="#fce1a7" d="m8 45 20-34 19 33Z"/><path fill="currentColor" d="m28 11 9 3 19 27-9 3Z"/><path stroke="#db7b7c" d="M2 32h22L57 11"/><path stroke="#deaa50" d="M24 32 59 18"/><path stroke="#579d91" d="m24 32 35-6"/><path stroke="#648fb5" d="m24 32 34 1"/><path fill="#fffcdb" d="M11 8 13 14 18 16 13 18 11 24 9 18 4 16 9 14Z"/>',
    glm:'<path fill="#efb35e" d="M10 21q-1-9 10-10 6-8 15-3 11-4 14 5 10 1 8 13 7 9-1 14 1 9-10 11-6 8-15 5-10 4-15-6-11 0-9-11-6-10 3-18Z"/><path stroke="#fff0b9" d="M13 28Q24 7 44 17M22 49q18 8 29-12"/><path d="M20 21l3 2 1 6m17-11-4 5 2 5M23 44l5-5m14 5-3-4"/><ellipse fill="currentColor" cx="32" cy="32" rx="8" ry="6"/>',
    qwen:'<path fill="#b18452" d="m30 37 5 1-4 19c-1 3-6 2-5-1Z"/><circle fill="#ffefc1" cx="35" cy="27" r="22"/><circle stroke="currentColor" cx="35" cy="27" r="18"/><path fill="currentColor" d="M19 34q6-12 8-17l7 12 5-7 11 12Z"/><path d="M23 37h13m4 0h5"/><circle fill="#e68959" cx="40" cy="16" r="3"/>',
    kimi:'<rect x="6" y="9" width="42" height="46" rx="4" fill="currentColor"/><path fill="#ffe9ab" d="M31 16Q14 30 34 43C12 50 5 15 31 16Z"/><circle cx="40" cy="36" r="20" fill="#41536c"/><path stroke="#abbfd8" d="M25 33a16 16 0 0 1 10-12m-6 12a12 12 0 0 1 7-8m18 15q-2 7-8 10"/><circle fill="#d9eec9" cx="40" cy="36" r="8"/><circle cx="40" cy="36" r="1.8" fill="#5d4751"/>',
    grok:'<path fill="#d5a174" d="M6 52V15h52v37H47V29Q32 11 17 29v23Z"/><path fill="#ffd68a" d="M4 10h56v7H4ZM4 52h56v5H4Z"/><path d="M7 28h10M7 39h10m30 0h11M47 28h11M12 17v11m39-11v11"/><path fill="#e77d53" d="M30 52Q16 48 24 36l4 5 5-16q18 20 2 27Z"/><path fill="#ffe392" d="M31 52q-4-5 2-12 5 10-2 12Z"/>',
    doubao:'<path fill="currentColor" d="M9 29h46l-7 25H16Z"/><path stroke="#fff3dc" d="m19 36 3 13m4-13 2 13m5-13v13m7-13-2 13m9-13-3 13"/><path fill="#ffefc0" d="M14 33Q5 34 9 26q-1-7 8-7-1-9 12-7 5-5 13 3 11 0 10 9 7 6 2 10-4 4-10-1-6 6-12 1-6 6-12 0Z"/><path d="m19 25 3-2m13 4 3-2m6-3 3 1"/><circle fill="#dc776f" cx="31" cy="13" r="6"/><path d="M30 10q2-6 7-6"/>',
    minimax:'<rect fill="#445264" x="9" y="23" width="47" height="32" rx="3"/><path fill="currentColor" d="M7 16 53 4l3 10L10 26Z"/><path stroke="#fff4d2" stroke-width="4" d="m18 21 3-8m11 5 2-8m11 5 2-8M15 26l4 6m10-6 4 6m10-6 4 6"/><path stroke="#fff4d2" d="M15 38h34m-33 6h31m-31 5h16"/>'
  };
  const colors=['#8bc7c3','#eda49c','#abc583','#adb0e5'];
  const element=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  };
  function drawing(id,tone=0){
    const box=element('span','lc-art');
    box.style.color=colors[tone];
    box.innerHTML='<svg aria-hidden="true" viewBox="0 0 64 64" stroke="#57443e" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" fill="none">'+art[id]+'</svg>';
    return box;
  }
  function button(label,key,go,style=''){
    const b=element('button',style,label);
    b.type='button';b.dataset.lc=key;b.onclick=go;
    return b;
  }
  function shuffle(items){
    const a=items.slice();
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  const tabs={shelf:'私藏',match:'翻牌',seek:'寻物',rps:'猜拳'};
  const count=(key,n=0)=>residentLife.collect(who,key,n);
  const current=()=>residentLife.slot(who);
  let root,stage,notice,who,tab,play,search;

  function mount(host,id){
    unmount();stopSearch();
    if(!residentLife.enabled||!Object.hasOwn(shelves,id))return;
    who=id;
    root=element('section','lc');
    root.setAttribute('data-i18n-skip','');
    host.replaceChildren(root);
    const nav=element('div','lc-tabs');
    for(const [key,label] of Object.entries(tabs))nav.append(button(t(label),key,()=>open(key)));
    stage=element('div','lc-stage');
    notice=element('div','lc-notice');
    notice.setAttribute('role','status');
    root.append(nav,stage,notice);
    open('shelf');
  }
  function unmount(){
    root?.remove();
    root=who=stage=notice=play=tab=null;
  }
  function open(next){
    tab=next;
    root.querySelectorAll('.lc-tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lc===tab));
    if(tab==='shelf')newPiece();
    else if(tab==='match')deal();
    else paint();
  }
  function paint(message=''){
    // Keep keyboard focus when a puzzle redraws its controls.
    const focus=document.activeElement;
    const restore=stage.contains(focus)&&focus.matches(':focus-visible');
    stage.replaceChildren();
    notice.textContent=message;
    if(tab==='shelf')shelf();
    else if(tab==='match')match();
    else if(tab==='seek')seek();
    else record();
    if(restore){
      const choices=[...stage.querySelectorAll('button:not(:disabled)')];
      (choices.find(b=>b.dataset.lc===focus.dataset.lc)||choices[0])?.focus({preventScroll:true});
    }
  }
  function row(cls=''){
    const box=element('div','lc-row '+cls);
    stage.append(box);
    return box;
  }
  function hint(text){
    stage.append(element('p','lc-hint',text));
  }
  function head(icon,title,label,tone=0){
    const top=row('lc-top'),copy=element('div');
    copy.append(element('b',null,title),element('span',null,label));
    top.append(drawing(icon,tone),copy);
  }
  function finish(type){
    count(type,1);
    residentLife.signal(who,type);
  }

  // The first unfinished design changes with the day. Unfinished games
  // carry no debt and completed stamps can be read or replayed at any time.
  function newPiece(i){
    if(i==null){
      const first=play?.view?(play.i+1)%4:Number(residentLife.day().slice(-2))%4;
      const mask=count('pieces');
      i=[0,1,2,3].map(offset=>(first+offset)%4).find(k=>!(mask&(1<<k)))??first;
    }
    play={i,step:0,order:shuffle([0,1,2]),selected:[],value:0};
    if(who==='dsh')play.value=[1,2,4,6][i];
    if(who==='deepseek')play.value=i;
    if(who==='minimax')play.order=shuffle([0,1,2,3]);
    paint();
  }
  function earn(i=play.i){
    const bit=1<<i;
    if(!(count('pieces')&bit))count('pieces',bit);
    finish('private');
    play={i,view:true};
    paint(t('已放进私藏'));
  }
  function shelf(){
    const {i}=play,[title,,labels,lines]=shelves[who],mask=count('pieces');
    head(who,t(title),t('一起完成')+' · '+count('private'),i);
    if(play.view){
      stage.querySelector('.lc-top').classList.add('lc-finished');
      hint('“'+lines[i]+'”');
      const actions=row();
      actions.append(button(t('再做一次'),'redo',()=>newPiece(i)),
        button(t('下一件'),'next',()=>newPiece(),'lc-solid'));
      if(who==='minimax')actions.append(button(t('拍一张'),'snap',()=>{
        residentLife.close();showRoom();
        lifePhoto.take();
      }));
    }else puzzles[who](i);
    const rack=row('lc-rack');
    labels.forEach((name,k)=>{
      const kept=!!(mask&(1<<k));
      const b=button(t(name),'piece'+k,()=>{
        if(kept){play={i:k,view:true};paint()}
        else newPiece(k);
      });
      b.setAttribute('aria-pressed',i===k);
      b.title=t(kept?'翻看藏品':'试做这一件');
      b.setAttribute('aria-label',b.title+' · '+t(name));
      if(kept){b.className='lc-kept';b.prepend(drawing(who,k))}
      else b.prepend(element('i'));
      rack.append(b);
    });
  }
  function choice(labels,onPick,marked=-1){
    const area=row();
    return labels.map((name,k)=>{
      const b=button(t(name),'pick'+k,()=>onPick(k));
      if(marked>=0)b.setAttribute('aria-pressed',k===marked);
      area.append(b);return b;
    });
  }
  const puzzles={
    gpt(i){
      const folds=['对角折','收拢两角','展开双翼'];
      const paper=['M32 4 59 31 32 58 5 31Z','M6 46 32 15 58 46Z','M10 22 32 6 54 22 32 58Z'];
      const n=play.step,fold=row('lc-fold');
      fold.append(drawing('gpt',i));
      fold.firstChild.querySelector('svg').innerHTML='<path fill="currentColor" d="'+paper[n]+'"/><path stroke-dasharray="3 4" d="'+['M6 31H58','M17 32 25 46M47 32 39 46','M11 22H53M32 7V57'][n]+'"/>';
      fold.append(button((n+1)+' / 3 · '+t(folds[n]),'fold',()=>++play.step===3?earn():paint(),'lc-solid'));
    },
    claude(i){
      const proof=t([
        '剪下|一朵|一朵|春花','蝉声|躲进|书里|书里','落叶|落叶|夹在|页间','初雪|轻轻|轻轻|敲窗'
      ][i]).split('|');
      hint(t('校样重印了一个词，点它盖章。'));
      const options=row();
      proof.forEach((word,k)=>options.append(button(word,'word'+k,()=>{
        if(proof.indexOf(word)===proof.lastIndexOf(word))paint(t('两个词印得一模一样。'));
        else earn();
      })));
    },
    deepseek(){
      hint(t('给白饭拌点什么？'));
      choice(['青豆','菌菇'],k=>{play.value=(play.value&2)|k;paint()},play.value&1);
      const menu=row();
      const egg=button(t('加个蛋'),'egg',()=>{play.value^=2;paint()});
      egg.setAttribute('aria-pressed',!!(play.value&2));
      menu.append(egg,button(t('开饭')+' · '+t(shelves.deepseek[2][play.value]),'serve',()=>earn(play.value),'lc-solid'));
    },
    dsh(){
      // Each switch inverts its own lamp and its right neighbour.
      // Left-to-right repair always converges, even after a wrong turn.
      const mood=residentLife.snapshot(who).mood;
      const panel=row('lc-lights');
      panel.dataset.mood=mood;
      for(let k=0;k<3;k++){
        const on=!!(play.value&(1<<k));
        const b=button('0'+(k+1)+' · '+t(on?'亮':'灭'),'lamp'+k,()=>{
          play.value^=[3,6,4][k];
          if(play.value===7)earn();else paint();
        });
        b.setAttribute('aria-pressed',on);panel.append(b);
      }
      hint(t('点灯会联动右边一盏。从左往右把三盏都点亮。'));
    },
    gemini(i){
      const line=[[5,0,6,2,7],[5,6,7,2,3],[5,1,7,3,6],[6,1,2,7,5]][i];
      const field=row('lc-sky'),cat=play.selected.at(-1)??0;
      for(let k=0;k<8;k++){
        const lit=k===line[play.step],past=play.selected.includes(k);
        const b=button(lit?'✦':past?'✧':'·','star'+k,()=>{
          if(!lit){paint(t('找一找最亮的星。'));return}
          play.selected.push(k);
          if(++play.step===line.length)earn();else paint();
        },lit?'lc-light':'');
        if(k===cat)b.replaceChildren(drawing('cat'));
        b.setAttribute('aria-label',t(lit?'亮星':k===cat?'陪猫玩':'夜空')+' '+(k+1));
        field.append(b);
      }
      hint(t('带猫追亮星，把光点连成画。')+' '+play.step+' / '+line.length);
    },
    glm(){
      hint(t('按糖粒从少到多，依次收好桃酥。'));
      const choices=row();
      play.order.forEach(k=>{
        const b=button('•'.repeat(k+1),'sweet'+k,()=>{
          if(k!==play.step)paint(t('先拿糖粒更少的那块。'));
          else if(++play.step===3)earn();else paint();
        },'lc-pastry');
        b.setAttribute('aria-label',t('糖粒')+' '+(k+1));
        b.prepend(drawing('glm',k));b.disabled=k<play.step;choices.append(b);
      });
    },
    qwen(i){
      const [verse,rhyme,...others]=t([
        '茉莉初开满院香，轻摇团扇纳清|凉|风|月',
        '茶沸壶中一缕烟，扇开恰见水连|天|岸|桥',
        '桂子新收香满楼，借来一盏早知|秋|夜|春',
        '看尽山间晚照红，焙茶小火借东|风|云|雨'
      ][i]).split('|');
      hint(t('选一个押韵的字，题在扇上。'));
      hint(verse+(I18n.lang==='en'?' ___.':'＿。'));
      const options=[rhyme,...others];
      choice(play.order.map(k=>options[k]),k=>play.order[k]===0?earn():paint(t('读一遍，听听两个句尾。')));
    },
    kimi(i){
      const notes=['☾','✧','♩'],names=['小月亮','小星星','音符'];
      const score=[[0,1,2],[2,0,2],[1,2,0],[0,1,0,2]][i];
      hint(t('照图案排好封套。这里只拼图，不播放音乐。'));
      const track=row('lc-score');
      score.forEach((k,j)=>{
        const icon=element('span',j<play.step?'lc-placed':'',notes[k]);
        icon.setAttribute('role','img');icon.setAttribute('aria-label',t(names[k]));
        track.append(icon);
      });
      const pad=row();
      notes.forEach((note,k)=>{
        const b=button(note,'note'+k,()=>{
          if(k!==score[play.step])paint(t('找下一个还没放好的图案。'));
          else if(++play.step===score.length)earn();else paint();
        },'lc-note');
        b.setAttribute('aria-label',t(names[k]));pad.append(b);
      });
    },
    grok(i){
      const target=[4,5,7,8][i];
      hint(t('给壁炉添柴，让火候刚好填满。')+' '+play.value+' / '+target);
      const heat=row('lc-fire');
      for(let k=0;k<target;k++)heat.append(element('i',k<play.value?'lc-lit':''));
      choice(['松枝 +1','短木 +2','木柴 +3'],k=>{
        if(play.value+k+1>target){paint(t('换根小一点的木头。'));return}
        play.value+=k+1;
        if(play.value===target)earn();else paint();
      });
    },
    doubao(){
      const full=play.selected.length===3;
      hint(t(full?'点一下最软的点心，和她分着吃。':'把三块点心都轻轻按一按。'));
      const box=row();
      play.order.forEach(k=>{
        const known=play.selected.includes(k);
        const b=button(t(known?['软绵绵','刚刚好','有嚼劲'][k]:'轻按'),'press'+k,()=>{
          if(!full){if(!known)play.selected.push(k);paint()}
          else if(k===0)earn();else paint(t('找一找按得最扁的那块。'));
        },'lc-pastry');
        b.prepend(drawing('doubao',k));
        if(known)b.style.setProperty('--squish',[.54,.78,.94][k]);
        box.append(b);
      });
    },
    minimax(i){
      const shots=[
        ['播种','发芽','开花','结籽'],['日落','入夜','深夜','破晓'],
        ['开机','打板','表演','杀青'],['乌云','落雨','雨停','彩虹']
      ][i];
      hint(t('按时间顺序剪好这四个镜头。'));
      hint(play.selected.map(k=>t(shots[k])).join(' → ')||'01  ·  02  ·  03  ·  04');
      const list=row();
      play.order.forEach(k=>{
        const b=button(t(shots[k]),'shot'+k,()=>{
          if(k!==play.step){paint(t('这个镜头还要往后放。'));return}
          play.selected.push(k);
          if(++play.step===4)earn();else paint();
        });
        b.disabled=k<play.step;list.append(b);
      });
    }
  };

  function deal(){
    const set=[who,...shuffle(Object.keys(shelves).filter(k=>k!==who)).slice(0,3)];
    play={deck:shuffle([...set,...set]),up:[],pairs:new Set()};
    paint();
  }
  function flip(k){
    const {up,deck,pairs}=play;
    if(pairs.has(deck[k]))return;
    if(up.length===2)up.length=0;
    if(up.includes(k))return;
    up.push(k);
    if(up.length===1){paint(t(shelves[deck[k]][1]));return}
    if(deck[up[0]]!==deck[k]){paint(t('再点一张，上一对就会翻回去。'));return}
    pairs.add(deck[k]);
    up.length=0;
    if(pairs.size===4)finish('match');
    paint(pairs.size===4?t('四对小物都找齐了。'):t('配成一对了！'));
  }
  function match(){
    const {up,deck,pairs}=play;
    head(who,t('小物记忆翻牌'),t('已配对')+' '+pairs.size+' / 4 · '+t('完成局数')+' '+count('match'));
    const board=row('lc-cards');
    deck.forEach((id,k)=>{
      const done=pairs.has(id),show=done||up.includes(k);
      const b=button(null,'card'+k,()=>flip(k));
      b.setAttribute('aria-label',(k+1)+' · '+t(show?shelves[id][1]:'翻开卡片'));
      b.setAttribute('aria-pressed',show);
      b.className=done?'lc-pair':show?'lc-face':'lc-back';b.disabled=done;
      if(up.at(-1)===k)b.classList.add('lc-turn');
      if(show)b.append(drawing(id));
      else b.append(element('i',null,'✧'));
      board.append(b);
    });
    row().append(button(t(pairs.size===4?'再玩一局':'重新洗牌'),'deal',deal));
  }

  function record(){
    const s=residentLife.snapshot(who);
    head(who,t('猜拳小本本'),t('连胜只算揭晓的回合'));
    const board=row('lc-record');
    for(const [key,value,best] of [['你',s.playerStreak,s.playerBest],['住客',s.streak,s.best]]){
      const score=element('div');
      score.append(element('b',null,t(key)),element('span',null,t('当前连胜')+' '+value),
        element('small',null,t('最长连胜')+' '+best));
      board.append(score);
    }
    row().append(button(t('来一局猜拳'),'rpsStart',()=>{
      const slot=current();
      if(!slot||!livingPlus.perform(slot,'rps')){paint(t('等住客空下来再玩吧。'));return}
      residentLife.close();showRoom();refreshPresence();
    },'lc-solid'));
  }

  // Use roomTargets for both visible clues and hit testing. DOM markers sit on
  // the desktop screen only. A live status change removes the game immediately.
  const clues={
    pcgame:['工位','找会亮起来的小屏幕，键盘就在它前面。'],
    rest:['沙发','找最适合坐下来打盹的软垫。'],
    watch:['电视机','找能一起看节目的大屏幕。'],
    tea:['茶水台','顺着杯子和茶香找找看。'],
    pet:['猫窝','看看平时陪猫玩耍的地方。']
  };
  function showRoom(){
    if(document.querySelector('#demoUI')?.dataset.tab!=='room')
      document.querySelector('#demoUI [data-do="tab-room"]')?.click();
  }
  function playable(states){
    return residentLife.permitted()&&!picking&&!directingResident()&&!focusMode.quiet&&!livingPlus.current?.round&&
      !slots.some((s,i)=>s.id&&(s.position.quota||s.position.riseFromQuota||
        !['idle','rest'].includes(states?.[i]??tapState(s))));
  }
  function seek(){
    head('glm',t('GLM 的桃酥去哪了？'),t('找到次数')+' '+count('seek'));
    hint(t('看线索，点房间里的家具或问号。随时可以收起。'));
    row().append(button(t('进房间找找'),'seekStart',beginSearch,'lc-solid'));
  }
  function beginSearch(){
    const slot=current(),screen=canvas.closest('.screen');
    if(!slot||!screen||!playable()){paint(t('等房间安静下来再找吧。'));return}
    // A whole sofa is one hiding place, including each adjacent cushion.
    const zones=roomTargets(slot).filter(p=>p.show&&clues[p.action]&&(p.action!=='rest'||p.label==='坐沙发'));
    const targets=zones.filter((p,i)=>zones.findIndex(q=>q.action===p.action)===i);
    if(targets.length<2){paint(t('这里没有合适的藏身处。'));return}
    const secret=targets[Math.floor(Math.random()*targets.length)];
    const layer=element('section','lc-search'),bar=element('div','lc-clue');
    const label=element('span',null,t(clues[secret.action][1]));
    label.setAttribute('role','status');
    const end=button(t('收起寻物'),'seekClose',stopSearch);
    const markers=targets.map(p=>{
      const b=button('?','spot-'+p.action,()=>inspect(p),'lc-spot');
      b.title=t(clues[p.action][0]);b.setAttribute('aria-label',b.title);
      b.setAttribute('aria-describedby','lc-clue');
      return b;
    });
    label.id='lc-clue';
    bar.append(drawing('glm'),label,end);
    layer.append(bar,...markers);
    const id=who;
    residentLife.close();showRoom();
    search={id,slot,plan:roomPlan(),zones,targets,secret,layer,label,markers,end,screen};
    screen.append(layer);
    placeMarkers();
    document.addEventListener('keydown',exitKey,true);
    markers[0].focus({preventScroll:true});
  }
  function exitKey(e){
    if(e.key==='Escape'&&!document.querySelector('dialog[open]')){
      e.preventDefault();stopSearch();
    }
  }
  function stopSearch(){
    if(!search)return;
    document.removeEventListener('keydown',exitKey,true);
    search.layer.remove();
    search=null;
  }
  // Prefer the anchor until somebody sits there. Shift the marker to a
  // nearby cushion edge, avoiding people, badges and other search markers.
  function placeMarkers(){
    const {markers,targets}=search;
    const placed=[];
    markers.forEach((b,i)=>{
      const {cx,cy,w,h}=targets[i];
      const dx=Math.max(89,w*.31),dy=Math.max(66,h*.35);
      const candidates=[[cx,cy],[cx-dx,cy],[cx+dx,cy],[cx,cy-dy],[cx,cy+dy],
        [cx-dx,cy+dy],[cx+dx,cy+dy],[cx-dx,cy-dy],[cx+dx,cy-dy]];
      const free=([x,y])=>x>=42&&x<=WIDTH-42&&y>120&&y<HEIGHT-38&&
        !placed.some(([u,v])=>Math.hypot(x-u,y-v)<84)&&
        !hitAreas.some(a=>x>=a.x-10&&x<=a.x+a.width+10&&y>=a.y-23&&y<=a.y+a.height+23);
      const [x,y]=candidates.find(free)||candidates[0];
      placed.push([x,y]);
      if(b.anchorX===x&&b.anchorY===y)return;
      b.anchorX=x;b.anchorY=y;
      b.style.left=(100*x/WIDTH)+'%';b.style.top=(100*y/HEIGHT)+'%';
    });
  }
  function frame(states){
    if(!search)return;
    const {plan,id,slot,screen,until}=search;
    if(!playable(states)||document.hidden||roomPlan()!==plan||!slots.includes(slot)||
        !slot.id||deskPersona(slot)!==id||screen.closest('[hidden]')||
        document.querySelector('dialog[open]')||until&&performance.now()>=until)stopSearch();
    else if(!until)placeMarkers();
  }
  function inspect(target){
    frame();
    if(!search||search.until)return;
    const {id,secret,label,markers,targets,end}=search;
    if(target!==secret){
      markers[targets.indexOf(target)].textContent='·';
      label.textContent=t('再找找看。')+' '+t(clues[secret.action][1]);
      return;
    }
    search.until=performance.now()+4200;
    markers.forEach(b=>b.remove());
    end.focus({preventScroll:true});
    label.textContent=t('找到桃酥了！')+' · '+t(clues[secret.action][0]);
    residentLife.collect(id,'seek',1);
    residentLife.signal(id,'seek');
  }
  function tap(x,y){
    if(!search||search.until)return false;
    frame();
    if(!search)return false;
    const p=furnitureAt(search.zones,x,y);
    if(!p)return false;
    inspect(search.targets.find(t=>t.action===p.action));return true;
  }
  return {mount,unmount,frame,tap};
})();
