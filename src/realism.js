import * as THREE from 'three';

export function createContactShadow(scene) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;

    const ctx = canvas.getContext('2d');

    const gradient = ctx.createRadialGradient(
        128, 128, 15, 128, 128, 126
    );

    gradient.addColorStop(0, 'rgba(0,0,0,0.95)');
    gradient.addColorStop(0.45, 'rgba(0,0,0,0.75)');
    gradient.addColorStop(0.72, 'rgba(0,0,0,0.25)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);

    const texture = new THREE.CanvasTexture(canvas);

    const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        toneMapped: false
    });

    const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.1, 5.7),
        material
    );

    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.095;
    scene.add(shadow);

    return shadow;
}

export function improveRoadSurface(scene) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;

    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(1024, 1024);

    let seed = 8723;

    function random() {
        seed = (1664525 * seed + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    for (let i = 0; i < image.data.length; i += 4) {
        const grain = 35 + random() * 65;
        const stone = random() > 0.96 ? 35 : 0;
        const value = grain + stone;

        image.data[i] = value;
        image.data[i + 1] = value;
        image.data[i + 2] = value;
        image.data[i + 3] = 255;
    }

    ctx.putImageData(image, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(18, 1.5);
    texture.anisotropy = 16;

    const bump = texture.clone();
    bump.colorSpace = THREE.NoColorSpace;
    bump.needsUpdate = true;

    scene.traverse(object => {
        if (!object.isMesh) return;
        const material = object.material;

        if (!material || material.name !== 'RacingAsphalt') {
            return;
        }

        material.map = texture;
        material.bumpMap = bump;
        material.bumpScale = 0.035;
        material.color.setHex(0x929292);
        material.roughness = 0.67;
        material.metalness = 0;
        material.envMapIntensity = 0.22;
        material.needsUpdate = true;
    });
}