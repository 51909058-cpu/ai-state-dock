'use strict';
const el = id => document.getElementById(id);
const language = new URLSearchParams(location.search).get('lang');
let en = language === 'en' || (language !== 'zh' && !/^zh/i.test(navigator.language));
const tr = (cn, english) => en ? english : cn;
const scenes = [
  {
    id: 'waiting',
    cn: ['谁在等你确认？','云港飞艇公会','三个在写代码，','一个在等你。','点一下画面里等你确认的住客。Windows 版可以接入 Codex、Claude Code 和 Gemini CLI，把各个终端的工作状态放进同一个房间。'],
    en: ['Who needs a reply?','Airship guild','Three coding. ','One waiting.','Tap the resident who needs your input. The Windows app brings status updates from Codex, Claude Code and Gemini CLI into one shared workroom.']
  },
  {
    id: 'hardware', cover: 'prototype',
    cn: ['触屏实拍 · 10 秒','早期原型','把这间小屋，','搬到桌边。','点到 DeepSeek 时，看看左上角的名字。工作室支持通过 Wi-Fi 连接 ESP32-P4 单片机，把画面投到外接屏，触摸操作传回电脑。'],
    en: ['Touchscreen · 10s','Early prototype','A little room ','on a real desk.','Watch the top-left label change when the finger taps DeepSeek. A PC can send the room to an ESP32-P4 display over Wi-Fi and receive touch input back.']
  },
  {
    id: 'quota',
    cn: ['GPT 额度用完','白龙云上茶庭','额度用完，','GPT 先下班了。','工位空了，沙发上多了一块歇业牌。等 GPT 坐好，再点「模拟恢复」，看看它什么时候起身。'],
    en: ['GPT clocks out','Tea garden','Out of quota. ','Off to the sofa.','The desk is empty and GPT is off duty. Once the little dragon sits down, click Restore to see what happens when the quota returns.']
  },
  {
    id: 'rice',
    cn: ['DeepSeek 开饭','鲸歌深海舱','写完这一行，','先吃一碗饭。','等 DeepSeek 忙完，试着给它再盛一碗。点两次空闲的住客，再点右边的电饭煲。'],
    en: ['A rice break','Whale cabin','One more line. ','Then lunch.','DeepSeek is taking a rice break. To offer another bowl, tap the resident twice when idle, then pick the rice cooker on the right.']
  },
  {
    id: 'mail',
    cn: ['交换手信','树梢邮局','住在一起，','也要写封信。','黄昏时分，GPT 和 DeepSeek 在沙发边碰头。等两人坐好，就能看到她们交换手信。'],
    en: ['Passing notes','Treetop post office','Roommates ','with a mailbox.','Catch GPT and DeepSeek at sunset. Give them a little time to settle in on the sofa and exchange notes.']
  },
  {
    id: 'stars',
    cn: ['四人一起拼星图','云港飞艇公会','四个人，','一片星空。','下班后，四位住客挤上沙发。等他们各画一笔，看看散落的星星会连成什么形状。'],
    en: ['Stargazing','Airship guild','Four friends. ','One night sky.','The team squeezes onto the sofa after work. Watch each roommate add a line to the constellation.']
  }
];
const visits = [{"id": "gpt", "sky": "morning", "cn": ["GPT", "白龙云上茶庭", "云海就在圆窗外，白龙盘在屋檐上。进房间看看 GPT 在哪儿收集星光。"], "en": ["GPT", "Cloud Tea Garden", "A white dragon curls around the rafters. Watch GPT gather starlight by the window above the clouds."]}, {"id": "deepseek", "sky": "morning", "cn": ["DeepSeek", "鲸歌深海舱", "鲸群游过舷窗，电饭锅给夜班留了一碗热饭。进屋看看 DeepSeek 把饭藏在哪儿。"], "en": ["DeepSeek", "Whale Cabin", "Whales swim past the porthole. The rice cooker has kept a bowl warm for DeepSeek’s late shift."]}, {"id": "claude", "sky": "morning", "cn": ["Claude", "枫窗装帧阁", "枫叶的影子落在旧书和压书机上。Claude 翻开笔记时，留意清单最后一格。"], "en": ["Claude", "Bookbindery", "Maple leaves cast shadows on the book press. Watch the last box on the checklist as Claude flips through the notes."]}, {"id": "grok", "sky": "sunset", "cn": ["Grok", "夜蔷薇古堡", "左边是蝙蝠翼王座，右边是绕过书桌的楼梯。Grok 抬手时，找找突然亮起的小闪电。"], "en": ["Grok", "Rose Castle", "A spiral staircase winds past the desk, opposite a bat-wing throne. Look for a flash of lightning when Grok raises a hand."]}, {"id": "doubao", "sky": "morning", "cn": ["豆包", "草莓早安电台", "豆包把早餐厨房搬进了直播间。麦克风旁边摆着草莓和蒸笼，进来分一口点心。"], "en": ["Doubao", "Berry Radio", "A breakfast show from a sunny greenhouse. Spot the strawberries and bamboo steamer as Doubao shares a snack."]}, {"id": "minimax", "sky": "morning", "cn": ["MiniMax", "海螺摄影棚", "布景里的太阳还没落下，摄影机已经就位。等 MiniMax 一打板，看看哪两盏红灯亮了。"], "en": ["MiniMax", "Film Studio", "The sunset is a backdrop and the cameras are ready. Watch for two red lights when MiniMax snaps the clapperboard."]}, {"id": "glm", "sky": "morning", "cn": ["GLM", "狐铃点心局", "满墙的小抽屉排得整整齐齐。GLM 忙着记手账，点心柜上方的钟显示的是你这里的时间。"], "en": ["GLM", "Pastry Shop", "Drawers line the wall behind the pastry counter. While GLM takes notes, compare the clock on the wall to your local time."]}, {"id": "kimi", "sky": "night", "cn": ["Kimi", "月弧观星台", "望远镜占了房间正中间。坐到月牙椅旁，陪 Kimi 听一段月光小曲。"], "en": ["Kimi", "Observatory", "A brass telescope takes center stage under a glass dome. Join Kimi by the crescent chair for a moonlit tune."]}, {"id": "qwen", "sky": "morning", "cn": ["千问", "烟雨问茶行", "千问把书桌当成了茶行柜台。趁她摇起团扇，看看窗外的石桥和河道。"], "en": ["Qwen", "Riverside Tea", "Qwen’s desk doubles as a tea counter. When the fan opens, look past it for the stone bridge over the canal."]}, {"id": "gemini", "sky": "morning", "cn": ["Gemini", "棱镜猫画室", "棱镜把天光洒在圆毯上。Gemini 逗猫时，顺着右边的跳台找找发亮的小爪印。"], "en": ["Gemini", "Prism Atelier", "A prism scatters sunlight across the rug. When Gemini plays with the cat, follow the glowing paw prints up the shelves."]}];
const homes = visits.map(({id,cn,en}) => ({
  id:'home-'+id, solo:true,
  cn:[cn[0],cn[0],cn[0]+(/[a-z]$/i.test(cn[0])?' 的':'的'),cn[1],cn[2]],
  en:[en[0],en[0],en[0]+'’s ',en[1],en[2]]
}));
const allScenes = scenes.concat(homes);
const current = () => allScenes.find(s => '#' + s.id === location.hash) || scenes[0];
let lastDaily = scenes[0], lastHome = homes[0];
const copyLabel = () => current().solo ? tr('复制房间链接','Copy room link') : tr('复制这一幕的链接','Copy scene link');
const photo = el('photo'), movie = el('movie'), targets = el('targets');
let watching = false, reset;
function show(scene) {
  if (location.hash !== '#' + scene.id) {
    if (location.protocol === 'file:') location.hash = scene.id;
    else history.pushState(null,'','#'+scene.id);
  }
  render();
  window.scrollTo({top:0,behavior:'instant'});
  el('play').focus({preventScroll:true});
}
el('daily').onclick = () => show(lastDaily);
el('solo').onclick = () => show(lastHome);
const sceneButtons = allScenes.map(scene => {
  const b = document.createElement('button');
  const pic = new Image(800,480), label = document.createElement('span');
  pic.alt = ''; pic.loading = 'lazy';
  // Keep the ten room images off the initial network path.
  if (!scene.solo) pic.src = 'media/' + (scene.cover || scene.id) + '.jpg';
  label.className = 'labelText';
  b.type = 'button'; b.append(pic,label);
  b.addEventListener('click', () => show(scene));
  el(scene.solo?'homes':'scenes').append(b);
  return b;
});

