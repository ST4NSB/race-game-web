import { italia } from './italia.js';
import { finishCar, caliper } from './automotive-lighting.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export async function upgradeCar(car, envMap) {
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

    const bounds = new THREE.Box3().setFromObject(model, true);
    const size = bounds.getSize(new THREE.Vector3());

    model.scale.multiplyScalar(4.53 / size.z);
    model.updateMatrixWorld(true);

    bounds.setFromObject(model, true);

    const center = bounds.getCenter(new THREE.Vector3());

    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= bounds.min.y;

    finishCar(model, envMap);
    const wheels = [];

    for (const name of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) {
      const wheel = model.getObjectByName(name);
      if (!wheel) continue;

      const parent = wheel.parent;
      const pivot = new THREE.Group();

      pivot.position.copy(wheel.position);
      parent.add(pivot);

      wheel.position.set(0, 0, 0);
      pivot.add(wheel);
      caliper(pivot, Math.sign(pivot.position.x), name.includes('_f'));

      wheels.push({
        pivot,
        rotation: wheel,
        steer: name.includes('_f'),
      });
    }

    car.shell.clear();
    car.shell.add(model);
    car.wheels.splice(0, car.wheels.length, ...wheels);
    // Wheels stay planted while only sprung mass pitches and rolls.
    car.wheelRadius = italia.wheelRadius;
    car.group.updateMatrixWorld(true);
    for (const { pivot } of wheels) {
      const tire = pivot.children[0].children.find((o) => o.name.startsWith('tire'));
      car.group.attach(pivot);
      if (tire) {
        const contact = new THREE.Box3().setFromObject(tire, true);
        pivot.position.y += car.group.position.y - contact.min.y;
      }
    }

    console.info('Realistic Ferrari model loaded');
  } catch (error) {
    console.error('Vehicle upgrade failed:', error);
    console.warn('Using original vehicle as fallback.');
  } finally {
    draco.dispose();
  }
}
