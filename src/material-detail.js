import * as THREE from 'three';

const noiseGLSL = `
float apexHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1,311.7)))
        * 43758.5453123);
}

float apexNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f*f*(3.0-2.0*f);

    return mix(
        mix(apexHash(i),
            apexHash(i+vec2(1.0,0.0)),f.x),
        mix(apexHash(i+vec2(0.0,1.0)),
            apexHash(i+vec2(1.0,1.0)),f.x),
        f.y
    );
}
`;

export function detailMaterial(material, type) {
    if (material.userData.apexDetail) return;

    material.userData.apexDetail = type;

    const previous = material.onBeforeCompile;

    material.onBeforeCompile = function(shader, renderer) {
        previous.call(this, shader, renderer);

        shader.vertexShader =
            'varying vec3 vApexWorld;\n' +
            shader.vertexShader;

        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            vec4 apexPosition = vec4(transformed,1.0);

            #ifdef USE_INSTANCING
                apexPosition = instanceMatrix * apexPosition;
            #endif

            vApexWorld = (modelMatrix * apexPosition).xyz;
            `
        );

        shader.fragmentShader =
            'varying vec3 vApexWorld;\n' +
            noiseGLSL +
            shader.fragmentShader;

        let colorCode = '';
        let roughnessCode = '';

        if (type === 'asphalt') {
            colorCode = `
                vec2 ap = vApexWorld.xz;

                float macro = apexNoise(ap*0.065);
                float medium = apexNoise(ap*0.65);
                float grain = apexNoise(ap*24.0);

                float wet = smoothstep(
                    0.40,0.72,
                    macro*0.65+medium*0.35
                );

                diffuseColor.rgb *=
                    mix(0.82,1.13,medium);

                diffuseColor.rgb *=
                    mix(0.88,1.08,grain);

                diffuseColor.rgb *=
                    mix(1.0,0.58,wet);
            `;

            roughnessCode = `
                roughnessFactor *= mix(
                    1.0,0.36,wet
                );
                roughnessFactor =
                    clamp(roughnessFactor,0.12,0.95);
            `;
        }

        if (type === 'grass') {
            colorCode = `
                vec2 ap = vApexWorld.xz;

                float macro = apexNoise(ap*0.045);
                float patch = apexNoise(ap*0.38);

                vec3 dry = vec3(1.10,0.91,0.67);
                vec3 fresh = vec3(0.68,1.08,0.62);

                diffuseColor.rgb *= mix(
                    dry,fresh,macro
                );

                diffuseColor.rgb *=
                    mix(0.60,1.22,patch);
            `;
        }

        if (type === 'gravel') {
            colorCode = `
                vec2 ap = vApexWorld.xz;

                float damp = apexNoise(ap*0.4);
                float stones = apexNoise(ap*18.0);

                diffuseColor.rgb *=
                    mix(0.58,1.15,damp);

                diffuseColor.rgb *=
                    mix(0.80,1.20,stones);
            `;
        }

        if (type === 'steel') {
            colorCode = `
                vec2 ap = vec2(
                    vApexWorld.x+vApexWorld.z,
                    vApexWorld.y
                );

                float zinc = apexNoise(ap*38.0);
                float weather = apexNoise(ap*1.6);

                diffuseColor.rgb *=
                    mix(0.76,1.15,zinc);

                diffuseColor.rgb *=
                    mix(0.80,1.04,weather);
            `;

            roughnessCode = `
                roughnessFactor *=
                    mix(0.72,1.35,zinc);
            `;
        }

        if (type === 'concrete') {
            colorCode = `
                vec2 ap = vApexWorld.xz;

                float wear = apexNoise(ap*8.0);
                float grain = apexNoise(ap*48.0);

                float chips = smoothstep(
                    0.73,0.88,wear
                );

                diffuseColor.rgb = mix(
                    diffuseColor.rgb,
                    vec3(0.24,0.23,0.21),
                    chips*0.65
                );

                diffuseColor.rgb *=
                    mix(0.70,1.10,grain);
            `;
        }

        shader.fragmentShader =
            shader.fragmentShader.replace(
                '#include <color_fragment>',
                '#include <color_fragment>\n'+colorCode
            );

        shader.fragmentShader =
            shader.fragmentShader.replace(
                '#include <roughnessmap_fragment>',
                '#include <roughnessmap_fragment>\n'
                    +roughnessCode
            );
    };

    material.customProgramCacheKey =
        () => 'apex-v06-' + type;

    material.needsUpdate = true;
}

export function installMaterialDetail(scene) {
    scene.traverse(object => {
        if (!object.isMesh) return;

        const materials = Array.isArray(object.material)
            ? object.material : [object.material];

        for (const material of materials) {
            if (!material?.isMeshStandardMaterial) continue;

            const name = material.name;

            if (name === 'RacingAsphalt') {
                detailMaterial(material,'asphalt');
            }

            if (name === 'RacingGrass') {
                detailMaterial(material,'grass');
            }

            if (name === 'RacingGravel') {
                detailMaterial(material,'gravel');
            }

            if (name === 'TrackSteel') {
                detailMaterial(material,'steel');
            }

            if (name === 'TrackConcrete') {
                detailMaterial(material,'concrete');
            }
        }
    });
}