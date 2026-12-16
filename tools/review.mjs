import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const width = Number(process.argv[2] || 1920);
const quality = process.argv[3] || 'ultra';
const dir = 'review/' + quality + '-' + width;
await mkdir(dir, { recursive: true });
const server = await preview({ preview: { host: '127.0.0.1', port: 4397 } });
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
  const p = await browser.newPage({ viewport: { width, height: (width * 9) / 16 } });
  const errors = [];
  // Observe the actual mixed output without adding instrumentation to the game.
  await p.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (destination, ...args) {
      if (destination === this.context.destination) {
        const meter = this.context.createAnalyser();
        connect.call(this, meter);
        window.reviewAudio = () => {
          const data = new Float32Array(meter.fftSize);
          meter.getFloatTimeDomainData(data);
          return { state: meter.context.state, peak: data.reduce((a, b) => Math.max(a, Math.abs(b)), 0) };
        };
      }
      return connect.call(this, destination, ...args);
    };
  });
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(-600));
  });
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.goto(server.resolvedUrls.local[0] + '?inspect&profile&quality=' + quality, {
    waitUntil: 'domcontentloaded',
  });
  await p.click('#settings');
  assert.equal(await p.textContent('#menu-title'), 'SETTINGS');
  await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(() => apex.stats().elapsed), 0);
  await p.waitForTimeout(200);
  await p.screenshot({ path: dir + '/welcome.png' });
  await p.click('#start');
  await p.waitForFunction(() => Number.isFinite(apex.stats().ignitionAge) && apex.stats().ignitionAge >= 0);
  await p.screenshot({ path: dir + '/ignition.png' });
  await p.waitForTimeout(1600);
  const shot = async (n) => {
    await p.waitForTimeout(170);
    await p.screenshot({ path: dir + '/' + n + '.png' });
  };
  await shot('chase');
  const sound = await p.evaluate(() => window.reviewAudio());
  console.log('Audio', sound);
  assert.ok(sound.peak > 0.001 && sound.state === 'running');
  assert.equal(await p.locator('#viewport canvas').evaluate((e) => getComputedStyle(e).cursor), 'none');
  await p.addStyleTag({
    content: '#app > :not(#viewport):not(#vignette):not(#grain){display:none!important}',
  });
  const poses = {
    rear: [[3, 1.4, -5], [0, 0.65, 0], 32],
    front: [[-3.4, 1.25, 4.9], [0, 0.6, 0], 32],
    side: [[6, 0.94, 0], [0, 0.6, 0], 28],
    paint: [[1.6, 1.6, -2.9], [0.6, 0.88, -1.5], 32],
    tire: [[2.3, 0.52, -1.5], [0.86, 0.36, -1.35], 35],
    exhaust: [[0.48, 0.46, -3.3], [0, 0.34, -2.18], 32],
    road: [[2, 0.46, 3], [2, 0, 5], 35],
    grass: [[-12.6, 0.54, 0], [-13.4, 0, 2.4], 36],
    rail: [[-8, 0.94, 0], [-10, 0.45, 4], 43],
    post: [[6, 2, 27], [9, 1.6, 51], 29],
    wide: [[24, 17, -28], [0, 2, 26], 46],
    horizon: [[0, 5, -4], [0, 4, 50], 32],
  };
  for (let [n, pose] of Object.entries(poses)) {
    await p.evaluate((pose) => apex.view(pose), pose);
    await p.waitForTimeout(180);
    await shot(n);
  }

  await p.evaluate(() => {
    apex.view(null, 0.06, 58);
    apex.advance(22, ['KeyW']);
  });
  await shot('fast');
  await p.evaluate(() => {
    apex.view(null, 0.11, 32);
    apex.advance(27, ['KeyD']);
  });
  await shot('turn');
  await p.evaluate(() => {
    apex.view(null, 0.06, 32);
    apex.advance(55, ['Space', 'KeyD']);
  });
  await shot('drift');
  await p.evaluate(() => {
    apex.view(null, 0.06, 18);
    apex.advance(115, ['Space']);
    apex.advance(12, ['KeyW']);
  });
  await shot('launch');
  await p.evaluate(() => apex.view([[3.8, 1.2, 3], [3.8, 0, 5.3], 49]));
  await shot('rain');
  await p.evaluate(() => apex.view(null, 114 / 480, 42));
  await shot('braking-boards');
  await p.evaluate(() => apex.view(null, 169 / 480, 34));
  await shot('turn-in');
  await p.evaluate(() => apex.view([[6, 1.8, 0], [27, 4, 10], 52]));
  await shot('woodland');
  await p.evaluate(() => apex.view([[12, 2, 0], [32, 9, 10], 53]));
  await shot('canopy');
  await p.evaluate(() => apex.view(null, 0.969));
  await shot('timing-bridge');
  const grind = await p.evaluate(() => {
    apex.view(null, 0.06, 47);
    for (let i = 0; i < 500; i++) {
      apex.advance(1, ['KeyW', 'KeyA']);
      const s = apex.stats();
      if (s.contact && s.scrape > 0.45 && s.impactTime > 0 && s.elapsed - s.impactTime > 0.33)
        return s.contact;
    }
  });
  assert.ok(grind, 'sustained moving rail contact after the initial impact');
  await shot('grind');
  await p.evaluate(() => {
    apex.view(null, 0.06, 58);
    apex.drive();
  });
  await p.keyboard.down('w');
  const report = await p.evaluate(async () => {
    await new Promise(requestAnimationFrame); // Discard the previous inspection pose.
    const gl = document.querySelector('canvas').getContext('webgl2');
    let frames = [],
      cpu = [],
      dist = [],
      offset = [],
      last;
    for (let i = 0; i < 320; i++) {
      const t = await new Promise(requestAnimationFrame),
        s = apex.stats();
      if (last) frames.push(t - last);
      last = t;
      cpu.push(s.cpu);
      dist.push(s.distance);
      offset.push(Math.abs(s.offset));
    }
    frames.sort((x, y) => x - y);
    const mean = (a) => a.reduce((x, y) => x + y) / a.length;
    return {
      renderer: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      fps: 1000 / mean(frames),
      median: frames[159],
      p95: frames[303],
      cpu: mean(cpu),
      maxOffset: Math.max(...offset),
      distance: [Math.min(...dist), Math.max(...dist)],
      stats: apex.stats(),
    };
  });
  console.log(report);
  assert.ok(report.distance[1] - report.distance[0] < 1e-5 && report.stats.fov === 62);
  assert.ok(report.maxOffset < 9.2);
  await p.keyboard.up('w');
  await p.keyboard.press('r');
  for (const [key, test] of Object.entries({
    ArrowUp: (s) => s.speed > 0,
    ArrowLeft: (s) => s.steer > 0,
    ArrowRight: (s) => s.steer < 0,
    ArrowDown: (s) => s.speed < 0,
    c: (s) => s.fov === 62 && Math.abs(s.distance - 5.36) < 0.01,
    r: (s) => s.speed === 0,
  })) {
    await p.keyboard.down(key);
    await p.waitForTimeout(key === 'ArrowDown' ? 650 : 350);
    await p.keyboard.up(key);
    const s = await p.evaluate(() => apex.stats());
    assert.ok(test(s), key);
    assert.equal(s.error, 0);
  }
  await p.keyboard.press('Escape');
  const frozen = await p.evaluate(() => apex.stats().elapsed);
  await p.waitForTimeout(250);
  assert.equal(await p.evaluate(() => apex.stats().elapsed), frozen);
  assert.equal(await p.evaluate(() => window.reviewAudio().state), 'suspended');
  await p.keyboard.press('Escape');
  await p.evaluate(() => {
    apex.view(null, 0.06, 18);
    apex.advance(200, ['Space']);
  });
  assert.equal(await p.evaluate(() => apex.stats().speed), 0);
  await shot('brake');
  const impact = await p.evaluate(() => {
    apex.view(null, 0.06, 58);
    let loss = 0,
      peak = 0,
      maxOffset = 0,
      previous = 58;
    for (let i = 0; i < 420; i++) {
      apex.advance(1, ['KeyW']);
      const s = apex.stats();
      maxOffset = Math.max(maxOffset, Math.abs(s.offset));
      peak = Math.max(peak, s.impact);
      loss = Math.max(loss, previous - s.speed);
      previous = s.speed;
    }
    return { loss, peak, maxOffset };
  });
  console.log('Rail contact', impact);
  assert.ok(impact.maxOffset < 9.2 && impact.peak > 0 && impact.loss > 0);
  const lap = await p.evaluate(async () => {
    apex.view(null, 0.995);
    apex.advance(1900, []);
    apex.advance(175, ['KeyW']);
    await new Promise(requestAnimationFrame);
    return { ...apex.stats(), hud: document.querySelector('#best-lap').textContent };
  });
  assert.ok(Number.isFinite(lap.best) && lap.hud !== '-');
  console.log('Timing', lap.elapsed, lap.progress, lap.best);
  await writeFile(dir + '/metrics.json', JSON.stringify({ report, errors, lap }, null, 2));
  if (process.argv[4] === 'motion') {
    await p.evaluate(() => apex.view(null, 0.06, 58));
    for (let i = 0; i < 60; i++) {
      const frame = await p.evaluate(async (i) => {
        apex.advance(2, i >= 36 && i < 42 ? ['KeyD'] : ['KeyW']);
        await new Promise(requestAnimationFrame);
        const s = apex.stats();
        if (s.error || Math.abs(s.distance - Math.hypot(5.1, 1.65)) > 1e-5 || s.fov !== 62)
          throw Error('Motion regression');
        return document.querySelector('#viewport canvas').toDataURL('image/jpeg', 0.95).split(',')[1];
      }, i);
      await writeFile(dir + '/motion-' + String(i).padStart(2, '0') + '.jpg', Buffer.from(frame, 'base64'));
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
