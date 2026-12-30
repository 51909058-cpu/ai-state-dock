// English UI for the studio chrome. Story/dialogue text and character names stay
// in their original language; only interface labels and status phrases are
// translated. Switching language reloads the page so the original DOM text is
// always available when returning to Chinese.
(() => {
  const KEY = 'qiguang-lang';
  const query = new URLSearchParams(location.search);
  const fromQuery = query.get('lang');
  let lang = fromQuery === 'en' || fromQuery === 'zh' ? fromQuery : 'zh';
  if (fromQuery !== 'en' && fromQuery !== 'zh') {
    try { lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'zh'; } catch {}
  }
  if (fromQuery === 'en' || fromQuery === 'zh') {
    try { localStorage.setItem(KEY, fromQuery); } catch {}
  }

  const exact = {
    '模拟状态 · 未连接账号': 'Simulated · No account connected',
    '单人': 'Solo',
    '双人': 'Duo',
    '四人': 'Quad',
    '入住名单': 'Residents',
    '进入房间': 'Enter',
    '已选满': 'Full',
    '住客互动': 'Interact',
    '返回 Codex 窗口，按住 Shift 点击可重新选择': 'Return to Codex. Shift-click to choose a window again.',
    '暂时没找到对应的 Codex 窗口': 'No matching Codex window found.',
    '之前的窗口已关闭，请重新点按气泡': 'The previous window is no longer available. Tap the bubble again.',
    '暂时无法切换到 Codex，请手动切换': 'Could not switch to Codex. Please switch manually.',
    '暂时无法核实这次等待，请稍后再试': 'Could not verify this request. Please try again shortly.',
    '请选择要返回的 Codex 窗口': 'Choose a Codex window to return to.',
    '上一位住客': 'Previous resident',
    '下一位住客': 'Next resident',
    '选择住客，左右滑动可切换': 'Choose or swipe to change resident',
    '声音': 'Sound',
    '全部静音': 'Mute all',
    '取消全部静音': 'Unmute all',
    '已全部静音': 'All sound muted',
    '已取消全部静音': 'All sound unmuted',
    '环境白噪音': 'Ambient noise',
    '环境音量': 'Ambient volume',
    '环境音场景': 'Soundscape',
    '细雨': 'Soft rain',
    '海浪': 'Ocean waves',
    '轻翻书与木桌底噪': 'Pages and wooden desk',
    '机械键盘 · 仅忙碌时': 'Keyboard while busy',
    '轻点窗景或留声机可切换环境音。': 'Tap a window or the gramophone to change soundscapes.',
    '交互轻音效': 'Sound effects',
    '敲门、摸头、快门和等待提醒': 'Knocks, head pats, snapshots and waiting reminders',
    '音效音量': 'Effects volume',
    '安静时段自动静音': 'Quiet hours',
    '安静时段开始': 'Quiet hours start',
    '安静时段结束': 'Quiet hours end',
    '开始': 'Start',
    '结束': 'End',
    '起止相同，全天静音': 'Matching times mute sound all day',
    '安静时段内，声音已暂停': 'Sound paused for quiet hours',
    '掌机音量为零': 'Handheld volume is at zero',
    '当前浏览器暂时无法合成声音': 'Audio synthesis is unavailable in this browser',
    '入房语音': 'Spoken greetings',
    '问候方式': 'Greeting mode',
    '仅点击打招呼': 'Only when tapped',
    '首次入住各说一次': 'Once per resident',
    '打招呼': 'Say hello',
    '录音仅在本页可用': 'Recording available on this page only',
    '请先解除静音': 'Unmute sound first',
    '这位住客暂时无法问好': 'This resident cannot say hello right now',
    '音色包': 'Voice pack',
    'AI 酱 · Breeze': 'AI Buddy · Breeze',
    '仅自选录音': 'My clips only',
    'Breeze · DeepSeek 预设 · 仅限非商用': 'Breeze · DeepSeek preset · Noncommercial only',
    'Breeze · Seed 预设 · 仅限非商用': 'Breeze · Seed preset · Noncommercial only',
    'AI 酱预设 · Breeze 合成 · 仅限非商用': 'AI Buddy · Breeze synthesis · Noncommercial only',
    '开启入房语音': 'Enable greetings',
    '关闭入房语音': 'Mute greetings',
    '住客语音': 'Spoken greetings',
    '问候音量': 'Voice volume',
    '选择声音': 'Choose voice',
    '试听': 'Listen',
    '停止试听': 'Stop',
    '轻点页面即可开始播放': 'Tap to start audio',
    '这段声音暂时无法播放': 'Unable to play this clip',
    '使用本机录音': 'Using your local recording',
    '导入问候录音': 'Import greeting',
    '删除问候录音': 'Delete greeting',
    '已删除问候录音': 'Greeting deleted',
    '请先为这位住客导入录音': 'Import a greeting for this resident first',
    '仅保存在本机 · 最长 10 秒，最大 2 MB': 'On this device only · Up to 10 seconds and 2 MB',
    '请选择 10 秒以内、2 MB 以下的本地音频': 'Choose an audio file up to 10 seconds and 2 MB',
    '已保存到本机': 'Saved locally',
    '浏览器未能保存这段录音': 'Could not save this recording locally',
    '拍照': 'Photo',
    '拍一张照片': 'Take a photo',
    '拍一张照片 [P]': 'Take a photo [P]',
    '打开相册': 'Open album',
    '查看本次的最近 12 张照片': 'Last 12 photos in this session',
    '相册': 'Album',
    '收起相册': 'Close album',
    '上一张': 'Previous photo',
    '下一张': 'Next photo',
    '房间快照': 'Room photo',
    '房间相册': 'Room album',
    '保存照片': 'Save photo',
    '今日手账': 'Today’s journal',
    '专注陪跑': 'Focus companion',
    '专注': 'Focus',
    '专注时长': 'Session length',
    '完成次数': 'Sessions',
    '分钟': 'Minutes',
    '关闭专注设置': 'Close focus settings',
    '住客安静陪伴，等待确认和出错仍会提醒。': 'Residents will keep you quiet company. Waiting and error alerts stay visible.',
    '开始专注': 'Start focus session',
    '暂停专注': 'Pause focus session',
    '继续专注': 'Resume focus session',
    '取消本次专注': 'Cancel focus session',
    '专注已开始': 'Focus session started',
    '专注已暂停': 'Focus session paused',
    '专注已继续': 'Focus session resumed',
    '已取消本次专注': 'Focus session cancelled',
    '专注完成，休息一下吧': 'Session complete. Time for a break.',
    '歇一歇': 'Tea break',
    '工作手账': 'Work journal',
    '查看手账日期': 'Journal date',
    '关闭手账': 'Close journal',
    '完成轮次': 'Completed rounds',
    '互动次数': 'Interactions',
    '猜拳局数': 'RPS rounds',
    '拍照次数': 'Photos',
    '出勤住客': 'Residents present',
    '指派': 'Orders',
    '我的猜拳战绩': 'My RPS results',
    '胜': 'Wins',
    '负': 'Losses',
    '平': 'Draws',
    '满员 4 人': 'Full house',
    '猜拳连胜 3 局': '3 wins in a row',
    '雨夜陪伴': 'Rainy night together',
    '连续打卡': 'Consecutive visits',
    '时长按住客分别累计，同一时段可有多位住客工作。': 'Times add up across residents, including when they work together.',
    '预览手账仅保留在本页': 'Preview entries stay on this page only',
    '仅在本机保留最近 14 天的摘要': 'The last 14 days of summaries stay on this device',
    '导出拍立得卡片': 'Export instant card',
    '拍立得分享卡': 'Instant photo card',
    '卡片预览': 'Card preview',
    '返回相册': 'Back to album',
    '包含今日数字摘要': "Include today's counts",
    '仅显示次数与轮次': 'Counts and rounds only',
    '附上今日一句': 'Include a line of the day',
    '仅使用内置短句': 'Uses a built-in line only',
    '保存卡片 PNG': 'Save card PNG',
    '卡片不含自定义名称、状态文字或对话。': 'Custom names, status text and conversations are omitted.',
    '原始照片可能包含昵称和状态文字。': 'The original photo may include names and status text.',
    '快照': 'Snapshot',
    '按下橘色快门，留下第一张照片': 'Press the orange shutter to take a photo',
    '模拟单片机按键': 'Simulate P4 controls',
    '模拟': 'Sim',
    '敲门': 'Call',
    '摸头': 'Pat',
    '开声': 'Sound',
    '静音': 'Mute',
    '休眠中': 'Sleeping',
    '未入住': 'Vacant',
    '仅查看': 'View only',
    '如何投屏': 'Casting help',
    '栖 光 工 作 室': 'QIGUANG STUDIO',
    '栖光工作室': 'Qiguang Studio',
    '工作室设置': 'Studio settings',
    '关闭设置': 'Close settings',
    '正在入住': 'Checking in',
    '互动台词': 'Dialogue',
    '纯画面': 'Cinema',
    '返回状态台': 'Back to dashboard',
    '专属日常': 'Daily ritual',
    '捧杯喝茶': 'Tea break',
    '坐下休息': 'Sit and rest',
    '交换手信': 'Exchange gifts',
    '结伴领航': 'Sail together',
    '即兴合奏': 'Jam session',
    '拼星图': 'Star map',
    '邀请打牌': 'Card game',
    '试试额度用完': 'Try quota exhausted',
    '结束试演': 'End rehearsal',
    '等待回应': 'Waiting for reply',
    '正在加载住客近况': 'Loading resident status',
    '和当前住客互动': 'Interact with the current resident',
    '空闲互动': 'Idle interactions',
    '摸摸头': 'Pat',
    '夸夸': 'Praise',
    '猜拳': 'RPS',
    '石头': 'Rock',
    '剪刀': 'Scissors',
    '布': 'Paper',
    '取消': 'Cancel',
    'K1 石头': 'K1 Rock',
    'K2 剪刀': 'K2 Scissors',
    'K3 布': 'K3 Paper',
    'K4 取消': 'K4 Cancel',
    '回到 Codex 会话': 'Open Codex session',
    '最近状态变化': 'Recent status changes',
    '场景与外观': 'Scene & appearance',
    '投送海湾工位': 'Cast bay station',
    '体验 DeepSeek 海湾工位': 'Try DeepSeek bay station',
    '本页模拟 · 不改变常用房间': 'Preview only · does not change the usual room',
    '写代码': 'Coding',
    '等你确认': 'Waiting',
    '完成': 'Done',
    '外观': 'Theme',
    '暮灯 · 深色': 'Dusk · Dark',
    '晨纸 · 浅色': 'Paper · Light',
    '房型': 'Room',
    '单人间': 'Solo',
    '双人间 · 树梢邮局': 'Duo · Treetop Post',
    '四人间 · 云港飞艇公会': 'Quad · Cloudport Guild',
    '窗景': 'Sky',
    '跟随电脑时间': 'Follow system clock',
    '晴昼': 'Day',
    '黄昏': 'Dusk',
    '星夜': 'Starry night',
    '雨天': 'Rain',
    '活动时长': 'Activity pace',
    '低速 · 长': 'Low · Long',
    '中速 · 中': 'Medium · Medium',
    '高速 · 短': 'High · Short',
    '测试': 'Test',
    '等待时高亮家具': 'Highlight furniture while waiting',
    '测试栏 · 直接试动作': 'Test bar · Try actions',
    '入住 AI': 'Residents',
    '状态来源': 'Status sources',
    '正在加载角色': 'Loading characters',
    '播放状态演示': 'Play status demo',
    '连接状态台': 'Connect to dashboard',
    '投送到实体屏': 'Cast to device',
    '停止投送': 'Stop casting',
    '开始本机投送测试': 'Start local casting test',
    '取消重试': 'Cancel retry',
    '正在准备画面…': 'Preparing frame…',
    '支持 USB 和局域网触摸屏': 'Supports USB and LAN touchscreens',
    'Wi‑Fi 配对码': 'Wi‑Fi pairing code',
    '电视': 'TV',
    '有人看时播放': 'Play when watched',
    '持续播放': 'Always on',
    '主机演示': 'Console demo',
    '关闭': 'Off',
    '更换电视视频': 'Change TV video',
    '内置短片 · 灯塔与云岛': 'Built-in film · Lighthouse and Sky Isles',
    '素材与许可': 'Assets & licenses',
    '角色': 'Character',
    '情境': 'Context',
    '台词': 'Line',
    '台词序号': 'Line variant',
    '编辑台词': 'Edit line',
    '恢复本条默认': 'Restore default',
    '保存修改': 'Save changes',
    '关闭，放弃未保存的改动': 'Close without saving',
    '关闭台词设置': 'Close dialogue settings',
    '状态栏': 'Status',
    '工作室': 'Studio',
    '单片机': 'Panel',
    '切换窗景': 'Switch sky',
    '偏好设置': 'Settings',
    '前一位住客': 'Previous resident',
    '后一位住客': 'Next resident',
    '探访其他住客': 'Visit another resident',
    '选择房间与住客': 'Choose room & residents',
    '住客近况': 'Residents',
    '入住设置': 'Residents',
    '单片机屏幕': 'Device screen',
    '动作测试': 'Action test',
    '退出测试': 'Exit test',
    '进入测试': 'Enter test',
    '直接试动作': 'Try actions',
    '退出纯画面': 'Exit cinema',
    '放大画面': 'Enlarge view',
    '工作台页面': 'Workbench pages',
    '住客与工位': 'Residents & desks',
    '外观与窗景': 'Look & sky',
    '陪伴动作': 'Companion actions',
    '调试与测试': 'Debug & tests',
    '语言 / Language': 'Language',
    '界面文字切换后立即生效；剧情台词与角色语音保持原文。': 'Interface text switches immediately. Story lines and character voices stay in their original language.',
    '切换到中文': 'Switch to Chinese',
    'Switch to English': 'Switch to English',
    '房间与住客': 'Rooms & residents',
    '探访单人房': 'Visit a solo room',
    '窗外景色': 'Window view',
    '住客专属画框': 'Resident picture frame',
    '外景动效': 'Window motion',
    '测试时显示动作面板，退出后自动收起。': 'Shows the action panel during tests and hides it on exit.',
    '处理中': 'Working',
    '待机休息': 'Idle',
    '等待确认': 'Waiting',
    '压缩上下文': 'Compacting',
    '并行任务': 'Parallel tasks',
    '已完成': 'Done',
    '出错': 'Error',
    '未知': 'Unknown',
    '状态过期': 'Expired',
    '坐下休息': 'Resting',
    '运行中': 'Running',
    '运行中 · 未接入': 'Running · not connected',
    '运行中 · 状态过期': 'Running · stale',
    '运行中 · 状态未知': 'Running · unknown',
    '额度用完': 'Quota reached',
    '空闲中': 'Idle',
    '休息中': 'Resting',
    '喝茶': 'Tea',
    '吃白饭': 'Rice',
    '打游戏': 'Gaming',
    '看电视': 'Watching TV',
    '听音乐': 'Music',
    '散步': 'Walking',
    '陪猫玩': 'With cat',
    '打牌': 'Cards',
    '去盛饭': 'Getting rice',
    '散步中': 'Walking',
    '等你安排': 'Pick a spot',
    '点家具指派，点空地继续原活动。': 'Pick furniture to assign; click the floor to resume.',
    '空工位': 'Empty desk',
    '点击左上角选择住客。': 'Choose a resident at the top left.',
    '已检测到应用，收到真实任务状态后会自动跟随。': 'App detected. It will follow real task status once reported.',
    '被摸头': 'Being patted',
    '被夸夸': 'Praised',
    '猜拳中': 'Playing RPS',
    '请先退出动作测试，再更换住客': 'Exit the action test before changing residents',
    '收起设置': 'Collapse',
    '确认入住': 'Confirm residents',
    '清空': 'Clear',
    '连接本机 AI': 'Connect local AI',
    '断开连接': 'Disconnect',
    '正在检测本机 AI…': 'Detecting local AI…',
    '同步试演 · 手动选择住客': 'Synced rehearsal · choose residents manually',
    '离线预览 · 连接后可选择本机 AI': 'Offline preview · connect to choose local AI',
    '本机预览 · 当前没有可用投送帧': 'Local preview · no casting frame yet',
    '本机预览 · 未读取实体屏，画面仅供对照': 'Local preview · not a device feed',
    '服务端投送帧 · 已收到画面，设备端显示尚未确认': 'Server frame received · device display not confirmed',
    '本机回放 · 非真实 AI 状态': 'Local replay · not real AI status',
    '状态台已连接': 'Dashboard connected',
    '连接断开，正在重连': 'Disconnected, reconnecting',
    '手动预览': 'Manual preview',
    '测试预览 · 模拟状态': 'Test preview · simulated states',
    '本机回放': 'Local replay',
    '已连接本机': 'Local service connected',
    '正在等状态台连接…': 'Waiting for the dashboard to connect…',
    '现在没人等你确认。': 'No one is waiting for you.',
    '方便时请确认一下': 'Please confirm when convenient',
    '静候确认': 'Awaiting confirmation',
    '上下文接近上限': 'Context nearing its limit',
    '上下文即将用满': 'Context almost full',
    '工位提示': 'Desk reminder',
    '等待状态台重连…': 'Waiting for the dashboard to reconnect…',
    '画面已上传 · 未确认实屏显示': 'Frame uploaded · device display not confirmed',
    '投送中断，正在重试…': 'Casting interrupted, retrying…',
    '投送已结束': 'Casting ended',
    '画面超过 64 KiB，已跳过该帧。': 'Frame exceeded 64 KiB and was skipped.',
    '恢复失败，请重试': 'Resume failed, try again',
    '后台投送暂不可用': 'Background casting unavailable',
    '后台模拟帧已上传': 'Background rehearsal frame uploaded',
    '后台模拟投送尚未启动': 'Background rehearsal casting has not started',
    '海湾模拟帧已上传': 'Bay rehearsal frame uploaded',
    '投送和手动预览不投送。回到实时页后可重新开启。': 'Rehearsal and manual preview do not cast. Return to live to restart.',
    '另一间工作间正在投送，请先在原窗口停止。': 'Another studio window is casting. Stop it there first.',
    '请先连接实时状态并退出试演。': 'Connect live status and leave rehearsal first.',
    '等待本机服务，稍后重试…': 'Waiting for the local service, retrying…',
    '正在恢复投送…': 'Resuming casting…',
    '回放帧已上传 · 未连接实屏': 'Rehearsal frame uploaded · no device connected',
    '刚刚': 'just now',
    '中文': '中文',
    'English': 'English'
  };
  const patterns = [
    [/^(\d+) 位入住\s*·\s*(\d+) 位待确认$/, m => `${m[1]} residents · ${m[2]} waiting`],
    [/^已选 (\d+) \/ 4(?: · (.+))?$/, m => `Selected ${m[1]} / 4${m[2] === '取消一位即可更换' ? ' · uncheck one to change' : m[2] === '按选择顺序入住' ? ' · admitted in selection order' : ''}`],
    [/^可选 (\d+) 个 · (\d+) 个有状态 · (\d+) 个仅检测到进程(.*)$/, m => `${m[1]} available · ${m[2]} reporting status · ${m[3]} process only${m[4]}`],
    [/^(\d+) 个活跃来源$/, m => `${m[1]} active sources`],
    [/^(\d+) 个来源$/, m => `${m[1]} sources`],
    [/^(.+) 的近况$/, m => `${translateCore(m[1])} overview`],
    [/^(\d+) 秒$/, m => `${m[1]}s`],
    [/^(\d+) 分钟$/, m => `${m[1]}m`],
    [/^(\d+) 小时 (\d+) 分钟$/, m => `${m[1]}h ${m[2]}m`],
    [/^(.+) · (\d+) 秒$/, m => `${translateCore(m[1])} · ${m[2]}s`],
    [/^(.+) 等你确认 · (.+)$/, m => `${translateCore(m[1])} is waiting · ${translateCore(m[2])}`],
    [/^(.+) · (刚刚|\d+ 秒|\d+ 分钟|\d+ 小时 \d+ 分钟)$/, m => `${translateCore(m[1])} · ${translateCore(m[2])}`],
    [/^已检测到应用，暂时无法判断具体任务。收到状态后自动切换。$/, () => 'App detected, but the task is not available yet. It will follow reported status.'],
    [/^已检测到 (.+)$/, m => `Detected ${m[1]}`]
  ];
  function translateCore(core) {
    if (Object.prototype.hasOwnProperty.call(exact, core)) return exact[core];
    for (const [re, fn] of patterns) {
      const m = core.match(re);
      if (m) return fn(m);
    }
    return core;
  }
  function t(text) {
    if (lang !== 'en' || typeof text !== 'string') return text;
    const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!m || !m[2]) return text;
    return m[1] + translateCore(m[2]) + m[3];
  }
  const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
  const SKIP = 'script,style,noscript,textarea,code,[data-i18n-skip]';
  function skip(node) {
    return !node || node.nodeType !== 1 ? !node || !node.parentElement || !!node.parentElement.closest(SKIP) : !!node.closest(SKIP);
  }
  function textNode(node) {
    if (skip(node)) return;
    const next = t(node.nodeValue);
    if (next !== node.nodeValue) node.nodeValue = next;
  }
  function attrs(el) {
    if (skip(el)) return;
    for (const name of ATTRS) {
      if (!el.hasAttribute || !el.hasAttribute(name)) continue;
      const value = el.getAttribute(name);
      const next = t(value);
      if (next !== value) el.setAttribute(name, next);
    }
  }
  function subtree(node) {
    if (!node) return;
    if (node.nodeType === 3) { textNode(node); return; }
    if (node.nodeType !== 1 && node.nodeType !== 11) return;
    if (node.nodeType === 1) { attrs(node); if (node.matches(SKIP)) return; }
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let current;
    while ((current = walker.nextNode())) {
      if (current.nodeType === 3) textNode(current);
      else if (current.nodeType === 1) attrs(current);
    }
  }
  function start() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    if (lang !== 'en') return;
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'characterData') textNode(record.target);
        else if (record.type === 'attributes') attrs(record.target);
        else record.addedNodes.forEach(subtree);
      }
    }).observe(document.documentElement, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
    subtree(document.body);
  }
  function set(value) {
    const next = value === 'en' ? 'en' : 'zh';
    try { localStorage.setItem(KEY, next); } catch {}
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    location.href = url.href;
  }
  const api = {
    get lang() { return lang; },
    t,
    set,
    toggle() { set(lang === 'en' ? 'zh' : 'en'); }
  };
  window.I18n = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
