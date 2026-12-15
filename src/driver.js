import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Group, Vector3, Quaternion } from 'three';

export async function driver(car) {
  const { scene } = await new GLTFLoader().loadAsync('/driver.glb');
  const root = scene.children[0];
  const head = new Group(),
    hands = new Group();
  head.position.set(0, 0.91, 0.01);
  hands.position.set(0, 0.65, 0.34);
  root.add(head, hands);
  root.updateMatrixWorld(true);
  const parts = [];
  root.traverse((o) => {
    if (o.isMesh) parts.push(o);
  });
  for (const part of parts) {
    part.castShadow = part.receiveShadow = true;
    const name = part.material.name;
    if (/Helmet|Visor/.test(name)) {
      part.material.roughness = name.startsWith('Visor') ? 0.12 : 0.29;
      head.attach(part);
    } else if (part.name.startsWith('Glove')) hands.attach(part);
  }
  scene.scale.setScalar(0.94);
  scene.position.set(0.35, 0.095, -0.119);
  hands.position.z += 0.063;
  car.shell.add(scene);
  const wheel = car.shell.getObjectByName('steering_wheel');
  const rest = wheel?.quaternion.clone(),
    axis = new Vector3(0, 0, 1),
    rotation = new Quaternion();
  return (turn) => {
    head.rotation.y = 0.36 * turn;
    head.rotation.z = -0.07 * turn;
    hands.rotation.z = 0.42 * turn;
    if (wheel) wheel.quaternion.copy(rest).premultiply(rotation.setFromAxisAngle(axis, hands.rotation.z));
  };
}
