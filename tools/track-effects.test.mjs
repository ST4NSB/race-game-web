import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, BufferGeometry, BufferAttribute } from 'three';
import { boardStation } from '../src/trackside.js';
import { shower } from '../src/rain.js';

test('distance countdown follows unequal segments across the start line', () => {
  const points = [
    [0, 0],
    [30, 0],
    [30, 40],
    [0, 40],
  ].map(([x, z]) => new Vector3(x, 0, z));
  const at = (d) => boardStation((i) => points[i], 4, 1, d);
  assert.equal(at(0), 1);
  assert.equal(at(50), 3.5);
  assert.equal(at(100), 2);
  assert.throws(() => at(150), RangeError);
});

test('each falling drop hits the splash origin, then lands elsewhere on its next fall', () => {
  const buffers = [];
  const update = shower((array) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(array, 3));
    buffers.push(geometry);
    return { geometry };
  });
  const p = new Vector3(-15, 1, -7);
  const [drops, splashes] = buffers;
  const xyz = drops.attributes.position.array,
    spray = splashes.attributes.position.array;
  const hits = [];
  for (let frame = 0; frame < 750; frame++) {
    update(p, frame / 240, 0, 0);
    if (xyz[1] > 0.11) continue;
    const [x, , z] = xyz;
    update(p, (frame + 1) / 240, 0, 0);
    if (xyz[1] < 1) continue;
    assert.ok(splashes.drawRange.count > 0);
    assert.ok(Math.hypot(spray[3] - x, spray[5] - z) < 0.008);
    hits.push([x, z]);
  }
  assert.ok(hits.length >= 2);
  assert.notDeepEqual(hits[0], hits[1]);
});
