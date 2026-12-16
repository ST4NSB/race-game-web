import { wetFilm } from './road-mirror.js';
import * as THREE from 'three';

const noise = `
varying vec3 apexWorld;

float apexHash(vec2 p) {
    return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
}

float apexNoise(vec2 p) {
    vec2 i=floor(p);
    vec2 f=fract(p);
    f=f*f*(3.0-2.0*f);

    return mix(
        mix(apexHash(i),apexHash(i+vec2(1,0)),f.x),
        mix(apexHash(i+vec2(0,1)),apexHash(i+vec2(1,1)),f.x),
        f.y
    );
}

float apexFBM(vec2 p) {
    return apexNoise(p)*0.55
         + apexNoise(p*2.03)*0.28
         + apexNoise(p*4.11)*0.12
         + apexNoise(p*8.17)*0.05;
}
`;

function surfaceShader(material, type, uniforms, mud) {
  const colorCode = {
    asphalt: `
            float lane=abs(trackPos.x-2.7*sin(trackPos.y*.022));
            float rubber=1.-smoothstep(.17,.78,abs(lane-.86));
            float patches=apexFBM(apexWorld.xz*.61);
            float wet=smoothstep(.35,.68,apexFBM(trackPos*vec2(.49,.12))+.19*(patches-.5)-.12*rubber);
            float seam=smoothstep(.016,.052,abs(abs(trackPos.x)-3.4));
            diffuseColor.rgb *= mix(.86,1.14,patches)*mix(.7,1.,seam);
            diffuseColor.rgb *= (1.-.19*rubber)*mix(1.,.51,wet);
            diffuseColor.rgb *= 1.-.26*smoothstep(8.2,9.1,abs(trackPos.x));
        `,

    grass: `
            float field=apexFBM(apexWorld.xz*0.12);
            float growth=apexFBM(apexWorld.xz*1.7);

            vec3 tint=mix(
                vec3(0.69,0.72,0.52),
                vec3(0.94,1.08,0.83),
                field
            );

            // Attenuate the repeat of the scanned path with a second, rotated sample.
            #ifdef USE_MAP
              vec2 alt=mat2(.66,.75,-.75,.66)*vMapUv*.57;
              diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,alt).rgb*diffuse*0.83,.48);
            #endif
            diffuseColor.rgb *= tint;
            diffuseColor.rgb *= mix(0.74,1.12,growth);
            float bare=smoothstep(.57,.84,field*.61+growth*.39);
            diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(mudMap,apexWorld.xz*.44).rgb*.48,bare*.62);
        `,

    gravel: `
            float margin=abs(vergeOffset)+.85*apexFBM(apexWorld.xz*1.7)+.33*apexNoise(apexWorld.xz*34.);
            if(margin>13.12)discard;
            diffuseColor.rgb*=1.-.48*smoothstep(12.55,13.12,margin);
            float stones=apexNoise(apexWorld.xz*44.0);
            float soil=apexFBM(apexWorld.xz*0.8);

            diffuseColor.rgb *= mix(0.61,1.13,stones);
            diffuseColor.rgb *= mix(0.74,1.04,soil);
            diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(mudMap,apexWorld.xz*.55).rgb*.52,
              .85*smoothstep(11.9,13.07,margin)+.14*smoothstep(.5,.8,soil));
            diffuseColor.rgb*=.63+.37*smoothstep(.0,.68,abs(abs(vergeOffset)-10.44));
        `,

    kerb: `
            float grain=apexNoise(apexWorld.xz*85.0);
            float wear=apexFBM(apexWorld.xz*3.0);

            float chipped=smoothstep(0.57,0.79,wear);

            diffuseColor.rgb *= mix(0.65,1.04,grain);
            diffuseColor.rgb *= mix(0.72,1.0,wear);

            diffuseColor.rgb=mix(
                diffuseColor.rgb,
                vec3(0.19,0.18,0.16),
                chipped*0.55
            );
        `,

    steel: `
            vec2 p=vec2(
                apexWorld.x+apexWorld.z,
                apexWorld.y
            );

            float zinc=apexNoise(p*38.0);
            float oxidation=apexFBM(p*2.4);
            float streak=apexNoise(p*vec2(19.0,1.2));

            diffuseColor.rgb *= mix(0.89,1.08,zinc);
            diffuseColor.rgb *= mix(0.75,1.0,oxidation);
            diffuseColor.rgb *= mix(0.87,1.04,streak);
        `,
  };

  const roughnessCode = {
    asphalt: `
            roughnessFactor=clamp(
                roughnessFactor*mix(1.0,0.32,wet),
                0.16,0.96
            );
        `,

    steel: `
            roughnessFactor=clamp(
                roughnessFactor+oxidation*0.24,
                0.25,0.82
            );
        `,
  };

  material.onBeforeCompile = (shader) => {
    if (type === 'grass' || type === 'gravel') {
      shader.uniforms.mudMap = { value: mud };
      shader.fragmentShader = 'uniform sampler2D mudMap;\n' + shader.fragmentShader;
    }
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 apexWorld;',
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
            #include <begin_vertex>

            vec4 apexPosition=vec4(transformed,1.0);

            #ifdef USE_INSTANCING
                apexPosition=instanceMatrix*apexPosition;
            #endif

            apexWorld=(modelMatrix*apexPosition).xyz;
            `,
    );

    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + noise);

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n' + colorCode[type],
    );

    if (roughnessCode[type]) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n' + roughnessCode[type],
      );
    }
    if (type === 'gravel') {
      shader.vertexShader =
        'attribute float lateral; varying float vergeOffset;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvergeOffset=lateral;',
        );
      shader.fragmentShader = 'varying float vergeOffset;\n' + shader.fragmentShader;
    }
    if (type === 'asphalt') wetFilm(shader, uniforms);
  };

  material.customProgramCacheKey = () => `apex-${type}`;
  material.needsUpdate = true;
}

export function finishSurfaces(scene, uniforms) {
  const mud = new THREE.TextureLoader().load('/detail/brown_mud_02.jpg');
  mud.colorSpace = THREE.SRGBColorSpace;
  mud.wrapS = mud.wrapT = THREE.RepeatWrapping;
  mud.anisotropy = 8;
  const processed = new Set();

  scene.traverse((object) => {
    if (!object.isMesh) return;

    const m = object.material;

    if (!m?.isMeshStandardMaterial) return;
    if (processed.has(m)) return;

    let type = null;

    if (m.name === 'RacingAsphalt') {
      type = 'asphalt';
      m.roughness = 0.76;
      m.metalness = 0;
      m.envMapIntensity = 0.65;
      m.normalScale?.set(0.48, 0.48);
    } else if (m.name === 'RacingGrass') {
      type = 'grass';
      m.roughness = 1;
      m.envMapIntensity = 0.16;
    } else if (m.name === 'RacingGravel') {
      type = 'gravel';
      m.roughness = 0.96;
      m.envMapIntensity = 0.2;
    } else if (m.name === 'TrackSteel' && !m.map) {
      type = 'steel';
      m.color.setHex(0x858d90);
      m.roughness = 0.46;
      m.envMapIntensity = 0.8;
    } else if (m.name === 'TrackConcrete' && !m.map && !object.isInstancedMesh) {
      type = 'kerb';
      m.envMapIntensity = 0.18;
      object.receiveShadow = true;
    }

    if (type) {
      surfaceShader(m, type, uniforms, mud);
      processed.add(m);
    }
  });

  console.info('[APEX] Detailed surface materials:', processed.size);
}
