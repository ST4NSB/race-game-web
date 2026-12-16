import { countryside } from './countryside.js';
import * as THREE from 'three';

// Shared by the road, collision queries, scenery and minimap.
const N = 720;
export const ROAD_HALF_WIDTH = 9.1;
const railOffset = ROAD_HALF_WIDTH + 1.25;
const circuitFurniture = {
  huts: [
    [48, -1], [144, 1], [258, -1], [370, -1], [485, 1], [624, -1],
  ],
  timingLine: 0,
  tireBanks: [
    [104, -1], [178, 1], [296, -1], [326, 1], [424, -1], [524, 1], [585, -1],
  ],
  // Turn-in sample, outside verge and longest countdown in metres.
  brakingZones: [
    [82, -1, 150],
    [149, 1, 50],
    [232, -1, 50],
    [281, -1, 100],
    [340, -1, 50],
    [400, -1, 50],
    [496, 1, 150],
    [565, -1, 50],
    [650, -1, 100],
  ],
  nets: [
    [0, 130, -1], [145, 203, 1], [271, 309, -1], [334, 448, -1],
    [485, 554, 1], [560, 610, -1], [644, N, -1],
  ],
};
// In metres, ordered from the timing line along the main straight.
const anchors = [
  [-220, -70],
  [-220, 35],
  [-220, 130],
  [-210, 155],
  [-186, 165],
  [-162, 155],
  [-152, 130],
  [-148, 68],
  [-126, 35],
  [-86, 31],
  [-49, 65],
  [-16, 132],
  [28, 166],
  [74, 169],
  [106, 150],
  [127, 117],
  [156, 104],
  [199, 100],
  [228, 74],
  [236, 29],
  [226, -21],
  [190, -65],
  [125, -79],
  [68, -65],
  [16, -35],
  [-24, -39],
  [-43, -71],
  [-36, -108],
  [-4, -148],
  [0, -179],
  [-25, -201],
  [-85, -205],
  [-157, -199],
  [-201, -174],
  [-220, -130],
];
const curve = new THREE.CatmullRomCurve3(
  anchors.map(([x, z]) => new THREE.Vector3(-x, 0, z)),
  true,
  'centripetal',
);
// Resolve the short hairpin spans before resampling at equal distances.
curve.arcLengthDivisions = 4096;
const center = curve.getSpacedPoints(N).slice(0, N);
const tangent = center.map((_, i) =>
  center[(i + 1) % N]
    .clone()
    .sub(center[(i + N - 1) % N])
    .normalize(),
);
const normal = tangent.map((t) => new THREE.Vector3(-t.z, 0, t.x));
const y0 = 0.08;
const point = (i, offset = 0, y = y0) =>
  center[(i + N) % N]
    .clone()
    .addScaledVector(normal[(i + N) % N], offset)
    .setY(y);