// The landing scene is a simulation. Offer setup only after a correct answer.
function showNextStep(found) {
  el('intro').hidden = found;
  el('nextStep').hidden = !found;
}
el('onboard').onclick = () => el('firstSignal').showModal();
const response = document.createElement('div');
response.className = 'response'; response.role = 'status'; response.hidden = true;
for (const [name, x, y, w, h] of [
  ['Claude',39,74,18,25], ['GPT',60,50,15,34],
  ['Gemini',81,33,15,22], ['DeepSeek',87,56,13,29]
]) {
  const b = document.createElement('button');
  b.className = 'resident'; b.type = 'button'; b.setAttribute('aria-label',name);
  // Percent coordinates of each resident in the unscaled 800 × 480 screenshot.
  Object.assign(b.style, {left:x+'%',top:y+'%',width:w+'%',height:h+'%'});
  b.onclick = event => {
    for(const other of targets.querySelectorAll('button')) other.setAttribute('aria-pressed',String(b===other));
    showNextStep(name==='Claude');
    response.hidden = false;
    response.textContent = name==='Claude'
      ? tr('找到了！Claude 正在等你确认。','Yes! Claude is waiting for your reply.')
      : name + tr(' 还在写代码。看看沙发前面？',' is coding. Try the one by the sofa.');
    // The next action precedes this button in the desktop tab order.
    if (name==='Claude' && event.detail===0) el('onboard').focus();
  };
  targets.append(b);
}
targets.append(response);

