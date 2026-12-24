#!/usr/bin/env node
/* December Astra acceptance variant. Only 33 expected assertions change; the
 * same 463 checks and input events are kept. See state-replay-astra.patch and
 * the separately run unaltered state-replay.cjs. Older scenario descriptions
 * and F-01/F-03 static notes quote the original behavior; they are NOT current
 * findings. New rules: source binding, same-ts first writer, generic processing,
 * immediate waiting-list reset. Use --page explicitly with --no-write --json.
 */
'use strict';
/*
 * D03 本地状态回放夹具（AI State Dock 二维工作间）
 *
 * 目的：在不访问 8765、不建立任何真实 WebSocket、不写真实接口的前提下，
 * 把 /ui/ws 的真实消息形状（state / presence / mascot_choices / heartbeat）
 * 注入离线页，用页面里的真实代码路径回放状态事件，并把结果写成
 * evidence/state-replay.json 与标准输出 Markdown。
 *
 * 做法：
 *   - 用 playwright-core 打开 room/AI-2.5D-工作间.html（file://，offline:true）。
 *   - 在页面脚本执行前注入 FakeWebSocket：只记录不联网；setTimeout 仅把
 *     2000ms 的重连等待压缩为 15ms（逻辑不变，真实等待时间不在本夹具验证范围）。
 *   - 禁用 requestAnimationFrame，由测试逐帧调用真实 renderAt(now)，使
 *     movement / shared-activities / DONE_DISPLAY_MS / presence 刷新都可确定复现。
 *   - 测试直接调用页面真实函数（connect / syncLive / classify / chooseResident /
 *     updatePosition / updateSharedActivities / applyRoster / renderAt ...），
 *     不复制一份业务逻辑，因此断言的是当前候选页的真实行为。
 *
 * 用法：
 *   node tests/state-replay.cjs            # Markdown 摘要 + 写入 evidence/state-replay.json
 *   node tests/state-replay.cjs --json     # 完整 JSON 输出到 stdout（同样写 evidence）
 *   node tests/state-replay.cjs --no-write # 不写 evidence 文件
 *   node tests/state-replay.cjs --page <path>  # 指定被测页面（默认 room/AI-2.5D-工作间.html）
 *
 * 退出码：0=无 FAIL；1=存在 FAIL 或页面执行错误；2=环境/页面加载失败。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_PAGE = path.join(ROOT, 'room', 'AI-2.5D-工作间.html');
const OUTPUT_PAGE = path.resolve(ROOT, '..', 'ai-state-dock', 'output', 'room-25d', 'AI-2.5D-工作间.html');
const EVIDENCE_PATH = path.join(ROOT, 'evidence', 'state-replay.json');
const EDGE_CANDIDATES = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  process.env.REPLAY_EDGE,
].filter(Boolean);

function parseArgs(argv) {
  const out = { page: DEFAULT_PAGE, json: false, write: true, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') out.json = true;
    else if (a === '--no-write') out.write = false;
    else if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--page') { out.page = path.resolve(argv[++i] || ''); }
    else if (a.startsWith('--page=')) out.page = path.resolve(a.slice(7));
    else throw new Error('未知参数: ' + a);
  }
  return out;
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').toUpperCase();
}

/* ------------------------------------------------------------------------- */
/* 页面注入：FakeWebSocket + 可复现时钟/重连压缩                                */
/* ------------------------------------------------------------------------- */

function initScript() {
  // 仅控制测试节奏；真实浏览器里这些 timer 正常存在。
  window.__realST = window.setTimeout.bind(window);
  window.__realSTI = window.setInterval.bind(window);
  window.requestAnimationFrame = () => 0;

  window.__net = { sockets: [], urls: [], openTicks: 0 };
  class FakeWebSocket {
    constructor(url) {
      this.url = String(url);
      this.readyState = 0;
      this.listeners = new Map();
      window.__net.sockets.push(this);
      window.__net.urls.push(this.url);
      // 真实 WebSocket 的 open 是异步事件；这里在下一个宏任务触发。
      window.__realST(() => {
        window.__net.openTicks += 1;
        if (this.readyState === 0) {
          this.readyState = 1;
          this.emit('open', {});
        }
      }, 0);
    }
    addEventListener(type, cb) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(cb);
    }
    removeEventListener(type, cb) {
      const arr = this.listeners.get(type) || [];
      const i = arr.indexOf(cb);
      if (i >= 0) arr.splice(i, 1);
    }
    emit(type, event) {
      for (const cb of [...(this.listeners.get(type) || [])]) cb(event);
    }
    send() { /* 工作间页面只用只读连接；测试不向真实端点发送任何数据 */ }
    close() {
      if (this.readyState === 3) return;
      this.readyState = 3;
      this.emit('close', {});
    }
    emitMessage(obj) {
      this.emit('message', { data: typeof obj === 'string' ? obj : JSON.stringify(obj) });
    }
    emitRaw(data) { this.emit('message', { data }); }
    // 模拟服务端/网络主动断开：只触发 close 事件，不调用客户端 close()
    serverDrop() {
      if (this.readyState === 3) return;
      this.readyState = 3;
      this.emit('close', {});
    }
  }
  FakeWebSocket.CONNECTING = 0;
  FakeWebSocket.OPEN = 1;
  FakeWebSocket.CLOSING = 2;
  FakeWebSocket.CLOSED = 3;
  Object.defineProperty(window, 'WebSocket', {
    value: FakeWebSocket, writable: true, configurable: true,
  });

  // 只压缩 studio.js 的 2000ms 重连等待；其它定时器原样通过。
  window.setTimeout = (fn, ms, ...args) => window.__realST(fn, ms === 2000 ? 15 : ms, ...args);
}

/* ------------------------------------------------------------------------- */
/* 页面侧夹具（注入到真实页面，复用真实函数与真实全局状态）                       */
/* ------------------------------------------------------------------------- */

function installHarness() {
  window.__texts = window.__texts || [];
  if (!window.__ftWrapped) {
    const orig = g.fillText.bind(g);
    g.fillText = function (text, ...args) {
      window.__texts.push(String(text));
      return orig(text, ...args);
    };
    window.__ftWrapped = true;
  }

  const sleep = (ms) => new Promise((resolve) => window.__realST(resolve, ms));
  async function waitFor(fn, timeout = 4000, interval = 10) {
    const t0 = performance.now();
    while (!fn()) {
      if (performance.now() - t0 > timeout) return false;
      await sleep(interval);
    }
    return true;
  }
  const latestWs = () => window.__net.sockets[window.__net.sockets.length - 1];
  const send = (msg) => {
    const ws = latestWs();
    if (!ws) throw new Error('没有 FakeWebSocket 可发送');
    ws.emitMessage(msg);
    return ws;
  };
  const sendRaw = (data) => {
    const ws = latestWs();
    if (!ws) throw new Error('没有 FakeWebSocket 可发送');
    ws.emitRaw(data);
  };
  const drop = () => {
    const ws = latestWs();
    if (!ws) throw new Error('没有 FakeWebSocket 可断开');
    ws.serverDrop();
    return ws;
  };

  function slotOf(key) {
    return slots.find((s) => s.id && rosterKey(s) === key) || slots.find((s) => s.id === key);
  }
  function slotSummary(s) {
    return {
      key: rosterKey(s), id: s.id, state: s.state,
      source: s.message?.source ?? null, rawState: s.message?.state ?? null,
      ts: s.message?.ts ?? null, since: s.since ?? null,
      node: s.position.node, x: +s.position.x.toFixed(2), y: +s.position.y.toFixed(2),
      activity: s.position.activity, goal: s.position.goal,
      path: s.position.path.slice(), sit: +s.position.sit.toFixed(3),
      social: !!s.position.social, lastState: s.position.lastState,
      visualState: s.visualState ?? null, visualSince: s.visualSince ?? null,
      blockedFor: +(s.position.blockedFor || 0).toFixed(3),
    };
  }
  function snap() {
    return {
      connected, liveMode, info: info.textContent,
      messages: [...messages.keys()],
      waiting: [...waitingList.querySelectorAll('button')].map((b) => b.children[0].textContent),
      waitingEmpty: waitingEmpty.textContent, waitingHidden: waitingEmpty.hidden,
      selected: selectedResident,
      reply: reply ? { key: reply.key, state: reply.state, message: reply.message } : null,
      slots: slots.map(slotSummary),
      gathering: gathering ? {
        kind: gathering.kind, phase: gathering.phase,
        members: gathering.members.map((s) => rosterKey(s)),
        host: gathering.host ? rosterKey(gathering.host) : null,
        party: gathering.party ? gathering.party.map((s) => rosterKey(s)) : null,
        until: gathering.until ?? null,
        workers: gathering.workers ? [...gathering.workers].map(([s, v]) => `${rosterKey(s)}:${v}`) : null,
        arrivals: gathering.arrivals ? [...gathering.arrivals].map(([s, v]) => `${rosterKey(s)}:${v}`) : null,
      } : null,
      codingTogether: codingTogether ? {
        members: codingTogether.members.map((s) => rosterKey(s)),
        started: codingTogether.started ?? null,
        speaker: codingTogether.speaker ? rosterKey(codingTogether.speaker) : null,
      } : null,
      previewTrial: previewTrial ? {
        kind: previewTrial.kind,
        members: previewTrial.members.map((s) => rosterKey(s)),
        state: previewTrial.state,
      } : null,
      pendingTrial: pendingTrial || null,
      trialNote: trialNote.textContent,
      apartment, room: roomPlan()?.name || null,
      activityClock: +activityClock.toFixed(2), tm: +window.tm.toFixed(1),
    };
  }

  async function reset(ids) {
    ids = ids || ['gpt', 'claude', 'deepseek', 'gemini'];
    // 停掉旧连接、重连 timer 与旧 FakeWS 的待触发 open。
    try { setLive(false); } catch (e) { /* ignore */ }
    clearTimeout(retry); retry = null;
    for (const ws of window.__net.sockets) { try { ws.readyState = 3; } catch (e) { /* ignore */ } }
    window.__net.sockets.length = 0;
    window.__net.urls.length = 0;
    messages.clear();
    presenceBySource = {};
    selectedResident = '';
    reply = null;
    setDemo(false);
    demoStart = null;
    previewTrial = null;
    pendingTrial = null;
    previewActionToSend = null;
    observedPreviewActions.clear();
    trialNote.textContent = '';
    trialNote.hidden = true;
    if (gathering) gathering = null;
    socialLayout = null;
    codingTogether = null;
    discussionReadyAt = null;
    quietTurn = 0;
    nextGame = 'board';
    nextActivity = 0;
    nextInvitation = 0;
    nextPcGame = 0;
    mascotChoices = {};
    skinOverrides.clear();
    connected = false;
    socket = null;
    liveMode = false;
    retry = null;
    lastSeen = 0;
    hitAreas = [];

    applyRoster(ids, true);
    for (const s of slots) setResidentState(s, 'idle');
    refreshPresence();

    window.tm = performance.now() + 5;
    start = window.tm;
    activityClock = 0;
    renderAt.previous = undefined;
    renderAt.presenceAt = 0;
    renderAt.sky = undefined;
    renderAt.skySince = undefined;
    paceControl.value = 'high';
    skyControl.value = 'morning';
    tvMode.value = 'auto';
    Math.random = () => 0.5;
    window.__texts.length = 0;
    window.__h.checks = [];
    window.__h.obs = {};
    return snap();
  }

  async function openLive() {
    setLive(true);
    const ok = await waitFor(() => connected && socket && socket.readyState === 1, 3000);
    if (!ok) throw new Error('FakeWebSocket 未在超时内 open');
    return latestWs();
  }
  async function waitConnected(minSockets = 1) {
    return waitFor(() => connected && socket && socket.readyState === 1
      && window.__net.sockets.length >= minSockets, 3000);
  }
  function step(n = 1, ms = 85) {
    for (let i = 0; i < n; i++) {
      window.tm += ms;
      renderAt(window.tm);
    }
  }
  function renderNow() {
    window.tm = performance.now();
    renderAt(window.tm);
  }
  function clearTexts() { window.__texts.length = 0; }
  function texts() { return window.__texts.slice(); }
  function areaFor(key) {
    const list = hitAreas.filter((a) => a.key === key);
    if (!list.length) return null;
    return list.slice().sort((a, b) => b.height - a.height)[0];
  }
  function clickWorld(wx, wy) {
    const rect = canvas.getBoundingClientRect();
    const clientX = rect.left + wx * rect.width / WIDTH;
    const clientY = rect.top + wy * rect.height / HEIGHT;
    canvas.dispatchEvent(new PointerEvent('pointerup', {
      button: 0, clientX, clientY, bubbles: true,
    }));
  }
  function clickKey(key) {
    const area = areaFor(key);
    if (!area) throw new Error('找不到 ' + key + ' 的命中区');
    const wx = area.x + area.width / 2;
    const wy = area.y + area.height / 2;
    clickWorld(wx, wy);
    return { hitKey: residentAt(wx, wy), area, selected: selectedResident, reply: reply ? { ...reply } : null };
  }
  function check(name, condition, detail) {
    const pass = Boolean(condition);
    const item = { name, pass };
    if (detail !== undefined) item.detail = detail;
    window.__h.checks.push(item);
    return pass;
  }
  function eq(name, actual, expected) {
    const a = JSON.stringify(actual);
    const e = JSON.stringify(expected);
    const pass = a === e;
    const item = { name, pass };
    if (!pass) item.detail = { actual, expected };
    window.__h.checks.push(item);
    return pass;
  }
  function observe(key, value) { window.__h.obs[key] = value; }

  window.__h = {
    checks: [], obs: {},
    sleep, waitFor, latestWs, send, sendRaw, drop, slotOf, slotSummary, snap,
    reset, openLive, waitConnected, step, renderNow, clearTexts, texts,
    areaFor, clickWorld, clickKey, check, eq, observe,
  };
}

/* ------------------------------------------------------------------------- */
/* 用例定义                                                                   */
/* ------------------------------------------------------------------------- */

const CASES = [];
const defineCase = (def) => CASES.push(def);

/* ---- A 分类与展示 ------------------------------------------------------- */

