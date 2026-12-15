import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const loader = new THREE.TextureLoader();

async function loadTexture(url, color = false) {
    try {
        const texture = await loader.loadAsync(url);

        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 16;

        texture.colorSpace = color
            ? THREE.SRGBColorSpace
            : THREE.NoColorSpace;

        return texture;
    } catch {
        return null;
    }
}

function worldUV(mesh, scale) {
    mesh.updateWorldMatrix(true, false);

    const geometry = mesh.geometry;
    const position = geometry.attributes.position;
    const uv = new Float32Array(position.count * 2);
    const v = new THREE.Vector3();

    for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i);
        v.applyMatrix4(mesh.matrixWorld);

        uv[i * 2] = v.x / scale;
        uv[i * 2 + 1] = -v.z / scale;
    }

    geometry.setAttribute(
        'uv',
        new THREE.BufferAttribute(uv, 2)
    );

    geometry.computeVertexNormals();
}

async function applyMaterial(mesh, name, scale) {
    const base = `/assets/pbr/${name}`;

    const [color, normal, roughness] = await Promise.all([
        loadTexture(`${base}-color.jpg`, true),
        loadTexture(`${base}-normal.jpg`),
        loadTexture(`${base}-roughness.jpg`)
    ]);

    if (!color) return;

    worldUV(mesh, scale);

    const material = mesh.material;

    material.map = color;
        if (name === 'asphalt') {
        material.color.setHex(0x999da0);
    } else if (name === 'grass') {
        material.color.setHex(0x637e45);
    } else if (name === 'gravel') {
        material.color.setHex(0x777165);
    } else {
        material.color.setHex(0xffffff);
    }
    material.bumpMap = null;

    if (normal) {
        material.normalMap = normal;
        material.normalScale.set(0.65, 0.65);
    }

    if (roughness) {
        material.roughnessMap = roughness;
    }

    material.metalness = 0;
    material.roughness = 0.95;
    material.envMapIntensity = 0.8;
    material.needsUpdate = true;
}

function installWetReflection(scene, road) {
    const reflection = new Reflector(
        road.geometry.clone(),
        {
            clipBias: 0.003,
            textureWidth: 1024,
            textureHeight: 1024,
            color: 0xffffff,
            multisample: 0
        }
    );

    reflection.position.copy(road.position);
    reflection.position.y += 0.002;

    const material = reflection.material;

    material.transparent = true;
    material.depthWrite = false;
    material.side = THREE.DoubleSide;

    material.vertexShader = `
        uniform mat4 textureMatrix;

        varying vec4 vReflection;
        varying vec3 vWorldPosition;

        void main() {
            vec4 local = vec4(position, 1.0);

            vReflection = textureMatrix * local;

            vWorldPosition =
                (modelMatrix * local).xyz;

            gl_Position =
                projectionMatrix *
                modelViewMatrix * local;
        }
    `;

    material.fragmentShader = `
        uniform sampler2D tDiffuse;

        varying vec4 vReflection;
        varying vec3 vWorldPosition;

        float hash(vec2 p) {
            return fract(
                sin(dot(p, vec2(127.1, 311.7)))
                * 43758.5453
            );
        }

        float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);

            f = f * f * (3.0 - 2.0 * f);

            return mix(
                mix(hash(i), hash(i + vec2(1,0)), f.x),
                mix(hash(i + vec2(0,1)),
                    hash(i + vec2(1,1)), f.x),
                f.y
            );
        }

        void main() {
            vec2 p = vWorldPosition.xz;

            float broad = noise(p * 0.24);
            float detail = noise(p * 1.7);

            float wetness = smoothstep(
                0.40, 0.78,
                broad * 0.8 + detail * 0.2
            );

            vec3 viewDir = normalize(
                cameraPosition - vWorldPosition
            );

            float fresnel = 0.02 + 0.98 *
                pow(1.0 - abs(viewDir.y), 5.0);

            vec4 uv = vReflection;

            uv.xy += vec2(
                noise(p * 14.0) - 0.5,
                noise(p * 17.0 + 8.0) - 0.5
            ) * 0.0025 * uv.w;

            vec3 reflected =
                texture2DProj(tDiffuse, uv).rgb;

            float alpha =
                wetness * fresnel * 0.48;

            float distanceFade =
                1.0 - smoothstep(
                    60.0, 180.0,
                    distance(cameraPosition, vWorldPosition)
                );

            gl_FragColor = vec4(
                reflected,
                alpha * distanceFade
            );
        }
    `;

    // Reflector uses local +Z as its plane normal.
    // The circuit geometry is horizontal in XZ.
    reflection.geometry.rotateX(Math.PI / 2);
    reflection.rotation.x = -Math.PI / 2;

    material.needsUpdate = true;

    reflection.isReflector = true; reflection.renderOrder = 2;
    reflection.frustumCulled = false;

    scene.add(reflection);

    return reflection;
}

export async function installPhysicalSurfaces(scene) {
    const jobs = [];
    let road = null;

    scene.traverse(object => {
        if (!object.isMesh) return;

        const material = object.material;

        if (!material || Array.isArray(material)) return;

        if (material.name === 'RacingAsphalt') {
            road = object;
            jobs.push(applyMaterial(object, 'asphalt', 3.5));
        }

        if (material.name === 'RacingGrass') {
            jobs.push(applyMaterial(object, 'grass', 4.0));
        }

        if (material.name === 'RacingGravel') {
            jobs.push(applyMaterial(object, 'gravel', 3.0));
        }
    });

    await Promise.all(jobs);

    if (road) {
        road.material.roughness = 0.63;
        road.material.envMapIntensity = 0.65;

        installWetReflection(scene, road);
    }

    console.info('Physical surfaces initialized');
}