import * as THREE from 'three';

export function createContactShadow(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;

  const ctx = canvas.getContext('2d');

  // Local -Z (rear bumper) is at the top of the decal.
  function footprint(x, y, width, height, radius, blur, alpha) {
    ctx.filter = 'blur(' + blur + 'px)';
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }
  footprint(83, 49, 346, 414, 64, 26, 0.42);
  footprint(103, 64, 306, 392, 44, 12, 0.71);
  for (const x of [115, 397]) {
    for (const y of [122, 382]) footprint(x - 24, y - 18, 48, 36, 9, 5, 0.88);
  }

  const texture = new THREE.CanvasTexture(canvas);

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 5.3), material);

  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.087;
  shadow.renderOrder = 3;

  shadow.userData.apexContactShadow = true;

  scene.add(shadow);

  return shadow;
}
