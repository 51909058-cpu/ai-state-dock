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
    cn: ['触屏实拍 · 10 秒','早期原型','把这间小屋，','搬到桌边。','点开实拍，留意左上角。手指点到 DeepSeek，状态牌就从 GPT 切到了它。这是早期样机的记录，今天也可以只用电脑体验。'],
    en: ['Touchscreen · 10s','Early prototype','A little room ','on a real desk.','Watch the label in the top left switch from GPT to DeepSeek when a finger taps the screen. This is an early prototype. The desktop app works without extra hardware.']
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
const current = () => scenes.find(s => '#' + s.id === location.hash) || scenes[0];
const photo = el('photo'), movie = el('movie'), targets = el('targets');
let watching = false, reset;
const sceneButtons = scenes.map((scene,i) => {
  const b = document.createElement('button');
  const pic = new Image(800,480), label = document.createElement('span');
  pic.alt = ''; pic.loading = 'lazy'; pic.src = 'media/' + (scene.cover || scene.id) + '.jpg';
  label.className = 'labelText';
  b.type = 'button'; b.append(pic,label);
  b.addEventListener('click', () => {
    if (location.hash !== '#' + scene.id) history.pushState(null,'', '#' + scene.id);
    render();
    el('hero').scrollIntoView({block:'center',behavior:'instant'});
    el('play').focus({preventScroll:true});
  });
  el('scenes').append(b);
  return b;
});

// The first scene is a still from the room. The four tap targets only explain the labels.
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
  b.onclick = () => {
    for(const other of targets.querySelectorAll('button')) other.setAttribute('aria-pressed',String(b===other));
    response.hidden = false;
    response.textContent = name==='Claude'
      ? tr('找到了！Claude 正在等你确认。','Yes! Claude is waiting for your reply.')
      : name + tr(' 还在写代码。看看沙发前面？',' is coding. Try the one by the sofa.');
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
  const scene = current(), hardware = scene.id==='hardware';
  const [title,room,first,last,description] = scene[en?'en':'cn'];
  document.documentElement.lang = en?'en':'zh-CN';
  document.title = title + tr(' · 栖光工作室',' · Qiguang Studio') + ' | AI State Dock';
  const labels = {
    category:hardware ? tr('触屏实拍','Touchscreen') : tr('2.5D 桌宠','2.5D companion'),
    first,last,intro:description,home:room,
    order: '0' + (scenes.indexOf(scene)+1) + ' / 0' + scenes.length,
    windows:tr('Windows 下载 ↗','Windows ↗'),lang:tr('English','中文'),
    play:hardware ? tr('播放 10 秒实拍','Play 10s clip') : tr('进房间试玩','Try this scene'),
    watchText:hardware ? tr('硬件说明','Hardware guide') : tr('看 15 秒演示','Watch 15s'),
    hint:hardware ? tr('早期原型 · 静音实拍 · 非当前版本实测','Silent footage of an early prototype, not a current build test.')
      : tr('完整房间约 49 MB · 模拟状态 · 无需账号或 API Key','~49 MB room · Simulated · No account or API key'),
    copyText:tr('复制这一幕的链接','Copy scene link'),pick:tr('选一幕，看看他们在忙什么','Explore the room'),
    tag:tr('五幕模拟演示 · 一段原型实拍','Five simulations · One prototype clip'),
    connect:tr('让自己的 AI 入住','Connect your own tools'),
    connectBody:tr('Windows 版支持最多四位住客。下载便携包，完整解压后运行「启动状态台.cmd」，再按接入说明配置工具。可选 ESP32-P4 触屏投送。','On Windows, extract the portable ZIP and run 启动状态台.cmd. Follow the adapter guide to connect up to four residents. An ESP32-P4 touchscreen is optional.'),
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
  el('play').href = hardware ? 'media/prototype.mp4' : 'studio.html?lang=' + (en?'en':'zh') + '#' + scene.id;
  el('manual').hidden = true;
  el('watch').classList.toggle('hardware',hardware);
  el('watch').setAttribute('aria-pressed','false');
  el('still').hidden = false;
  movie.hidden = true;
  photo.alt = title;
  photo.src = 'media/' + (scene.cover || scene.id) + '.jpg';
  targets.hidden = scene.id!=='waiting';
  response.hidden = true;
  for (const b of targets.querySelectorAll('button')) b.setAttribute('aria-pressed','false');
  sceneButtons.forEach((b,i) => {
    b.lastChild.textContent = scenes[i][en?'en':'cn'][0];
    b.setAttribute('aria-pressed',String(scenes[i]===scene));
  });
}

async function playFilm(hardware) {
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
  if(current().id==='hardware') {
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
    reset = setTimeout(() => { el('copyText').textContent = tr('复制这一幕的链接','Copy scene link'); },2000);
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

