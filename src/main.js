import { profiler } from './profiler.js';
import { roadMirror } from './road-mirror.js';
import { finishSurfaces } from './surfaces.js';
import { vehicleProbe } from './automotive-lighting.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { installPhysicalSurfaces } from './physical-surfaces.js';

import { createContactShadow } from './realism.js';
import { upgradeCar } from './realistic-car.js';
import { installOvercast } from './weather.js';

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildTrack, ROAD_HALF_WIDTH } from './track.js';
import { buildCar } from './car.js';
import './style.css';

const viewport = document.getElementById('viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9da2a6);
scene.fog = new THREE.FogExp2(0x9da2a6, 0.0026);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.86;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
viewport.appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(57, window.innerWidth / window.innerHeight, 0.14, 1600);
const sun = new THREE.DirectionalLight(0xdce3ec, 0.58);
sun.position.set(-110, 210, -85);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.camera.left = -38;
sun.shadow.camera.right = 38;
sun.shadow.camera.top = 38;
sun.shadow.camera.bottom = -38;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 480;
sun.shadow.bias = -0.00008;
sun.shadow.radius = 4;
sun.shadow.normalBias = 0.008;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xc4cdd6, 0x343d2d, 0.2));
const track = buildTrack(scene);
const car = buildCar();
scene.add(car.group);
const params = new URLSearchParams(location.search);
const quality = new Map(
  Object.entries({
    high: { cube: 128, spacing: 2, shadow: 2048, ao: 8, dpr: 1 },
    extreme: { cube: 512, spacing: 0.55, shadow: 4096, ao: 24, dpr: 2 },
  }),
).get(params.get('quality')) ?? { cube: 256, spacing: 1.15, shadow: 3072, ao: 12, dpr: 1.5 };
renderer.setPixelRatio(Math.min(devicePixelRatio, quality.dpr));
sun.shadow.mapSize.setScalar(quality.shadow);
const contactShadow = createContactShadow(scene);
const probe = vehicleProbe(scene, renderer, car, contactShadow, quality);
const mirror = roadMirror(
  scene,
  renderer,
  camera,
  quality.cube === 128 ? 0.33 : quality.cube === 256 ? 0.55 : 0.85,
);
const ready = Promise.all([
  track.foliage,
  installOvercast(scene, renderer),
  installPhysicalSurfaces(scene).then(() => finishSurfaces(scene, mirror.uniforms)),
  upgradeCar(car, probe.map),
]);

const composer = new EffectComposer(renderer);

composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);

gtao.updateGtaoMaterial({
  radius: 0.8,
  distanceExponent: 1.3,
  thickness: 0.8,
  scale: 1,
  samples: quality.ao,
  screenSpaceRadius: false,
});

gtao.blendIntensity = 0.68;
// The normal override would turn alpha-cut foliage and wire mesh into solid walls.
const cutouts = scene.children.filter((o) => o.material?.transparent || o.material?.alphaTest);
const tufts = scene.children.filter((o) => o.name === 'Verge tufts');
const renderAO = gtao.render.bind(gtao);
gtao.render = (...args) => {
  for (const o of cutouts) o.visible = false;
  renderer.shadowMap.autoUpdate = false;
  try {
    renderAO(...args);
  } finally {
    renderer.shadowMap.autoUpdate = true;
    for (const o of cutouts) o.visible = true;
  }
};
composer.addPass(gtao);

composer.addPass(new OutputPass());

const smaa = new SMAAPass();
composer.addPass(smaa);

// Press F8 to compare ambient occlusion.
window.addEventListener('keydown', (event) => {
  if (event.code === 'F8') {
    gtao.enabled = !gtao.enabled;
  }
});
const input = new Set();
let running = false,
  cameraMode = 0;
const state = {
  speed: 0,
  heading: 0,
  steer: 0,
  progress: 0,
  lastProgress: 0,
  elapsed: 0,
  lapStart: 0,
  best: Infinity,
};
const starting = track.pointAt(0.06, 0, 0.061);
const startingTangent = track.tangentAt(0.06);
function reset() {
  car.shell.rotation.set(0, 0, 0);
  car.group.position.copy(starting);
  state.heading = Math.atan2(startingTangent.x, startingTangent.z);
  car.group.rotation.y = state.heading;
  state.speed = 0;
  state.steer = 0;
  state.progress = 0.06;
  state.lastProgress = 0.06;
  state.lapStart = state.elapsed;
}
reset();
const $ = (id) => document.getElementById(id);
const speedEl = $('speed'),
  gearEl = $('gear'),
  lapEl = $('lap-time'),
  bestEl = $('best-lap'),
  fillEl = $('speed-fill');
