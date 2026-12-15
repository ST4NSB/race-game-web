import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export async function upgradeCar(car) {
    const draco = new DRACOLoader();
    draco.setDecoderPath('/assets/draco/');

    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);

    try {
        const gltf = await loader.loadAsync('/assets/ferrari.glb');
        const model = gltf.scene;

        const front = model.getObjectByName('wheel_fl');
        const rear = model.getObjectByName('wheel_rl');

        model.updateMatrixWorld(true);

        if (front && rear) {
            const f = front.getWorldPosition(new THREE.Vector3());
            const r = rear.getWorldPosition(new THREE.Vector3());

            if (f.z < r.z) model.rotation.y = Math.PI;
        }

        model.updateMatrixWorld(true);

        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());

        model.scale.multiplyScalar(4.53 / size.z);
        model.updateMatrixWorld(true);

        bounds.setFromObject(model);

        const center = bounds.getCenter(new THREE.Vector3());

        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= bounds.min.y;

        const paint = new THREE.MeshPhysicalMaterial({
            color: 0x98090e,
            metalness: 0.25,
            roughness: 0.21,
            clearcoat: 1,
            clearcoatRoughness: 0.08,
            envMapIntensity: 0.85
        });

        const glass = new THREE.MeshPhysicalMaterial({
            color: 0x11171b,
            metalness: 0.05,
            roughness: 0.15,
            clearcoat: 1,
            envMapIntensity: 0.85
        });

        model.traverse(object => {
            if (!object.isMesh) return;

            object.castShadow = true;
            object.receiveShadow = true;

            if (object.name === 'body') {
                object.material = paint;
            }

            if (object.name === 'glass') {
                object.material = glass;
            }
        });

        const wheels = [];

        for (const name of [
            'wheel_fl', 'wheel_fr',
            'wheel_rl', 'wheel_rr'
        ]) {
            const wheel = model.getObjectByName(name);
            if (!wheel) continue;

            const parent = wheel.parent;
            const pivot = new THREE.Group();

            pivot.position.copy(wheel.position);
            parent.add(pivot);

            wheel.position.set(0, 0, 0);
            pivot.add(wheel);

            wheels.push({
                pivot,
                rotation: wheel,
                steer: name.includes('_f')
            });
        }

        car.shell.clear();
        car.shell.add(model);
        car.wheels.splice(0, car.wheels.length, ...wheels);
        car.wheelRadius = 0.34;

        console.info('Realistic Ferrari model loaded');
    } catch (error) {
        console.error('Vehicle upgrade failed:', error);
        console.warn('Using original vehicle as fallback.');
    } finally {
        draco.dispose();
    }
}