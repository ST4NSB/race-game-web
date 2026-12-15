import * as T from 'three';

// Mesh names are GLTFLoader names, including suffixes on repeated wheel parts.
// Do not edit imported materials in place. Tires, wipers and grills share one.
export function finishCar(model, envMap) {
  const metal = (color, roughness, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, envMap, envMapIntensity: .91 });
  const paint = new T.MeshPhysicalMaterial({
    name: 'Rosso', color: 0xc40706, roughness: .36, metalness: 0,
    ior: 1.42, specularIntensity: .32, clearcoat: 1, clearcoatRoughness: .067,
    envMap, envMapIntensity: 1.04
  });
  const glass = new T.MeshPhysicalMaterial({
    color: 0x09161b, roughness: .065, ior: 1.52, transparent: true,
    opacity: .63, depthWrite: false, envMap, envMapIntensity: 1.35
  });
  const red = metal(0x940304, .18);
  red.emissive.setHex(0x620001);
  const materials = {
    body: paint, glass, lights_red: red, brakes: metal(0xa01108,.38,.22),
    lights: metal(0x92999c,.15,.8), leds: metal(0xc7c8bd,.23,.7),
    chrome: metal(0xc3c2bd,.18,.98), metal: metal(0x898783,.34,.92),
    tire: metal(0x242326,.83), rim: metal(0xb9b8b5,.23,.86),
    brake: metal(0x797470,.46,.88), wheel: metal(0x858484,.32,.88),
    nuts: metal(0x474440,.28,.9), grills: metal(0x0c0c0e,.66),
    wipers: metal(0x181818,.72), carbon_fibre_trim: metal(0x242426,.32,.28),
    carbon_fibre: metal(0x1a191b,.42,.25), plastic_gray: metal(0x212122,.58),
    leather: metal(0x221f1c,.71), interior_dark: metal(0x141416,.79),
    interior_light: metal(0x383435,.68), trim: metal(0x481112,.57)
  };
  model.traverse(o => {
    if (!o.isMesh) return;
    const id = o.name.replace(/(_\d+|_[fr][lr])$/, '');
    if (materials[id]) o.material = materials[id];
    o.castShadow = id !== 'glass';
    o.receiveShadow = true;
  });
}

// Keep the probe world-aligned. Three filters the updated HDR cube once for
// all explicit envMap users. Never render the car back into its own lighting.
export function vehicleProbe(scene, renderer, car, contact, quality) {
  const target = new T.WebGLCubeRenderTarget(quality.cube, {type:T.HalfFloatType});
  const camera = new T.CubeCamera(.15, 650, target);
  let ready = false;
  function update() {
    const p = car.group.position;
    if (ready && Math.hypot(p.x-camera.position.x,p.z-camera.position.z)<quality.spacing) return;
    camera.position.copy(p);
    camera.position.y += 1.04;
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    car.group.visible = contact.visible = false;
    try {
      camera.update(renderer,scene);
      ready = true;
    } finally {
      renderer.shadowMap.autoUpdate = auto;
      car.group.visible = contact.visible = true;
    }
  }
  return { map: target.texture, update };
}
