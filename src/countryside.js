import { forestFloor } from './forest-floor.js';
import { plantWoodland } from './woodland.js';
import { trackside } from './trackside.js';
import * as T from 'three';

export function countryside(scene, { nearest, point, tangent, N, length }, layout, compact) {
  let seed = 684;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const { sin, cos } = Math;
  const height = (x, z, d) =>
    -0.065 +
    T.MathUtils.smoothstep(d, 16, 85) *
      (5 + 3 * sin(x * 0.034 + z * 0.015) + 2 * cos(z * 0.062) + sin(x * 0.08 - z * 0.04)) +
    T.MathUtils.smoothstep(d, 95, 260) * (15 + 11 * cos(x * 0.021) * sin(z * 0.013));
  const field = new T.PlaneGeometry(1400, 1400, 420, 420).rotateX(-Math.PI / 2);
  const a = field.attributes.position,
    v = new T.Vector3(),
    shades = [];
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i);
    const d = nearest(v).distance;
    a.setY(i, height(v.x, v.z, d));
    const s = 0.68 + 0.28 * T.MathUtils.smoothstep(d, 12, 19) + 0.05 * sin(v.x * 1.1);
    shades.push(s, s, s);
  }
  field.computeVertexNormals();
  const grass = new T.Mesh(
    field,
    new T.MeshStandardMaterial({ name: 'RacingGrass', vertexColors: true, roughness: 1 }),
  );
  grass.receiveShadow = true;
  scene.add(grass);

  const textures = new T.TextureLoader();
  const foliage = Promise.all([
    textures.loadAsync('/woodland.webp'),
    compact ? null : textures.loadAsync('/nature/canopy.webp'),
  ]);
  const batches = [[], []];
  for (let i = 0; i < 520; i++) {
    const X = rand() * 940 - 470,
      Z = rand() * 940 - 470;
    if (Math.hypot(X, Z) < 110 && X > 0) continue;
    for (let k = 0; k < 12; k++) {
      const x = X + rand() * 55 - 27,
        z = Z + rand() * 45 - 22;
      const d = nearest(v.set(x, 0, z)).distance;
      if (d < 22 || (d < 65 && z < 0 && x > 0)) continue;
      const h = (k < 4 ? 3 : 10) + rand() * (k < 4 ? 4 : 13);
      const species = rand() < 0.68 ? 0 : 1;
      const y = height(x, z, d) - 0.4 - (k < 4 ? h * 0.28 : 0);
      const shade = 0.55 + rand() * 0.45;
      batches[species].push({ x, y, z, h, angle: rand() * Math.PI, shade });
    }
  }
  // Low scrub along sheltered outer banks, breaking up exposed tree bases.
  for (let i = 0; i < N; i++) {
    if (sin(i * 0.053) < -0.22) continue;
    for (let n = 0; n < 4; n++) {
      const p = point(i, -21 - rand() * 5, 0).addScaledVector(tangent[i], rand() * 3);
      const h = 2 + rand() * 3.5;
      batches[0].push({
        x: p.x,
        z: p.z,
        y: height(p.x, p.z, nearest(p).distance) - h * 0.36,
        h,
        angle: rand() * Math.PI,
        shade: 0.38 + rand() * 0.45,
      });
    }
  }

  // Independent UV set keeps canopy shade anchored when the grass texture tiles.
  field.setAttribute('uv1', field.attributes.uv.clone());
  grass.material.aoMap = canopyShade(batches, field.parameters.width);
  grass.material.aoMapIntensity = 0.68;
  field.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  trackside(scene, { point, tangent, N, length }, layout);
  const floor = compact ? null : forestFloor(scene, { point, nearest, field, N, rand, layout });
  return Promise.all([floor, foliage]).then(([, [atlas, canopy]]) => {
    if (canopy) canopy.colorSpace = T.SRGBColorSpace;
    atlas.colorSpace = T.SRGBColorSpace;

    return plantWoodland(scene, batches, atlas, canopy, nearest);
  });
}

// Stamp a reusable soft contact and a wider, slightly offset crown on the terrain.
function canopyShade(batches, width) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(canvas.width / width, canvas.height / width);
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 64;
  const brush = stamp.getContext('2d');
  const g = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,.92)');
  g.addColorStop(0.38, 'rgba(0,0,0,.52)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  brush.fillStyle = g;
  brush.fillRect(0, 0, 64, 64);
  for (const trees of batches)
    for (const { x, z, h } of trees) {
      const r = h < 9 ? h * 0.65 : h * 0.54;
      ctx.globalAlpha = 0.54;
      ctx.drawImage(stamp, x - r * 0.87, z - r, 2 * r, 1.8 * r);
      ctx.globalAlpha = 0.9;
      const foot = Math.min(2.4, r * 0.65);
      ctx.drawImage(stamp, x - foot, z - foot, foot * 2, foot * 2);
    }
  const map = new T.CanvasTexture(canvas);
  map.channel = 1;
  return map;
}