function bandGeometry(left, right, y, uvScale = 1) {
  const pos = [],
    uv = [],
    indices = [];
  for (let i = 0; i <= N; i++) {
    const j = i % N;
    const a = point(j, left, y),
      b = point(j, right, y);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    uv.push(0, i * uvScale, 1, i * uvScale);
    if (i < N) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function texture(seed, colorA, colorB, size = 512) {
  let s = seed;
  const random = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const base = random() * 0.72 + random() * 0.28,
      mix = base * 0.52;
    for (let k = 0; k < 3; k++) image.data[i + k] = colorA[k] * (1 - mix) + colorB[k] * mix;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
function makeInstancedRoadside(scene) {
  const steel = new THREE.MeshStandardMaterial({
    name: 'TrackSteel',
    color: 0x9ca1a3,
    metalness: 0.85,
    roughness: 0.48,
    side: THREE.DoubleSide,
  });

  const darkSteel = new THREE.MeshStandardMaterial({
    name: 'TrackSteel',
    color: 0x777d80,
    metalness: 0.7,
    roughness: 0.58,
  });

  const reflectorMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8d5bc,
    roughness: 0.38,
    metalness: 0.05,
  });

  const dummy = new THREE.Object3D();

  for (const side of [-1, 1]) {
    const offset = side * railOffset;

    // Corrugated W-profile galvanized guardrail.
    const profile = [
      [0.045, 0.345],
      [-0.04, 0.35],
      [-0.04, 0.384],
      [0.1, 0.42],
      [0.13, 0.5],
      [-0.03, 0.59],
      [-0.03, 0.65],
      [0.13, 0.74],
      [0.1, 0.82],
      [-0.04, 0.86],
      [-0.04, 0.884],
      [0.045, 0.89],
    ];

    const vertices = [];
    const indices = [];
    const uv = [];

    for (let i = 0; i <= N; i++) {
      for (let j = 0; j < profile.length; j++) {
        const [depth, height] = profile[j];

        const p = point(i % N, offset + depth * side, height);

        vertices.push(p.x, p.y, p.z);
        uv.push(i / 8, j / profile.length);

        if (i < N && j < profile.length - 1) {
          const k = i * profile.length + j;
          const next = k + profile.length;

          indices.push(k, next, k + 1, k + 1, next, next + 1);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));

    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));

    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const rail = new THREE.Mesh(geometry.toNonIndexed(), steel);
    rail.geometry.computeVertexNormals();
    rail.castShadow = true;
    rail.receiveShadow = true;
    scene.add(rail);

    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1.05, 0.22), darkSteel, N);

    const bolts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 12, 8), steel, N * 2);

    const reflectors = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.06, 0.1, 0.15),
      reflectorMaterial,
      N / 4,
    );

    for (let i = 0; i < N; i++) {
      dummy.position.copy(point(i, offset + side * 0.23, 0.42));

      dummy.rotation.set(0, Math.atan2(tangent[i].x, tangent[i].z), 0);

      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);

      for (let b = 0; b < 2; b++) {
        dummy.position.copy(point(i, offset - side * 0.034, 0.37 + b * 0.245));

        dummy.updateMatrix();
        bolts.setMatrixAt(i * 2 + b, dummy.matrix);
      }

      if (i % 4 === 0) {
        dummy.position.copy(point(i, offset - side * 0.045, 0.866));

        dummy.updateMatrix();

        reflectors.setMatrixAt(i / 4, dummy.matrix);
      }
    }

    posts.castShadow = true;
    posts.receiveShadow = true;
    bolts.castShadow = true;

    scene.add(posts, bolts, reflectors);
  }
}
export function buildTrack(scene, compact = false) {
  const foliage = countryside(
    scene,
    { nearest, point, tangent, N, length: curve.getLength() },
    circuitFurniture,
    compact,
  );
  const gravel = texture(7, [92, 86, 74], [165, 152, 127]);
  gravel.repeat.set(1, 36);
  const verge = new THREE.Mesh(
    bandGeometry(-ROAD_HALF_WIDTH - 4, ROAD_HALF_WIDTH + 4, -0.05, 0.17),
    new THREE.MeshStandardMaterial({
      name: 'RacingGravel',
      map: gravel,
      color: 0x81796a,
      roughness: 1,
      side: THREE.DoubleSide,
    }),
  );
  const edgeDistance = [];
  for (let i = 0; i <= N; i++) edgeDistance.push(-13.1, 13.1);
  verge.geometry.setAttribute('lateral', new THREE.Float32BufferAttribute(edgeDistance, 1));
  verge.receiveShadow = true;
  scene.add(verge);
  const asphalt = texture(9, [42, 44, 43], [85, 87, 86]);
  asphalt.repeat.set(1, 85);
  const road = new THREE.Mesh(
    bandGeometry(-ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.06, 0.12),
    new THREE.MeshStandardMaterial({
      name: 'RacingAsphalt',
      map: asphalt,
      color: 0x555b60,
      roughness: 0.29,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
  );
  road.receiveShadow = true;
  scene.add(road);
  const path = [];
  for (let i = 0; i <= N; i++)
    for (const side of [-1, 1]) path.push(side * ROAD_HALF_WIDTH, (i * curve.getLength()) / N);
  road.geometry.setAttribute('path', new THREE.Float32BufferAttribute(path, 2));
  const white = new THREE.MeshStandardMaterial({
    name: 'TrackConcrete',
    color: 0xc2c1b6,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const edge = new THREE.Mesh(
      bandGeometry(side * (ROAD_HALF_WIDTH - 0.24), side * (ROAD_HALF_WIDTH - 0.42), 0.064),
      white,
    );
    edge.receiveShadow = true;
    scene.add(edge);
    const pos = [],
      idx = [],
      colors = [];
    for (let i = 0; i < N; i++) {
      const tint = new THREE.Color(i % 2 === 0 ? 0xae3227 : 0xd3cfc2);
      for (const [t, h] of [
        [0, 0],
        [0.025, 1],
        [0.975, 1],
        [1, 0],
      ]) {
        const k = pos.length / 3;
        for (const [w, y] of [
          [0, 0.058],
          [0.12, 0.068],
          [0.76, 0.083],
          [1.14, 0.074],
          [1.14, -0.055],
        ]) {
          const a = point(i, side * (ROAD_HALF_WIDTH + w), y + h * 0.008);
          pos.push(...a.lerp(point(i + 1, side * (ROAD_HALF_WIDTH + w), a.y), t));
          colors.push(...tint.clone().multiplyScalar(0.48 + 0.52 * h));
        }
        if (t < 1) for (let j = k; j < k + 4; j++) idx.push(j, j + 1, j + 5, j + 1, j + 6, j + 5);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const kerb = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        name: 'TrackConcrete',
        vertexColors: true,
        roughness: 0.56,
        side: THREE.DoubleSide,
      }),
    );
    kerb.receiveShadow = true;
    scene.add(kerb);
  }
  // Chequered start line at 0, on the back straight.
  for (let col = 0; col < 12; col++) {
    for (let row = 0; row < 2; row++) {
      const offset = -ROAD_HALF_WIDTH + col * ((ROAD_HALF_WIDTH * 2) / 12);
      if ((col + row) % 2 === 0) {
        const tile = new THREE.Mesh(
          bandGeometrySegment(row, 1, offset, offset + (ROAD_HALF_WIDTH * 2) / 12, 0.086),
          white,
        );
        scene.add(tile);
      }
    }
  }
  makeInstancedRoadside(scene);

  if (!compact) addGrass(scene);
  // Grass surface uses photographic PBR textures.
  return {
    foliage,
    roadWidth: ROAD_HALF_WIDTH * 2,
    railLimit: railOffset - 0.04,
    pointAt: (u, offset = 0, y = 0.38) => point(Math.round((((u % 1) + 1) % 1) * N) % N, offset, y),
    tangentAt: (u) => tangent[Math.round((((u % 1) + 1) % 1) * N) % N].clone(),
    nearest: nearest,
  };
}
function bandGeometrySegment(start, count, left, right, y) {
  const pos = [],
    idx = [];
  for (let i = 0; i <= count; i++) {
    const a = point(start + i, left, y),
      b = point(start + i, right, y);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    if (i < count) {
      let k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function nearest(pos) {
  let best = Infinity,
    index = 0;
  for (let i = 0; i < N; i++) {
    const dx = pos.x - center[i].x,
      dz = pos.z - center[i].z,
      d = dx * dx + dz * dz;
    if (d < best) {
      best = d;
      index = i;
    }
  }
  let u = index,
    closest = best;
  for (const direction of [-1, 1]) {
    const a = center[index],
      b = center[(index + direction + N) % N];
    const x = b.x - a.x,
      z = b.z - a.z;
    const t = THREE.MathUtils.clamp(((pos.x - a.x) * x + (pos.z - a.z) * z) / (x * x + z * z), 0, 1);
    const d = (pos.x - a.x - x * t) ** 2 + (pos.z - a.z - z * t) ** 2;
    if (d < closest) {
      closest = d;
      u = index + direction * t;
    }
  }
  const j = Math.floor(u),
    fraction = u - j,
    k = (j + N) % N,
    next = (k + 1) % N;
  const dir = tangent[k].clone().lerp(tangent[next], fraction).normalize();
  const delta = pos.clone().sub(center[k].clone().lerp(center[next], fraction));
  const offset = -dir.z * delta.x + dir.x * delta.z;
  return { index, progress: ((u + N) % N) / N, offset, distance: Math.sqrt(closest), tangent: dir };
}
function addGrass(scene) {
  let seed = 17391;

  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const vertices = [];
  const indices = [];

  const bladeColors = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 + random() * 0.7;
    const x = Math.cos(angle);
    const z = Math.sin(angle);

    const height = 0.028 + random() * 0.059;
    const width = 0.003 + random() * 0.002;

    const base = vertices.length / 3;

    vertices.push(-x * width, 0, -z * width, x * width, 0, z * width, x * 0.028 + 0.012, height, z * 0.034);

    bladeColors.push(0.26, 0.26, 0.18, 0.26, 0.26, 0.18, 1.18, 1.11, 0.86);
    indices.push(base, base + 1, base + 2);
  }

  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(bladeColors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const chunkSize = 24;
  const perChunk = 5400;

  for (let base = 0; base < N; base += chunkSize) {
    for (const side of [-1, 1]) {
      const mesh = new THREE.InstancedMesh(geometry, material, perChunk);

      for (let j = 0; j < perChunk; j++) {
        const i = base + Math.floor(random() * Math.min(chunkSize, N - base));

        const offset = side * (ROAD_HALF_WIDTH + 3.27 + random() ** 1.6 * 3.6);

        const p = point(i, offset, -0.067);

        p.addScaledVector(tangent[i], (random() - 0.5) * 2.5);

        dummy.position.copy(p);
        dummy.rotation.set(0, random() * Math.PI * 2, 0);

        dummy.scale.set(0.8 + random() * 0.5, 0.7 + random() * 0.6, 0.8 + random() * 0.5);

        dummy.updateMatrix();
        mesh.setMatrixAt(j, dummy.matrix);

        color.setHSL(0.17 + random() * 0.065, 0.32 + random() * 0.18, 0.075 + random() * 0.055);

        mesh.setColorAt(j, color);
      }

      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      mesh.name = 'Verge tufts';

      scene.add(mesh);
    }
  }
}