function sceneLink() {
  const url = new URL(location.href);
  url.search = '?lang=' + (en ? 'en' : 'zh');
  url.hash = current().id;
  return url.href;
}

function render() {
  clearTimeout(reset);
  movie.pause();
  watching = false;
  const scene = current(), hardware = scene.id==='hardware', solo=!!scene.solo;
  const collection=solo?homes:scenes;
  if (solo) lastHome=scene;
  else lastDaily=scene;
  el('homes').hidden=!solo;
  el('scenes').hidden=solo;
  el('solo').setAttribute('aria-pressed', String(solo));
  el('daily').setAttribute('aria-pressed', String(!solo));
  const [title,room,first,last,description] = scene[en?'en':'cn'];
  document.documentElement.lang = en?'en':'zh-CN';
  document.title = (solo?first+last:title) + ' · ai-state-dock/ai桌宠2.5D v0.9';
  showNextStep(false);
  if (el('firstSignal').open) el('firstSignal').close();
  el('signalDismiss').setAttribute('aria-label',tr('关闭接入步骤','Close setup steps'));
  const setup = en ? 'README_EN.md#ai-status-sources' : 'docs/adapters.md';
  el('signalDocs').href = el('adapters').href = el('source').href + '/blob/main/' + setup;
  const labels = {
    ownQuestion:tr('刚才是模拟信号。想看自己的 AI 什么时候在等你吗？','That was a simulation. Want to see when your own agent needs you?'),
    onboard:tr('用 Windows 接入我的 AI →','Connect on Windows →'),
    signalTitle:tr('让第一个工具住进来','Connect your first tool'),
    signalInstall:tr('在电脑上下载并完整解压便携 ZIP。双击「启动状态台.cmd」，浏览器会打开实时工作室。','On your PC, extract the entire portable ZIP. Run 启动状态台.cmd to open the live workroom in your browser.'),
    signalSource:tr('按指南配置一个工具，先让它做个小任务。在「状态栏」选中它并确认入住。若显示「断开连接」，保持连接即可。','Set up one tool and start a small task. In Status, select the tool and confirm. If it says Disconnect, you’re already connected.'),
    signalTest:tr('回到「工作室」。出现等待气泡时，去原工具查看并处理。仅检测到进程时还收不到任务提醒。','Return to Studio. When a bubble appears, respond in the original tool. Process detection alone cannot show task alerts.'),
    signalDownload:tr('下载 Windows 版 ↗','Windows releases ↗'),
    signalDocs:tr('查看接入指南 ↗','Setup guide ↗'),
    signalTip:tr('正在用手机？关闭后点「复制这一幕的链接」，留到电脑上打开。','On a phone? Close this guide and use “Copy scene link” to open it on your PC.'),
    category:solo ? tr('专属单人间','Private room') : hardware ? tr('触屏实拍','Touchscreen') : tr('2.5D 桌宠','2.5D companion'),
    first,last,intro:description,home:room,
    order: [collection.indexOf(scene)+1,collection.length].map(n=>String(n).padStart(2,'0')).join(' / '),
    windows:tr('Windows 下载 ↗','Windows ↗'),lang:tr('English','中文'),
    play:hardware ? tr('播放 10 秒实拍','Play 10s clip') : tr('进房间试玩','Try this scene'),
    watchText:solo ? tr('下一间','Next room') : hardware ? tr('硬件说明','Hardware guide') : tr('看 15 秒演示','Watch 15s'),
    hint:hardware ? tr('早期原型 · 静音实拍 · 非当前版本实测','Silent footage of an early prototype, not a current build test.')
      : tr('完整房间约 51 MB · 模拟状态 · 无需账号或 API Key','~51 MB room · Simulated · No account or API key'),
    copyText:copyLabel(),pick:tr('今天去谁家？','Pick a scene'),
    daily:tr('日常与实拍','Scenes'),solo:tr('10 间单人间','10 rooms'),
    film:tr('10 秒实拍 ↗','10s clip ↗'),
    together:tr('今天，送住客一杯热茶','Bring a resident a cup of tea'),
    togetherBody:tr('打开「相处」，看看今天的小事、住客的心情和私藏。手账、收藏的合照和自选录音只留在当前浏览器。试玩版不附带角色录音。','Open Together to see how a resident feels, explore their keepsakes and lend a hand with their plans. The journal, saved photos and imported recordings stay in this browser. No voice clips are bundled.'),
    tryTogether:tr('打开相处手账 →','Open resident journal →'),
    files:tr('文件说明 ↗','File guide (中文) ↗'),
    connect:tr('让自己的 AI 入住','Connect your own tools'),
    connectBody:tr('Windows 版提供安装包和便携 ZIP，最多可同时入住四位。便携版完整解压后打开「栖光实时陪伴.exe」。要接收真实任务，请运行「启动状态台.cmd」并按指南接入工具。','Choose the Windows installer or portable ZIP. For the portable edition, extract everything and open 栖光实时陪伴.exe. Run 启动状态台.cmd and follow the adapter guide to show live tasks for up to four residents.'),
    release:tr('下载 Windows 版 ↗','Get Windows app ↗'),adapters:tr('接入指南 ↗','Adapter guide ↗'),
    source:tr('GitHub 源码','Source on GitHub'),save:tr('离线保存房间','Save room offline'),who:tr('住客图鉴','Cast guide (中文)'),
    credit:tr('非官方同人项目。形象与动作改编自 CrossPet、上善无形、ZipZipPipe 及社区创作。相关角色与衍生画面适用','Unofficial fan project. Character designs and poses adapted from CrossPet, 上善无形, ZipZipPipe and community artists. Related artwork is licensed under'),
    license:tr('署名与改动说明','Credits & changes')
  };
  for(const [id,value] of Object.entries(labels)) el(id).textContent = value;
  el('lang').lang = en?'zh-CN':'en';
  el('star').setAttribute('aria-label',tr('在 GitHub 查看项目并点 Star','View and star the project on GitHub'));
  el('url').setAttribute('aria-label',tr('场景链接','Scene link'));
  movie.setAttribute('aria-label',hardware ? tr('早期原型触屏实拍','Touchscreen early prototype') : tr('工作室模拟演示','Simulated room tour'));
  el('tryTogether').href = 'studio.html?lang=' + (en?'en':'zh') + '#together';
  el('play').href = hardware ? 'media/prototype.mp4' : 'studio.html?lang=' + (en?'en':'zh') + '#' + scene.id;
  el('manual').hidden = true;
  el('watch').classList.toggle('hardware',hardware);
  el('watch').classList.toggle('next',solo);
  if(solo||hardware)el('watch').removeAttribute('aria-pressed');
  else el('watch').setAttribute('aria-pressed','false');
  el('still').hidden = false;
  movie.hidden = true;
  photo.alt = solo?first+last:title;
  photo.src = 'media/' + (scene.cover || scene.id) + '.jpg';
  targets.hidden = scene.id!=='waiting';
  response.hidden = true;
  for (const b of targets.querySelectorAll('button')) b.setAttribute('aria-pressed','false');
  sceneButtons.forEach((b,i) => {
    const item=allScenes[i], words=item[en?'en':'cn'];
    if(solo && item.solo && !b.firstChild.hasAttribute('src'))b.firstChild.src='media/'+item.id+'.jpg';
    b.lastChild.textContent = words[0];
    if(item.solo){
      const roomName=document.createElement('small');roomName.textContent=words[3];
      b.lastChild.append(roomName);
    }
    b.setAttribute('aria-pressed',String(item===scene));
  });
}

