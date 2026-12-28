// Offline checks for the casting hint, English studio chrome and head cue state.
const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, headless: true });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1440, height: 950 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const ready = () => page.waitForFunction(() => document.querySelector('#stage')?.dataset.ready === 'true', null, { timeout: 60000 });
    await page.goto(pathToFileURL(process.argv[2]).href);
    await ready();
    assert.equal(await page.evaluate(() => I18n.lang), 'zh');
    assert.deepEqual(await page.locator('.roomtab button').allTextContents(), ['状态栏', '工作室', '单片机']);

    await page.getByRole('button', { name: '单片机', exact: true }).click();
    await page.locator('.castHelp summary').click();
    await page.locator('#display-mode-hint').waitFor({state:'visible'});
    const zh = await page.evaluate(() => {
      const hint = document.querySelector('#display-mode-hint');
      return {
        hidden: hint?.hidden,
        text: hint?.innerText || '',
        href: hint?.querySelector('a')?.getAttribute('href'),
        toolsHidden: document.querySelector('#display-tools')?.hidden
      };
    });
    assert.equal(zh.hidden, false, 'offline page explains the missing cast button');
    assert.equal(zh.toolsHidden, true, 'cast tools stay hidden on file://');
    assert.equal(zh.href, 'http://127.0.0.1:8765/studio');
    assert.match(zh.text, /投送/);

    await page.locator('[data-do=lang]').click();
    await page.waitForFunction(() => window.I18n?.lang === 'en');
    await ready();
    assert.deepEqual(await page.locator('.roomtab button').allTextContents(), ['Status', 'Studio', 'Panel']);
    await page.locator('[data-do=tab-panel]').click();
    await page.locator('.castHelp summary').click();
    await page.locator('#display-mode-hint').waitFor({state:'visible'});
    const en = await page.evaluate(() => ({
      hint: document.querySelector('#display-mode-hint')?.innerText || '',
      hidden: document.querySelector('#display-mode-hint')?.hidden,
      modes: Object.fromEntries(Object.entries(modes).map(([key, value]) => [key, value[0]])),
      translated: I18n.t('等你确认 · 12 秒')
    }));
    assert.equal(en.hidden, false);
    assert.match(en.hint, /Casting is only available from the local service page/);
    assert.equal(en.modes.waiting, 'Waiting');
    assert.equal(en.translated, 'Waiting · 12s');

    await page.evaluate(() => {
      setResidentState(slots[0], 'waiting');
      renderAt(performance.now());
    });
    await page.waitForTimeout(220);
    assert.equal(await page.evaluate(() => slots[0].visualState), 'waiting');
    await page.evaluate(() => {
      setResidentState(slots[0], 'done');
      renderAt(performance.now());
    });
    await page.waitForTimeout(220);
    assert.equal(await page.evaluate(() => slots[0].visualState), 'done');
    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS studio UX: cast hint, English chrome, head cue states');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
