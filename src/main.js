import { graphics } from './graphics.js';
import { skidmarks } from './skidmarks.js';
import { drivingEffects } from './driving-effects.js';
import { italia } from './italia.js';
import { drive, initialize } from './driving.js';
import { driver } from './driver.js';
import { engine } from './audio.js';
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
import { buildTrack } from './track.js';
import { buildCar } from './car.js';
import './style.css';

const viewport = document.getElementById('viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9da2a6);
scene.fog = new THREE.FogExp2(0x9da2a6, 0.0026);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const params = new URLSearchParams(location.search);
const quality = graphics(params, renderer);
const low = !quality.cube;
renderer.setPixelRatio(Math.min(devicePixelRatio, quality.dpr));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.86;
renderer.shadowMap.enabled = !low;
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
sun.shadow.radius = 5;
sun.shadow.normalBias = 0.008;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xc4cdd6, 0x343d2d, 0.2));
const track = buildTrack(scene, quality.compact);
const car = buildCar();
scene.add(car.group);
sun.shadow.mapSize.setScalar(quality.shadow);
const marks = skidmarks(scene, car, track);
const effects = drivingEffects(scene);
const contactShadow = createContactShadow(scene);
const probe = low ? null : vehicleProbe(scene, renderer, car, contactShadow, quality);
const mirror = roadMirror(
  scene,
  renderer,
  camera,
  quality.compact ? 0.25 : quality.cube === 128 ? 0.33 : quality.cube === 256 ? 0.55 : 0.85,
);
let updateWind;
const ready = Promise.all([
  track.foliage,
  installOvercast(scene, quality.compact),
  installPhysicalSurfaces(scene, quality.compact).then(() => finishSurfaces(scene, mirror.uniforms)),
  upgradeCar(car, probe?.map ?? null),
]);

let composer, gtao;
const cutouts = scene.children.filter((o) => o.material?.transparent || o.material?.alphaTest);
const tufts = scene.children.filter((o) => o.name === 'Verge tufts');
cutouts.push(...tufts);
if (!low) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: quality.compact ? 0 : quality.cube === 128 ? 2 : 4,
    }),
  );
  composer.setSize(innerWidth, innerHeight);

  composer.addPass(new RenderPass(scene, camera));
  gtao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);

  gtao.updateGtaoMaterial({
    radius: 0.8,
    distanceExponent: 1.3,
    thickness: 0.8,
    scale: 1,
    samples: quality.ao,
    screenSpaceRadius: false,
  });

  gtao.blendIntensity = 0.53;
  // The normal override would turn alpha-cut foliage and wire mesh into solid walls.
  gtao.normalMaterial.side = THREE.DoubleSide;
  const renderAO = gtao.render.bind(gtao);
  gtao.render = (...args) => {
    const visibility = cutouts.map((o) => o.visible);
    for (const o of cutouts) o.visible = false;
    renderer.shadowMap.autoUpdate = false;
    try {
      renderAO(...args);
    } finally {
      renderer.shadowMap.autoUpdate = true;
      cutouts.forEach((o, i) => (o.visible = visibility[i]));
    }
  };
  composer.addPass(gtao);

  composer.addPass(effects.pass);
  composer.addPass(new OutputPass());

  const smaa = new SMAAPass();
  composer.addPass(smaa);
  if (quality.compact) gtao.enabled = false;
}

// Press F8 to compare ambient occlusion.
window.addEventListener('keydown', (event) => {
  if (gtao && event.code === 'F8') {
    $('ao').checked = gtao.enabled = !gtao.enabled;
  }
});
const input = new Set();
let running = false,
  audio,
  poseDriver;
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
const starting = track.pointAt(0, 0, 0.061);
const startingTangent = track.tangentAt(0);
function reset() {
  marks.reset();
  effects.reset();
  car.shell.rotation.set(0, 0, 0);
  car.group.position.copy(starting);
  state.heading = Math.atan2(startingTangent.x, startingTangent.z);
  car.group.rotation.y = state.heading;
  initialize(state, italia);
  state.speed = 0;
  state.steer = 0;
  state.progress = 0;
  state.lastProgress = 0;
  state.nextSector = 0.25;
  state.lapStart = state.elapsed;
}
reset();
const $ = (id) => document.getElementById(id);
$('ao').checked = !!gtao?.enabled;
$('ao').disabled = low;
const speedEl = $('speed'),
  gearEl = $('gear'),
  lapEl = $('lap-time'),
  bestEl = $('best-lap'),
  fillEl = $('speed-fill');
