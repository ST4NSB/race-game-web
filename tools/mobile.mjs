import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 4399 } });
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const device of ['iPhone 13', 'Pixel 5 landscape', 'iPad Pro 11']) {
    assert.ok(devices[device]);
    const page = await browser.newPage(devices[device]);
    const requests = [];
    page.on('request', r => requests.push(r.url()));
    await page.goto(server.resolvedUrls.local[0] + '?quality=extreme', { waitUntil: 'networkidle' });
    assert.equal(await page.locator('h1:visible').innerText(), 'Play on PC.');
    assert.equal(await page.isVisible('#start'), false);
    assert.equal(await page.locator('canvas').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(requests.filter(url => url.endsWith('.js')).length, 1, requests.join('\n'));
    assert.equal(requests.some(url => /\.(glb|webp|ogg|mp3|hdr|wasm)/.test(url)), false);
    await page.close();
  }
  console.log('Mobile notice passed on emulated phone, landscape and tablet');
} finally {
  await browser.close();
  await server.close();
}
