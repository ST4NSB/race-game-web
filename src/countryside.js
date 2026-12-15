import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function countryside(scene, { nearest, point, tangent, N, length }) {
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

  let loaded;
  const ready = new Promise((resolve) => {
    loaded = resolve;
  });
  const foliage = new T.TextureLoader().load('/woodland.webp', loaded, undefined, (error) => {
    leaves.visible = false;
    console.error(error);
    loaded();
  });
  foliage.colorSpace = T.SRGBColorSpace;
  const leaves = new T.MeshBasicMaterial({ map: foliage, alphaTest: 0.42, side: T.DoubleSide });
  const dummy = new T.Object3D();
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
      // Bake broad canopy occlusion into the field vertices.
      const ix = Math.round((x + 700) * 0.3),
        iz = Math.round((z + 700) * 0.3);
      for (let u = -3; u <= 3; u++)
        for (let w = -3; w <= 3; w++) {
          const j = ((iz + w) * 421 + ix + u) * 3;
          const f = 0.38 + 0.62 * T.MathUtils.smoothstep(Math.hypot(u, w), 0, h * 0.17);
          for (let c = 0; c < 3; c++) shades[j + c] = Math.min(shades[j + c], f);
        }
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
  field.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  batches.forEach((trees, species) => {
    const g = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setX(i, species ? 0.58 + uv.getX(i) * 0.388 : 0.006 + 0.546 * uv.getX(i));
    const woods = new T.InstancedMesh(g, leaves, trees.length * 2);
    let id = 0;
    for (const { x, y, z, h, angle, shade } of trees) {
      dummy.position.set(x, y, z);
      dummy.scale.set(h * (species ? 0.8 : 1.13), h, 1);
      for (const theta of [angle, angle + Math.PI / 2]) {
        dummy.rotation.y = theta;
        dummy.updateMatrix();
        woods.setMatrixAt(id, dummy.matrix);
        woods.setColorAt(id++, new T.Color(shade * 0.79, shade, shade * 0.97));
      }
    }
    woods.name = 'Woodland';
    scene.add(woods);
  });

  // Assemble painted posts and huts by finish, with local coordinates in metres.
  const groups = new Map();
  function box(i, offset, y, w, h, depth, color, along = 0) {
    const p = point(i, offset, y).addScaledVector(tangent[i], along);
    const g = new T.BoxGeometry(w, h, depth).rotateY(Math.atan2(tangent[i].x, tangent[i].z)).translate(...p);
    if (!groups.has(color)) groups.set(color, []);
    groups.get(color).push(g);
  }
  const steel = 0x727674,
    frame = 0x25312e,
    siding = 0xd2cfc0;
  for (const [i, s] of [
    [48, -1],
    [112, 1],
    [202, -1],
    [279, 1],
    [373, -1],
    [458, -1],
  ]) {
    const b = s * 15;
    box(i, b, 0.16, 3.45, 0.42, 4.55, 0x908e84);
    box(i, b, 0.92, 3, 1.26, 4, 0x566967);
    box(i, b, 1.54, 3.19, 0.11, 4.19, siding);
    box(i, b, 2.85, 3.51, 0.09, 4.52, frame);
    for (const end of [-1, 1]) {
      for (const x of [-0.48, 0.48]) box(i, b + x, 2.2, 0.056, 1.28, 0.08, siding, end * 1.98);
      box(i, b, 0.95, 2.96, 0.14, 0.05, 0xd95619, end * 2.01);
      box(i, b + 1.23, 1.5, 0.075, 2.94, 0.075, steel, end * 2.07);
    }
    box(i, b, 2.18, 2.94, 1.26, 3.94, 0x384f5c);
    box(i, b, 2.98, 3.65, 0.32, 4.65, siding);
    box(i, b, 3.17, 3.75, 0.09, 4.75, frame);
    for (const side of [-1, 1]) {
      for (let j = -2; j <= 2; j++) box(i, b + side * 1.49, 2.2, 0.09, 1.35, 0.09, siding, j);
      for (let j = -1.9; j < 2; j += 0.18) box(i, b + side * 1.51, 0.94, 0.035, 1.14, 0.04, steel, j);
    }
    box(i, b, 4.57, 0.048, 3, 0.048, steel);
    box(i, s * 10.83, 0.78, 0.62, 1.6, 1.05, 0xef580a);
  }
  for (const [turn, s] of [
    [61, -1],
    [146, -1],
    [246, -1],
    [333, -1],
    [430, -1],
  ]) {
    for (const m of [150, 100, 50]) {
      const i = (turn - Math.round((m * N) / length) + N) % N;
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#eeeedd';
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#16171b';
      ctx.font = 'bold 216px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(m, 256, 207);
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      const sign = new T.Mesh(new T.PlaneGeometry(1.72, 0.86), new T.MeshStandardMaterial({ map }));
      sign.position.copy(point(i, s * 11.72, 1.56));
      sign.rotation.y = Math.atan2(tangent[i].x, tangent[i].z) + Math.PI;
      scene.add(sign);
      box(i, s * 11.72, 1.56, 1.76, 0.9, 0.07, frame, 0.04);
      for (const dx of [-0.6, 0.6]) box(i, s * 11.72 + dx, 0.65, 0.065, 1.45, 0.065, steel, 0.1);
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = '#464940';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
  }
  ctx.stroke();
  const wire = new T.CanvasTexture(canvas);
  wire.wrapS = wire.wrapT = T.RepeatWrapping;
  wire.colorSpace = T.SRGBColorSpace;
  wire.anisotropy = 8;
  const net = new T.MeshBasicMaterial({
    map: wire,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    opacity: 0.76,
  });
  for (const [start, end, s] of [
    [0, 47, -1],
    [90, 125, 1],
    [172, 217, -1],
    [290, 348, -1],
    [420, 480, -1],
  ]) {
    const pos = [],
      uv = [],
      idx = [];
    for (let i = start; i <= end; i++) {
      const j = i % N,
        k = pos.length / 3;
      for (const y of [0.35, 3.65]) {
        pos.push(...point(j, s * 11.06, y));
        uv.push(i * 2.7, y);
      }
      if (i < end) idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      if (i % 2 === 0) box(j, s * 11, 1.84, 0.105, 3.85, 0.105, steel);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    scene.add(new T.Mesh(g, net));
    for (const y of [0.96, 3.63]) {
      const points = [];
      for (let j = start; j <= end; j++) points.push(point(j % N, s * 11, y));
      scene.add(
        new T.Mesh(
          new T.TubeGeometry(new T.CatmullRomCurve3(points), points.length * 2, 0.021, 6),
          new T.MeshStandardMaterial({ color: steel, metalness: 0.7, roughness: 0.4 }),
        ),
      );
    }
  }
  for (const [color, parts] of groups) {
    const o = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({
        color,
        roughness: color === 0x384f5c ? 0.09 : 0.56,
        metalness: color === steel ? 0.65 : 0,
      }),
    );
    o.castShadow = o.receiveShadow = true;
    scene.add(o);
  }
  return ready;
}
