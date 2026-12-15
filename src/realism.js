import * as THREE from 'three';

export function createContactShadow(scene) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=512;

    const ctx=canvas.getContext('2d');

    function ellipse(x,y,rx,ry,opacity) {
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(rx,ry);

        const g=ctx.createRadialGradient(
            0,0,0,0,0,1
        );

        g.addColorStop(0,`rgba(0,0,0,${opacity})`);
        g.addColorStop(0.55,`rgba(0,0,0,${opacity*0.8})`);
        g.addColorStop(1,'rgba(0,0,0,0)');

        ctx.fillStyle=g;
        ctx.fillRect(-1,-1,2,2);
        ctx.restore();
    }

    // Broad soft shadow under the body.
    ellipse(256,256,230,245,0.48);

    // Darker underbody occlusion.
    ellipse(256,256,155,205,0.78);

    // Four tire contact areas.
    for(const x of [115,397]) {
        for(const y of [125,387]) {
            ellipse(x,y,65,58,0.88);
        }
    }

    const texture=new THREE.CanvasTexture(canvas);

    const material=new THREE.MeshBasicMaterial({
        map:texture,
        transparent:true,
        opacity:0.95,
        depthWrite:false,
        polygonOffset:true,
        polygonOffsetFactor:-2,
        polygonOffsetUnits:-2,
        toneMapped:false
    });

    const shadow=new THREE.Mesh(
        new THREE.PlaneGeometry(3.0,5.3),
        material
    );

    shadow.rotation.x=-Math.PI/2;
    shadow.position.y=0.068;
    shadow.renderOrder=3;

    shadow.userData.apexContactShadow=true;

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