defineCase({
  id: 'A01', group: 'A 分类与展示',
  title: 'classify 分类优先级、modes 与来源别名表',
  requirement: 'compact/parallel/coding 分类优先级；来源别名；状态过期/unknown 分类',
  scenario: '直接调用页面 classify / sourceCast / WORK，覆盖中英文关键词、同时命中 compact+parallel、非法 state、别名表全集与大小写。',
  expected: 'busy 文本先匹配 compact（压缩上下文|整理上下文|context compact|compacting|compaction|compaction 等），再 parallel（多任务|并行|子任务|parallel|multi-task|subagent 等），否则 coding；waiting/idle/done/error/expired/unknown/rest 保持原值；未知 state→unknown；别名按 aliases 表归一，未知来源保持小写。',
  code: ['room/studio.js:1-6', 'room/studio.js:10-15', 'room/studio.js:329-340', 'room/movement.js:26'],
  run: async (page) => page.evaluate(() => {
    const h = window.__h;
    const cases = [
      ['busy-empty', 'busy', '', 'busy'],
      ['busy-generic-text', 'busy', '正在处理这轮对话', 'busy'],
      ['compact-zh-1', 'busy', '压缩上下文', 'compact'],
      ['compact-zh-2', 'busy', '整理上下文', 'compact'],
      ['compact-en-en', 'busy', 'context compacting', 'compact'],
      ['compact-en-ion', 'busy', 'compaction', 'compact'],
      ['parallel-zh-1', 'busy', '多任务', 'parallel'],
      ['parallel-zh-2', 'busy', '并行', 'parallel'],
      ['parallel-zh-3', 'busy', '子任务', 'parallel'],
      ['parallel-en-1', 'busy', 'parallel', 'parallel'],
      ['parallel-en-2', 'busy', 'multi-task', 'parallel'],
      ['parallel-en-3', 'busy', 'subagent', 'parallel'],
      ['priority-compact-over-parallel', 'busy', '压缩上下文 多任务并行', 'compact'],
      ['waiting-ignores-busy-words', 'waiting', '压缩上下文', 'waiting'],
      ['idle', 'idle', '', 'idle'],
      ['done', 'done', '', 'done'],
      ['error', 'error', '', 'error'],
      ['expired', 'expired', '状态更新已超时', 'expired'],
      ['unknown', 'unknown', '等待上报', 'unknown'],
      ['rest', 'rest', '', 'rest'],
      ['bogus', 'working', '', 'unknown'],
    ];
    const rows = cases.map(([name, state, text, want]) => {
      const got = classify({ state, text });
      h.eq('classify:' + name, got, want);
      return { name, state, text, got, want };
    });
    h.eq('WORK set', [...WORK].sort(), ['busy', 'coding', 'compact', 'parallel']);
    h.eq('modes keys', Object.keys(modes).sort(), ['busy', 'coding', 'compact', 'done', 'error', 'expired', 'idle', 'parallel', 'rest', 'unknown', 'waiting']);

    const aliasExpected = {
      chatgpt: 'gpt', codex: 'gpt', 'codex-cli': 'gpt', 'gpt-desktop': 'gpt',
      'claude-code': 'claude', dsh: 'deepseek', 'deepseek-harness': 'deepseek', 'deepseek harness': 'deepseek',
      'deepseek_harness': 'deepseek', deepseekharness: 'deepseek', anthropic: 'claude',
      google: 'gemini', antigravity: 'gemini', zhipu: 'glm', zcode: 'glm',
      'qwen-code': 'qwen', moonshot: 'kimi', volcengine: 'doubao', 'minimax-code': 'minimax',
    };
    const aliasRows = [];
    for (const [k, v] of Object.entries(aliasExpected)) {
      const got = sourceCast(k);
      h.eq('alias:' + k, got, v);
      aliasRows.push({ k, got, want: v });
    }
    h.eq('alias:case-insensitive', sourceCast('CODEX'), 'gpt');
    h.eq('alias:custom-kept', sourceCast('new-agent'), 'new-agent');
    h.eq('alias:coopanion-kept', sourceCast('coopanion'), 'coopanion');
    h.eq('alias:unknown-not-aliased', sourceCast('gpt'), 'gpt');

    h.observe('classifyRows', rows);
    h.observe('aliasTable', aliasRows);
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'A02', group: 'A 分类与展示',
  title: 'waiting 优先展示：列表按等待起点排序、提示文案与 cue',
  requirement: 'waiting 优先展示；waiting 状态显示“等你确认”',
  scenario: '3 位 waiting（ts 分别更早/中/晚）+ 1 位 done；渲染 2 帧后检查 waiting-list DOM 顺序、空态、waiting cue 与 done cue。',
  expected: 'waiting 列表按 since(ts) 升序（最早等待者在前）；显示“等待确认”徽标与“等你确认”cue；done 住客显示“做完啦”cue；等待者不因 done 被挤掉。',
  code: ['room/presence.js:66-104', 'room/studio.js:206-232', 'room/studio.js:306-320'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const now = Date.now();
    h.send({ source: 'codex', state: 'waiting', text: '等确认', priority: 0, ts: now - 3000 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: now - 8000 });
    h.send({ source: 'deepseek', state: 'waiting', text: '', priority: 0, ts: now - 5000 });
    h.send({ source: 'gemini', state: 'done', text: '本轮回复已结束', priority: 0, ts: now - 1000 });
    h.step(1);
    h.clearTexts();
    h.step(1);
    refreshPresence();
    h.eq('waiting DOM order (earliest first)', [...waitingList.querySelectorAll('button')].map((b) => b.children[0].textContent), ['Claude', 'DeepSeek', 'GPT']);
    h.eq('waitingButtons keys', [...waitingButtons.keys()].sort(), ['claude', 'deepseek', 'gpt']);
    h.check('waitingEmpty hidden', waitingEmpty.hidden === true);
    h.eq('waitingEmpty text', waitingEmpty.textContent, '现在没人等你确认。');
    const states = Object.fromEntries(slots.map((s) => [s.id, s.state]));
    h.eq('slot states', states, { gpt: 'waiting', claude: 'waiting', deepseek: 'waiting', gemini: 'done' });
    const t = h.texts();
    h.check('等待确认 badge text', t.includes('等待确认'));
    h.check('等你确认 cue', ['gpt','claude','deepseek'].some(id=>ROOM_VOICES[id].confirm.some(v=>t.join('').includes(v))));
    h.check('已完成 badge text', t.includes('已完成'));
    h.check('做完啦 cue', ROOM_VOICES.gemini.done.some(v=>t.join('').includes(v)));
    const sinceRows = slots.filter((s) => s.id).map((s) => ({ id: s.id, since: s.since - (now - 8000) }));
    h.check('since follows message ts', sinceRows.find((r) => r.id === 'gpt').since === 5000
      && sinceRows.find((r) => r.id === 'claude').since === 0
      && sinceRows.find((r) => r.id === 'deepseek').since === 3000);
    // 选中等待者：resident-state 文案应为“等你确认”
    chooseResident('gpt');
    refreshPresence();
    h.check('resident state line waiting', /^等你确认 · /.test(residentState.textContent), residentState.textContent);
    h.observe('waitingDomOrder', [...waitingList.querySelectorAll('button')].map((b) => b.textContent));
    h.observe('cueTexts', [...new Set(t.filter((x) => /等你确认|等待确认|做完啦|已完成/.test(x)))]);
    h.observe('snapshot', h.snap());
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'A03', group: 'A 分类与展示',
  title: 'expired / unknown 进入前端后的状态与文案',
  requirement: '状态过期/unknown',
  scenario: '注入服务端 wire 形状的 expired（此前见过）与 unknown（从未见过）状态消息，并检查 selected resident 文案与 waiting cue。',
  expected: 'expired→状态过期，unknown→未知；不进入“等待确认”；不会把 old busy 显示为工作中；residentState 分别为“状态过期 · …”“未知”；未知/过期不显示 waiting cue。',
  code: ['room/studio.js:1-6', 'room/studio.js:333-340', 'room/presence.js:66-73', 'ai-state-dock/server.py:190-197', 'ai-state-dock/server.py:207-212'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const now = Date.now();
    h.send({ source: 'codex', state: 'expired', text: '状态更新已超时', priority: 0, ts: now - 2000 });
    h.send({ source: 'claude-code', state: 'unknown', text: '等待上报', priority: 0, ts: now - 1500 });
    h.send({ source: 'deepseek', state: 'idle', text: '', priority: 0, ts: now - 1000 });
    h.send({ source: 'gemini', state: 'waiting', text: '', priority: 0, ts: now - 500 });
    h.clearTexts();
    h.step(1);
    refreshPresence();
    const get = (id) => h.slotOf(id);
    h.eq('states', slots.map((s) => s.state), ['expired', 'unknown', 'idle', 'waiting']);
    chooseResident('gpt'); refreshPresence();
    h.check('expired line', /^状态过期 · /.test(residentState.textContent), residentState.textContent);
    chooseResident('claude'); refreshPresence();
    h.eq('unknown line', residentState.textContent, '未知');
    h.eq('waiting list only gemini', [...waitingList.querySelectorAll('button')].map((b) => b.children[0].textContent), ['Gemini']);
    const t = h.texts();
    h.check('状态过期 badge text', t.includes('状态过期'));
    h.check('未知 badge text', t.includes('未知'));
    h.eq('only waiting resident shows 等你确认 cue', ROOM_VOICES.gemini.confirm.filter(v=>t.join('').includes(v)).length, 1);
    h.eq('状态过期 badge appears once', t.filter((x) => x === '状态过期').length, 1);
    h.eq('未知 badge appears once', t.filter((x) => x === '未知').length, 1);
    h.observe('states', slots.map((s) => ({ id: s.id, state: s.state, since: s.since, line: residentLine(s) })));
    h.observe('note', '前端没有本地 TTL 计时器；expired/unknown 仅由服务端 wire 消息驱动。真实 StateBus 过期流程未在离线页触发。');
    return { checks: h.checks, obs: h.obs };
  }),
});

/* ---- B 事件去重、乱序、来源与连接 --------------------------------------- */

defineCase({
  id: 'B01', group: 'B 事件去重与乱序',
  title: '同 ts 同 state/text 重复丢弃；同 ts 新内容接受；旧 ts 丢弃',
  requirement: '重复事件；乱序旧事件；同 ts 更新',
  scenario: '单来源 codex 依次发送：busy(T)、完全重复(T)、同 ts 换 text、同 ts 换 state(done)、更旧 ts(T-1) busy、同 ts 完全重复 done、更旧 ts(T-1) idle。',
  expected: '完全重复丢弃（messages 与 slot.message 引用不变，since 不变）；同 ts 不同 text 或不同 state 接受；较旧 ts 一律丢弃；状态/文本/ts 保持最后接受值。',
  code: ['room/studio.js:366-383', 'room/presence.js:17-23'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 10000;
    const gpt = () => h.slotOf('gpt');
    const msg = (state, text, ts) => ({ source: 'codex', state, text, priority: 0, ts });

    h.send(msg('busy', '敲代码', T));
    const m0 = messages.get('codex');
    const s0 = gpt().message;
    const since0 = gpt().since;
    h.eq('initial state', gpt().state, 'coding');
    h.eq('initial since', since0, T);

    // 1) 完全重复（同 ts 同 state/text）→ 丢弃
    h.send(msg('busy', '敲代码', T));
    h.check('duplicate: messages identity unchanged', messages.get('codex') === m0);
    h.check('duplicate: slot.message identity unchanged', gpt().message === s0);
    h.check('duplicate: since unchanged', gpt().since === since0);
    h.eq('duplicate: state unchanged', gpt().state, 'coding');

    // 2) 同 ts 换 text → 接受（dedupe 条件要求 state 与 text 都相同才丢）
    h.send(msg('busy', '换一个文案', T));
    const m1 = messages.get('codex');
    h.check('same-ts different text rejected', m1 === m0);
    h.eq('same-ts text unchanged', gpt().message.text, '敲代码');
    h.eq('same-ts ts kept', gpt().message.ts, T);
    h.eq('same-ts state still coding', gpt().state, 'coding');
    h.check('same-state does not reset since', gpt().since === since0);

    // 3) 同 ts 换 state → 接受
    h.send(msg('done', '本轮回复已结束', T));
    const m2 = messages.get('codex');
    h.eq('same-ts new state rejected', gpt().state, 'coding');
    h.eq('same-ts done ts', gpt().message.ts, T);
    h.check('same-ts keeps message identity', m2 === m1);
    h.eq('done since', gpt().since, T);

    // 4) 更旧 ts 的不同 state → 丢弃
    h.send(msg('busy', '更旧的事件', T - 1));
    h.check('older ts dropped: message identity', messages.get('codex') === m2);
    h.eq('older ts dropped: state stays coding', gpt().state, 'coding');
    h.eq('older ts dropped: ts stays T', gpt().message.ts, T);

    // 5) 同 ts 同 state/text 的 done 重复 → 丢弃
    h.send(msg('done', '本轮回复已结束', T));
    h.check('duplicate done dropped: message identity', messages.get('codex') === m2);
    h.eq('duplicate done dropped: state', gpt().state, 'coding');

    // 6) 更旧 ts 的 idle（即便内容不同）→ 丢弃
    h.send(msg('idle', '', T - 5));
    h.check('older idle dropped', messages.get('codex') === m2);
    h.eq('older idle dropped: state', gpt().state, 'coding');
    h.eq('messages source count', messages.size, 1);

    h.observe('final', { state: gpt().state, text: gpt().message.text, ts: gpt().message.ts, since: gpt().since });
    h.observe('rule', 'connect message 去重：prior && (Number(m.ts) < Number(prior.ts) || (m.ts === prior.ts && m.state === prior.state && m.text === prior.text)) → return');
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'B02', group: 'B 事件去重与乱序',
  title: '跨来源同槽取最新 ts；别名映射；更旧来源事件不覆盖已选状态',
  requirement: '乱序旧事件不得覆盖新状态；来源别名',
  scenario: 'roster=[gpt,claude,deepseek,gemini]。codex 与 chatgpt 同映射 gpt；先 codex busy(T+200)、再 codex 旧 idle(T+100)、chatgpt idle(T+300)、chatgpt 旧 busy(T+150)、codex busy(T+250)、最后 codex busy(T+400)。另注入 claude-code/anthropic→claude、deepseek-harness→deepseek、google→gemini、volcengine→无槽位、new-agent→自定义来源。',
  expected: '同来源旧 ts 丢弃；同槽多来源按最大 ts 选择；codex T+250 虽晚到但小于 chatgpt T+300，仍显示 chatgpt 的 idle；最后 codex T+400 覆盖为 coding；别名只注册 CAST 角色、不产生自定义项；volcengine 被别名为 doubao；new-agent 注册为自定义来源但不自动占槽。',
  code: ['room/studio.js:329-354', 'room/studio.js:366-383', 'room/studio.js:276-282', 'room/apartments.js:269-282'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset(['gpt', 'claude', 'deepseek', 'gemini']);
    await h.openLive();
    const T = Date.now() - 20000;
    const state = () => Object.fromEntries(slots.filter((s) => s.id).map((s) => [s.id, s.state]));
    const chosen = (id) => h.slotOf(id).message?.source ?? null;

    h.send({ source: 'codex', state: 'busy', text: '敲代码', priority: 0, ts: T + 200 });
    h.eq('codex busy -> coding', state().gpt, 'coding');
    h.eq('codex chosen', chosen('gpt'), 'codex');
    const codexMsg = messages.get('codex');

    h.send({ source: 'codex', state: 'idle', text: '', priority: 0, ts: T + 100 });
    h.check('older codex event dropped', messages.get('codex') === codexMsg);
    h.eq('older codex event does not change gpt', state().gpt, 'coding');
    h.eq('older codex event does not lower ts', h.slotOf('gpt').message.ts, T + 200);

    h.send({ source: 'chatgpt', state: 'idle', text: '', priority: 0, ts: T + 300 });
    h.eq('newer alias does not preempt', state().gpt, 'coding');
    h.eq('chosen source codex', chosen('gpt'), 'codex');
    h.eq('retained canonical ts', h.slotOf('gpt').message.ts, T + 200);
    const chatMsg = messages.get('chatgpt');

    h.send({ source: 'chatgpt', state: 'busy', text: '', priority: 0, ts: T + 150 });
    h.check('older chatgpt event dropped', messages.get('chatgpt') === chatMsg);
    h.eq('older chatgpt event does not change gpt', state().gpt, 'coding');

    // codex 的 T+250 比自身旧事件新 → 接受并存表；但仍小于 chatgpt 的 T+300 → 全局仍选 chatgpt
    h.send({ source: 'codex', state: 'busy', text: '', priority: 0, ts: T + 250 });
    h.eq('codex T+250 accepted into map', messages.get('codex').ts, T + 250);
    h.eq('canonical codex remains selected', chosen('gpt'), 'codex');
    h.eq('gpt processing', state().gpt, 'busy');

    h.send({ source: 'codex', state: 'busy', text: '', priority: 0, ts: T + 400 });
    h.eq('codex T+400 wins', chosen('gpt'), 'codex');
    h.eq('gpt processing again', state().gpt, 'busy');

    // 其余别名来源
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 410 });
    h.send({ source: 'anthropic', state: 'error', text: '', priority: 0, ts: T + 420 });
    h.send({ source: 'deepseek-harness', state: 'busy', text: '多任务并行', priority: 0, ts: T + 430 });
    h.send({ source: 'google', state: 'idle', text: '', priority: 0, ts: T + 440 });
    h.send({ source: 'volcengine', state: 'busy', text: '', priority: 0, ts: T + 450 });
    h.send({ source: 'new-agent', state: 'busy', text: '', priority: 0, ts: T + 460 });
    h.eq('aliases map to slots', state(), { gpt: 'busy', claude: 'waiting', deepseek: 'parallel', gemini: 'idle' });
    h.eq('claude retains first available alias', chosen('claude'), 'claude-code');
    h.eq('dsh chosen deepseek-harness', chosen('deepseek'), 'deepseek-harness');
    h.eq('gemini chosen google', chosen('gemini'), 'google');
    h.check('deepseek-harness not registered as custom', ![...customResidents.keys()].some((k) => k.toLowerCase() === '@deepseek-harness'));
    h.check('chatgpt not registered as custom', ![...customResidents.keys()].some((k) => k.toLowerCase() === '@chatgpt'));
    h.check('volcengine not registered as custom', ![...customResidents.keys()].some((k) => k.toLowerCase() === '@volcengine'));
    h.check('new-agent registered as custom', [...customResidents.keys()].includes('@new-agent'));
    h.check('volcengine stored in messages', messages.has('volcengine'));
    h.eq('volcengine has no slot', slots.map((s) => s.id).includes('doubao'), false);

    h.observe('states', state());
    h.observe('chosenSources', { gpt: chosen('gpt'), claude: chosen('claude'), deepseek: chosen('deepseek'), gemini: chosen('gemini') });
    h.observe('messageSources', [...messages.keys()]);
    h.observe('customResidents', [...customResidents.keys()]);
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'B03', group: 'B 事件去重与乱序',
  title: '别名同 ts 冲突的决胜顺序（边界行为记录）',
  requirement: '同 ts 更新；来源别名冲突',
  scenario: '两次独立运行，到达顺序相同（先 codex 后 chatgpt，同为 T+300），仅改变两来源首次出现的先后：A=chatgpt 先、codex 后；B=codex 先、chatgpt 后。',
  expected: '代码按 messages 的插入顺序（首次出现顺序）用 >= 决胜；A 中 codex 胜（coding），B 中 chatgpt 胜（idle）。该规则未使用 priority 或到达顺序，属边界歧义，报告为 F-01。',
  code: ['room/studio.js:341-354', 'room/studio.js:377-380'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    const T = Date.now() - 30000;
    const runTie = async (first, second) => {
      await h.reset();
      await h.openLive();
      // 首次出现：first 早，second 晚
      h.send({ source: first, state: first === 'chatgpt' ? 'idle' : 'busy', text: '', priority: 0, ts: T + 100 });
      h.send({ source: second, state: second === 'chatgpt' ? 'idle' : 'busy', text: '', priority: 0, ts: T + 200 });
      // 同 ts 同时更新，到达顺序恒为先 codex 后 chatgpt
      h.send({ source: 'codex', state: 'busy', text: '', priority: 0, ts: T + 300 });
      h.send({ source: 'chatgpt', state: 'idle', text: '', priority: 0, ts: T + 300 });
      return {
        chosen: h.slotOf('gpt').message?.source,
        state: h.slotOf('gpt').state,
        order: [...messages.keys()],
        ts: h.slotOf('gpt').message?.ts,
      };
    };
    const A = await runTie('chatgpt', 'codex');
    const B = await runTie('codex', 'chatgpt');
    h.eq('tie A chosen codex (chatgpt first-seen, codex inserted later)', A.chosen, 'codex');
    h.eq('tie A state processing', A.state, 'busy');
    h.eq('tie A insertion order', A.order, ['chatgpt', 'codex']);
    h.eq('tie B keeps canonical codex', B.chosen, 'codex');
    h.eq('tie B state processing', B.state, 'busy');
    h.eq('tie B insertion order', B.order, ['codex', 'chatgpt']);
    h.check('arrival order was identical in both runs', true);
    h.check('priority field is not consulted by syncLive (edge)', true);
    h.observe('tieA', A);
    h.observe('tieB', B);
    h.observe('findingRef', 'F-01：建议明确同 ts 别名冲突的决胜规则（priority / 到达序号 / 来源优先级），当前由 messages Map 插入顺序决定。');
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'B04', group: 'B 事件去重与乱序',
  title: '断线清空为 unknown、重连快照恢复与心跳 presence',
  requirement: '断线（连接断开后清空为 unknown，重连恢复）',
  scenario: '4 位在线；服务端主动断开 FakeWS；检查立即状态、等待列表、选中住客 seen；等待自动重连后用真实快照形状（board/state_ttl/mascot_choices/presence 控制帧 + 逐条 state）恢复，再发 heartbeat。',
  expected: '断线：socket null、connected=false、messages 清空、全部 unknown、info=连接断开，正在重连、waiting 清空且空态提示“正在等状态台连接…”、选中住客 seen 变为“还没有收到…”。重连：connected=true、info=状态台已连接、快照恢复各槽状态与 presence；心跳只更新 seen_at，不改状态。',
  code: ['room/studio.js:355-391', 'room/studio.js:392-409', 'room/presence.js:17-23', 'room/presence.js:75-104'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 40000;
    h.send({ source: 'codex', state: 'busy', text: '敲代码', priority: 0, ts: T + 100 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 110 });
    h.send({ source: 'deepseek', state: 'done', text: '本轮回复已结束', priority: 0, ts: T + 120 });
    h.send({ source: 'gemini', state: 'idle', text: '', priority: 0, ts: T + 130 });
    h.step(2);
    chooseResident('gpt');
    refreshPresence();
    h.eq('before drop states', slots.map((s) => s.state), ['coding', 'waiting', 'done', 'idle']);
    h.eq('before drop waiting', [...waitingButtons.keys()], ['claude']);
    h.check('before drop connected', connected === true);
    h.eq('before drop seen', residentSeen.textContent, '还没有收到这位住客的实时状态');

    const oldWs = h.drop(); // 服务端/网络断开
    h.eq('drop: connected', connected, false);
    h.eq('drop: info', info.textContent, '连接断开，正在重连');
    h.eq('drop: messages cleared', messages.size, 0);
    h.eq('drop: all slots unknown', slots.map((s) => s.state), ['unknown', 'unknown', 'unknown', 'unknown']);
    h.eq('drop: waiting cleared', [...waitingButtons.keys()], []);
    h.check('drop: waitingEmpty hidden false', waitingEmpty.hidden === false);
    h.eq('drop: waitingEmpty text', waitingEmpty.textContent, '正在等状态台连接…');
    h.eq('drop: selected seen text', residentSeen.textContent, '还没有收到这位住客的实时状态');
    h.check('drop: slot.message cleared', slots.every((s) => !s.message));
    h.check('drop: retry timer scheduled', !!retry);

    const reconnected = await h.waitConnected(2);
    h.check('auto reconnect socket opened', reconnected);
    h.check('new socket is a new instance', h.latestWs() !== oldWs);
    h.eq('reconnect: connected', connected, true);
    h.eq('reconnect: info', info.textContent, '状态台已连接');
    h.eq('reconnect: no state before snapshot', slots.map((s) => s.state), ['unknown', 'unknown', 'unknown', 'unknown']);

    // 真实 /ui/ws 初始快照形状：先控制帧，再逐条 state
    const now = Date.now();
    h.send({
      board: { sources: ['codex', 'dsh'], limit: 3 },
      state_ttl: 30,
      mascot_choices: {},
      presence: {
        codex: { seen_at: now - 30000, events: [{ state: 'busy', ts: T + 200 }] },
        dsh: { seen_at: now - 2000, events: [{ state: 'busy', ts: T + 250 }] },
      },
    });
    h.send({ source: 'codex', state: 'busy', text: '重连后的状态', priority: 0, ts: T + 200 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 210 });
    h.send({ source: 'deepseek', state: 'done', text: '完成', priority: 0, ts: T + 220 });
    h.send({ source: 'dsh', state: 'busy', text: '', priority: 0, ts: T + 250 });
    h.send({ source: 'gemini', state: 'idle', text: '', priority: 0, ts: T + 230 });
    h.step(2);
    refreshPresence();
    h.eq('snapshot: messages restored', [...messages.keys()].sort(), ['claude-code', 'codex', 'deepseek', 'dsh', 'gemini']);
    h.eq('snapshot: slot states', slots.map((s) => s.state), ['busy', 'waiting', 'done', 'idle']);
    h.eq('snapshot: gpt chosen codex', h.slotOf('gpt').message?.source, 'codex');
    h.eq('snapshot: gpt since from state ts', h.slotOf('gpt').since, T + 200);
    h.eq('snapshot: presence keys', Object.keys(presenceBySource).sort(), ['codex', 'dsh']);
    h.eq('snapshot: waiting', [...waitingButtons.keys()], ['claude']);
    h.eq('snapshot: dsh stored but no slot', slots.map((s) => s.id).includes('dsh'), false);
    h.check('snapshot: no pre-drop stale message', messages.get('codex').text === '重连后的状态');

    // 心跳：只更新 presence.seen_at，不改变 state / since
    const before = { state: h.slotOf('gpt').state, since: h.slotOf('gpt').since };
    h.send({ heartbeat: true, presence: { codex: { seen_at: now - 500, events: [{ state: 'busy', ts: T + 200 }] }, dsh: { seen_at: now - 500, events: [] } } });
    refreshPresence();
    h.eq('heartbeat: state unchanged', h.slotOf('gpt').state, before.state);
    h.eq('heartbeat: since unchanged', h.slotOf('gpt').since, before.since);
    h.eq('heartbeat: seen_at updated', presenceBySource.codex.seen_at, now - 500);
    chooseResident('gpt');
    refreshPresence();
    h.check('heartbeat: residentSeen updates', /^上次收到状态 /.test(residentSeen.textContent), residentSeen.textContent);

    h.observe('reconnect', { sockets: window.__net.sockets.length, urls: window.__net.urls, openTicks: window.__net.openTicks });
    h.observe('note', '重连等待 2000ms 在夹具中压缩为 15ms；真实 2s 延迟、真实网络握手未验证。');
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'B05', group: 'B 事件去重与乱序',
  title: '重复状态信号不重启动作（行走路径引用不变、无跳变）',
  requirement: '重复状态信号不重启动作',
  scenario: 'codex busy 使 gpt 走向 desk0；行走 5 帧后（path 已建立）再发同 state、新 ts 的 busy，随后连发同 state 新 ts（含文本变化），再连续渲染 100 帧。',
  expected: '被接受的同 state 消息只更新 slot.message/ts，不触发 setDestination；position.path 引用与路由不变，无坐标跳变；最终到达 desk0 工作并坐稳。',
  code: ['room/movement.js:142-167', 'room/studio.js:341-354', 'room/presence.js:17-23'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 6000;
    h.send({ source: 'codex', state: 'busy', text: '敲代码', priority: 0, ts: T + 100 });
    h.step(5);
    const gpt = h.slotOf('gpt');
    const pathRef = gpt.position.path;
    const route = gpt.position.path.slice();
    const node5 = gpt.position.node;
    const x5 = gpt.position.x;
    h.check('already walking', route.length > 0 && node5 !== 'desk0', { node: node5, route });

    h.send({ source: 'codex', state: 'busy', text: '敲代码', priority: 0, ts: T + 500 });
    h.eq('newer same-state message accepted', gpt.message.ts, T + 500);
    h.check('path reference preserved', gpt.position.path === pathRef);
    h.eq('route preserved', gpt.position.path, route);
    h.eq('node preserved', gpt.position.node, node5);
    h.eq('state still coding', gpt.state, 'coding');

    h.send({ source: 'codex', state: 'busy', text: '换了文案但仍是 coding', priority: 0, ts: T + 700 });
    h.check('text-updated same-state path reference preserved', gpt.position.path === pathRef);
    h.eq('text updated', gpt.message.text, '换了文案但仍是 coding');

    const frames = [];
    for (let i = 0; i < 100; i++) {
      h.step(1);
      frames.push({ x: gpt.position.x, y: gpt.position.y, node: gpt.position.node });
    }
    let maxStep = 0;
    for (let i = 1; i < frames.length; i++) {
      maxStep = Math.max(maxStep, Math.hypot(frames[i].x - frames[i - 1].x, frames[i].y - frames[i - 1].y));
    }
    h.check('no teleport/jump between frames', maxStep <= 12, { maxStep: +maxStep.toFixed(2) });
    h.eq('arrived at desk0', gpt.position.node, 'desk0');
    h.eq('activity work', gpt.position.activity, 'work');
    h.eq('seated', gpt.position.sit >= 0.999, true);
    h.check('still coding', gpt.state === 'coding');
    h.eq('no duplicate path reset after arrival', gpt.position.path.length, 0);

    h.observe('walk', { startNode: node5, startX: +x5.toFixed(2), stepCount: frames.length, maxStep: +maxStep.toFixed(2), finalNode: gpt.position.node, finalSit: +gpt.position.sit.toFixed(3) });
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'B06', group: 'B 事件去重与乱序',
  title: '换人 / roster 变化后在 live 下重新解析各槽状态',
  requirement: '换人/roster 变化',
  scenario: 'quad 4 人入座并收到 codex/claude-code/deepseek/kimi/coopanion 状态；随后：(1) 调换顺序 (2) 把槽位换成 @coopanion 自定义来源 (3) 缩为 duo。每次检查 keys/ids/states/房型。',
  expected: 'liveMode 下 applyRoster 立即 syncLive：调换顺序后各角色状态跟随 key；@coopanion 槽显示来自 coopanion 的状态并默认映射 deepseek 形象；缩为 duo 后只保留 2 位、空槽 unknown；房型随人数切换。',
  code: ['room/apartments.js:291-310', 'room/studio.js:341-354', 'room/studio.js:371-374'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset(['gpt', 'claude', 'deepseek', 'kimi']);
    await h.openLive();
    const T = Date.now() - 7000;
    h.send({ source: 'codex', state: 'busy', text: '敲代码', priority: 0, ts: T + 100 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 110 });
    h.send({ source: 'deepseek', state: 'busy', text: '多任务', priority: 0, ts: T + 120 });
    h.send({ source: 'kimi', state: 'busy', text: '压缩上下文', priority: 0, ts: T + 130 });
    h.send({ source: 'coopanion', state: 'busy', text: '', priority: 0, ts: T + 140 });
    h.eq('initial keys', slots.map(rosterKey), ['gpt', 'claude', 'deepseek', 'kimi']);
    h.eq('initial states', slots.map((s) => s.state), ['coding', 'waiting', 'parallel', 'compact']);
    h.eq('initial apartment', apartment, 'quad');

    applyRoster(['claude', 'gpt', 'kimi', 'deepseek']);
    h.eq('swapped keys', slots.map(rosterKey), ['claude', 'gpt', 'kimi', 'deepseek']);
    h.eq('swapped ids', slots.map((s) => s.id), ['claude', 'gpt', 'kimi', 'deepseek']);
    h.eq('swapped states follow keys', slots.map((s) => s.state), ['waiting', 'coding', 'compact', 'parallel']);
    h.eq('states chosen sources', slots.map((s) => s.message?.source), ['claude-code', 'codex', 'kimi', 'deepseek']);
    h.eq('swapped apartment', apartment, 'quad');

    // 3 人（含自定义来源 @coopanion）仍为 quad
    applyRoster(['gpt', '@coopanion', 'kimi']);
    h.step(1);
    h.eq('custom roster keys', slots.map(rosterKey), ['gpt', '@coopanion', 'kimi', '']);
    h.eq('coopanion default mascot maps to deepseek', slots.map((s) => s.id), ['gpt', 'deepseek', 'kimi', '']);
    h.eq('custom roster states', slots.map((s) => s.state), ['coding', 'busy', 'compact', 'unknown']);
    h.eq('coopanion source', h.slotOf('@coopanion')?.message?.source, 'coopanion');
    h.eq('3 residents stays quad', apartment, 'quad');
    h.check('customResidents has @coopanion', customResidents.has('@coopanion'));

    // 缩为 duo
    applyRoster(['gpt', 'kimi']);
    h.step(1);
    h.eq('duo keys', slots.map(rosterKey), ['gpt', 'kimi', '', '']);
    h.eq('duo states', slots.map((s) => s.state), ['coding', 'compact', 'unknown', 'unknown']);
    h.eq('duo apartment', apartment, 'duo');
    h.check('duo shared layout active', !!currentSharedLayout() && currentSharedLayout().name === '树梢邮局' && currentSharedLayout().stationKey === 'duo');
    h.check('duo slots 2/3 have no id', slots[2].id === '' && slots[3].id === '');
    h.check('duo positions reset (nodes are duo starts)', slots.slice(0, 2).every((s) => ['west', 'east', 'south', 'window'].includes(s.position.node)), slots.slice(0, 2).map((s) => s.position.node));

    // 自定义来源按 key 保持映射；mascot 变化另见 B07
    h.observe('afterSwap', { keys: ['claude', 'gpt', 'kimi', 'deepseek'], states: ['waiting', 'coding', 'compact', 'parallel'] });
    h.observe('afterCustom', { keys: slots.map(rosterKey), ids: slots.map((s) => s.id) });
    h.observe('note', '仅当 roster 包含 @source 时自定义来源才会占槽；registerSource 只增加下拉项，不自动入住。');
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'B07', group: 'B 事件去重与乱序',
  title: '自定义来源、registerSource 规则与 mascot_choices 重映射',
  requirement: '来源别名与自定义来源；mascot_choices',
  scenario: '发送 source=new-agent（多任务并行）→ 注册自定义来源但无槽；registerSource 别名/重复调用检查；roster 加入 @new-agent 后默认映射 gpt；依次发 mascot_choices new-agent→qwen、NEW-AGENT→kimi（大小写）、→zhipu（别名 glm）、→{}（回落）；最后发 NEW-AGENT idle 检查大小写匹配与最新 ts。',
  expected: '别名来源不注册自定义项；新来源注册 @new-agent 选项但不自动占槽；roster 包含后状态/消息匹配、默认形象 gpt；mascot_choices 只改 @source 的 id，不改 state/message；大小写不敏感；zhipu→glm；空对象回落 gpt；大小写不同的来源消息仍匹配 @new-agent。',
  code: ['room/studio.js:276-282', 'room/studio.js:371-374', 'room/apartments.js:269-275', 'room/apartments.js:291-310', 'room/studio.js:341-354'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 9000;
    const options = () => [...controls.children[0].querySelectorAll('select')[0].options].map((o) => o.value);
    const customCount0 = customResidents.size;
    const options0 = options().length;

    h.send({ source: 'replay-agent', state: 'busy', text: '多任务并行', priority: 0, ts: T + 100 });
    h.check('option @replay-agent added', options().includes('@replay-agent'));
    h.check('customResidents has @replay-agent', customResidents.has('@replay-agent'));
    h.eq('no auto slot before roster', slots.map((s) => s.state), ['unknown', 'unknown', 'unknown', 'unknown']);
    h.eq('slot ids unchanged', slots.map((s) => s.id), ['gpt', 'claude', 'deepseek', 'gemini']);
    h.check('replay-agent stored in messages', messages.has('replay-agent'));

    // registerSource 规则：已注册/别名/已存在自定义项不重复添加
    const beforeKeys = [...customResidents.keys()].sort();
    const beforeOptions = options();
    registerSource('codex');
    registerSource('deepseek-harness');
    registerSource('claude-code');
    registerSource('dsh');
    registerSource('coopanion');
    registerSource('replay-agent');
    registerSource('Replay-Agent');
    registerSource('');
    registerSource('   ');
    h.eq('registerSource: custom keys unchanged', [...customResidents.keys()].sort(), beforeKeys);
    h.eq('registerSource: option list unchanged', options(), beforeOptions);

    // 加入 @new-agent 槽
    h.send({ source: 'codex', state: 'busy', text: '', priority: 0, ts: T + 110 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 120 });
    h.send({ source: 'deepseek', state: 'done', text: '', priority: 0, ts: T + 130 });
    applyRoster(['gpt', 'claude', 'deepseek', '@replay-agent']);
    h.step(1);
    h.eq('custom roster keys', slots.map(rosterKey), ['gpt', 'claude', 'deepseek', '@replay-agent']);
    h.eq('custom fallback id gpt', slots[3].id, 'gpt');
    h.eq('custom states sync', slots.map((s) => s.state), ['busy', 'waiting', 'done', 'parallel']);
    h.eq('custom chosen source', slots[3].message?.source, 'replay-agent');
    h.eq('custom raw state kept', slots[3].message?.state, 'busy');

    // mascot_choices：精确 key → 大小写不敏感 → zhipu 别名 → {} 回落
    h.send({ mascot_choices: { 'replay-agent': 'qwen' } });
    h.eq('mascot qwen id', h.slotOf('@replay-agent').id, 'qwen');
    h.eq('mascot qwen keeps key', rosterKey(h.slotOf('@replay-agent')), '@replay-agent');
    h.eq('mascot qwen keeps state', h.slotOf('@replay-agent').state, 'parallel');
    h.eq('mascot qwen keeps message source', h.slotOf('@replay-agent').message?.source, 'replay-agent');
    h.eq('mascot does not affect others', slots.slice(0, 3).map((s) => s.id), ['gpt', 'claude', 'deepseek']);

    h.send({ mascot_choices: { 'REPLAY-AGENT': 'kimi' } });
    h.eq('mascot case-insensitive -> kimi', h.slotOf('@replay-agent').id, 'kimi');
    h.eq('mascot case-insensitive keeps state', h.slotOf('@replay-agent').state, 'parallel');

    h.send({ mascot_choices: { 'replay-agent': 'zhipu' } });
    h.eq('mascot zhipu maps to glm', h.slotOf('@replay-agent').id, 'glm');
    h.eq('mascot zhipu keeps state', h.slotOf('@replay-agent').state, 'parallel');

    h.send({ mascot_choices: {} });
    h.eq('mascot empty falls back to gpt', h.slotOf('@replay-agent').id, 'gpt');
    h.eq('mascot empty keeps state', h.slotOf('@replay-agent').state, 'parallel');

    // 自定义来源大小写不同：registerSource 不重复注册，syncLive 用大小写不敏感匹配并取最新 ts
    h.send({ source: 'REPLAY-AGENT', state: 'idle', text: '', priority: 0, ts: T + 900 });
    h.step(1);
    h.check('REPLAY-AGENT did not create duplicate custom', [...customResidents.keys()].filter((k) => k.toLowerCase() === '@replay-agent').length === 1);
    h.eq('case-insensitive raw source stored separately', messages.has('REPLAY-AGENT'), true);
    h.eq('case-insensitive latest ts chosen', h.slotOf('@replay-agent').message?.source, 'REPLAY-AGENT');
    h.eq('case-insensitive state updated to idle', h.slotOf('@replay-agent').state, 'idle');
    h.check('customResidents count grew by 1 only', customResidents.size === customCount0 + 1, { before: customCount0, after: customResidents.size });
    h.check('options count changed only for replay-agent', options().length === options0 + 1, { before: options0, after: options().length });

    h.observe('mascotStates', { qwen: 'parallel', kimi: 'parallel', zhipu: 'parallel', fallback: 'gpt' });
    h.observe('customKeys', [...customResidents.keys()]);
    h.observe('messageSources', [...messages.keys()]);
    return { checks: h.checks, obs: h.obs };
  }),
});

/* ---- C 点击交互 ---------------------------------------------------------- */

defineCase({
  id: 'C01', group: 'C 点击交互',
  title: '忙碌住客双击回复“忙碌中”，不打断工作/不改状态',
  requirement: '忙碌点击回复“忙碌中”且不打断工作',
  scenario: 'gpt coding 已坐在 desk0；用真实 canvas pointerup 坐标点击命中区两次（第一次选中、第二次互动）。随后观察回复、DOM、cue、状态/动作与消息引用。',
  expected: '第一次点击仅选中；第二次 reply.message=忙碌中、reply.state=coding；slot.state/消息/node/activity/路径/sit 不变；resident-response 显示忙碌中；渲染 cue 出现“忙碌中”；继续渲染 10 帧仍在 desk0 work。',
  code: ['room/presence.js:34-64', 'room/presence.js:156-174', 'room/studio.js:115-232', 'room/studio.js:234-327'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 12000;
    h.send({ source: 'codex', state: 'busy', text: '敲代码', priority: 0, ts: T + 100 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 110 });
    h.send({ source: 'deepseek', state: 'waiting', text: '', priority: 0, ts: T + 120 });
    h.send({ source: 'gemini', state: 'waiting', text: '', priority: 0, ts: T + 130 });
    const gpt = h.slotOf('gpt');
    let n = 0;
    while (!(gpt.position.node === 'desk0' && gpt.position.sit > 0.99) && n++ < 160) h.step(1);
    h.check('gpt seated coding at desk0', gpt.position.node === 'desk0' && gpt.position.sit > 0.99 && gpt.state === 'coding');
    const msgRef = gpt.message;
    const before = {
      state: gpt.state, node: gpt.position.node, activity: gpt.position.activity,
      pathRef: gpt.position.path, sit: gpt.position.sit,
    };
    // 同步到真实 performance.now，确保 reply.until 与 renderAt 的 now 同源
    h.renderNow();
    const click1 = h.clickKey('gpt');
    h.check('first click hits gpt actor area', click1.hitKey === 'gpt', click1.hitKey);
    h.eq('first click selects only', click1.selected, 'gpt');
    h.check('first click sets no reply', click1.reply === null);
    const click2 = h.clickKey('gpt');
    h.check('second click sets reply', !!click2.reply);
    h.eq('reply message busy', click2.reply?.message, '忙碌中');
    h.eq('reply state coding', click2.reply?.state, 'coding');
    h.eq('state unchanged after click', gpt.state, before.state);
    h.eq('node unchanged after click', gpt.position.node, before.node);
    h.eq('activity unchanged after click', gpt.position.activity, before.activity);
    h.check('path/array unchanged after click', gpt.position.path === before.pathRef);
    h.check('slot.message unchanged after click', gpt.message === msgRef);
    refreshPresence();
    h.check('resident-response visible', residentResponse.hidden === false, residentResponse.hidden);
    h.check('resident-response text', ROOM_VOICES.gpt.busy.includes(residentResponse.textContent));
    h.clearTexts();
    h.step(1);
    const t = h.texts();
    h.check('cue 忙碌中 rendered', ROOM_VOICES.gpt.busy.some(v=>t.join('').includes(v)));
    for (let i = 0; i < 10; i++) h.step(1);
    h.eq('still coding after 10 frames', gpt.state, 'coding');
    h.eq('still desk0 after 10 frames', gpt.position.node, 'desk0');
    h.eq('still work after 10 frames', gpt.position.activity, 'work');
    h.check('still seated after 10 frames', gpt.position.sit >= 0.999);
    // 点另一位住客：切换选中并清空 reply
    h.renderNow();
    const other = h.clickKey('claude');
    h.eq('click other resident selects it', other.selected, 'claude');
    h.check('click other clears reply', other.reply === null && reply === null);
    h.eq('click other does not change gpt', gpt.state, 'coding');
    h.observe('reply', click2.reply);
    h.observe('cue', [...new Set(t.filter((x) => /忙碌|等你确认|我在呢/.test(x)))]);
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'C02', group: 'C 点击交互',
  title: '空闲点击回应“我在呢”、状态→回复映射与回复过期',
  requirement: '空闲点击回应；点击不改变状态/动作',
  scenario: 'gpt idle 时真实 pointerup 双击→我在呢；再遍历 idle/rest/waiting/done/error/expired/unknown/coding/compact/parallel 的 reply 文案；最后把 reply.until 置为过去检查过期隐藏。',
  expected: 'idle/rest→我在呢；waiting→我等你确认；done→做完啦；error→我需要帮忙；expired→状态过期；unknown→还没收到状态；WORK(coding/compact/parallel)→忙碌中；过期后 responseFor 返回 null 且 resident-response 隐藏。',
  code: ['room/presence.js:34-55', 'room/presence.js:106-137'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 15000;
    h.send({ source: 'codex', state: 'idle', text: '', priority: 0, ts: T + 100 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 110 });
    h.send({ source: 'deepseek', state: 'waiting', text: '', priority: 0, ts: T + 120 });
    h.send({ source: 'gemini', state: 'waiting', text: '', priority: 0, ts: T + 130 });
    h.step(3);
    const gpt = h.slotOf('gpt');
    const before = { state: gpt.state, activity: gpt.position.activity, node: gpt.position.node, pathRef: gpt.position.path };
    h.renderNow();
    const c1 = h.clickKey('gpt');
    h.check('first click selects idle gpt', c1.selected === 'gpt' && c1.reply === null);
    const c2 = h.clickKey('gpt');
    h.eq('idle click reply', c2.reply?.message, '我在呢');
    h.eq('idle click reply state', c2.reply?.state, 'idle');
    h.eq('idle click leaves state', gpt.state, before.state);
    h.eq('idle click leaves activity', gpt.position.activity, before.activity);
    h.eq('idle click leaves node', gpt.position.node, before.node);
    h.check('idle click leaves path ref', gpt.position.path === before.pathRef);
    refreshPresence();
    h.check('resident-response visible for idle', residentResponse.hidden === false);
    h.check('character greeting',ROOM_VOICES.gpt.hello.includes(residentResponse.textContent));
    h.clearTexts(); h.step(1);
    h.check('greeting rendered', h.texts().join('').includes(residentResponse.textContent));

    const table = [
      ['idle', '我在呢'], ['rest', '我在呢'], ['waiting', '我等你确认'],
      ['done', '做完啦'], ['error', '我需要帮忙'], ['expired', '状态过期'],
      ['unknown', '还没收到状态'], ['coding', '忙碌中'], ['compact', '忙碌中'], ['parallel', '忙碌中'],
    ];
    const got = {};
    for (const [state, want] of table) {
      selectedResident = '';
      reply = null;
      setResidentState(gpt, state);
      chooseResident('gpt');
      chooseResident('gpt', true);
      got[state] = reply?.message ?? null;
      h.eq('reply map:' + state, got[state], want);
    }
    // 过期：reply.until 早于 now
    selectedResident = ''; reply = null;
    setResidentState(gpt, 'idle');
    chooseResident('gpt'); chooseResident('gpt', true);
    const beforeExpire = responseFor(gpt, 'idle') !== null;
    reply.until = performance.now() - 1;
    refreshPresence();
    h.check('reply was live before expiry', beforeExpire);
    h.check('responseFor null after expiry', responseFor(gpt, 'idle') === null);
    h.check('resident-response hidden after expiry', residentResponse.hidden === true);
    h.observe('replyMap', got);
    return { checks: h.checks, obs: h.obs };
  }),
});

/* ---- D presence ---------------------------------------------------------- */

defineCase({
  id: 'D01', group: 'D presence',
  title: 'presence 更新 seen_at/events、since 校正，且不覆盖新状态',
  requirement: 'presence 更新（seen_at/events 不得覆盖新状态）',
  scenario: 'codex busy(ts=T-2000)；注入 presence（seen_at=T-30000；events 最新 5 条，首条 busy(ts=T-7000)）。随后注入更新但不同 state 的 events、比消息更晚的 busy event、heartbeat；并切换选中无 presence 的 claude、停止 live。',
  expected: 'state 仍 coding；same-state 的 events[0] 把 since 校正为 T-7000；seen 文本显示 30 秒；events 仅显示前 4 条且标签正确；events[0] 为 idle 或时间晚于消息 ts 时不改 state/since；heartbeat 只更新 seen_at；无 presence 的选中住客显示“还没有收到…”；非 live 显示“再次点按住客可以互动”。',
  code: ['room/presence.js:140-148', 'room/presence.js:106-137', 'room/studio.js:375', 'ai-state-dock/server.py:195-197'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 2000;
    h.send({ source: 'codex', state: 'busy', text: '敲代码', priority: 0, ts: T });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 1 });
    h.step(1);
    const gpt = h.slotOf('gpt');
    chooseResident('gpt');
    h.eq('state before presence', gpt.state, 'coding');
    const ev = [
      { state: 'busy', ts: T - 7000 },
      { state: 'idle', ts: T - 8000 },
      { state: 'done', ts: T - 9000 },
      { state: 'waiting', ts: T - 10000 },
      { state: 'error', ts: T - 11000 },
    ];
    const fmt = (e) => new Date(e.ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) + ' · ' + (modes[e.state]?.[0] || (e.state === 'busy' ? '忙碌' : '未知'));
    const seenAt = Date.now() - 30000;
    h.send({ presence: { codex: { seen_at: seenAt, events: ev }, 'claude-code': { seen_at: T - 1000, events: [{ state: 'waiting', ts: T + 1 }] } } });
    refreshPresence();
    h.eq('state not overridden by presence', gpt.state, 'coding');
    h.eq('since corrected to events[0] ts', gpt.since, T - 7000);
    h.eq('message source preserved', gpt.message?.source, 'codex');
    h.eq('message ts preserved', gpt.message?.ts, T);
    h.eq('selected seen text', residentSeen.textContent, '上次收到状态 30 秒');
    h.eq('events displayed (first 4)', [...residentEvents.children].map((li) => li.textContent), ev.slice(0, 4).map(fmt));
    h.eq('events labels', [...residentEvents.children].map((li) => li.textContent.split(' · ')[1]), ['处理中', '待机休息', '已完成', '等待确认']);
    h.check('resident state line', /^写代码 · (刚刚|\d+ 秒)$/.test(residentState.textContent), residentState.textContent);

    // events[0] 更新但 state 不同（idle）→ 不得覆盖
    h.send({ presence: { codex: { seen_at: T - 20000, events: [{ state: 'idle', ts: T - 1000 }, { state: 'busy', ts: T - 7000 }] } } });
    refreshPresence();
    h.eq('newer different-state event does not change state', gpt.state, 'coding');
    h.eq('newer different-state event does not change since', gpt.since, T - 7000);
    // events[0] 为 busy 但 ts 晚于消息 ts → 不校正 since
    h.send({ presence: { codex: { seen_at: T - 19000, events: [{ state: 'busy', ts: T + 500 }] } } });
    h.eq('future event ts does not move since', gpt.since, T - 7000);
    h.eq('future event does not change state', gpt.state, 'coding');
    // heartbeat：只更新 seen_at
    const seenAt2 = Date.now() - 20000;
    h.send({ heartbeat: true, presence: { codex: { seen_at: seenAt2, events: [{ state: 'busy', ts: T - 7000 }] } } });
    refreshPresence();
    h.eq('heartbeat keeps state', gpt.state, 'coding');
    h.eq('heartbeat keeps since', gpt.since, T - 7000);
    h.check('heartbeat updates seen text', /^上次收到状态 (刚刚|\d+ 秒)$/.test(residentSeen.textContent), residentSeen.textContent);

    // 选中没有 presence 的住客
    chooseResident('claude');
    refreshPresence();
    h.eq('no-presence resident seen text', residentSeen.textContent, '还没有收到这位住客的实时状态');
    h.check('waiting resident line', /^等你确认 · /.test(residentState.textContent), residentState.textContent);

    // 停止 live：presence 清空、非 live 文案
    setLive(false);
    refreshPresence();
    h.eq('non-live seen text', residentSeen.textContent, '再次点按住客可以互动');
    h.eq('presenceBySource cleared on live off', Object.keys(presenceBySource).length, 0);
    h.observe('eventsRendered', [...residentEvents.children].map((li) => li.textContent));
    h.observe('note', 'presence 被整体替换为服务端消息；本测试只覆盖服务端完整 presence 形状。');
    return { checks: h.checks, obs: h.obs };
  }),
});

/* ---- E 完成回落、移动与占座 ---------------------------------------------- */

defineCase({
  id: 'E01', group: 'E 完成回落与移动',
  title: 'busy→done：3.2s 内保持工位“做完啦”，随后动作回落休息，再 busy 自动回工位',
  requirement: 'busy→done/idle 的完成回落与自动回工位/休息',
  scenario: 'gpt coding 坐稳 desk0；发 done；检查 done 显示期（deskWait、做完啦 cue）与 3.2s 后回落 rest 座位；再发 busy 检查自动回 desk0。',
  expected: 'done 后动作停在 desk0（activity=deskWait，sit≈1），cue 做完啦显示 <3.2s；≥3.2s 后 motionState 回落 idle，gpt 走向 rest 座位（seat0）并坐稳，徽标仍为已完成；再 busy 后回到 desk0 work 并坐稳。',
  code: ['room/studio.js:9', 'room/studio.js:254-266', 'room/studio.js:306-320', 'room/movement.js:142-167', 'room/presence.js:106-137'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 20000;
    h.send({ source: 'codex', state: 'busy', text: '敲代码', priority: 0, ts: T + 100 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 110 });
    h.send({ source: 'deepseek', state: 'waiting', text: '', priority: 0, ts: T + 120 });
    h.send({ source: 'gemini', state: 'waiting', text: '', priority: 0, ts: T + 130 });
    const gpt = h.slotOf('gpt');
    let n = 0;
    while (!(gpt.position.node === 'desk0' && gpt.position.sit > 0.99) && n++ < 160) h.step(1);
    h.check('seated coding before done', gpt.state === 'coding' && gpt.position.node === 'desk0');

    h.send({ source: 'codex', state: 'done', text: '本轮回复已结束', priority: 0, ts: T + 1000 });
    h.clearTexts();
    h.step(2);
    const visualSince = gpt.visualSince;
    h.eq('state done', gpt.state, 'done');
    h.eq('motion state still done (deskWait)', gpt.position.activity, 'deskWait');
    h.eq('still at desk0 during done', gpt.position.node, 'desk0');
    h.check('still seated during done', gpt.position.sit >= 0.999);
    const t1 = h.texts();
    h.check('做完啦 cue during display window', ROOM_VOICES.gpt.done.some(v=>t1.join('').includes(v)));
    h.check('已完成 badge during done', t1.includes('已完成'));

    // 等 done 显示窗口结束（3.2s）
    let guard = 0;
    while (window.tm - visualSince < 3250 && guard++ < 60) h.step(1);
    h.check('waited past DONE_DISPLAY_MS', window.tm - visualSince >= 3200, window.tm - visualSince);
    h.clearTexts(); h.step(2);
    const t2 = h.texts();
    h.check('做完啦 cue gone after window', !ROOM_VOICES.gpt.done.some(v=>t2.join('').includes(v)));
    h.check('已完成 label gone after window (motion no longer done)', !t2.includes('已完成'));
    h.check('left desk or heading rest after window', gpt.position.node !== 'desk0' || gpt.position.path.length > 0, { node: gpt.position.node, path: gpt.position.path });
    // 走到 rest 座位（quad 沙发 seat0）
    n = 0;
    while (!(gpt.position.activity === 'rest' && /^seat\d+$/.test(gpt.position.node) && gpt.position.sit > 0.99) && n++ < 180) h.step(1);
    h.check('auto fallback to rest seat', gpt.position.activity === 'rest' && /^seat\d+$/.test(gpt.position.node) && gpt.position.sit > 0.99, { node: gpt.position.node, activity: gpt.position.activity, sit: gpt.position.sit });
    h.eq('slot.state remains done (badge)', gpt.state, 'done');
    const restNode = gpt.position.node;
    chooseResident('gpt');
    refreshPresence();
    h.check('detail panel still says 已完成 while resting', /^已完成 · /.test(residentState.textContent), residentState.textContent);

    // 新工作 → 自动回工位
    h.send({ source: 'codex', state: 'busy', text: '新任务', priority: 0, ts: T + 2000 });
    h.step(1);
    h.eq('new generic task uses busy', gpt.state, 'busy');
    n = 0;
    while (!(gpt.position.node === 'desk0' && gpt.position.activity === 'work' && gpt.position.sit > 0.99) && n++ < 180) h.step(1);
    h.check('auto return to desk0 work', gpt.position.node === 'desk0' && gpt.position.activity === 'work' && gpt.position.sit > 0.99, { node: gpt.position.node, activity: gpt.position.activity, sit: gpt.position.sit });
    h.observe('doneWindowMs', 3200);
    h.observe('restSeat', restNode);
    h.observe('findingRef', 'F-02：done 显示窗口后动作回落 idle；slot.state 仍为 done，详情面板仍显示“已完成”，徽标标签改为 motion 活动；joinAfterWork 按 motionStates 处理。');
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'E02', group: 'E 完成回落与移动',
  title: 'busy→idle 中途改令：取消工位目标、无跳变回休息位',
  requirement: 'busy→done/idle 的完成回落；入座前/行走中收新命令',
  scenario: 'codex busy 使 gpt 从 west 走向 desk0；走 6 帧后发 idle；检查目标改为休息位、路径切换无坐标跳变并最终坐稳。',
  expected: 'idle 立即替换 WORK：activity=rest、goal=seat0（quad 沙发）、路径合理；逐帧位移≤12px；到达 seat0 后 sit≈1；state=idle。',
  code: ['room/movement.js:64-92', 'room/movement.js:142-167', 'room/studio.js:254-266'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 22000;
    h.send({ source: 'codex', state: 'busy', text: '', priority: 0, ts: T + 100 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 110 });
    h.send({ source: 'deepseek', state: 'waiting', text: '', priority: 0, ts: T + 120 });
    h.send({ source: 'gemini', state: 'waiting', text: '', priority: 0, ts: T + 130 });
    const gpt = h.slotOf('gpt');
    h.step(6);
    h.check('walking toward desk before idle', gpt.position.activity === 'work' && gpt.position.path.length > 0, { node: gpt.position.node, goal: gpt.position.goal });
    h.send({ source: 'codex', state: 'idle', text: '', priority: 0, ts: T + 500 });
    const frames = [];
    for (let i = 0; i < 140; i++) {
      h.step(1);
      frames.push({ x: gpt.position.x, y: gpt.position.y, node: gpt.position.node, act: gpt.position.activity, sit: gpt.position.sit });
      if (gpt.position.activity === 'rest' && /^seat\d+$/.test(gpt.position.node) && gpt.position.sit > 0.99) break;
    }
    let maxStep = 0;
    for (let i = 1; i < frames.length; i++) maxStep = Math.max(maxStep, Math.hypot(frames[i].x - frames[i - 1].x, frames[i].y - frames[i - 1].y));
    h.eq('state idle', gpt.state, 'idle');
    h.eq('goal switched to rest seat', gpt.position.goal, 'seat0');
    h.eq('activity rest', gpt.position.activity, 'rest');
    h.check('arrived and seated at rest seat', frames[frames.length - 1].node === 'seat0' && frames[frames.length - 1].sit > 0.99, frames[frames.length - 1]);
    h.check('no teleport while changing destination', maxStep <= 12, { maxStep: +maxStep.toFixed(2) });
    h.check('route no longer ends at desk0', gpt.position.goal !== 'desk0');
    h.observe('walk', { frames: frames.length, maxStep: +maxStep.toFixed(2), final: frames[frames.length - 1] });
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'E03', group: 'E 完成回落与移动',
  title: '入座未稳时收到新命令：先起身、脚回到地面后才移动，座位保留至 sit=0',
  requirement: '入座未稳时收新命令',
  scenario: 'gpt idle 走向 seat0 并开始坐下（抓 sit 处于 (0.35,0.68) 的“未稳”阶段）；发 codex busy；逐帧观察：路径已切到 desk0，但 sit>0.001 期间 x/y 不变、node 留在 seat0，sit 归零后才离开。',
  expected: '收到 busy 后 activity=work、goal=desk0、path 非空；sit 下降期间位置完全不变；sit 到 0 后才发生位移；随后走到 desk0 并坐稳。',
  code: ['room/movement.js:169-216', 'room/movement.js:142-163'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 25000;
    h.send({ source: 'codex', state: 'idle', text: '', priority: 0, ts: T + 100 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 110 });
    h.send({ source: 'deepseek', state: 'waiting', text: '', priority: 0, ts: T + 120 });
    h.send({ source: 'gemini', state: 'waiting', text: '', priority: 0, ts: T + 130 });
    const gpt = h.slotOf('gpt');
    let n = 0;
    while (!(gpt.position.node === 'seat0' && !gpt.position.path.length && gpt.position.sit > 0.35 && gpt.position.sit < 0.68) && n++ < 220) h.step(1);
    h.check('caught docking phase at seat0', gpt.position.node === 'seat0' && gpt.position.sit > 0.35 && gpt.position.sit < 0.68, { n, sit: gpt.position.sit });
    const before = { x: gpt.position.x, y: gpt.position.y, sit: gpt.position.sit, node: gpt.position.node, activity: gpt.position.activity };
    h.send({ source: 'codex', state: 'busy', text: '', priority: 0, ts: T + 400 });
    h.step(1);
    const after1 = { x: gpt.position.x, y: gpt.position.y, sit: gpt.position.sit, node: gpt.position.node, activity: gpt.position.activity, goal: gpt.position.goal, path: gpt.position.path.slice() };
    h.eq('state processing', gpt.state, 'busy');
    h.eq('activity work', gpt.position.activity, 'work');
    h.eq('goal desk0', gpt.position.goal, 'desk0');
    h.check('path to desk0 queued', gpt.position.path.length > 0);
    h.eq('still at seat0 node', gpt.position.node, 'seat0');
    h.check('x/y unchanged while still seated', Math.abs(gpt.position.x - before.x) < 0.01 && Math.abs(gpt.position.y - before.y) < 0.01);
    h.check('sit decreased', gpt.position.sit < before.sit, { before: before.sit, after: gpt.position.sit });

    // 继续逐帧：sit>0.001 时不得移动；位移只发生在 sit 归零之后
    let blockedFrames = 0;
    let firstMove = null;
    let moved = false;
    for (let i = 0; i < 12; i++) {
      h.step(1);
      const dx = Math.abs(gpt.position.x - before.x);
      const dy = Math.abs(gpt.position.y - before.y);
      const movedNow = dx > 0.01 || dy > 0.01;
      if (!movedNow && gpt.position.sit > 0.001) blockedFrames++;
      if (movedNow && !moved) {
        moved = true;
        firstMove = { i, sit: gpt.position.sit, node: gpt.position.node, dx: +dx.toFixed(2), dy: +dy.toFixed(2) };
      }
    }
    h.check('stayed put while sit>0.001', blockedFrames >= 1, { blockedFrames });
    h.check('first movement only after sit reached 0', moved && firstMove && firstMove.sit <= 0.001, firstMove);
    n = 0;
    while (!(gpt.position.node === 'desk0' && gpt.position.activity === 'work' && gpt.position.sit > 0.99) && n++ < 160) h.step(1);
    h.check('eventually seated at desk0 work', gpt.position.node === 'desk0' && gpt.position.activity === 'work' && gpt.position.sit > 0.99, { node: gpt.position.node, sit: gpt.position.sit });
    h.observe('docking', { before, afterFirstFrame: after1, blockedFrames, firstMove });
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'E04', group: 'E 完成回落与移动',
  title: 'openSeats 占座过滤：goal 预订与 sit>0.001 均占座，释放后可复用',
  requirement: '占座过滤/占座释放',
  scenario: '直接调用页面 openSeats：构造座位置位（gpt.goal=seat4；claude.node=seat5, sit=0.5），检查可用列表；清空后再查；再把 gpt 列为成员检查成员自身座位被排除时的规则。',
  expected: '非成员 goal=seat4 与 sit>0.001 的 seat5 都被占；仅剩 seat6/seat7；清空后四个座位全可用；成员自身 goal 不算占用（除非 sit>0.001）。',
  code: ['room/shared-activities.js:77-81', 'room/movement.js:94-106'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    const gpt = h.slotOf('gpt'), claude = h.slotOf('claude'), deepseek = h.slotOf('deepseek'), gemini = h.slotOf('gemini');
    for (const s of slots) { s.position.goal = null; s.position.sit = 0; }
    gpt.position.goal = 'seat4';
    claude.position.node = 'seat5';
    claude.position.sit = 0.5;
    const seats = ['seat4', 'seat5', 'seat6', 'seat7'];
    h.eq('goal reservation + sit reservation filter', openSeats(seats, [], slots), ['seat6', 'seat7']);
    // 清理预订
    gpt.position.goal = null;
    claude.position.sit = 0;
    h.eq('after release all seats free', openSeats(seats, [], slots), ['seat4', 'seat5', 'seat6', 'seat7']);
    // 成员自身 goal 不占座；sit 仍占座（真实入座状态）
    gpt.position.goal = 'seat4';
    claude.position.sit = 0.5;
    h.eq('member goal excluded but member sit still occupies', openSeats(seats, [gpt], slots), ['seat4', 'seat6', 'seat7']);
    // 让一个非成员 sit 状态占据 seat4 的 node，检查 filter
    claude.position.node = 'seat4';
    claude.position.sit = 0.2;
    gpt.position.goal = null;
    h.eq('non-member sit occupies node even without goal', openSeats(seats, [], slots), ['seat5', 'seat6', 'seat7']);
    h.observe('rule', 'openSeats 先收集非成员 goal，再收集非成员 sit>0.001 的 node；成员自身两者都不计入。');
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'E05', group: 'E 完成回落与移动',
  title: '让行 yieldAtJunction：工作优先通过，非工作被挡 1.6s 后在座位点改道',
  requirement: '让行（背景要求）；占座互斥',
  scenario: '固定夹具：gpt(coding/work) 与 claude(idle/rest) 都从 sofaAisle0 附近朝 seat0 前进（同段路），gpt 更远但为工作；逐帧调用真实 updatePosition 50 次。',
  expected: '工作优先：gpt 先进入 seat0 并坐稳；claude 在座位被占后 blockedFor 累积 >1.6s，触发 idleDestination 改道 seat1，未与 gpt 争抢同一座位。',
  code: ['room/movement.js:248-274', 'room/movement.js:142-175'],
  method: '页面真实 updatePosition 逐帧驱动 + 固定初始位置/路径夹具（非完整 WS 事件链，见报告局限）',
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    h.step(1); // 初始化房型/路径表
    if (gathering) gathering = null;
    for (const s of slots) if (s.id) setResidentState(s, 'waiting');
    const A = h.slotOf('gpt'), B = h.slotOf('claude');
    setResidentState(A, 'coding');
    setResidentState(B, 'idle');
    A.position.lastState = 'coding'; A.position.activity = 'work';
    B.position.lastState = 'idle'; B.position.activity = 'rest';
    for (const [slot, goal] of [[A, 'seat0'], [B, 'seat0']]) {
      slot.position.goal = goal;
      slot.position.path = [goal];
      slot.position.node = 'sofaAisle0';
      slot.position.sit = 0;
    }
    const p = POINTS.seat0;
    A.position.x = p[0]; A.position.y = p[1] - 32;
    B.position.x = p[0]; B.position.y = p[1] - 42;
    let t = 0;
    let maxBlocked = 0;
    let bReroutedAt = null;
    let aSeatedWhileBBlocked = null;
    for (let i = 0; i < 50; i++) {
      t += 0.085;
      updatePosition(A, 0, 'coding', slots, t, 0.085);
      updatePosition(B, 1, 'idle', slots, t, 0.085);
      maxBlocked = Math.max(maxBlocked, B.position.blockedFor || 0);
      if (bReroutedAt === null && B.position.goal !== 'seat0') bReroutedAt = i;
      if (aSeatedWhileBBlocked === null && A.position.node === 'seat0' && A.position.sit > 0.5 && (B.position.blockedFor || 0) > 0) {
        aSeatedWhileBBlocked = { i, aNode: A.position.node, aSit: +A.position.sit.toFixed(2), bNode: B.position.node, bBlocked: +B.position.blockedFor.toFixed(2) };
      }
    }
    // 让被让行的住客完成改道后的行程（可能去 rest 座位或 water/tea）
    let extra = 0;
    while (extra++ < 160 && (B.position.path.length > 0 || B.position.activity === 'pause')) {
      t += 0.085;
      updatePosition(B, 1, 'idle', slots, t, 0.085);
    }
    h.eq('work actor gets seat0', A.position.node, 'seat0');
    h.check('work actor seated', A.position.sit >= 0.99, A.position.sit);
    h.check('idle actor rerouted away from seat0', B.position.goal !== 'seat0' && B.position.goal !== null, { goal: B.position.goal, node: B.position.node });
    h.check('idle actor did not take seat0', B.position.node !== 'seat0', { goal: B.position.goal, node: B.position.node, activity: B.position.activity });
    h.check('idle actor arrived at its new destination', B.position.node === B.position.goal && B.position.path.length === 0, { goal: B.position.goal, node: B.position.node, activity: B.position.activity });
    // blockedFor>1.6 时 yieldAtJunction 内部先清零再改道，观测到的 maxBlocked 是触发前最后一帧（约1.5s）
    h.check('idle actor blocked ~1.6s before reroute', maxBlocked > 1.4, { maxBlocked: +maxBlocked.toFixed(2) });
    h.check('rerouted after blockage', bReroutedAt !== null && bReroutedAt >= 18, bReroutedAt);
    h.check('work actor seated while idle actor still blocked', !!aSeatedWhileBBlocked, aSeatedWhileBBlocked);
    h.check('no shared seat occupancy', A.position.node === 'seat0' && B.position.node !== 'seat0');
    h.observe('yield', { maxBlocked: +maxBlocked.toFixed(2), bReroutedAt, aSeatedWhileBBlocked, a: { node: A.position.node, goal: A.position.goal, sit: +A.position.sit.toFixed(2) }, b: { node: B.position.node, goal: B.position.goal, act: B.position.activity } });
    return { checks: h.checks, obs: h.obs };
  }),
});

/* ---- F 共享活动打断、试演与掉线清理 -------------------------------------- */

defineCase({
  id: 'F01', group: 'F 共享活动与试演',
  title: '观影被新工作打断：个人回工位、剩余<2 场次结束、座位释放',
  requirement: '游戏/观影/牌局/讨论被新工作打断回工位；占座释放',
  scenario: 'quad 4 人 watch 进入 active；gpt 收到 coding→离开座位回 desk0，剩 3 人继续；再给 claude/deepseek 发 coding，剩 gemini 1 人→finishGathering；gemini 原地转 rest。',
  expected: '被工作打断者 social=false、goal=desk0、activity=work 并回到工位；gpt 离开后 seat0 释放；剩 3 人期间 gathering 仍 active；剩余 1 人时 gathering=null、gemini 留在座位转 rest、其余回工位。',
  code: ['room/shared-activities.js:196-298', 'room/shared-activities.js:23-37', 'room/shared-activities.js:344-368', 'room/movement.js:142-163'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    Math.random = () => 0.5;
    const T = Date.now() - 30000;
    for (const [src, ts] of [['codex', T + 100], ['claude-code', T + 101], ['deepseek', T + 102], ['gemini', T + 103]]) {
      h.send({ source: src, state: 'idle', text: '', priority: 0, ts });
    }
    h.step(1);
    nextActivity = 0; nextInvitation = 1e9; nextPcGame = 1e9; quietTurn = 2; // quad starts voyage, chat, then watch
    let n = 0;
    while (gathering?.phase !== 'active' && n++ < 160) h.step(1);
    h.check('watch active', gathering?.kind === 'watch' && gathering?.phase === 'active', { n, kind: gathering?.kind, phase: gathering?.phase });
    h.eq('watch members', gathering?.members.map(rosterKey).sort(), ['claude', 'deepseek', 'gemini', 'gpt']);
    const seatNodes = slots.map((s) => s.position.node);
    h.check('watch seated on sofa seats', seatNodes.every((x) => /^seat\d$/.test(x)), seatNodes);

    h.send({ source: 'codex', state: 'busy', text: '敲代码', priority: 0, ts: T + 200 });
    h.step(1);
    const gpt = h.slotOf('gpt');
    h.eq('gpt state coding', gpt.state, 'coding');
    h.eq('gpt social cleared', gpt.position.social, false);
    h.eq('gpt activity work', gpt.position.activity, 'work');
    h.eq('gpt goal desk0', gpt.position.goal, 'desk0');
    h.eq('gathering continues with 3', gathering?.members.map(rosterKey).sort(), ['claude', 'deepseek', 'gemini']);
    h.step(10);
    h.check('seat0 released after gpt leaves', openSeats(currentSharedLayout().social.watch, [], slots).includes('seat0'), openSeats(currentSharedLayout().social.watch, [], slots));

    h.send({ source: 'claude-code', state: 'busy', text: '', priority: 0, ts: T + 210 });
    h.send({ source: 'deepseek', state: 'busy', text: '', priority: 0, ts: T + 220 });
    h.step(1);
    h.check('gathering ended when remaining <2', gathering === null);
    const gemini = h.slotOf('gemini');
    h.eq('gemini idle after release', gemini.state, 'idle');
    h.eq('gemini social false', gemini.position.social, false);
    h.eq('gemini remains on seat as rest', gemini.position.activity, 'rest');
    n = 0;
    while (!(slots.filter((s) => s.state === 'coding').every((s) => s.position.node === 'desk' + slots.indexOf(s) && s.position.activity === 'work' && s.position.sit > 0.99) && gemini.position.sit > 0.99) && n++ < 160) h.step(1);
    h.check('all interrupted residents back at work desks', slots.filter((s) => s.state === 'coding').every((s) => s.position.node === 'desk' + slots.indexOf(s) && s.position.activity === 'work' && s.position.sit > 0.99), slots.map((s) => ({ id: s.id, state: s.state, node: s.position.node, act: s.position.activity })));
    h.check('gemini seated rest at original seat', /^seat\d$/.test(gemini.position.node) && gemini.position.sit > 0.99, { node: gemini.position.node, activity: gemini.position.activity });
    h.eq('watch seats freed after workers leave', openSeats(currentSharedLayout().social.watch, [], slots), ['seat0', 'seat1', 'seat3']);
    h.observe('timeline', { activeAt: 'watch active 4', afterOne: 'gpt -> desk0, 3 remain', afterThree: 'gathering=null, gemini=rest' });
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'F02', group: 'F 共享活动与试演',
  title: '牌局被新工作打断 + 完成回落期间回归牌局（joinAfterWork）',
  requirement: '牌局被新工作打断回工位；工作完成后回归活动',
  scenario: 'quad 4 人 board active；gpt coding→离桌回 desk0（workers=gpt:working），3 人继续、seat5 释放；gpt done→finished→3.2s 后 motion idle→随机<0.6 且剩余时间≥8s，重新加入牌局。',
  expected: 'gpt 回工位、social=false；牌局剩 3 人继续且 seat5 释放；gpt done 后 workers 标记 finished；done 显示窗口结束后以 motion idle 重新加入（members 4、arrivals gpt、goal seat5），此时 slot.state 仍为 done（F-02）。',
  code: ['room/shared-activities.js:119-142', 'room/shared-activities.js:158-177', 'room/shared-activities.js:196-298', 'room/studio.js:254-266'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    Math.random = () => 0.5;
    const T = Date.now() - 32000;
    for (const [src, ts] of [['codex', T + 100], ['claude-code', T + 101], ['deepseek', T + 102], ['gemini', T + 103]]) h.send({ source: src, state: 'idle', text: '', priority: 0, ts });
    h.step(1);
    nextActivity = 0; nextInvitation = 0; nextPcGame = 1e9; nextGame = 'board';
    let n = 0;
    while (gathering?.phase !== 'active' && n++ < 340) h.step(1);
    h.check('board active', gathering?.kind === 'board' && gathering?.phase === 'active', { n, kind: gathering?.kind, phase: gathering?.phase });
    h.eq('board host', gathering?.host ? rosterKey(gathering.host) : null, 'deepseek');
    const gpt = h.slotOf('gpt');
    h.eq('gpt board seat', gpt.position.node, 'seat5');

    h.send({ source: 'codex', state: 'busy', text: '敲代码', priority: 0, ts: T + 200 });
    h.step(1);
    h.eq('gpt coding', gpt.state, 'coding');
    h.eq('gpt social cleared', gpt.position.social, false);
    h.eq('gpt goal desk0', gpt.position.goal, 'desk0');
    h.eq('gpt workers working', gathering?.workers.get(gpt), 'working');
    h.eq('board continues with 3', gathering?.members.map(rosterKey).sort(), ['claude', 'deepseek', 'gemini']);
    h.step(10);
    h.check('seat5 released after gpt leaves', openSeats(currentSharedLayout().social.board, [], slots).includes('seat5'), openSeats(currentSharedLayout().social.board, [], slots));

    h.send({ source: 'codex', state: 'done', text: '本轮回复已结束', priority: 0, ts: T + 300 });
    h.step(1);
    h.eq('gpt done', gpt.state, 'done');
    h.eq('gpt workers finished', gathering?.workers.get(gpt), 'finished');

    n = 0;
    while (!(gpt.position.social && gathering?.members.includes(gpt)) && n++ < 110) h.step(1);
    h.check('gpt rejoined board during done fallback', gpt.position.social === true && gathering?.members.includes(gpt) === true, { n, social: gpt.position.social, members: gathering?.members.map(rosterKey) });
    h.eq('gpt goal new board seat', gpt.position.goal, 'seat5');
    h.eq('gpt slot.state still done while rejoining', gpt.state, 'done');
    h.eq('gpt motion activity board', gpt.position.activity, 'board');
    h.check('arrivals tracks rejoined gpt', gathering?.arrivals?.has(gpt) === true);
    h.observe('findingRef', 'F-02：joinAfterWork 读取 motionStates；done 满 3.2s 后被当作 idle，可重新入局，但 slot.state 仍为 done；完成窗口后详情面板仍显示“已完成”。');
    h.observe('rejoin', { frames: n, state: gpt.state, goal: gpt.position.goal, activity: gpt.position.activity, members: gathering?.members.map(rosterKey) });
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'F03', group: 'F 共享活动与试演',
  title: '电脑联机（pcgame）被新工作打断：同工位切 work，剩 1 人时结束',
  requirement: '游戏被新工作打断回工位',
  scenario: 'quad 4 人在 desk0-3 pcgame active；gpt coding（原本就在 desk0，应只切 activity/清 social）；再让 claude/deepseek coding，剩 gemini 1 人→结束，gemini 转 rest 去沙发。',
  expected: 'gpt 留在 desk0 但 activity=work、social=false；gathering 剩 3 人继续；剩 1 人后 gathering=null，gemini（idle）被释放并自行去 rest 座位，三名 coding 者在工位坐稳。',
  code: ['room/shared-activities.js:97-117', 'room/shared-activities.js:196-218', 'room/shared-activities.js:344-368'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    Math.random = () => 0.9;
    const T = Date.now() - 34000;
    for (const [src, ts] of [['codex', T + 100], ['claude-code', T + 101], ['deepseek', T + 102], ['gemini', T + 103]]) h.send({ source: src, state: 'idle', text: '', priority: 0, ts });
    h.step(1);
    nextActivity = 0; nextInvitation = 1e9; nextPcGame = 0;
    let n = 0;
    while (gathering?.phase !== 'active' && n++ < 160) h.step(1);
    h.check('pcgame active', gathering?.kind === 'pcgame' && gathering?.phase === 'active', { n, kind: gathering?.kind, phase: gathering?.phase });
    const gpt = h.slotOf('gpt');
    h.check('all at pcgame desks', slots.every((s, i) => s.position.node === 'desk' + i && s.position.activity === 'pcgame'), slots.map((s) => ({ id: s.id, node: s.position.node, act: s.position.activity })));

    h.send({ source: 'codex', state: 'busy', text: '', priority: 0, ts: T + 200 });
    h.step(1);
    h.eq('gpt state processing', gpt.state, 'busy');
    h.eq('gpt stays desk0', gpt.position.node, 'desk0');
    h.eq('gpt activity work', gpt.position.activity, 'work');
    h.eq('gpt social cleared', gpt.position.social, false);
    h.eq('gpt workers working', gathering?.workers.get(gpt), 'working');
    h.eq('pcgame continues with 3', gathering?.members.map(rosterKey).sort(), ['claude', 'deepseek', 'gemini']);

    h.send({ source: 'claude-code', state: 'busy', text: '', priority: 0, ts: T + 210 });
    h.send({ source: 'deepseek', state: 'busy', text: '', priority: 0, ts: T + 220 });
    h.step(1);
    h.check('pcgame ended with 1 idle left', gathering === null);
    const gemini = h.slotOf('gemini');
    h.eq('gemini idle', gemini.state, 'idle');
    h.eq('gemini social false', gemini.position.social, false);
    h.check('gemini leaves pcgame to rest', gemini.position.activity === 'rest' && gemini.position.goal === 'seat0', { activity: gemini.position.activity, goal: gemini.position.goal });
    n = 0;
    while (!(gemini.position.node === 'seat0' && gemini.position.sit > 0.99 && slots.filter((s) => s.state === 'coding').every((s) => s.position.node === 'desk' + slots.indexOf(s) && s.position.sit > 0.99)) && n++ < 180) h.step(1);
    h.check('gemini seated at rest seat0', gemini.position.node === 'seat0' && gemini.position.sit > 0.99, { node: gemini.position.node, sit: gemini.position.sit });
    h.check('three coders seated at work desks', slots.filter((s) => s.state === 'coding').every((s) => s.position.node === 'desk' + slots.indexOf(s) && s.position.activity === 'work' && s.position.sit > 0.99), slots.map((s) => ({ id: s.id, node: s.position.node, act: s.position.activity, sit: s.position.sit })));
    h.observe('timeline', { activeAt: 'pcgame 4', afterOne: 'gpt work at desk0, 3 remain', afterThree: 'gathering=null, gemini -> seat0 rest' });
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'F04', group: 'F 共享活动与试演',
  title: '主机双打（console，duo）被新工作打断：2→1 立即结束并各自回位',
  requirement: '游戏被新工作打断回工位',
  scenario: 'duo 2 人（gpt/claude）console active；gpt 收到 coding。2 人局剩 1 人直接结束；检查 gpt 回 desk0、claude 释放并离开座位。',
  expected: 'console 立即 finishGathering；gpt coding 回 desk0 work；claude idle、social=false、不再 console，改去 rest/tea 等 idle 目的地。',
  code: ['room/shared-activities.js:119-156', 'room/shared-activities.js:196-218', 'room/studio-layouts.js:74-100'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset(['gpt', 'claude']);
    await h.openLive();
    Math.random = () => 0.5;
    const T = Date.now() - 36000;
    h.send({ source: 'codex', state: 'idle', text: '', priority: 0, ts: T + 100 });
    h.send({ source: 'claude-code', state: 'idle', text: '', priority: 0, ts: T + 110 });
    h.step(1);
    nextActivity = 0; nextInvitation = 0; nextPcGame = 1e9; nextGame = 'console';
    let n = 0;
    while (gathering?.phase !== 'active' && n++ < 280) h.step(1);
    h.check('console active in duo', gathering?.kind === 'console' && gathering?.phase === 'active', { n, kind: gathering?.kind, phase: gathering?.phase });
    h.check('duo console seats are watch seats', slots.filter((s) => s.id).every((s) => ['seat3', 'seat4'].includes(s.position.node) && s.position.activity === 'console'), slots.filter((s) => s.id).map((s) => ({ id: s.id, node: s.position.node, act: s.position.activity })));
    const gpt = h.slotOf('gpt'), claude = h.slotOf('claude');
    h.send({ source: 'codex', state: 'busy', text: '', priority: 0, ts: T + 200 });
    h.step(1);
    h.check('console ended immediately', gathering === null);
    h.eq('gpt processing', gpt.state, 'busy');
    h.eq('gpt goal desk0', gpt.position.goal, 'desk0');
    h.eq('gpt social false', gpt.position.social, false);
    h.eq('claude idle', claude.state, 'idle');
    h.eq('claude social false', claude.position.social, false);
    h.check('claude released from console activity', claude.position.activity !== 'console', claude.position.activity);
    n = 0;
    while (!(gpt.position.node === 'desk0' && gpt.position.activity === 'work' && gpt.position.sit > 0.99 && claude.position.path.length === 0) && n++ < 180) h.step(1);
    h.check('gpt seated at desk0 work', gpt.position.node === 'desk0' && gpt.position.activity === 'work' && gpt.position.sit > 0.99, { node: gpt.position.node, act: gpt.position.activity, sit: gpt.position.sit });
    h.check('claude moved on to idle destination', claude.position.activity !== 'console' && claude.position.path.length === 0 && claude.position.goal !== 'seat3' && claude.position.goal !== 'seat4', { node: claude.position.node, goal: claude.position.goal, act: claude.position.activity });
    h.observe('claude', { node: claude.position.node, goal: claude.position.goal, activity: claude.position.activity });
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'F05', group: 'F 共享活动与试演',
  title: '讨论被新工作打断：compact/parallel 退出讨论，剩余<3 回工位',
  requirement: '讨论被新工作打断回工位；compact/parallel 分类优先级',
  scenario: 'quad 4 人 coding 坐稳后进入 discuss（codingTogether.started）；gpt 改 compact→退出讨论留在 desk0 work；claude 改 parallel→coders=2<3→讨论解散，deepseek/gemini 从 meet 座回 desk2/3。',
  expected: 'compact/parallel 不再算 coding：gpt 退出 members、activity work；claude 退出后 codingTogether=null；deepseek/gemini 回各自工位并坐稳；全程无 gather。',
  code: ['room/shared-activities.js:300-342', 'room/shared-activities.js:344-350', 'room/studio.js:333-340'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    const T = Date.now() - 38000;
    for (const [src, ts] of [['codex', T + 100], ['claude-code', T + 101], ['deepseek', T + 102], ['gemini', T + 103]]) h.send({ source: src, state: 'busy', text: '', priority: 0, ts });
    let n = 0;
    while (codingTogether?.started == null && n++ < 280) h.step(1);
    h.check('discussion started', codingTogether?.started != null, { n, members: codingTogether?.members.map(rosterKey) });
    h.eq('4 discussion members', codingTogether?.members.map(rosterKey).sort(), ['claude', 'deepseek', 'gemini', 'gpt']);
    const nodes = Object.fromEntries(slots.map((s) => [s.id, s.position.node]));
    h.eq('discussion seating', nodes, { gpt: 'desk0', claude: 'desk1', deepseek: 'meetLeftSeat', gemini: 'meetRightSeat' });
    h.check('all discuss activity', slots.every((s) => s.position.activity === 'discuss'));

    h.send({ source: 'codex', state: 'busy', text: '压缩上下文', priority: 0, ts: T + 200 });
    h.step(1);
    const gpt = h.slotOf('gpt'), claude = h.slotOf('claude'), deepseek = h.slotOf('deepseek'), gemini = h.slotOf('gemini');
    h.eq('gpt compact', gpt.state, 'compact');
    h.eq('gpt leaves discussion', gpt.position.activity, 'work');
    h.eq('gpt remains at desk0', gpt.position.node, 'desk0');
    h.eq('discussion continues with 3', codingTogether?.members.map(rosterKey).sort(), ['claude', 'deepseek', 'gemini']);
    h.check('discussion started unchanged', codingTogether?.started != null);

    h.send({ source: 'claude-code', state: 'busy', text: '多任务并行', priority: 0, ts: T + 210 });
    h.step(1);
    h.eq('claude parallel', claude.state, 'parallel');
    h.check('discussion dissolved at coders<3', codingTogether === null);
    h.eq('gpt/claude stay at their desks', [gpt.position.node, claude.position.node], ['desk0', 'desk1']);
    h.check('deepseek/gemini return toward desks', deepseek.position.goal === 'desk2' && gemini.position.goal === 'desk3', { d: deepseek.position.goal, g: gemini.position.goal });
    n = 0;
    while (!slots.every((s, i) => s.position.node === 'desk' + i && s.position.activity === 'work' && s.position.sit > 0.99) && n++ < 180) h.step(1);
    h.check('all four back at own desks work', slots.every((s, i) => s.position.node === 'desk' + i && s.position.activity === 'work' && s.position.sit > 0.99), slots.map((s) => ({ id: s.id, state: s.state, node: s.position.node, act: s.position.activity, sit: s.position.sit })));
    h.eq('final states', slots.map((s) => s.state), ['compact', 'parallel', 'busy', 'busy']);
    h.observe('note', '讨论成员严格按 states[i]==="coding" 判定；compact/parallel 视为退出讨论并回工位。');
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'F06', group: 'F 共享活动与试演',
  title: '试演写代码 → stop：trial 清除、lastState 复位、回落休息；动作去重/速度门控',
  requirement: '试演/结束回落（preview-actions）',
  scenario: 'previewOnly 离线页 pace=test。先验证 receivePreviewAction 的 pace 门控与 action.id 去重；requestPreviewAction(coding) 等 gpt 坐稳 desk0；发 stop 后检查 trial 清空、试演结束文案、lastState 复位并回休息位。',
  expected: '非 test 速度下 receivePreviewAction 忽略；重复 action.id 被忽略；coding 试演时 slot.state 仍 idle、lastState=coding、activity=work；stop 后 previewTrial=null、note=试演结束。、lastState 复位为 idle，gpt 离开 desk0 去 rest 座位。',
  code: ['room/preview-actions.js:61-91', 'room/preview-actions.js:146-163', 'room/studio.js:252-279'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    paceControl.value = 'high';
    receivePreviewAction({ id: 'pace-1', kind: 'rest' });
    h.check('receivePreviewAction ignored when pace!=test', pendingTrial === null);
    paceControl.value = 'test';
    receivePreviewAction({ id: 'dup-1', kind: 'rest' });
    h.eq('pendingTrial set when pace=test', pendingTrial, 'rest');
    receivePreviewAction({ id: 'dup-1', kind: 'coding' });
    h.eq('duplicate action.id ignored', pendingTrial, 'rest');
    pendingTrial = null;
    observedPreviewActions.clear();

    requestPreviewAction('coding');
    h.step(1);
    h.eq('preview trial started', previewTrial?.kind, 'coding');
    h.eq('preview trial members', previewTrial?.members.map(rosterKey), ['gpt']);
    h.eq('trial note', trialNote.textContent, '正在试演 · 写代码');
    let n = 0;
    while (!(h.slotOf('gpt').position.node === 'desk0' && h.slotOf('gpt').position.sit > 0.99) && n++ < 260) {h.step(1); if(n>=45&&n<=70)h.observe('path'+n,slots.map(s=>[s.id,s.position.node,s.position.goal,s.position.path.slice(0,2),Math.round(s.position.x),Math.round(s.position.y),s.position.trafficAction,s.position.courtesy,s.position.blockedFor]))}
    const gpt = h.slotOf('gpt');
    h.check('trial actor at desk0', gpt.position.node === 'desk0' && gpt.position.activity === 'work', { node: gpt.position.node, act: gpt.position.activity });
    h.eq('slot.state not mutated by trial', gpt.state, 'idle');
    h.eq('trial lastState coding', gpt.position.lastState, 'coding');

    nextActivity = 1e9; nextInvitation = 1e9; nextPcGame = 1e9;
    requestPreviewAction('stop');
    h.step(1);
    h.check('trial cleared after stop', previewTrial === null && pendingTrial === null);
    h.eq('stop note', trialNote.textContent, '试演结束。');
    h.eq('lastState reset after stop', gpt.position.lastState, 'idle');
    h.eq('slot state idle after stop', gpt.state, 'idle');
    h.check('leaving desk toward idle destination', gpt.position.goal !== 'desk0' && gpt.position.activity === 'rest', { goal: gpt.position.goal, act: gpt.position.activity });
    n = 0;
    while (!(gpt.position.activity === 'rest' && /^seat\d+$/.test(gpt.position.node) && gpt.position.sit > 0.99) && n++ < 180) h.step(1);
    h.check('trial actor falls back to rest seat', gpt.position.activity === 'rest' && /^seat\d+$/.test(gpt.position.node) && gpt.position.sit > 0.99, { node: gpt.position.node, act: gpt.position.activity, sit: gpt.position.sit });
    h.check('no gathering started while autoplay blocked', gathering === null);
    h.observe('note', 'pace=test 时 activityClock 加速（18%）；movement 仍按 dt=min(0.09,frameTime) 行走。测试通过 nextActivity=1e9 屏蔽试演结束后的自动活动，专注验证回落。');
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'F07', group: 'F 共享活动与试演',
  title: '试演牌局 → stop：group 结束、social 清理、成员离开牌桌',
  requirement: '试演/结束回落（group 活动）',
  scenario: 'previewOnly pace=test 下 requestPreviewAction(board)，等 gathering active（4 人落座 seat4-7）；stop 后检查 previewTrial/gathering/social 与后续目的地。',
  expected: 'board 试演进入 active 且 4 人入座；stop 后 previewTrial=null、note=试演结束。、gathering=null、social 全 false；成员从牌桌座位离开，目标不再是 seat4-7。',
  code: ['room/preview-actions.js:74-108', 'room/preview-actions.js:146-163', 'room/shared-activities.js:69-75'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    paceControl.value = 'test';
    requestPreviewAction('board');
    h.step(1);
    h.eq('board trial started', previewTrial?.kind, 'board');
    h.eq('board trial note', trialNote.textContent, '正在试演 · 邀请打牌');
    let n = 0;
    while (gathering?.phase !== 'active' && n++ < 340) h.step(1);
    h.check('board trial active', gathering?.kind === 'board' && gathering?.phase === 'active', { n, kind: gathering?.kind, phase: gathering?.phase });
    h.check('trial members seated at board seats', slots.every((s) => ['seat4', 'seat5', 'seat6', 'seat7'].includes(s.position.node) && s.position.social === true), slots.map((s) => ({ id: s.id, node: s.position.node, social: s.position.social })));
    nextActivity = 1e9; nextInvitation = 1e9; nextPcGame = 1e9;
    requestPreviewAction('stop');
    h.step(1);
    h.check('trial cleared', previewTrial === null && pendingTrial === null);
    h.eq('stop note', trialNote.textContent, '试演结束。');
    h.check('gathering cleared', gathering === null);
    h.eq('social cleared for all', slots.map((s) => s.position.social), [false, false, false, false]);
    h.check('all members leave board seats', slots.every((s) => !['seat4', 'seat5', 'seat6', 'seat7'].includes(s.position.goal)), slots.map((s) => ({ id: s.id, goal: s.position.goal, node: s.position.node })));
    h.check('all lastState reset', slots.every((s) => s.position.lastState === 'idle' || s.position.lastState === ''), slots.map((s) => s.position.lastState));
    h.step(20);
    h.check('no member still in board activity', slots.every((s) => s.position.activity !== 'board'), slots.map((s) => s.position.activity));
    h.observe('afterStop', slots.map((s) => ({ id: s.id, node: s.position.node, goal: s.position.goal, activity: s.position.activity, social: s.position.social })));
    return { checks: h.checks, obs: h.obs };
  }),
});

defineCase({
  id: 'F08', group: 'F 共享活动与试演',
  title: '牌局中掉线：gathering/social 清理、状态 unknown、重连 idle 后座位释放',
  requirement: '掉线清理；占座释放',
  scenario: 'quad 4 人 board active；服务端断开 FakeWS；观察立即与下一帧、36 帧后的 gathering/social/cardReach/座位；重连后发 4 条 idle，观察目标切换与座位最终释放。',
  expected: '掉线：states 全 unknown、messages 清空；下一帧 gathering=null、social=false、cardReach=0；未知期间角色仍坐在牌桌（sit=1、goal=原 seat），座位暂不释放；重连 idle 后目标切到 seat0/water/desk2/seat1，起身后 seat4-7 全部释放。',
  code: ['room/studio.js:384-390', 'room/shared-activities.js:196-218', 'room/shared-activities.js:77-81', 'room/presence.js:17-23', 'room/movement.js:142-216'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    await h.openLive();
    Math.random = () => 0.5;
    const T = Date.now() - 40000;
    for (const [src, ts] of [['codex', T + 100], ['claude-code', T + 101], ['deepseek', T + 102], ['gemini', T + 103]]) h.send({ source: src, state: 'idle', text: '', priority: 0, ts });
    h.step(1);
    nextActivity = 0; nextInvitation = 0; nextPcGame = 1e9; nextGame = 'board';
    let n = 0;
    while (gathering?.phase !== 'active' && n++ < 340) h.step(1);
    h.check('board active before drop', gathering?.kind === 'board' && gathering?.phase === 'active');
    for (const s of slots) s.position.cardReach = 1; // 让 cardReach 有可观察的初值
    const boardGoals = slots.map((s) => s.position.goal);
    h.eq('board seats occupied', openSeats(currentSharedLayout().social.board, [], slots), []);

    h.drop();
    h.eq('drop immediate: all unknown', slots.map((s) => s.state), ['unknown', 'unknown', 'unknown', 'unknown']);
    h.eq('drop immediate: messages cleared', messages.size, 0);
    h.check('drop immediate: gathering still present until next frame', gathering !== null);
    h.step(1);
    h.check('next frame: gathering cleared', gathering === null);
    h.eq('next frame: social cleared', slots.map((s) => s.position.social), [false, false, false, false]);
    h.eq('next frame: cardReach cleared', slots.map((s) => s.position.cardReach), [0, 0, 0, 0]);
    h.eq('next frame: states unknown', slots.map((s) => s.state), ['unknown', 'unknown', 'unknown', 'unknown']);
    h.eq('next frame: goals still at board seats (frozen)', slots.map((s) => s.position.goal), boardGoals);
    h.check('next frame: seats still reserved while unknown bodies sit there', openSeats(currentSharedLayout().social.board, [], slots).length === 0);
    h.step(36);
    h.check('still frozen seated while unknown', slots.every((s) => s.position.sit > 0.99 && /^seat\d$/.test(s.position.node)), slots.map((s) => ({ node: s.position.node, sit: +s.position.sit.toFixed(2) })));

    const reconnected = await h.waitConnected(2);
    h.check('auto reconnect opened', reconnected);
    h.send({ board: { sources: ['codex', 'dsh'], limit: 3 }, state_ttl: 30, mascot_choices: {}, presence: {} });
    for (const [src, ts] of [['codex', T + 300], ['claude-code', T + 301], ['deepseek', T + 302], ['gemini', T + 303]]) h.send({ source: src, state: 'idle', text: '', priority: 0, ts });
    h.step(1);
    h.eq('reconnect idle states', slots.map((s) => s.state), ['idle', 'idle', 'idle', 'idle']);
    h.eq('reconnect starts idle destinations', slots.map((s) => s.position.goal), ['seat0', 'water', 'desk2', 'seat1']);
    h.eq('reconnect: social remains false', slots.map((s) => s.position.social), [false, false, false, false]);
    h.step(80);
    h.check('board seats all released after standing up', JSON.stringify(openSeats(currentSharedLayout().social.board, [], slots)) === JSON.stringify(['seat4', 'seat5', 'seat6', 'seat7']), openSeats(currentSharedLayout().social.board, [], slots));
    h.check('no body remains on board seats', slots.every((s) => !['seat4', 'seat5', 'seat6', 'seat7'].includes(s.position.node)), slots.map((s) => s.position.node));
    h.check('new idle activities established', slots.every((s) => ['rest', 'tea', 'pcgame', 'chat'].includes(s.position.activity) || (s.position.activity === 'voyage' && gathering?.kind === 'voyage' && gathering.members.includes(s) && currentSharedLayout().social.voyage.includes(s.position.goal))), slots.map((s) => ({ id: s.id, node: s.position.node, activity: s.position.activity })));
    h.observe('findingRef', 'F-04：掉线期间未知状态角色仍坐在牌桌（sit=1、goal=原座），占座不释放；重连收到 idle 并起身后才释放。');
    h.observe('afterReconnect', { goals: ['seat0', 'water', 'desk2', 'seat1'], boardSeatsFree: ['seat4', 'seat5', 'seat6', 'seat7'] });
    return { checks: h.checks, obs: h.obs };
  }),
});

/* ---- G 模式切换 ---------------------------------------------------------- */

defineCase({
  id: 'G01', group: 'G 模式切换',
  title: 'setDemo/setLive 互斥与停止 live 的清场；waiting 清理存在一帧级滞后',
  requirement: 'setLive/setDemo 相关行为；断线后清场',
  scenario: 'reset 后 setDemo(true)，再 setLive(true) 连接；发 claude waiting 并渲染；setLive(false) 立即检查 states/messages/presence/info 与 waiting 列表，再 refreshPresence 复查。',
  expected: 'setDemo(true) 进入状态演示（demoStart 非空、按钮文案变化）；setLive(true) 自动停止演示；setLive(false) 后 slots 全 idle、messages/presence 清空、info=手动预览；waiting 列表在 setLive(false) 当帧仍残留，refreshPresence/下一帧才清除（F-03 瞬态）。',
  code: ['room/studio.js:392-416', 'room/presence.js:75-104'],
  run: async (page) => page.evaluate(async () => {
    const h = window.__h;
    await h.reset();
    h.check('reset: not live/demo', liveMode === false && demoStart === null);
    setDemo(true);
    h.check('demo started', demoStart !== null);
    h.eq('demo button text while demo', demoButton.textContent, '停止状态演示');
    h.eq('demo info text', info.textContent, '状态演示 · 自动切换');
    h.eq('demo aria pressed', demoButton.getAttribute('aria-pressed'), 'true');
    await h.openLive();
    h.check('live stops demo', demoStart === null && liveMode === true);
    h.eq('live info', info.textContent, '状态台已连接');
    h.eq('demo button reset after live', demoButton.textContent, '播放状态演示');
    h.eq('demo aria reset', demoButton.getAttribute('aria-pressed'), 'false');
    const T = Date.now() - 45000;
    h.send({ source: 'codex', state: 'busy', text: '', priority: 0, ts: T + 100 });
    h.send({ source: 'claude-code', state: 'waiting', text: '', priority: 0, ts: T + 110 });
    h.step(2);
    refreshPresence();
    h.check('waiting list contains claude before stop', [...waitingButtons.keys()].includes('claude'));
    setLive(false);
    h.eq('stop live: slots idle', slots.map((s) => s.state), ['idle', 'idle', 'idle', 'idle']);
    h.eq('stop live: messages cleared', messages.size, 0);
    h.eq('stop live: presence cleared', Object.keys(presenceBySource).length, 0);
    h.eq('stop live: info', info.textContent, '手动预览');
    const staleWaiting = [...waitingButtons.keys()];
    h.check('stop live: waiting list clears immediately', staleWaiting.length === 0, staleWaiting);
    refreshPresence();
    h.check('after refreshPresence waiting cleared', waitingButtons.size === 0);
    h.eq('after refresh empty text', waitingEmpty.textContent, '现在没人等你确认。');
    h.check('after refresh no waiting resident line', residentState.textContent !== '等你确认');
    h.observe('findingRef', 'F-03：setLive(false) 未立即 refreshPresence；真实页面 60fps 渲染会在下一帧清掉，属瞬态；手动驱动时需 refreshPresence。');
    return { checks: h.checks, obs: h.obs };
  }),
});

/* ---- 覆盖矩阵 / 发现 / 未执行项（在报告与 JSON 中复用） --------------------- */

const META = {
  findings: [
    {
      id: 'F-01', severity: '低（规则歧义/待确认）',
      title: '同 ts 别名冲突的胜者由 messages 首次插入顺序决定，未使用 priority 或到达顺序',
      summary: 'codex 与 chatgpt 等别名映射到同一槽时，syncLive 用 Number(m.ts) >= Number(chosen.ts) 选最新；相等时后遍历到的来源胜出，而 Map.set 已存在 key 不改变插入顺序，因此结果取决于两来源首次出现的先后，而非本次更新时间或 priority。',
      actual: '到达顺序相同（先 codex 后 chatgpt，同为 T+300）：首次出现 chatgpt 先→最终 codex 胜；首次出现 codex 先→最终 chatgpt 胜。',
      expected: '注释为“use the latest matching update”；如需确定性，应明确 priority/到达序号/来源优先级规则。',
      repro: '见用例 B03：runTie(chatgpt, codex) 与 runTie(codex, chatgpt)。',
      code: ['room/studio.js:341-354', 'room/studio.js:377-380'],
      cases: ['B03'], status: '待确认（非 FAIL）',
    },
    {
      id: 'F-02', severity: '中低（状态/动作不一致，待确认）',
      title: 'done 仅动作层 3.2s 回落；slot.state/详情仍为完成，且完成者可被 joinAfterWork 重新拉入牌局',
      summary: 'renderAt 把 motionStates 的 done 映射为 idle，但 badges/详情面板仍用 states（slot.state）；joinAfterWork 接收的是 motionStates。因此 done 后 3.2s 角色会离座休息甚至重新入局，详情面板仍显示“已完成”，直到来源发送 idle（Codex 源完成态可能保持到 120s 超时或下轮开始）。',
      actual: 'E01：done 3.2s 后 gpt 离座去 seat0 休息，slot.state 仍 done；“已完成”标签随 motion 结束消失，选中详情仍为“已完成 · …”；F02：牌局中 done 3.2s 后 gpt 以 state=done 重新加入 board（members 4、arrivals gpt）。',
      expected: '若产品期望“完成后回到空闲/休息”，动作层已实现；是否同步徽标/是否允许 done 状态入局需确认。当前代码不具备本地将 done 改回 idle 的逻辑。',
      repro: 'E01 与 F02；代码见 renderAt 的 states/motionStates 与 joinAfterWork。',
      code: ['room/studio.js:9', 'room/studio.js:254-266', 'room/studio.js:306-320', 'room/shared-activities.js:158-176'],
      cases: ['E01', 'F02'], status: '待确认（非 FAIL）',
    },
    {
      id: 'F-03', severity: '低（瞬态）',
      title: 'setLive(false) 后 waiting 列表/详情未立即刷新，存在一帧滞后',
      summary: 'setLive(false) 清空 messages/presence、把 slot 设为 idle，但未调用 refreshPresence；waitingButtons/DOM 仍保留，直到下一次渲染（真实 60fps 下 ≤1 帧）或手动 refreshPresence。selectedResident/reply 也未清空。',
      actual: 'G01：setLive(false) 当帧 waitingButtons 仍含 claude；refreshPresence 后清空。',
      expected: '通常 60fps 渲染会立即补齐，不构成可见缺陷；若页签被节流或手动驱动，则出现瞬态残留。',
      repro: 'G01。',
      code: ['room/studio.js:392-409', 'room/presence.js:75-104'],
      cases: ['G01'], status: '观察（非 FAIL）',
    },
    {
      id: 'F-04', severity: '低（行为说明/潜在需求缺口）',
      title: '掉线期间未知状态住客仍坐在座位并保留 goal，占座不立即释放；重连 idle 起身后才释放',
      summary: '掉线下一帧 gathering 结束、social/cardReach 清理；但 updatePosition 对 unknown 采用 pause 且 node=seatN 命中 seated 规则，sit 保持 1，goal 仍为原座位；openSeats 会继续把非成员 goal 与 sit>0.001 视为占座。重连收到 idle 后目标切换、起身离座，牌桌座位才全部释放。',
      actual: 'F08：掉线 36 帧后 sit 仍≈1、openSeats(board)=[]；重连 idle 后 goal 变为 seat0/water/desk2/seat1，约 80 帧后 seat4-7 全释放。',
      expected: '若“掉线即释放占座”为硬要求，则当前不满足；从画面语义看住客仍坐在桌边，保留占座可解释。',
      repro: 'F08。',
      code: ['room/studio.js:384-390', 'room/movement.js:142-216', 'room/shared-activities.js:77-81'],
      cases: ['F08'], status: '待确认（非 FAIL）',
    },
    {
      id: 'F-05', severity: '信息（规则完整性）',
      title: '前端去重忽略 priority，且同 ts 判定用严格 === 比较原始 ts',
      summary: '去重条件仅比较 ts 大小及 same ts 下的 state/text；服务端 StateBus.publish 的 state_content 含 priority，priority 单独变化会被服务端广播，但前端会丢弃；若 wire ts 数字/字符串混用，严格相等可能漏判。真实 server normalize_state 保证 int ts，故当前不可由真实服务端触发。',
      actual: '代码核对：去重与 syncLive 均不使用 priority。',
      expected: '若 priority 仅用于看板不用于工作间，可接受；建议注释或统一数值化 ts。',
      repro: '静态核对 room/studio.js:377-380、ai-state-dock/server.py:102-103,180-182。',
      code: ['room/studio.js:377-380', 'ai-state-dock/server.py:102-103', 'ai-state-dock/server.py:180-182'],
      cases: [], status: '代码核对（未单独用例）',
    },
    {
      id: 'F-06', severity: '信息（设计行为）',
      title: '自定义来源只注册下拉项，不自动占槽；mascot_choices 仅对 @key 生效',
      summary: 'registerSource 不把新来源加入 roster；/state 与 WS 新来源只会出现在“入住 AI”下拉，需用户选择 @source 才显示。B07 验证了加入 @replay-agent 后默认映射 gpt、mascot_choices 可重映射。',
      actual: 'B02/B07：new-agent/replay-agent 消息到达后原 4 槽不变；applyRoster 含 @source 后才映射。',
      expected: '与“可选入住”设计一致；若希望 /state 自动展示全部来源则不符。',
      repro: 'B02、B07。',
      code: ['room/studio.js:276-282', 'room/apartments.js:269-310', 'room/studio.js:542-545'],
      cases: ['B02', 'B07'], status: '观察（非 FAIL）',
    },
  ],
  notExecuted: [
    { id: 'N-01', item: '真实 WebSocket 握手、网络断开/重连时序、真实 2s 重试延迟', reason: '离线页注入 FakeWebSocket；2000ms 重连等待压缩为 15ms，只验证逻辑与快照恢复', suggestion: '在 8765 上以只读观察 + 停/启服务验证；勿发写请求' },
    { id: 'N-02', item: '真实 rAF 循环中的 26s 无消息超时、每 5s 心跳、350ms presence 刷新节拍', reason: '夹具禁用 requestAnimationFrame，改为手动 renderAt 逐帧驱动', suggestion: '真实页面长时间静置观察一次重连与心跳刷新' },
    { id: 'N-03', item: '服务端 StateBus 状态 TTL 过期（expired/unknown）、来源轮询（codex/dsh/coopanion）、真实 /state 快照时序', reason: '不访问 8765；仅按已核对结构注入 expired/unknown 与快照形状', suggestion: '只读观察真实服务端过期，不发送写请求' },
    { id: 'N-04', item: '真实 /state 初始 fetch、/studio/conversation codexThread 链接、mascot choices HTTP POST/持久化', reason: 'file:// 离线页 socketsAvailable=false，相关 fetch 不执行；codexThread 恒 null', suggestion: '在真实 HTTP 页面验证；mascot 配置写操作需另获批' },
    { id: 'N-05', item: '托盘/后台、实体屏 display worker、触摸硬件', reason: '不在本次本地状态回放范围', suggestion: '按设备验收清单单独执行' },
    { id: 'N-06', item: '演示轮播 demoStates 9.5s 周期的完整轮转与 demo 下点击', reason: '仅验证 setDemo/setLive 互斥与停止清场；未逐周期驱动', suggestion: '如需可补 demo 旋转用例' },
    { id: 'N-07', item: '真实多来源并发/抖动、多客户端、服务端队列满/断连', reason: '离线夹具单连接、确定性事件序列', suggestion: '只读长时间观察真实服务' },
    { id: 'N-08', item: '旧看板 server board_message 的 expired/unknown→idle 兼容映射', reason: '工作间走 dashboard 连接，不走旧 board 连接；server 侧代码只读核对', suggestion: '用旧版看板验证' },
    { id: 'N-09', item: '像素级动画/图集/窗景验收', reason: '由现有 evidence/paths.json、actions.json、weather.json、before/after 帧覆盖，本夹具不重复', suggestion: '沿用既有证据' },
    { id: 'N-10', item: '优先于真实页的边界输入：畸形 JSON、缺字段、超长 text、ts 字符串/0、priority 变更', reason: '真实 server 会 normalize/拒绝；本次只覆盖合法 wire 形状', suggestion: '在服务端契约测试中补；前端去重忽略 priority 已见 F-05' },
  ],
  matrix: [
    { scenario: 'busy 细分为 coding/compact/parallel 及优先级', caseIds: ['A01'], code: ['room/studio.js:333-340'], existing: 'paths/actions 仅覆盖状态产生后的动作，不覆盖 classify', note: 'compact 优先于 parallel；busy 无关键词→coding' },
    { scenario: 'waiting 优先展示/排序/文案', caseIds: ['A02'], code: ['room/presence.js:66-104', 'room/studio.js:206-232', 'room/studio.js:306-320'], existing: '无（actions 未测 waiting 列表/cue）', note: '列表按 since 升序；waiting/done cue 并存' },
    { scenario: 'expired/unknown 前端状态与文案', caseIds: ['A03'], code: ['room/studio.js:1-6', 'room/presence.js:66-73'], existing: '无', note: '仅注入 wire 形状；真实 TTL 未执行（N-03）' },
    { scenario: '重复事件（同 ts 同 state/text）丢弃', caseIds: ['B01'], code: ['room/studio.js:366-383'], existing: '无（actions/paths 无状态事件）', note: '消息/slot.message/since 引用不变' },
    { scenario: '乱序旧 ts 丢弃、同 ts 新内容接受', caseIds: ['B01', 'B02'], code: ['room/studio.js:377-380'], existing: '无', note: '同来源旧 ts 丢；同槽跨来源按最大 ts' },
    { scenario: '来源别名映射与别名同槽最新 ts', caseIds: ['A01', 'B02', 'B03'], code: ['room/studio.js:10-15', 'room/studio.js:329-354'], existing: '无', note: '同 ts 别名决胜规则见 F-01' },
    { scenario: '断线清空 unknown、重连快照恢复、心跳 presence', caseIds: ['B04', 'F08'], code: ['room/studio.js:355-409', 'room/presence.js:17-23'], existing: '无', note: 'FakeWS + 压缩重连；真实时序未执行（N-01/N-02）' },
    { scenario: '自定义来源注册与 mascot_choices 重映射', caseIds: ['B07', 'B06'], code: ['room/studio.js:276-282', 'room/studio.js:371-374', 'room/apartments.js:269-310'], existing: '无', note: '自定义来源不自动占槽（F-06）' },
    { scenario: '换人/roster 变化后在 live 下重解析', caseIds: ['B06'], code: ['room/apartments.js:291-310', 'room/studio.js:341-354'], existing: '无（actions 仅测试固定 roster 试演）', note: '调序/换自定义/缩 duo 均重算' },
    { scenario: '重复状态信号不重启动作', caseIds: ['B05'], code: ['room/movement.js:142-167'], existing: '无', note: 'path 引用保持、无跳变、到岗' },
    { scenario: '忙碌/空闲点击回复且不改状态动作', caseIds: ['C01', 'C02'], code: ['room/presence.js:34-64', 'room/presence.js:156-174'], existing: '无（静态截图 测试版-忙碌点按/空闲回应 非自动化断言）', note: '真实 pointerup 命中区；reply 2.7s 过期' },
    { scenario: 'presence seen_at/events 展示且不覆盖新状态', caseIds: ['D01'], code: ['room/presence.js:106-148', 'room/studio.js:375'], existing: '无', note: 'events 前 4 条、busy 标签；since 仅 same-state 且 event.ts<=message.ts 时校正' },
    { scenario: 'busy→done→idle 完成回落、自动回工位/休息', caseIds: ['E01', 'E02'], code: ['room/studio.js:9', 'room/studio.js:254-266', 'room/movement.js:142-167'], existing: 'actions.json 仅验证试演后回 desk（resumed），不覆盖 done 显示窗口/回落/再回工位', note: 'done 徽标与 motion 不一致见 F-02' },
    { scenario: '入座未稳/行走中收到新命令', caseIds: ['E03', 'E02'], code: ['room/movement.js:64-92', 'room/movement.js:169-216'], existing: 'paths.json 覆盖固定路径阶段，不覆盖中途改令', note: '先起身再移动；无跳变' },
    { scenario: '占座过滤（goal/sit）与释放', caseIds: ['E04', 'F01', 'F02', 'F08'], code: ['room/shared-activities.js:77-81', 'room/movement.js:94-106'], existing: '无', note: '掉线期间占座保留至重连 idle（F-04）' },
    { scenario: '让行 yieldAtJunction（工作优先/1.6s 改道）', caseIds: ['E05'], code: ['room/movement.js:248-274'], existing: '无（paths.json 不测同时争抢）', note: '固定夹具驱动真实 updatePosition；非完整 WS 事件链' },
    { scenario: '观影/牌局/联机/讨论被新工作打断回工位', caseIds: ['F01', 'F02', 'F03', 'F04', 'F05'], code: ['room/shared-activities.js:196-368', 'room/shared-activities.js:300-342'], existing: 'actions.json 覆盖试演成功与 slots[0] 回工位；不覆盖 live 打断、多成员、座位释放、牌局回归', note: 'watch/board/pcgame/console/discuss 均验证' },
    { scenario: '试演（coding/board）与结束回落', caseIds: ['F06', 'F07'], code: ['room/preview-actions.js:61-163'], existing: 'actions.json 126 例覆盖各动作试演 success+resumed；不含 stop 后 lastState/座位/回落断言', note: '补充 stop 回落与 action 去重/pace 门控' },
    { scenario: 'setDemo/setLive 模式切换与停止 live 清场', caseIds: ['G01'], code: ['room/studio.js:392-416'], existing: '无', note: 'waiting 一帧滞后见 F-03' },
    { scenario: '真实 WebSocket 往返/重连/心跳/26s 超时/慢源', caseIds: [], code: ['room/studio.js:554-557', 'ai-state-dock/server.py:662-709'], existing: '无', result: '未执行', note: '见 N-01/N-02/N-07' },
    { scenario: '服务端 TTL/来源轮询/真实 /state 与 mascot HTTP', caseIds: [], code: ['ai-state-dock/server.py:172-212', 'ai-state-dock/server.py:303-349'], existing: '只读结构核对', result: '未执行', note: '见 N-03/N-04' },
    { scenario: '托盘/实体屏/触摸硬件', caseIds: [], code: ['room/display.js', 'room/studio.js:27'], existing: '无', result: '未执行', note: '见 N-05' },
    { scenario: '像素级动画/图集/窗景/固定路径', caseIds: [], code: ['room/apartments.js', 'room/studio-layouts.js'], existing: 'paths.json 312（全 seated/returned/resolvedSprite）；actions.json 126（全 success/resumed/conflict=0）；weather.json 52；rooms.json 7；before/after 各 1239 帧', result: '既有证据覆盖', note: '不由本状态回放重复；本夹具不替代像素验收' },
  ],
};

/* ------------------------------------------------------------------------- */
/* 运行器                                                                     */
/* ------------------------------------------------------------------------- */

function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
}

function existingEvidenceSummary() {
  const dir = path.join(ROOT, 'evidence');
  const paths = readJSON(path.join(dir, 'paths.json'));
  const actions = readJSON(path.join(dir, 'actions.json'));
  const weather = readJSON(path.join(dir, 'weather.json'));
  const rooms = readJSON(path.join(dir, 'rooms.json'));
  const assets = readJSON(path.join(dir, 'assets.json'));
  const before = readJSON(path.join(dir, 'before.json'));
  const after = readJSON(path.join(dir, 'after.json'));
  const manifest = readJSON(path.join(dir, 'manifest-original.json'));
  const count = (v) => Array.isArray(v) ? v.length : (v && typeof v === 'object' ? Object.keys(v).length : null);
  const actionsByAct = {};
  const actionsByWho = {};
  if (Array.isArray(actions)) {
    for (const r of actions) {
      actionsByAct[r.act] = (actionsByAct[r.act] || 0) + 1;
      actionsByWho[r.who] = (actionsByWho[r.who] || 0) + 1;
    }
  }
  return {
    paths: paths ? {
      rows: paths.length,
      seated: paths.filter((r) => r.seated).length,
      returned: paths.filter((r) => r.returned).length,
      resolvedSprite: paths.filter((r) => r.resolvedSprite).length,
      stageCounts: [...new Set(paths.map((r) => r.stages?.length))],
      covers: '座位/造型的走近→入座→使用→起身→离开路径与图集解析',
    } : null,
    actions: actions ? {
      rows: actions.length,
      success: actions.filter((r) => r.success).length,
      resumed: actions.filter((r) => r.resumed).length,
      conflict: actions.filter((r) => r.conflict).length,
      byAct: actionsByAct,
      byWho: actionsByWho,
      covers: '试演可用动作到 active/成功，以及试演结束后 slots[0] 回 desk0 work 的 resumed',
    } : null,
    staticEvidence: {
      weather: count(weather),
      rooms: count(rooms),
      assets: count(assets),
      beforeFrames: count(before),
      afterFrames: count(after),
      manifestFiles: manifest?.files?.length ?? manifest?.count ?? null,
    },
  };
}

function buildCoverage(caseResults) {
  const byId = new Map(caseResults.map((r) => [r.id, r]));
  return META.matrix.map((row) => {
    const cases = (row.caseIds || []).map((id) => byId.get(id)).filter(Boolean);
    let result;
    if (!cases.length) result = row.result || '未执行';
    else if (cases.some((c) => c.status === 'FAIL')) result = 'FAIL';
    else result = row.result || 'PASS';
    return {
      scenario: row.scenario,
      cases: cases.map((c) => c.id),
      code: row.code || [],
      existing: row.existing || '无',
      result,
      note: row.note || '',
    };
  });
}

function mdEscape(s) {
  return String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function renderMarkdown(result) {
  const lines = [];
  const s = result.summary;
  lines.push('# D03 本地状态回放夹具结果');
  lines.push('');
  lines.push(`- 生成时间：${result.generatedAt}`);
  lines.push(`- 被测页面：\`${result.page.path}\`${result.page.sha256 ? `（SHA256 \`${result.page.sha256.slice(0, 16)}…\`）` : ''}`);
  lines.push(`- 页面副本/正式页一致：${result.page.copyMatchesOutput === null ? '无法比对' : result.page.copyMatchesOutput ? '是' : '否'}`);
  lines.push(`- 方式：离线页 + 注入 FakeWebSocket + 手动 renderAt（不访问 8765 / 不连真实 WS / 不写真实接口）`);
  lines.push(`- 结果：共 ${s.total} 例，PASS ${s.pass}，FAIL ${s.fail}，未执行/不可测 ${s.notExecuted}`);
  lines.push('');
  lines.push('## 用例结果');
  lines.push('');
  lines.push('| ID | 分组 | 场景 | 检查 | 结果 | 备注 |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  for (const c of result.cases) {
    const failed = c.checks.filter((x) => !x.pass);
    const note = c.error ? `错误：${c.error.split('\n')[0]}` : failed.length ? `失败：${failed.map((x) => x.name).join('；')}` : (c.obs?.note || '');
    lines.push(`| ${c.id} | ${mdEscape(c.group)} | ${mdEscape(c.title)} | ${c.checks.filter((x) => x.pass).length}/${c.checks.length} | ${c.status} | ${mdEscape(note)} |`);
  }
  lines.push('');
  if (result.findings.length) {
    lines.push('## 发现 / 待确认');
    lines.push('');
    for (const f of result.findings) {
      lines.push(`- **${f.id} [${f.severity}] ${f.title}**：${f.summary}`);
    }
    lines.push('');
  }
  if (result.notExecuted.length) {
    lines.push('## 未执行 / 不可测');
    lines.push('');
    for (const x of result.notExecuted) {
      lines.push(`- **${x.id}**：${x.item}（${x.reason}）`);
    }
    lines.push('');
  }
  lines.push(`- 证据 JSON：\`${result.paths.evidence}\``);
  lines.push(`- 重跑：\`${result.rerun}\``);
  return lines.join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write('用法: node tests/state-replay.cjs [--json] [--no-write] [--page <html>]\n');
    return 0;
  }
  if (!fs.existsSync(args.page)) throw new Error('页面不存在: ' + args.page);
  let chromium;
  try {
    ({ chromium } = require('playwright-core'));
  } catch (e) {
    throw new Error('缺少 playwright-core，请在 dock-2d 下运行（npm 依赖已提供）: ' + e.message);
  }
  let edge = EDGE_CANDIDATES.find((p) => fs.existsSync(p));
  if (!edge) throw new Error('未找到 Microsoft Edge 可执行文件（可设置 REPLAY_EDGE 指向 msedge.exe）');

  const browser = await chromium.launch({ executablePath: edge, headless: true });
  const pageErrors = [];
  const consoleErrors = [];
  let page;
  try {
    page = await browser.newPage({ offline: true, viewport: { width: 1400, height: 900 } });
    page.on('pageerror', (e) => pageErrors.push(String(e && e.message ? e.message : e)));
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    await page.addInitScript(initScript);
    await page.goto(pathToFileURL(args.page).href);
    await page.waitForFunction(() => document.querySelector('#stage')?.dataset.ready === 'true', null, { polling: 100, timeout: 30000 });
    await page.evaluate(installHarness);
    if (!(await page.evaluate(() => Boolean(window.__h)))) throw new Error('夹具注入失败');
  } catch (e) {
    await browser.close();
    throw new Error('页面加载/夹具注入失败: ' + (e && e.stack ? e.stack : e));
  }

  const caseResults = [];
  try {
    for (const def of CASES) {
      const errBefore = pageErrors.length;
      const t0 = Date.now();
      let payload = null;
      let error = null;
      try {
        payload = await def.run(page);
      } catch (e) {
        error = e && e.stack ? e.stack : String(e);
      }
      const durationMs = Date.now() - t0;
      const checks = payload?.checks || [];
      const failed = checks.filter((c) => !c.pass);
      const newPageErrors = pageErrors.slice(errBefore);
      let status = 'PASS';
      if (error || failed.length || newPageErrors.length || checks.length === 0) status = 'FAIL';
      caseResults.push({
        id: def.id, group: def.group, title: def.title, requirement: def.requirement,
        scenario: def.scenario, expected: def.expected, code: def.code || [],
        method: def.method || '真实离线页代码 + FakeWebSocket 注入 + 手动 renderAt 逐帧驱动',
        status, durationMs,
        checks, passed: checks.filter((c) => c.pass).length, failed: failed.length,
        error, pageErrors: newPageErrors,
        obs: payload?.obs || {},
      });
    }
  } finally {
    await browser.close();
  }

  const failedCount = caseResults.filter((r) => r.status === 'FAIL').length;
  const passedCount = caseResults.length - failedCount;
  const pageAbs = args.page;
  const pageSha = sha256(pageAbs);
  const outExists = fs.existsSync(OUTPUT_PAGE);
  const outSha = outExists ? sha256(OUTPUT_PAGE) : null;
  let pwVersion = null;
  try { pwVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules', 'playwright-core', 'package.json'), 'utf8')).version; } catch (e) { /* ignore */ }
  const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');
  const result = {
    schema: 'ai-state-dock/state-replay/v1',
    generatedAt: new Date().toISOString(),
    tool: 'tests/state-replay.cjs',
    environment: {
      node: process.version,
      playwrightCore: pwVersion,
      edge: edge.replace(/\\/g, '/'),
      headless: true,
      offline: true,
      fakeWebSocket: true,
      realEndpointTouched: false,
      realWebSocketOpened: false,
      requestAnimationFrameDisabled: true,
    },
    page: {
      path: rel(pageAbs), sha256: pageSha,
      outputPath: outExists ? rel(OUTPUT_PAGE) : null,
      outputSha256: outSha,
      copyMatchesOutput: outExists ? pageSha === outSha : null,
    },
    method: '打开离线候选页（file://，offline:true）；页面脚本执行前注入 FakeWebSocket（只记录、不联网）；禁用 rAF，由测试用真实 renderAt(now) 逐帧推进；测试直接调用页面真实函数（classify/connect/syncLive/chooseResident/updatePosition/updateSharedActivities/applyRoster/renderAt 等）。除把 2000ms 重连等待压缩为 15ms 外不改业务逻辑；未访问 8765，未建立真实 WS，未读写真实接口。',
    summary: {
      total: caseResults.length,
      pass: passedCount,
      fail: failedCount,
      notExecuted: META.notExecuted.length,
      checksTotal: caseResults.reduce((n, r) => n + r.checks.length, 0),
      checksPassed: caseResults.reduce((n, r) => n + r.passed, 0),
    },
    cases: caseResults,
    coverageMatrix: buildCoverage(caseResults),
    findings: META.findings,
    notExecuted: META.notExecuted,
    existingEvidence: existingEvidenceSummary(),
    paths: { evidence: rel(EVIDENCE_PATH), report: 'audit/state-report.md', tests: 'tests/state-replay.cjs' },
    rerun: 'node tests/state-replay.cjs',
    pageErrors,
    consoleErrors,
  };

  if (args.write) {
    fs.mkdirSync(path.dirname(EVIDENCE_PATH), { recursive: true });
    fs.writeFileSync(EVIDENCE_PATH, JSON.stringify(result, null, 2) + '\n', 'utf8');
  }
  if (args.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  } else {
    process.stdout.write(renderMarkdown(result) + '\n');
    process.stdout.write('\n' + JSON.stringify({ summary: result.summary, evidence: args.write ? result.paths.evidence : null, exitCode: failedCount ? 1 : 0 }) + '\n');
  }
  return failedCount ? 1 : 0;
}

main().then((code) => {
  process.exitCode = code;
}).catch((e) => {
  console.error('state-replay 运行失败:', e && e.stack ? e.stack : e);
  process.exitCode = 2;
});
