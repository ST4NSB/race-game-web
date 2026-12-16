import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Each batch has static transforms. Only wind is animated.
function animateBranches(shader, windTime) {
  shader.uniforms.windTime = windTime;
  shader.vertexShader =
    'uniform float windTime;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    vec2 anchor=instanceMatrix[3].xz;
    // A continuous deformation shared by wood, foliage and shadow keeps
    // forks connected. Vary taper, lean and crown spread at each root.
    vec3 variant=sin(vec3(anchor.x,anchor.y,anchor.x+anchor.y)*vec3(.73,.39,.61));
    float crown=smoothstep(.55,3.8,position.y);
    float taper=1.+variant.x*(.15-.31*crown);
    transformed.xz*=taper;
    transformed.xz+=crown*variant.yz*vec2(.34,.26);
    transformed.y+=crown*.18*sin(position.z*1.6+variant.z*3.)*variant.x;
    float phase=dot(anchor,vec2(.31,.43))+windTime*1.35;
    float bend=pow(max(position.y*.22,0.),2.);
    transformed.x+=bend*(.036*sin(phase)+.014*sin(phase*2.7+position.z*2.));
    transformed.z+=bend*.012*sin(phase*2.1+position.x*5.);
  `,
    );
}

// Spatial batches let each camera cull trees outside its frustum.
function sectors(trees) {
  const size = 84,
    groups = new Map();
  for (const tree of trees) {
    const key = Math.floor(tree.x / size) + ',' + Math.floor(tree.z / size);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(tree);
  }
  return groups.values();
}

export async function detailedTrees(scene, models) {
  const windTime = { value: 0 };
  const textures = new T.TextureLoader();
  const load = (file) => textures.loadAsync('/nature/' + file);
  const [model, trunk, normal, branch, sprays] = await Promise.all([
    new GLTFLoader().loadAsync('/nature/broadleaf.gltf'),
    load('tree_small_02_diff_1k.jpg'),
    load('tree_small_02_nor_gl_1k.jpg'),
    load('tree_small_02_branch_diff_1k.jpg'),
    load('sprays.webp'),
  ]);
  for (const tex of [trunk, normal, branch, sprays]) {
    tex.flipY = false;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    if (tex !== normal) tex.colorSpace = T.SRGBColorSpace;
  }
  const dummy = new T.Object3D();
  function place({ x, y, z, angle, h, shade }) {
    dummy.position.set(x, y, z);
    dummy.rotation.y = angle * 2;
    const spread = (h / 4.76) * (0.92 + 0.19 * Math.sin(x));
    dummy.scale.set(spread, h / 4.76, spread * (0.94 + 0.16 * Math.cos(z)));
    dummy.updateMatrix();
    return {
      matrix: dummy.matrix.clone(),
      tint: new T.Color(
        1 + 0.15 * Math.sin(z),
        0.97 + 0.065 * Math.cos(z),
        0.94 + 0.14 * Math.cos(x),
      ).multiplyScalar(0.64 + 0.55 * shade),
    };
  }
  const levels = {};
  for (const [name, trees] of Object.entries(models))
    levels[name] = Array.from(sectors(trees), (group) => group.map(place));

  for (const part of model.scene.children) {
    const level = part.name.endsWith('Near') ? 'Near' : 'Mid';
    const leaves = part.name.startsWith('Leaves'),
      main = part.name.startsWith('Trunk');
    const material = new T.MeshStandardMaterial({
      map: leaves ? sprays : main ? trunk : branch,
      normalMap: main ? normal : null,
      roughness: leaves ? 0.6 : 0.89,
      color: leaves ? 0xffffff : 0xa5aaa0,
      vertexColors: leaves,
      side: T.DoubleSide,
      alphaTest: leaves ? 0.28 : 0,
      alphaToCoverage: leaves,
      envMapIntensity: leaves ? 0.64 : 0.42,
    });
    function patch(shader) {
      animateBranches(shader, windTime);
      if (leaves) {
        // Diffuse sky transmitted through the leaf plus a warm backlit edge.
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          float backlight=pow(max(0.,dot(normalize(vViewPosition),mat3(viewMatrix)*normalize(vec3(110.,-210.,85.)))),3.);
          vec3 transmit=vec3(.35,.38,.34)+vec3(.42,.49,.21)*backlight;
          vec3 sheen=totalSpecular/(1.+totalSpecular*80.);
          outgoingLight=totalDiffuse*.81+diffuseColor.rgb*transmit+sheen;
          #include <opaque_fragment>
        `,
        );
      }
    }
    const depth = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
      map: material.map,
      alphaTest: material.alphaTest,
      side: T.DoubleSide,
    });
    for (const m of [material, depth]) {
      m.customProgramCacheKey = () => part.name;
      m.onBeforeCompile = patch;
    }
    for (const instances of levels[level]) {
      const mesh = new T.InstancedMesh(part.geometry, material, instances.length);
      mesh.name = leaves ? 'Woodland' : 'Tree wood';
      mesh.customDepthMaterial = depth;
      mesh.castShadow = mesh.receiveShadow = true;
      instances.forEach(({ matrix, tint }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, tint);
      });
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += 5; // Allow for crown spread, lean and wind.
      scene.add(mesh);
    }
  }
  return (time) => {
    windTime.value = time;
  };
}
