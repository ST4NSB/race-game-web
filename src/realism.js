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
    shadow.position.y=0.087;
    shadow.renderOrder=3;

    shadow.userData.apexContactShadow=true;

    scene.add(shadow);

    return shadow;
}
