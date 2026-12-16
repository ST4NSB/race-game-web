import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
const server = await preview({ preview: { host: '127.0.0.1', port: 4399 } });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
try {
  await mkdir('review/mobile', { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-300));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto(server.resolvedUrls.local[0] + '?inspect');
  await page.tap('#settings');
  assert.equal(await page.textContent('#menu-title'), 'SETTINGS');
  assert.equal(await page.isVisible('#restart'), false);
  await page.selectOption('#scale', '.85');
  await page.uncheck('#assist');
  await page.tap('#resume');
  assert.equal(await page.isVisible('#controls'), false);
  await page.tap('#start');
  assert.equal(await page.inputValue('#quality'), 'low');
  const cdp = await page.context().newCDPSession(page);
  const touchPoints = await page.locator('[data-key=KeyW],[data-key=KeyA]').evaluateAll((nodes) =>
    nodes.map((n, id) => {
      const r = n.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, id };
    }),
  );
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
  await page.waitForFunction(() => apex.stats().speed > 3 && apex.stats().steer > 0.4);
  await page.screenshot({ path: 'review/mobile/drive.jpg' });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction(() => !apex.stats().gas && apex.stats().steer < 0.05);
  await page.tap('#touch-reset');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'review/mobile/portrait.jpg' });
  await page.tap('#touch-pause');
  await page.selectOption('#quality', 'medium');
  await page.tap('#apply');
  await page.waitForURL(/quality=medium/);
  await page.tap('#start');
  assert.equal(await page.inputValue('#quality'), 'medium');
  assert.equal(await page.inputValue('#scale'), '.85');
  assert.equal(await page.isChecked('#assist'), false);
  await page.waitForFunction(() => apex.stats().elapsed > 0.3);
  assert.equal(await page.evaluate(() => apex.stats().error), 0);
  assert.deepEqual(errors, []);
  console.log('Mobile checks passed');
} finally {
  await browser.close();
  await server.close();
}