function formatTime(seconds) {
  let ms = Math.floor(seconds * 1000),
    m = Math.floor(ms / 60000),
    s = Math.floor((ms % 60000) / 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  input.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyR') reset();
  if (e.code === 'KeyC') cameraMode = (cameraMode + 1) % 2;
});
window.addEventListener('keyup', (e) => input.delete(e.code));
window.addEventListener('blur', () => input.clear());
$('start').addEventListener('click', () => {
  $('welcome').classList.add('dismissed');
  $('hud').classList.remove('hidden');
  $('footer-status').textContent = 'FREE PRACTICE / ACTIVE';
  running = true;
  reset();
});
const cameraTarget = new THREE.Vector3(),
  forward = new THREE.Vector3(),
  clock = new THREE.Timer();
const MAX_SPEED = 82,
  ACCEL = 15.5,
  BRAKE = 29,
  DRAG = 0.0025,
  ROLLING = 1.55;
function fixedUpdate(dt) {
  state.elapsed += dt;
  const accelerator = input.has('KeyW') || input.has('ArrowUp');
  const braking = input.has('KeyS') || input.has('ArrowDown');
  const steerInput =
    Number(input.has('KeyA') || input.has('ArrowLeft')) -
    Number(input.has('KeyD') || input.has('ArrowRight'));
  state.steer = THREE.MathUtils.damp(state.steer, steerInput, 6.8, dt);
  const previous = state.speed;
  if (accelerator) state.speed += ACCEL * (1 - (Math.max(0, state.speed) / MAX_SPEED) * 0.48) * dt;
  if (braking) state.speed -= BRAKE * dt;
  if (!accelerator) state.speed -= Math.sign(state.speed) * ROLLING * dt;
  state.speed -= Math.sign(state.speed) * DRAG * state.speed * state.speed * dt;
  if (Math.abs(state.speed) < 0.035) state.speed = 0;
  state.speed = THREE.MathUtils.clamp(state.speed, -8, MAX_SPEED);
  const onTrack = track.nearest(car.group.position);
  const offroad = Math.abs(onTrack.offset) > ROAD_HALF_WIDTH + 1.6;
  if (offroad) {
    state.speed *= Math.exp(-1.75 * dt);
  }
  // Speed-sensitive steering and a small understeer response rather than an arcade rotation.
  const actualSteer = state.steer * (0.57 / (1 + Math.abs(state.speed) * 0.017));
  state.heading += (Math.tan(actualSteer) / 2.65) * state.speed * dt;
  forward.set(Math.sin(state.heading), 0, Math.cos(state.heading));
  car.group.position.addScaledVector(forward, state.speed * dt);
  // Continuous track boundary collision.
  const boundary = track.nearest(car.group.position);
  // Project the vehicle footprint onto the rail normal, even in a sideways impact.
  const across = Math.abs(forward.x * boundary.tangent.z - forward.z * boundary.tangent.x);
  const reach = 2.27 * across + 1.06 * Math.abs(forward.dot(boundary.tangent));
  const limit = ROAD_HALF_WIDTH + 1.1 - reach;

  if (Math.abs(boundary.offset) > limit) {
    const side = Math.sign(boundary.offset);

    const normal = new THREE.Vector3(-boundary.tangent.z, 0, boundary.tangent.x);

    const excess = Math.abs(boundary.offset) - limit;

    car.group.position.addScaledVector(normal, -side * excess);

    const velocity = new THREE.Vector3(Math.sin(state.heading), 0, Math.cos(state.heading)).multiplyScalar(
      state.speed,
    );

    const outward = velocity.dot(normal) * side;

    if (outward > 0) {
      velocity.addScaledVector(normal, -side * outward * 1.08);

      const reverse = state.speed < 0 ? -1 : 1;
      state.speed = velocity.length() * reverse * 0.82;

      if (velocity.lengthSq() > 0.04) {
        state.heading = Math.atan2(velocity.x * reverse, velocity.z * reverse);
      }
    }
  }

  car.group.rotation.y = state.heading;
  car.shell.rotation.z = THREE.MathUtils.damp(
    car.shell.rotation.z,
    -state.steer * state.speed * 0.00075,
    4,
    dt,
  );
  car.shell.rotation.x = THREE.MathUtils.damp(car.shell.rotation.x, (previous - state.speed) * 0.009, 4, dt);
  car.wheels.forEach((w) => {
    w.rotation.rotation.x += (state.speed * dt) / car.wheelRadius;
    if (w.steer) w.pivot.rotation.y = actualSteer;
  });
  state.lastProgress = state.progress;
  state.progress = track.nearest(car.group.position).progress;
  if (state.lastProgress > 0.92 && state.progress < 0.08 && state.speed > 3) {
    let lap = state.elapsed - state.lapStart;
    if (lap > 15) {
      state.best = Math.min(state.best, lap);
      state.lapStart = state.elapsed;
    }
  }
  const kph = Math.round(Math.abs(state.speed) * 3.6);
  speedEl.textContent = String(kph).padStart(3, '0');
  fillEl.style.width = `${Math.min(100, (kph / 300) * 100)}%`;
  gearEl.textContent =
    state.speed < -0.5
      ? 'R'
      : state.speed < 1
        ? 'N'
        : String(Math.min(6, Math.max(1, Math.floor(kph / 47) + 1)));
  lapEl.textContent = formatTime(state.elapsed - state.lapStart);
  bestEl.textContent = Number.isFinite(state.best) ? formatTime(state.best) : '-';
}
const chaseDirection = new THREE.Vector3();
let chaseInitialized = false;
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') chaseInitialized = false;
});

