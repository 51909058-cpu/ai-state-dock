#!/usr/bin/env node
// Internal capture helper for scripts/demo/make_demo.py.
// The standalone page is driven with its existing renderAt() clock so every GIF
// frame is reproducible regardless of how long a headless screenshot takes.
// The simulation always advances in 100 ms steps; --fps only selects how often
// a PNG is saved, so changing the GIF frame rate never retimes interactions.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let chromium;
try {
  ({ chromium } = require('playwright-core'));
} catch (error) {
  console.error('缺少 playwright-core：请先在仓库根目录运行 npm install。');
  console.error(error.message);
  process.exit(1);
}

const VIEWPORT = { width: 1280, height: 860 };
const END_MS = 12000;
const SIMULATION_STEP = 100;
const SEED = 20903;
const FIXED_LOCAL_TIME = '2026-01-15T10:24:00';
const CAPTION = '离线演示 · 模拟状态';

function parseArgs(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) throw new Error(`无法识别参数：${token}`);
    const equal = token.indexOf('=');
    if (equal > 0) {
      result[token.slice(2, equal)] = token.slice(equal + 1);
    } else {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) throw new Error(`参数缺少值：${token}`);
      result[token.slice(2)] = value;
      i += 1;
    }
  }
  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  for (const required of ['html', 'frames-dir', 'browser']) {
    if (!args[required]) throw new Error(`缺少必需参数 --${required}`);
  }
  const htmlPath = path.resolve(args.html);
  const framesDir = path.resolve(args['frames-dir']);
  const fps = Number(args.fps ?? 10);
  if (!fs.existsSync(htmlPath) || !fs.statSync(htmlPath).isFile()) {
    throw new Error(`找不到离线 HTML：${htmlPath}`);
  }
  if (!Number.isInteger(fps) || fps < 5 || fps > 15) {
    throw new Error('--fps 必须是 5 到 15 之间的整数（推荐 8～12）。');
  }
  const step = Math.round(1000 / fps);
  const frameCount = Math.floor(END_MS / step) + 1;

  fs.mkdirSync(framesDir, { recursive: true });
  if (fs.readdirSync(framesDir).length !== 0) {
    throw new Error(`帧目录必须为空，以免覆盖已有文件：${framesDir}`);
  }

  const browser = await chromium.launch({
    executablePath: args.browser,
    headless: true,
    args: [
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--force-color-profile=srgb',
    ],
  });

  try {
    const context = await browser.newContext({
      offline: true,
      viewport: VIEWPORT,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const pageErrors = [];
    const network = [];
    const consoleErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('request', request => {
      if (/^(?:https?|wss?):/i.test(request.url())) network.push(request.url());
    });
    page.on('websocket', socket => network.push(socket.url()));

    await page.addInitScript(({ seed, fixedLocalTime }) => {
      // Keep the simulation clock in the capture script. All resident/game
      // timers run from renderAt(t) and the existing UI event handlers.
      window.requestAnimationFrame = () => 0;
      window.cancelAnimationFrame = () => {};
      let fakeNow = 0;
      Object.defineProperty(performance, 'now', {
        value: () => fakeNow,
        configurable: true,
      });
      window.__demoSetNow = value => { fakeNow = value; };

      // The interface clock and "刚刚" labels use the local date. Pin them so
      // a rerun on another day still shows the same simulated moment.
      const RealDate = Date;
      const fixed = new RealDate(fixedLocalTime).getTime();
      function DemoDate(...parts) {
        if (!new.target) return new RealDate(fixed).toString();
        return parts.length ? new RealDate(...parts) : new RealDate(fixed);
      }
      DemoDate.now = () => fixed;
      DemoDate.parse = RealDate.parse;
      DemoDate.UTC = RealDate.UTC;
      DemoDate.prototype = RealDate.prototype;
      Object.defineProperty(window, 'Date', { value: DemoDate, configurable: true, writable: true });

      // Deterministic wandering and game choices for repeatable timing.
      let state = seed >>> 0;
      Math.random = () => {
        state |= 0;
        state = (state + 0x6D2B79F5) | 0;
        let value = Math.imul(state ^ (state >>> 15), 1 | state);
        value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
      };
    }, { seed: SEED, fixedLocalTime: FIXED_LOCAL_TIME });

    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load', timeout: 120000 });
    await page.waitForSelector('#stage[data-ready=true]', { timeout: 120000 });
    await page.waitForSelector('#demoUI .roomPane', { timeout: 30000 });

    // A small non-interactive watermark makes it clear this is a simulated
    // offline capture, not a live session from someone's computer.
    await page.evaluate(caption => {
      const badge = document.createElement('div');
      badge.id = 'demo-caption';
      badge.textContent = caption;
      badge.style.cssText = [
        'position:fixed', 'left:27px', 'bottom:11px', 'z-index:2147483647',
        'display:block', 'visibility:visible', 'opacity:1', 'pointer-events:none',
        'padding:6px 12px', 'border-radius:999px', 'border:1px solid rgba(255,224,166,.6)',
        'background:rgba(18,29,43,.88)', 'color:#fff3d6', 'box-shadow:0 4px 14px rgba(0,0,0,.25)',
        'font:600 13px/1.25 "Microsoft YaHei","Noto Sans SC",sans-serif', 'letter-spacing:.04em',
        'white-space:nowrap',
      ].join(';');
      document.body.appendChild(badge);
    }, CAPTION);

    async function clickDo(command) {
      const locator = page.locator(`#demoUI [data-do="${command}"]`).first();
      await locator.waitFor({ state: 'visible', timeout: 5000 });
      if (await locator.isDisabled()) {
        const state = await page.evaluate(() => ({
          selectedResident,
          cue: livingPlus.current ? { id: livingPlus.current.s?.id, kind: livingPlus.current.kind } : null,
          ready: slots.filter(slot => slot.id).map(slot => [slot.id, slot.state, slot.position.activity, slot.position.path.length, livingPlus.available(slot, 'pat'), livingPlus.available(slot, 'rps')]),
        }));
        throw new Error(`按钮 ${command} 处于禁用状态：${JSON.stringify(state)}`);
      }
      await locator.click({ timeout: 5000 });
    }

    const timeline = [
      {
        at: 0,
        name: '准备离线单人间',
        async run() {
          await page.evaluate(() => {
            setDemo(false);
            skyControl.value = 'morning';
            skyControl.dispatchEvent(new Event('change'));
            const tv = document.querySelector('#tv-mode');
            if (tv) tv.value = 'off';
            applyRoster(['gpt'], true);
            if (slots[0]?.id) setResidentState(slots[0], 'idle');
            refreshPresence();
          });
        },
      },
      {
        at: 1400,
        name: '切到四人间并展示四种模拟状态',
        async run() {
          await page.evaluate(() => {
            applyRoster(['gpt', 'claude', 'deepseek', 'gemini'], true);
            const simulated = { gpt: 'coding', claude: 'waiting', deepseek: 'done', gemini: 'compact' };
            for (const slot of slots) if (slot.id) setResidentState(slot, simulated[slot.id]);
            refreshPresence();
          });
          return page.evaluate(() => ({ apartment, states: slots.filter(slot => slot.id).map(slot => `${slot.id}:${slot.state}`) }));
        },
      },
      {
        at: 3400,
        name: '打开状态栏',
        async run() {
          await clickDo('tab-status');
          return page.evaluate(() => document.querySelector('#demoUI').dataset.tab);
        },
      },
      {
        at: 4900,
        name: '回到工作室并恢复空闲',
        async run() {
          await clickDo('tab-room');
          await page.evaluate(() => {
            for (const slot of slots) if (slot.id) setResidentState(slot, 'idle');
            refreshPresence();
          });
          return page.evaluate(() => ({ tab: document.querySelector('#demoUI').dataset.tab, states: slots.filter(slot => slot.id).map(slot => `${slot.id}:${slot.state}`) }));
        },
      },
      {
        at: 5000,
        name: '摸摸 DeepSeek',
        async run() {
          const before = await page.evaluate(() => {
            const index = slots.findIndex(slot => slot.id === 'deepseek');
            return {
              index,
              available: index >= 0 && livingPlus.available(slots[index], 'pat'),
              text: slots[index]?.position?.activity,
            };
          });
          if (before.index < 0 || !before.available) throw new Error(`此时 DeepSeek 无法被摸头：${JSON.stringify(before)}`);
          await clickDo(`person${before.index}`);
          await clickDo('act0');
          const result = await page.evaluate(() => {
            const cue = livingPlus.current;
            return cue ? { resident: cue.s.id, kind: cue.kind, text: cue.text } : null;
          });
          if (!result || result.kind !== 'pat' || result.resident !== 'deepseek') {
            throw new Error(`摸头互动没有按预期开始：${JSON.stringify(result)}`);
          }
          return result;
        },
      },
      {
        at: 8000,
        name: '邀请 GPT 猜拳',
        async run() {
          const before = await page.evaluate(() => {
            const index = slots.findIndex(slot => slot.id === 'gpt');
            return {
              index,
              available: index >= 0 && livingPlus.available(slots[index], 'rps'),
              text: slots[index]?.position?.activity,
            };
          });
          if (before.index < 0 || !before.available) throw new Error(`此时 GPT 无法猜拳：${JSON.stringify(before)}`);
          await clickDo(`person${before.index}`);
          await clickDo('act2');
          const result = await page.evaluate(() => {
            const cue = livingPlus.current;
            return cue ? { resident: cue.s.id, kind: cue.kind, phase: cue.round?.phase, text: cue.text } : null;
          });
          if (!result || result.kind !== 'rps' || result.phase !== 'pick' || result.resident !== 'gpt') {
            throw new Error(`猜拳没有按预期进入选择阶段：${JSON.stringify(result)}`);
          }
          return result;
        },
      },
      {
        at: 8600,
        name: '出石头',
        async run() {
          const before = await page.evaluate(() => livingPlus.current?.round?.phase ?? null);
          if (before !== 'pick') throw new Error(`出拳前不在 pick 阶段：${before}`);
          await clickDo('act0');
          const result = await page.evaluate(() => {
            const cue = livingPlus.current;
            return cue ? { phase: cue.round?.phase, text: cue.text } : null;
          });
          if (!result || result.phase !== 'beat') throw new Error(`出拳后没有进入 beat 阶段：${JSON.stringify(result)}`);
          return result;
        },
      },
    ];

    const executed = [];
    let nextAction = 0;
    let simulationTime = -SIMULATION_STEP;
    console.log(`capture: ${frameCount} frames @ ${fps} fps from ${path.basename(htmlPath)} (simulation ticks every ${SIMULATION_STEP} ms)`);
    for (let index = 0; index < frameCount; index += 1) {
      const outputTime = index * step;
      // Advance the validated 10 Hz simulation to the last tick at or before
      // this output frame. With --fps 10 these are the same instants; with
      // other rates only the screenshot cadence changes.
      const targetSimulationTime = Math.floor(outputTime / SIMULATION_STEP) * SIMULATION_STEP;
      while (simulationTime < targetSimulationTime) {
        simulationTime += SIMULATION_STEP;
        // Set the virtual clock first so every event handler sees the same time
        // as the simulation tick it belongs to.
        await page.evaluate(value => window.__demoSetNow(value), simulationTime);
        while (nextAction < timeline.length && simulationTime >= timeline[nextAction].at) {
          const action = timeline[nextAction];
          nextAction += 1;
          const state = await action.run();
          executed.push({ name: action.name, plannedAtMs: action.at, actualAtMs: simulationTime, state: state ?? null });
          console.log(`  [${String(simulationTime).padStart(5)} ms] ${action.name}`);
        }
        await page.evaluate(value => renderAt(value), simulationTime);
      }
      const framePath = path.join(framesDir, `frame-${String(index).padStart(4, '0')}.png`);
      await page.screenshot({ path: framePath, type: 'png' });
      if (index % 20 === 0 || index === frameCount - 1) {
        console.log(`  frame ${index + 1}/${frameCount}`);
      }
    }

    const finalState = await page.evaluate(() => {
      const cue = livingPlus.current;
      return {
        title: document.title,
        tab: document.querySelector('#demoUI').dataset.tab,
        apartment,
        simulatedClockMs: Math.round(performance.now()),
        cue: cue ? { resident: cue.s.id, kind: cue.kind, phase: cue.round?.phase ?? null, result: cue.round?.result ?? null, text: cue.text } : null,
        roster: slots.filter(slot => slot.id).map(slot => ({ id: slot.id, state: slot.state })),
      };
    });
    if (pageErrors.length) throw new Error(`页面脚本报错：${JSON.stringify(pageErrors)}`);
    if (network.length) throw new Error(`离线页面意外发起网络连接：${JSON.stringify(network)}`);
    if (consoleErrors.length) console.warn(`页码控制台错误（未中断）：${JSON.stringify(consoleErrors)}`);
    if (!finalState.cue || finalState.cue.kind !== 'rps' || finalState.cue.phase !== 'result') {
      throw new Error(`末尾没有停在猜拳结果帧：${JSON.stringify(finalState.cue)}`);
    }

    const metadata = {
      html: path.basename(htmlPath),
      title: finalState.title,
      viewport: VIEWPORT,
      fps,
      stepMs: step,
      frameCount,
      durationMs: frameCount * step,
      simulationStepMs: SIMULATION_STEP,
      simulationEndMs: END_MS,
      fixedLocalTime: FIXED_LOCAL_TIME,
      seed: SEED,
      caption: CAPTION,
      frames: Array.from({ length: frameCount }, (_, index) => `frame-${String(index).padStart(4, '0')}.png`),
      actions: executed,
      final: finalState,
      checks: { pageErrors: pageErrors.length, networkRequests: network.length },
    };
    fs.writeFileSync(path.join(framesDir, 'capture.json'), JSON.stringify(metadata, null, 2) + '\n', 'utf8');
    console.log(`capture: done -> ${framesDir}`);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error.stack || String(error));
  process.exitCode = 1;
});
