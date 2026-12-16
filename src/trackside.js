import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function trackside(scene, { point, tangent, length, N }, layout) {
  const plaster = new T.TextureLoader().load('/detail/painted_plaster_wall.jpg');
  plaster.wrapS = plaster.wrapT = T.RepeatWrapping;
  plaster.anisotropy = 8;
  plaster.colorSpace = T.SRGBColorSpace;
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
  // Timing bridge with twin lattice chords, signal pods and service ladder.
  if (layout.timingLine !== undefined) {
    const i = layout.timingLine;
    for (const side of [-1, 1]) {
      const x = side * 12.2;
      box(i, x, 0.24, 1.25, 0.62, 1.65, 0x908e84);
      for (const z of [-0.51, 0.51]) {
        box(i, x, 3.54, 0.22, 6.1, 0.2, steel, z);
        if (side === 1) continue;
        for (const y of [5.82, 6.68]) box(i, 0, y, 24.7, 0.14, 0.15, steel, z);
        for (let j = 0; j < 28; j++) {
          const p = point(i, (j - 13.5) * 0.87, 6.25).addScaledVector(tangent[i], z);
          groups.get(steel).push(
            new T.BoxGeometry(0.074, 1.2, 0.074)
              .rotateZ(j % 2 ? 0.79 : -0.79)
              .rotateY(Math.atan2(tangent[i].x, tangent[i].z))
              .translate(...p),
          );
        }
      }
      for (let j = 0; j < 20; j++) box(i, x, 0.55 + j * 0.29, 0.065, 0.044, 1.1, steel);
    }
    box(i, 0, 5.4, 4.14, 0.91, 0.36, frame);
    for (let j = -2; j <= 2; j++) {
      box(i, j * 0.76, 5.4, 0.69, 0.84, 0.16, 0x161b1c, -0.22);
      for (const y of [5.21, 5.59]) {
        const p = point(i, j * 0.76, y).addScaledVector(tangent[i], -0.32);
        const lens = 0x56100e;
        if (!groups.has(lens)) groups.set(lens, []);
        groups.get(lens).push(
          new T.CylinderGeometry(0.149, 0.149, 0.06, 18)
            .rotateX(Math.PI / 2)
            .rotateY(Math.atan2(tangent[i].x, tangent[i].z))
            .translate(...p),
        );
        box(i, j * 0.76, y + 0.155, 0.35, 0.025, 0.21, frame, -0.39);
      }
    }
  }
  // Reuse a hollow tire cross-section for strapped safety banks beyond the rail.
  if (layout.tireBanks?.length) {
    const section = [
      [0.19, -0.09],
      [0.27, -0.11],
      [0.32, -0.087],
      [0.33, -0.066],
      [0.33, 0.066],
      [0.32, 0.087],
      [0.27, 0.11],
      [0.19, 0.09],
      [0.19, -0.09],
    ].map(([r, y]) => new T.Vector2(r, y));
    const tires = new T.InstancedMesh(
      new T.LatheGeometry(section, 18),
      new T.MeshStandardMaterial({ roughness: 0.83, side: T.DoubleSide }),
      layout.tireBanks.length * 24 * 5,
    );
    const dummy = new T.Object3D();
    let id = 0;
    for (const [start, side] of layout.tireBanks) {
      for (let j = 0; j < 24; j++) {
        const d = (j - 11.5) * 0.69;
        const index = Math.round((d * N) / length);
        const i = (start + index + N) % N;
        const along = d - (index * length) / N;
        dummy.position.copy(point(i, side * 12.65, 0)).addScaledVector(tangent[i], along);
        for (let layer = 0; layer < 5; layer++) {
          dummy.position.y = 0.045 + layer * 0.221;
          dummy.rotation.y = j * 0.85 + layer;
          dummy.updateMatrix();
          tires.setMatrixAt(id, dummy.matrix);
          tires.setColorAt(
            id++,
            new T.Color(Math.floor(j / 4) % 2 ? 0x303030 : 0x9d3425).multiplyScalar(
              0.78 + 0.18 * Math.cos(j + layer),
            ),
          );
        }
        if (j % 3 === 0) box(i, side * 12.65, 0.5, 0.677, 1.13, 0.052, frame, along);
      }
    }
    tires.castShadow = tires.receiveShadow = true;
    scene.add(tires);
  }
  for (const [i, s] of layout.huts) {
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
    // Soft marshal post pad. Recessed seams, webbing and reflectors.
    const pad = new T.Group();
    pad.position.copy(point(i, s * 10.86, 0.76));
    pad.rotation.y = Math.atan2(tangent[i].x, tangent[i].z);
    const vinyl = new T.MeshStandardMaterial({
      color: 0xe4580e,
      map: plaster,
      bumpMap: plaster,
      bumpScale: 0.004,
      roughness: 0.51,
    });
    for (const side of [-1, 1]) {
      const cushion = new T.Mesh(new RoundedBoxGeometry(0.61, 1.58, 0.56, 3, 0.07), vinyl);
      cushion.position.z = side * 0.28;
      cushion.castShadow = cushion.receiveShadow = true;
      pad.add(cushion);
    }
    scene.add(pad);
    for (const y of [0.23, 1.19]) box(i, s * 10.86, y, 0.625, 0.065, 1.1, 0x353331);
    for (const z of [-0.56, 0.56]) box(i, s * 10.86, 1.37, 0.43, 0.075, 0.014, 0xdedbc5, z);
    box(i, b, 2.7, 0.64, 0.046, 0.09, 0xe6e1ca, -2.015);
    box(i, b, 2.01, 2.93, 0.038, 0.06, frame, -1.994);
    for (const z of [-1.76, 1.76]) box(i, b, 1.94, 3, 0.04, 0.05, frame, z);
  }
  for (const [turn, s] of layout.turns) {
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
  ctx.lineWidth = 2.8;
  for (let i = 0; i <= 256; i += 32) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
  }
  ctx.stroke();
  ctx.fillStyle = '#24282a';
  for (let i = 0; i <= 256; i += 32) for (let j = 0; j <= 256; j += 32) ctx.fillRect(i - 2, j - 2, 4, 4);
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
  for (const [start, end, s] of layout.nets) {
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
      if (i % 2 === 0) {
        box(j, s * 11, 1.84, 0.105, 3.85, 0.105, steel);
        box(j, s * 11, 0.38, 0.19, 0.87, 0.19, frame);
        for (const y of [0.97, 2.26, 3.62]) box(j, s * 11, y, 0.153, 0.065, 0.185, steel);
        box(j, s * 11, 3.775, 0.132, 0.04, 0.132, frame);
      }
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
        map: color === 0x384f5c ? null : plaster,
        bumpMap: color === 0x384f5c ? null : plaster,
        bumpScale: 0.003,
        roughness: color === 0x384f5c ? 0.09 : 0.56,
        metalness: color === steel ? 0.65 : 0,
      }),
    );
    o.castShadow = o.receiveShadow = true;
    scene.add(o);
  }
}