const map = document.createElement('canvas');
map.width = map.height = 180;
map.id = 'circuit-map';
map.setAttribute('aria-label', 'Circuit map with player position');
document.querySelector('.lap-board').append(map);
const mapContext = map.getContext('2d');
const mapPoints = Array.from({length: 240}, (_, i) => track.pointAt(i / 240));
const minX = Math.min(...mapPoints.map(p => p.x)), maxX = Math.max(...mapPoints.map(p => p.x));
const minZ = Math.min(...mapPoints.map(p => p.z)), maxZ = Math.max(...mapPoints.map(p => p.z));
const mapScale = 148 / Math.max(maxX-minX, maxZ-minZ);
const mapX = x => 90 - (x-(minX+maxX)/2)*mapScale;
const mapY = z => 90 - (z-(minZ+maxZ)/2)*mapScale;
function drawMap() {
  mapContext.clearRect(0,0,180,180);
  mapContext.beginPath();
  mapPoints.forEach((p,i) => i ? mapContext.lineTo(mapX(p.x),mapY(p.z)) : mapContext.moveTo(mapX(p.x),mapY(p.z)));
  mapContext.closePath();
  mapContext.strokeStyle='rgba(255,255,255,.8)'; mapContext.lineWidth=3; mapContext.stroke();
  mapContext.save(); mapContext.translate(mapX(car.group.position.x),mapY(car.group.position.z));
  mapContext.rotate(-state.heading); mapContext.fillStyle='#e6f56c';
  mapContext.beginPath(); mapContext.moveTo(0,-8); mapContext.lineTo(5,6); mapContext.lineTo(-5,6); mapContext.closePath(); mapContext.fill(); mapContext.restore();
}
function formatTime(seconds) {
  let ms = Math.floor(seconds * 1000),
    m = Math.floor(ms / 60000),
    s = Math.floor((ms % 60000) / 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && running) {
    e.preventDefault();
    if (!e.repeat) pauseGame(!$('pause').open);
    return;
  }
  if ($('pause').open) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  input.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyR') { reset(); audio?.ignite(); }
});
window.addEventListener('keyup', (e) => input.delete(e.code));
window.addEventListener('blur', () => input.clear());
function pauseGame(on) {
  input.clear();
  document.body.classList.toggle('driving', running && !on);
  if (on) {
    $('menu-title').textContent = running ? 'SESSION PAUSED' : 'SETTINGS';
    $('resume').textContent = running ? 'RESUME' : 'DONE';
    $('restart').hidden = !running;
    $('pause').showModal();
  } else {
    $('pause').close();
  }
  audio?.pause(on);
}
$('settings').onclick = () => pauseGame(true);
$('pause').oncancel = (e) => {
  e.preventDefault();
  pauseGame(false);
};
$('resume').onclick = () => pauseGame(false);
$('restart').onclick = () => {
  reset();
  chaseInitialized = false;
  pauseGame(false);
  audio?.ignite();
};
$('ao').onchange = (e) => (gtao.enabled = e.target.checked);
function setRenderScale() {
  const ratio = Number($('scale').value) * Math.min(devicePixelRatio, quality.dpr);
  renderer.setPixelRatio(ratio);
  composer?.setPixelRatio(ratio);
}
$('scale').onchange = setRenderScale;
if ($('scale').value !== '1') setRenderScale();
$('start').addEventListener('click', () => {
  $('welcome').inert = true;
  $('welcome').classList.add('dismissed');
  $('hud').classList.remove('hidden');
  $('footer-status').textContent = 'FREE PRACTICE / ACTIVE';
  audio ??= engine();
  document.body.classList.add('driving');
  running = true;
  reset();
});
const cameraTarget = new THREE.Vector3(),
  clock = new THREE.Timer();
