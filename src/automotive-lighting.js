import * as T from 'three';

// Mesh names are GLTFLoader names, including suffixes on repeated wheel parts.
// Do not edit imported materials in place. Tires, wipers and grills share one.
export function finishCar(model, envMap) {
  const metal = (color, roughness, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, envMap, envMapIntensity: 0.91 });
  const paint = new T.MeshPhysicalMaterial({
    name: 'Rosso',
    color: 0xb70203,
    roughness: 0.36,
    metalness: 0,
    ior: 1.42,
    specularIntensity: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.105,
    envMap,
    envMapIntensity: 1.04,
  });
  const dust = new T.TextureLoader().load('/detail/brown_mud_02.jpg');
  dust.wrapS = dust.wrapT = T.RepeatWrapping;
  dust.anisotropy = 8;
  paint.userData.dust = dust;
  const glass = new T.MeshPhysicalMaterial({
    color: 0x09161b,
    roughness: 0.105,
    ior: 1.52,
    transparent: true,
    opacity: 0.63,
    depthWrite: false,
    envMap,
    envMapIntensity: 1.35,
  });
  const red = metal(0x940304, 0.18);
  red.emissive.setHex(0xa00001);
  const materials = {
    body: paint,
    glass,
    lights_red: red,
    brakes: red,
    lights: metal(0x92999c, 0.15, 0.8),
    leds: metal(0xc7c8bd, 0.23, 0.7),
    chrome: metal(0xb6b5b2, 0.32, 0.98),
    metal: metal(0x898783, 0.34, 0.92),
    tire: metal(0x242326, 0.83),
    rim: metal(0xb9b8b5, 0.23, 0.86),
    brake: metal(0x797470, 0.46, 0.88),
    wheel: metal(0x858484, 0.32, 0.88),
    nuts: metal(0x474440, 0.28, 0.9),
    grills: metal(0x0c0c0e, 0.66),
    wipers: metal(0x181818, 0.72),
    carbon_fibre_trim: metal(0x242426, 0.32, 0.28),
    carbon_fibre: metal(0x1a191b, 0.42, 0.25),
    plastic_gray: metal(0x212122, 0.58),
    leather: metal(0x221f1c, 0.71),
    interior_dark: metal(0x141416, 0.79),
    interior_light: metal(0x383435, 0.68),
    trim: metal(0x481112, 0.57),
  };
  // The upper seal crosses several imported meshes. Their local origins differ.
  for (const [part, height] of [
    ['metal', 0.48],
    ['interior_light', 0.48],
    ['interior_dark', 0.47],
    ['glass', 0.304],
  ]) {
    surfaceFinish(
      materials[part],
      'header-' + part,
      `
      if (localPos.x < 0. && localPos.z > ${height}) {
        diffuseColor.rgb = vec3(.006);
        metalnessFactor = 0.;
        roughnessFactor = .88;
      }
    `,
    );
  }
  surfaceFinish(
    paint,
    'enamel',
    `
    // The imported body includes a thin painted lip along the black windscreen seal.
    if(localPos.z>.438 && localPos.x<0.) {
      diffuseColor.rgb=vec3(.006);
      roughnessFactor=.84;
    }
    // Object-space road film collects along sills and behind the wheel arches.
    float coatHeight=localPos.z+.70;
    float sill=1.-smoothstep(.19,.62,coatHeight);
    float wheelWake=1.-smoothstep(.25,1.05,abs(abs(localPos.x)-1.4));
    float speck=texture2D(roadDust,localPos.xy*.67+localPos.zz*vec2(.13,.74)).r;
    float dirt=sill*(.18+.28*wheelWake)*smoothstep(.015,.38,speck);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.077,.053),dirt);
    roughnessFactor+=.35*dirt;
    float detail=1.-smoothstep(.001,.006,length(fwidth(localPos)));
    float peel=sin(2241.*localPos.x+495.*localPos.z)*sin(1431.*localPos.y+570.*localPos.z);
    roughnessFactor+=.03*detail*peel;
    diffuseColor.rgb*=1.+.014*detail*peel;
  `,
  );
  surfaceFinish(
    materials.brake,
    'rotor',
    `
    float r=length(localPos.yz);
    float theta=atan(localPos.y,localPos.z);
    float track=floor(r*78.);
    vec2 cell=vec2(fract(theta*5.72958+track*.16)-.5,fract(r*78.)-.5);
    float hole=(1.-smoothstep(.13,.25,length(cell*vec2(2.,1.))))*smoothstep(.10,.12,r);
    float fade=1.-smoothstep(.001,.006,fwidth(r));
    diffuseColor.rgb*=mix(.48,1.35,smoothstep(.095,.115,r))*(1.+fade*(.085*sin(r*1470.)-.98*hole));
    roughnessFactor+=hole*fade*.45;
  `,
  );
  surfaceFinish(
    materials.tire,
    'sidewall',
    `
    float r=length(localPos.yz);
    float groove=1.-smoothstep(.0008,.002,min(abs(r-.298),abs(r-.335)));
    diffuseColor.rgb*=1.+.32*groove;
    roughnessFactor-=.09*groove;
  `,
  );
  // Thin mirror rims and exhaust tubes can occupy a fraction of a multisample
  // pixel. Sample normals within the covered triangle instead of extrapolating.
  for (const m of new Set(Object.values(materials))) {
    const finish = m.onBeforeCompile;
    const cacheKey = m.customProgramCacheKey();
    m.customProgramCacheKey = () => cacheKey + '-centroid';
    m.onBeforeCompile = function (shader, renderer) {
      finish.call(this, shader, renderer);
      for (const stage of ['vertex', 'fragment']) {
        const chunk = 'normal_pars_' + stage;
        shader[stage + 'Shader'] = shader[stage + 'Shader'].replace(
          '#include <' + chunk + '>',
          T.ShaderChunk[chunk].replace('varying vec3 vNormal;', 'centroid varying vec3 vNormal;'),
        );
      }
    };
  }
  model.traverse((o) => {
    if (!o.isMesh) return;
    const id = o.name.replace(/(_\d+|_[fr][lr])$/, '');
    if (materials[id]) o.material = materials[id];
    o.castShadow = id !== 'glass';
    o.receiveShadow = true;
  });
}

