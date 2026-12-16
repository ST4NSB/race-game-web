import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Sample the actual triangles so small plants stay rooted on the slopes.
function ground(field, x, z) {
  const { width, widthSegments: n } = field.parameters;
  const u = (x / width + 0.5) * n,
    v = (z / width + 0.5) * n;
  const col = Math.floor(u),
    row = Math.floor(v),
    i = row * (n + 1) + col;
  const a = u - col,
    b = v - row,
    p = field.attributes.position;
  if (a + b < 1) return (1 - a - b) * p.getY(i) + a * p.getY(i + 1) + b * p.getY(i + n + 1);
  return (a + b - 1) * p.getY(i + n + 2) + (1 - a) * p.getY(i + n + 1) + (1 - b) * p.getY(i + 1);
}

export async function forestFloor(scene, { point, nearest, field, N, rand, layout }) {
  const loader = new GLTFLoader(),
    texture = new T.TextureLoader();
  const [stone, fern, alpha, bark] = await Promise.all([
    loader.loadAsync('/nature/rock_moss_set_01/rock_moss_set_01.gltf'),
    loader.loadAsync('/nature/fern_02/fern_02.gltf'),
    texture.loadAsync('/nature/fern_02/alpha.jpg'),
    texture.loadAsync('/detail/jolcham_oak_bark_01.jpg'),
  ]);
  alpha.flipY = false;
  bark.colorSpace = T.SRGBColorSpace;
  const wood = new T.Mesh(
    new T.CylinderGeometry(0.45, 1, 1, 10),
    new T.MeshStandardMaterial({ map: bark, roughness: 0.96, color: 0x938776 }),
  );
  const plants = fern.scene.children,
    rocks = stone.scene.children;
  for (const mesh of plants) {
    const m = mesh.material;
    m.alphaMap = alpha;
    m.alphaTest = 0.38;
    m.alphaToCoverage = true;
    m.color.setHex(0x9ca285);
  }
  const groups = new Map(),
    dummy = new T.Object3D(),
    up = new T.Vector3(0, 1, 0);
  function add(mesh, sector) {
    const key = mesh.uuid + '-' + sector;
    if (!groups.has(key)) groups.set(key, { mesh, transforms: [] });
    dummy.updateMatrix();
    groups.get(key).transforms.push(dummy.matrix.clone());
  }
  function branch(a, b, r, sector) {
    dummy.position.lerpVectors(a, b, 0.5);
    dummy.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    dummy.scale.set(r, a.distanceTo(b), r);
    add(wood, sector);
  }
  const pick = (list) => list[Math.floor(rand() * list.length)];
  for (let i = 0; i < N; i += 3) {
    const side = rand() < 0.5 ? -1 : 1;
    if (layout.huts.some(([j, s]) => s === side && Math.abs(i - j) < 4)) continue;
    const sector = Math.floor(i / 36);
    const p = point(i, side * (16.8 + rand() * 12), 0);
    const rocky = rand() < 0.53;
    const type = pick(rocks),
      plant = pick(plants);
    const count = 3 + Math.floor(rand() * 6);
    for (let j = 0; j < count; j++) {
      const x = p.x + (rand() - 0.5) * 7,
        z = p.z + (rand() - 0.5) * 6;
      dummy.position.set(x, 0, z);
      if (nearest(dummy.position).distance < 15.6) continue;
      dummy.position.y = ground(field, x, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      if (rocky && j < 2) {
        const scale = j === 0 ? 0.55 + rand() * 1.1 : 0.28 + rand() * 0.45;
        dummy.scale.set(scale, scale * (0.78 + rand() * 0.45), scale);
        add(type, sector);
      } else {
        dummy.scale.setScalar(1.05 + rand() * 1.65);
        dummy.position.y -= 0.03;
        add(plant, sector);
      }
    }
    if (!rocky && rand() < 0.65) {
      const a = p.clone(),
        b = point((i + 1) % N, side * (17 + rand() * 6), 0);
      a.y = ground(field, a.x, a.z) + 0.09;
      b.y = ground(field, b.x, b.z) + 0.06;
      branch(a, b, 0.145, sector);
      const fork = a.clone().lerp(b, 0.59);
      branch(fork, fork.clone().add(new T.Vector3(0.69, 0.46, 0.54)), 0.059, sector);
    }
  }
  for (const { mesh, transforms } of groups.values()) {
    const batch = new T.InstancedMesh(mesh.geometry, mesh.material, transforms.length);
    transforms.forEach((m, i) => batch.setMatrixAt(i, m));
    batch.name = mesh.material.alphaMap ? 'Woodland' : 'Forest floor';
    batch.receiveShadow = true;
    batch.castShadow = true;
    scene.add(batch);
  }
}