function fixedUpdate(dt) {
  state.elapsed += dt;
  const previous = state.speed;
  const actualSteer = drive(state, car.group.position, track, input, dt, $('assist').checked, italia);
  marks.update(state);
  effects.contact(state);
  car.group.rotation.y = state.heading;
  car.shell.rotation.z = THREE.MathUtils.damp(
    car.shell.rotation.z,
    THREE.MathUtils.clamp(-state.yaw * state.speed * 0.0014, -0.035, 0.035),
    4,
    dt,
  );
  car.shell.rotation.x = THREE.MathUtils.damp(
    car.shell.rotation.x,
    THREE.MathUtils.clamp(((previous - state.speed) / dt) * 0.001, -0.017, 0.02),
    4,
    dt,
  );
  car.wheels.forEach((w) => {
    w.rotation.rotation.x += (state.speed * dt) / car.wheelRadius;
    if (w.steer) w.pivot.rotation.y = actualSteer;
  });
  state.lastProgress = state.progress;
  state.progress = track.nearest(car.group.position).progress;
  drawMap();
  // Require all three sector crossings in order, even after reversing over the line.
  const forward = state.progress - state.lastProgress;
  if (forward > 0 && forward < 0.08 && state.lastProgress < state.nextSector &&
      state.progress >= state.nextSector) {
    state.nextSector += 0.25;
  }
  if (forward < -0.92 && state.nextSector === 1) {
    state.best = Math.min(state.best, state.elapsed - state.lapStart);
    state.lapStart = state.elapsed;
    state.nextSector = 0.25;
  }
  const kph = Math.round(Math.abs(state.speed) * 3.6);
  speedEl.textContent = String(kph).padStart(3, '0');
  fillEl.style.width = `${Math.min(100, (kph / 300) * 100)}%`;
  gearEl.textContent = state.speed < -0.5 ? 'R' : state.speed < 1 ? 'N' : String(state.gear);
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

  const distance = 5.1;
  const height = 1.65;

  camera.position.copy(car.group.position).addScaledVector(chaseDirection, -distance);

  camera.position.y += height;

  cameraTarget.copy(car.group.position).addScaledVector(chaseDirection, 5.5);

  cameraTarget.y += 1.25;

  camera.lookAt(cameraTarget);

  if (state.impact > 0.02)
    camera.rotateZ(
      state.impactSide * state.impact * 0.013 * Math.sin(105 * (state.elapsed - state.impactTime)),
    );
  // Keep the rear wheels inside narrow portrait screens at the same chase distance.
  camera.fov =
    camera.aspect < 0.6
      ? THREE.MathUtils.radToDeg(
          2 * Math.atan((Math.tan(THREE.MathUtils.degToRad(31)) * 0.6) / camera.aspect),
        )
      : 62;
  camera.updateProjectionMatrix();

  sun.position.copy(car.group.position).add(new THREE.Vector3(-110, 210, -85));

  sun.target.position.copy(car.group.position);
  sun.target.updateMatrixWorld();
}
let review = null,
  cpu = 0;
renderer.info.autoReset = false;
const profile = params.has('profile') ? profiler(renderer) : null;
if (profile && composer) {
  for (const [i, pass] of composer.passes.entries()) {
    const draw = pass.render.bind(pass);
    pass.render = (...args) => {
      profile.begin(['scene', 'ao', 'speed', 'output', 'smaa'][i]);
      draw(...args);
      profile.end();
    };
  }
}
if (params.has('inspect')) {
  window.apex = {
    view(pose, u = 0, speed = 0) {
      running = false;
      reset();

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
        ignitionAge: audio?.ignitionAge(),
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
  if ($('pause').open) return;
  if (running) {
    accumulator += dt;
    while (accumulator >= 1 / 120) {
      fixedUpdate(1 / 120);
      accumulator -= 1 / 120;
    }
  }
  poseDriver?.(state.steer);
  if (car.lamps) car.lamps.emissiveIntensity = state.braking ? 4 : 0.48;
  audio?.update(state, $('volume').valueAsNumber / 100);
  contactShadow.position.x = car.group.position.x;
  contactShadow.position.z = car.group.position.z;
  contactShadow.rotation.z = state.heading;
  updateCamera(dt);
  if (review) {
    const [from, to, fov] = review;
    const local = (p) => car.group.localToWorld(new THREE.Vector3(...p));
    camera.position.copy(local(from));
    camera.lookAt(local(to));
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  updateWind(state.elapsed);
  effects.update(camera, car.group, state, Boolean(review), audio?.ignitionAge());
  // Small verge blades are below one pixel in most secondary views.
  for (const o of tufts) o.visible = false;
  mirror.uniforms.filmEnabled.value = false;
  profile?.begin('probe');
  probe?.update();
  profile?.begin('mirror');
  if (!low) mirror.update();
  profile?.end();
  for (const o of tufts) o.visible = o.boundingSphere.center.distanceTo(camera.position) < 100;
  mirror.uniforms.rainTime.value = state.elapsed;
  mirror.uniforms.filmEnabled.value = !low;
  if (low) renderer.render(scene, camera);
  else composer.render();
  cpu = performance.now() - start;
}
window.addEventListener('resize', () => {
  const w = window.innerWidth,
    h = window.innerHeight;
  renderer.setSize(w, h);
  composer?.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
});
ready
  .then(async ([trees]) => {
    updateWind = trees;
    cutouts.push(...scene.children.filter((o) => o.name === 'Woodland'));
    poseDriver = await driver(car);
    car.lamps = car.shell.getObjectByName('brakes')?.material;
    $('loading').classList.add('done');
    animate();
  })
  .catch((error) => {
    console.error(error);
    $('loading').textContent = 'Unable to load circuit assets';
  });