// Keep the probe world-aligned. Three filters the updated HDR cube once for
// all explicit envMap users. Never render the car back into its own lighting.
export function vehicleProbe(scene, renderer, car, contact, quality) {
  const target = new T.WebGLCubeRenderTarget(quality.cube, { type: T.HalfFloatType });
  const camera = new T.CubeCamera(0.15, 650, target);
  let ready = false;
  function update() {
    const p = car.group.position;
    if (ready && Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < quality.spacing) return;
    camera.position.copy(p);
    camera.position.y += 1.04;
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    car.group.visible = contact.visible = false;
    try {
      camera.update(renderer, scene);
      ready = true;
    } finally {
      renderer.shadowMap.autoUpdate = auto;
      car.group.visible = contact.visible = true;
    }
  }
  return { map: target.texture, update };
}
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// The caliper follows steering but stays fixed while the disc rotates.
export function caliper(pivot, side, front) {
  const block = new T.Mesh(
    new RoundedBoxGeometry(0.082, 0.216, 0.095, 3, 0.023),
    new T.MeshStandardMaterial({ color: 0xb3160a, metalness: 0.25, roughness: 0.36 }),
  );
  block.position.set(0.007 * side, 0, front ? 0.155 : -0.155);
  block.castShadow = block.receiveShadow = true;
  pivot.add(block);
}

function surfaceFinish(material, kind, fragment) {
  material.customProgramCacheKey = () => kind;
  material.onBeforeCompile = (shader) => {
    if (kind === 'enamel') {
      shader.uniforms.roadDust = { value: material.userData.dust };
      shader.fragmentShader =
        'uniform sampler2D roadDust;\n' +
        shader.fragmentShader.replace(
          '#include <lights_physical_fragment>',
          `#include <lights_physical_fragment>
         if(localPos.z>.438 && localPos.x<0.) material.clearcoat=0.;`,
        );
    }
    shader.vertexShader =
      'varying vec3 localPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalPos=position;');
    shader.fragmentShader =
      'varying vec3 localPos;\n' +
      shader.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\n' + fragment,
      );
  };
}
