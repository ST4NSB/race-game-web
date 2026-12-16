import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { drive, initialize } from '../src/driving.js';
import { italia } from '../src/italia.js';

function run(speed, heading = 0, x = 0, limit = 10.19) {
  const p = new Vector3(x, 0, 0),
    s = { speed, heading, elapsed: 0, steer: 0 };
  initialize(s);
  const track = { railLimit: limit, nearest: (p) => ({ offset: -p.x, tangent: new Vector3(0, 0, 1) }) };
  function advance(steps, buttons = [], car = italia) {
    const keys = new Set(buttons);
    for (let i = 0; i < steps; i++) {
      s.elapsed += 1 / 120;
      drive(s, p, track, keys, 1 / 120, true, car);
    }
  }
  return { s, p, advance };
}
test('both rails separate an angled car and dissipate energy without reversing its travel down the track', () => {
  for (const side of [-1, 1]) {
    const { s, p, advance } = run(46, side * 0.4, side * 8.6);
    advance(1);
    assert.ok(s.impact > 0);
    assert.ok(Math.abs(p.x) < 8.6);
    assert.ok(Math.hypot(s.speed, s.slide) < 46);
    assert.ok(s.speed > 0);
    assert.ok((s.speed * Math.sin(s.heading) + s.slide * Math.cos(s.heading)) * side < 0);
  }
});
test('Space stops without reverse and S engages reverse only after the stop', () => {
  const { s, advance } = run(22);
  advance(240, ['Space']);
  assert.equal(s.speed, 0);
  advance(60, ['KeyS']);
  assert.ok(s.speed < 0);
});
test('turning with handbrake breaks rear traction and release restores grip', () => {
  const a = run(32, 0, 0, 500),
    b = run(32, 0, 0, 500);
  a.advance(42, ['KeyA']);
  b.advance(42, ['KeyA', 'Space']);
  assert.ok(Math.abs(b.s.slide) > Math.abs(a.s.slide) * 1.5);
  b.advance(120);
  assert.ok(Math.abs(b.s.slide) < 0.15);
});
test('car dimensions and track width determine when contact begins', () => {
  const a = run(0, 0, 7, 9),
    b = run(0, 0, 7, 9);
  a.advance(1);
  b.advance(1, [], { ...italia, halfWidth: 2.3 });
  assert.equal(a.p.x, 7);
  assert.ok(Math.abs(b.p.x - 6.7) < 1e-6);
});

test('continuous rubbing keeps the emitter on either rail without retriggering a crash', () => {
  for (const side of [-1, 1]) {
    const { s, p, advance } = run(35, 0, side * (10.19 - italia.halfWidth));
    for (let i = 0; i < 60; i++) {
      advance(1);
      assert.ok(s.contact && Math.abs(s.contact.x - side * 10.19) < 1e-6);
      assert.equal(s.contact.z, p.z);
      assert.ok(s.scrape > 0.9);
      assert.equal(s.impactTime, -1);
    }
    advance(90, [side === 1 ? 'KeyD' : 'KeyA']);
    assert.equal(s.contact, null);
    assert.ok(s.scrape < 0.01);
  }
});
test('a short correction at racing speed uses less grip than sustained lock', () => {
  const tap = run(55, 0, 0, 500),
    hold = run(55, 0, 0, 500);
  tap.advance(5, ['KeyA']);
  tap.advance(13);
  hold.advance(18, ['KeyA']);
  assert.ok(tap.s.heading > 0 && tap.s.heading < hold.s.heading * 0.65);
});

test('launch is edge triggered and rearms after slowing, with no bursts on high speed taps', () => {
  const { s, advance } = run(0, 0, 0, 500);
  advance(1, ['KeyW']);
  const first = s.launchTime;
  assert.ok(first > 0);
  advance(215, ['KeyW']);
  assert.equal(s.launchTime, first);
  advance(3);
  advance(3, ['KeyW']);
  assert.equal(s.launchTime, first);
  advance(120, ['Space']);
  assert.ok(s.speed < italia.launchSpeed);
  advance(1, ['KeyW']);
  assert.equal(s.launchTime, s.elapsed);
});
