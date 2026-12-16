import * as THREE from 'three';

const loader = new THREE.TextureLoader();

async function load(url, color = false) {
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
        uv[i * 2 + 1] = v.z / scale;
    }

    geometry.setAttribute(
        'uv',
        new THREE.BufferAttribute(uv, 2)
    );
}

async function applySurface(mesh, kind, compact) {
    const prefix = compact ? `/mobile/${kind}` : `/assets/pbr/${kind}`;

    const [color, normal, roughness] = await Promise.all([
        load(`${prefix}-color.jpg`, true),
        load(`${prefix}-normal.jpg`),
        load(`${prefix}-roughness.jpg`)
    ]);

    const material = mesh.material;

    const scale = kind === 'asphalt' ? 3.5 :
                  kind === 'grass' ? 3.0 : 2.2;

    if(kind==='asphalt'){
        const path=mesh.geometry.attributes.path;
        const uv=mesh.geometry.attributes.uv;
        for(let i=0;i<uv.count;i++)uv.setXY(i,path.getX(i)/5.8,path.getY(i)*215/path.getY(path.count-1));
    }else worldUV(mesh,scale);

    if (color) {
        material.map = color;
    }

    // Original generated textures remain valid fallbacks.
    // Normal/roughness maps work even without diffuse maps.
    material.normalMap = normal;
    material.roughnessMap = roughness;
    material.bumpMap = null;

    const tint = {
        asphalt: 0x999da0,
        grass: 0x748e62,
        gravel: 0x988875
    };

    // Existing generated color textures are already tinted.
    // Avoid applying an excessive second tint.
    if (color) {
        material.color.setHex(tint[kind]);
    } else {
        const fallback = {
            asphalt: 0xdddddd,
            grass: 0xa2ae92,
            gravel: 0xb6aea1
        };
        material.color.setHex(fallback[kind]);
    }

    material.normalScale?.set(0.35, 0.35);
    material.roughness = kind === 'asphalt' ? 0.74 : 0.98;
    material.metalness = 0;

    material.envMapIntensity =
        kind === 'asphalt' ? 0.35 : 0.2;

    material.needsUpdate = true;
}

export async function installPhysicalSurfaces(scene, compact) {
    const jobs = [];

    scene.traverse(object => {
        if (!object.isMesh) return;

        const material = object.material;
        if (!material || Array.isArray(material)) return;

        const names = {
            RacingAsphalt: 'asphalt',
            RacingGrass: 'grass',
            RacingGravel: 'gravel'
        };

        const kind = names[material.name];

        if (kind) {
            jobs.push(applySurface(object, kind, compact));
        }
    });

    await Promise.all(jobs);

    console.info('[APEX] PBR surfaces ready');
}