function updateCamera(dt) {
  const dir = new THREE.Vector3(Math.sin(state.heading), 0, Math.cos(state.heading));

  if (!chaseInitialized) {
    chaseDirection.copy(dir);
    chaseInitialized = true;
  }

  chaseDirection.lerp(dir, 1 - Math.exp(-12 * dt)).normalize();

  const distance = cameraMode === 0 ? 8.7 : 5.1;
  const height = cameraMode === 0 ? 3.5 : 1.65;

  camera.position.copy(car.group.position).addScaledVector(chaseDirection, -distance);

  camera.position.y += height;

  cameraTarget.copy(car.group.position).addScaledVector(chaseDirection, 5.5);

  cameraTarget.y += 1.25;

  camera.lookAt(cameraTarget);

  camera.fov = cameraMode === 0 ? 55 : 62;
  camera.updateProjectionMatrix();

  sun.position.copy(car.group.position).add(new THREE.Vector3(-110, 210, -85));

  sun.target.position.copy(car.group.position);
  sun.target.updateMatrixWorld();
}
let review = null,
  cpu = 0;
renderer.info.autoReset = false;
const profile = params.has('profile') ? profiler(renderer) : null;
if (profile) {
  for (const [i, pass] of composer.passes.entries()) {
    const draw = pass.render.bind(pass);
    pass.render = (...args) => {
      profile.begin(['scene', 'ao', 'output', 'smaa'][i]);
      draw(...args);
      profile.end();
    };
  }
}
if (params.has('inspect')) {
  window.apex = {
    view(pose, u = 0.06, speed = 0) {
      running = false;
      reset();
      cameraMode = 0;
      car.group.position.copy(track.pointAt(u, 0, 0.061));
      const t = track.tangentAt(u);
      car.group.rotation.y = state.heading = Math.atan2(t.x, t.z);
      state.progress = u;
      state.speed = speed;
      chaseInitialized = false;
      review = pose;
    },
    drive() {
      review = null;
      running = true;
    },
    advance(steps, keys) {
      running = false;
      input.clear();
      for (const key of keys) input.add(key);
      for (let i = 0; i < steps; i++) fixedUpdate(1 / 120);
      input.clear();
    },
    stats() {
      const gl = renderer.getContext();
      return {
        gpu: profile?.report(),
        cpu,
        ...renderer.info.render,
        ...renderer.info.memory,
        error: gl.getError(),
        timer: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
        offset: track.nearest(car.group.position).offset,
        distance: camera.position.distanceTo(car.group.position),
        fov: camera.fov,
        ...state,
      };
    },
  };
}
let accumulator = 0;
function animate() {
  requestAnimationFrame(animate);
  renderer.info.reset();
  const start = performance.now();
  clock.update();
  const dt = Math.min(0.05, clock.getDelta());
  if (running) {
    accumulator += dt;
    while (accumulator >= 1 / 120) {
      fixedUpdate(1 / 120);
      accumulator -= 1 / 120;
    }
  }
  contactShadow.position.x = car.group.position.x;
  contactShadow.position.z = car.group.position.z;
  contactShadow.rotation.z = -state.heading;
  updateCamera(dt);
  if (review) {
    const [from, to, fov] = review;
    const local = (p) => car.group.localToWorld(new THREE.Vector3(...p));
    camera.position.copy(local(from));
    camera.lookAt(local(to));
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  // Small verge blades are below one pixel in most secondary views.
  for (const o of tufts) o.visible = false;
  mirror.uniforms.filmEnabled.value = false;
  profile?.begin('probe');
  probe.update();
  profile?.begin('mirror');
  mirror.update();
  profile?.end();
  for (const o of tufts) o.visible = o.boundingSphere.center.distanceTo(camera.position) < 100;
  mirror.uniforms.filmEnabled.value = true;
  composer.render();
  cpu = performance.now() - start;
}
window.addEventListener('resize', () => {
  const w = window.innerWidth,
    h = window.innerHeight;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
});
ready
  .then(() => {
    $('loading').classList.add('done');
    animate();
  })
  .catch((error) => {
    console.error(error);
    $('loading').textContent = 'Unable to load circuit assets';
  });
