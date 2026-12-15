import * as THREE from 'three';

export function installAutomotiveLighting(
    scene, renderer, car
) {
    const target = new THREE.WebGLCubeRenderTarget(
        256,
        {
            type: THREE.HalfFloatType,
            generateMipmaps: true,
            minFilter: THREE.LinearMipmapLinearFilter
        }
    );

    const probe = new THREE.CubeCamera(
        0.2, 350, target
    );

    scene.add(probe);

    const pmrem = new THREE.PMREMGenerator(renderer);

    let environment = null;
    let lastCapture = -Infinity;
    let currentModel = null;

    const reflectiveMaterials = new Set();

    function configureMaterials() {
        reflectiveMaterials.clear();

        car.shell.traverse(object => {
            if (!object.isMesh) return;

            const materials = Array.isArray(object.material)
                ? object.material
                : [object.material];

            for (const material of materials) {
                if (!material.isMeshStandardMaterial) {
                    continue;
                }

                const name = (
                    object.name + ' ' + material.name
                ).toLowerCase();

                if (/light|lamp|brake|reflector/.test(name)) {
                    continue;
                }
                if (
                    name.includes('body') ||
                    name.includes('paint')
                ) {
                    material.color.setHex(0x92090c);
                    material.metalness = 0.12;
                    material.roughness = 0.24;
                    material.envMapIntensity = 0.70;

                    if (material.isMeshPhysicalMaterial) {
                        material.clearcoat = 1;
                        material.clearcoatRoughness = 0.18;
                        material.ior = 1.5;
                        material.specularIntensity = 0.65;
                    }

                    reflectiveMaterials.add(material);

                } else if (
                    name.includes('glass') ||
                    name.includes('window')
                ) {
                    material.color.setHex(0x15191c);
                    material.metalness = 0;
                    material.roughness = 0.12;
                    material.envMapIntensity = 0.65;

                    reflectiveMaterials.add(material);

                } else if (
                    name.includes('rubber') ||
                    name.includes('tire') ||
                    name.includes('tyre')
                ) {
                    material.color.setHex(0x171717);
                    material.roughness = 0.92;
                    material.metalness = 0;
                    material.envMapIntensity = 0.15;

                } else if (
                    name.includes('exhaust') ||
                    name.includes('chrome') ||
                    name.includes('rim')
                ) {
                    material.metalness = 0.95;
                    material.roughness = 0.28;
                    material.envMapIntensity = 0.9;

                    reflectiveMaterials.add(material);

                } else if (
                    name.includes('carbon') ||
                    name.includes('diffuser')
                ) {
                    material.color.setHex(0x191919);
                    material.roughness = 0.42;
                    material.metalness = 0.05;
                    material.envMapIntensity = 0.35;

                    reflectiveMaterials.add(material);
                }

                material.needsUpdate = true;
            }
        });

        console.info(
            '[APEX] Reflective car materials:',
            reflectiveMaterials.size
        );
    }

    function update() {
        const model = car.shell.children[0];

        if (model !== currentModel) {
            currentModel = model;
            configureMaterials();
            lastCapture = -Infinity;
        }

        if (!reflectiveMaterials.size) return;

        const now = performance.now();

        // Capture at approximately 5 Hz.
        if (now - lastCapture < 200) return;

        lastCapture = now;

        probe.position.copy(
            car.group.getWorldPosition(
                new THREE.Vector3()
            )
        );

        probe.position.y += 0.9;

        const hidden = [];

        function hide(object) {
            if (object.visible) {
                hidden.push(object);
                object.visible = false;
            }
        }

        // Avoid self-reflections and recursive mirrors.
        hide(car.group);

        scene.traverse(object => {
            if (
                object.isReflector ||
                object.type === 'Reflector' ||
                object.getRenderTarget &&
                object.isMesh
            ) {
                hide(object);
            }
        });

        try {
            probe.update(renderer, scene);

            const next = pmrem.fromCubemap(
                target.texture
            );

            for (const material of reflectiveMaterials) {
                material.envMap = next.texture;
                material.needsUpdate = true;
            }

            if (environment) environment.dispose();

            environment = next;

        } finally {
            for (const object of hidden) {
                object.visible = true;
            }
        }
    }

    return { update };
}