import * as THREE from 'three';

export function installAutomotiveLighting(
    scene,renderer,car
) {

    let configured=null;

    const paint=new THREE.MeshPhysicalMaterial({
        name:'Rosso Corsa multilayer paint',
        color:0x85070d,
        metalness:0.18,
        roughness:0.23,
        clearcoat:1.0,
        clearcoatRoughness:0.075,
        ior:1.48,
        specularIntensity:0.65,
        envMapIntensity:0.62
    });

    const glass=new THREE.MeshPhysicalMaterial({
        color:0x10191e,
        metalness:0,
        roughness:0.10,
        clearcoat:0.85,
        clearcoatRoughness:0.065,
        ior:1.52,
        envMapIntensity:0.9
    });

    function update() {

        const model=car.shell.children[0];

        if (!model || model===configured) return;
        if (!model.getObjectByName('body')) return;

        configured=model;

        const inventory=[];

        model.traverse(object=>{

            if (!object.isMesh) return;

            object.castShadow=true;
            object.receiveShadow=true;

            const name=object.name.toLowerCase();

            if (name==='body') {
                object.material=paint;
                return;
            }

            if (name==='glass') {
                object.material=glass;
                return;
            }

            const materials=Array.isArray(object.material)
                ? object.material
                : [object.material];

            for (const m of materials) {

                if (!m?.isMeshStandardMaterial) continue;

                const id=(name+' '+m.name).toLowerCase();

                inventory.push({
                    mesh:object.name,
                    material:m.name
                });

                if (/light|lamp|brake|reflector/.test(id)) {
                    if (m.emissiveIntensity>1.0) {
                        m.emissiveIntensity=0.8;
                    }
                    continue;
                }

                if (/tyre|tire|rubber/.test(id)) {
                    m.color.setHex(0x171719);
                    m.metalness=0;
                    m.roughness=0.91;
                    m.envMapIntensity=0.12;
                }

                else if (/exhaust|chrome|rim/.test(id)) {
                    m.color.setHex(0x8b8b89);
                    m.metalness=0.92;
                    m.roughness=0.27;
                    m.envMapIntensity=1.0;
                }

                else if (/grill|grille|intake|diffuser/.test(id)) {
                    m.color.setHex(0x17191b);
                    m.metalness=0.08;
                    m.roughness=0.73;
                    m.envMapIntensity=0.32;
                }

                else {
                    m.envMapIntensity=0.65;
                }

                m.needsUpdate=true;
            }
        });

        console.table(inventory);
        console.info('[APEX v0.8] Ferrari configured');
    }

    return {update};
}