async function playFilm(hardware) {
  showNextStep(false);
  movie.src = 'media/' + (hardware?'prototype':'tour') + '.mp4';
  el('still').hidden = true;
  movie.hidden = false;
  watching = true;
  if(hardware) el('play').textContent = tr('重新播放','Replay clip');
  else {
    el('watchText').textContent = tr('返回画面','Back to scene');
    el('home').textContent = tr('模拟演示','Simulated tour');
    el('order').textContent = '00:15';
    el('watch').setAttribute('aria-pressed','true');
  }
  try { await movie.play(); } catch { movie.controls = true; }
}
el('play').onclick = e => {
  if(current().id!=='hardware' || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  playFilm(true);
};
el('watch').onclick = () => {
  if(current().solo) {
    show(homes[(homes.indexOf(current())+1)%homes.length]);
    el('watch').focus({preventScroll:true});
  } else if(current().id==='hardware') {
    location.href = el('source').href + '/blob/main/firmware/hwayeh-p4-smoke/STUDIO-CONTROLS.md';
  } else if(watching) render();
  else playFilm(false);
};
el('lang').onclick = () => {
  en = !en;
  if(location.protocol !== 'file:') history.replaceState(null,'',sceneLink());
  render();
};
el('copy').onclick = async () => {
  const link = sceneLink();
  try {
    if(location.protocol==='file:') throw new Error('Local preview');
    await navigator.clipboard.writeText(link);
    el('copyText').textContent = tr('链接已复制','Link copied');
    clearTimeout(reset);
    reset = setTimeout(() => { el('copyText').textContent = copyLabel(); },2000);
  } catch {
    el('manual').hidden = false;
    el('url').value = link;
    el('url').focus();
    el('url').select();
    el('copyText').textContent = tr('选中后手动复制','Copy selected link');
  }
};
window.addEventListener('hashchange',render);
render();
