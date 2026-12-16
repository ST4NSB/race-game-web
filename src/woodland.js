import { detailedTrees } from './tree-lod.js';
import * as T from 'three';

// A root's closest approach to the circuit is fixed for the entire session.
// No camera, mirror or probe can change its representation.
const detailedRadius = 42,
  meshRadius = 76;
export function plantWoodland(scene, batches, atlas, canopy, nearest) {
  const models = { Near: [], Mid: [] };
  const layers = Array.from({ length: 6 }, () => []);
  for (const [species, trees] of batches.entries()) {
    for (const tree of trees) {
      const { x, z, h, angle } = tree;
      const distance = canopy && h >= 9 ? nearest(new T.Vector3(x, 0, z)).distance : Infinity;
      if (distance <= meshRadius) {
        models[distance <= detailedRadius ? 'Near' : 'Mid'].push(tree);
        continue;
      }
      const near = distance < 145;
      const view =
        near && (species || Math.sin(x + z) > 0.03) ? 2 + Math.floor((angle * 4) / Math.PI) : species;
      layers[view].push(tree);
    }
  }
  const dummy = new T.Object3D();
  for (const [view, trees] of layers.entries()) {
    if (!trees.length) continue;
    const baked = view >= 2;
    const g = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i);
      if (baked) uv.setXY(i, ((view % 2) + u) * 0.5, ((view < 4 ? 1 : 0) + v) * 0.5);
      else uv.setX(i, view ? 0.58 + u * 0.388 : 0.006 + u * 0.546);
    }
    const material = new T.MeshBasicMaterial({
      map: baked ? canopy : atlas,
      alphaTest: 0.16,
      alphaToCoverage: true,
      side: T.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `
        if(diffuseColor.a<.12)discard;
        #ifdef ALPHA_TO_COVERAGE
          diffuseColor.a=smoothstep(.12,.77,diffuseColor.a);
        #else
          if(diffuseColor.a<.34)discard;
        #endif
      `,
      );
    };
    // Two fixed planes keep distant silhouettes visible from either direction
    // without rotating the forest as the car passes it.
    const mesh = new T.InstancedMesh(g, material, trees.length * 2);
    let id = 0;
    for (const { x, y, z, h, angle, shade } of trees) {
      const width = baked ? 1.26 : view ? 0.8 : 1.13;
      dummy.position.set(x, y, z);
      dummy.scale.set(h * width * (0.89 + 0.14 * Math.sin(x)), h, 1);
      const tint = baked ? new T.Color(1, 0.99, 0.88) : new T.Color(0.79, 1, 0.97);
      tint.multiplyScalar(shade * (baked ? 1.36 : 1));
      for (const rotation of [angle, angle + Math.PI / 2]) {
        dummy.rotation.y = rotation;
        dummy.updateMatrix();
        mesh.setMatrixAt(id, dummy.matrix);
        mesh.setColorAt(id++, tint);
      }
    }
    mesh.name = 'Woodland';
    scene.add(mesh);
  }
  return canopy ? detailedTrees(scene, models) : () => {};
}
