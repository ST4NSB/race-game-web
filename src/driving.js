import { MathUtils as M, Vector3 } from 'three';
import { italia } from './italia.js';

const velocity = new Vector3(),
  forward = new Vector3(),
  left = new Vector3();
const slow = (v, d) => Math.sign(v) * Math.max(0, Math.abs(v) - d);
export function initialize(s, car = italia) {
  Object.assign(s, {
    slide: 0,
    yaw: 0,
    gear: 1,
    rpm: car.idle,
    shift: 0,
    impact: 0,
    impactSide: 0,
    impactTime: -1,
    scrape: 0,
    contact: null,
    shoulder: 0,
    slip: 0,
    braking: false,
    gas: false,
    launchTime: -Infinity,
    reverseDelay: 0,
    load: 0,
  });
}

function transmission(s, car, dt) {
  const kph = Math.abs(s.speed) * 3.6;
  s.shift = Math.max(0, s.shift - dt);
  if (!s.shift) {
    const old = s.gear;
    if (kph > car.gears[old - 1] * 0.96 && old < car.gears.length) s.gear++;
    else if (old > 1 && kph < car.gears[old - 2] * 0.74) s.gear--;
    if (old !== s.gear) s.shift = car.shiftTime;
  }
  const rpm = (kph / car.gears[s.gear - 1]) * car.redline;
  s.rpm = M.damp(s.rpm, M.clamp(rpm, car.idle + s.load * 1500, car.redline), s.shift ? 23 : 14, dt);
}

// Apply a normal impulse and a bounded tangential loss. The lever arm turns a
// glancing blow toward the rail tangent without snapping the player's heading.
function contact(s, p, track, car, dt) {
  const { offset, tangent: t } = track.nearest(p);
  const side = Math.sign(offset),
    nx = t.z * side,
    nz = -t.x * side;
  const across = nx * forward.x + nz * forward.z;
  const lateral = nx * left.x + nz * left.z;
  // Support point of a rounded rectangle in the outward rail direction.
  const radius = car.bumperRadius;
  const end = -(car.halfLength - radius) * Math.sign(across);
  const flank = -(car.halfWidth - radius) * Math.sign(lateral);
  const reach = radius - end * across - flank * lateral;
  const margin = (track.roadWidth ?? Infinity) / 2 - Math.abs(offset);
  s.shoulder = 1 - M.smoothstep(margin, -car.halfWidth, car.halfWidth);
  s.contact = null;
  const penetration = Math.abs(offset) + reach - track.railLimit;
  s.impact *= Math.exp(-dt * 13);
  s.scrape *= Math.exp(-dt * 17);
  if (penetration < -0.012) return;
  const alongSpeed = velocity.dot(t);
  const lever = end * lateral - flank * across;
  const hit = -(velocity.x * nx + velocity.z * nz);
  const closing = hit - s.yaw * lever;
  p.x += nx * Math.max(0, penetration);
  p.z += nz * Math.max(0, penetration);
  if (closing < -0.18 && hit <= 0) return;
  s.contact = {
    x: p.x + end * forward.x + flank * left.x + nx * (Math.min(0, penetration) - radius),
    z: p.z + end * forward.z + flank * left.z + nz * (Math.min(0, penetration) - radius),
    nx,
    nz,
    vx: t.x * alongSpeed,
    vz: t.z * alongSpeed,
  };
  s.scrape = Math.min(1, Math.abs(alongSpeed) / 32);
  if (penetration <= 0) return;
  const impulse = Math.max(0, hit);
  const along = slow(alongSpeed, impulse * car.wallFriction + dt * car.scrapeDrag * Math.abs(alongSpeed));
  const bounce = hit < 0 ? -hit : hit * car.rebound * M.smoothstep(hit, 1.4, 8);
  velocity.copy(t).multiplyScalar(along);
  velocity.x += nx * bounce;
  velocity.z += nz * bounce;
  s.speed = velocity.dot(forward);
  s.slide = velocity.dot(left);
  // Angular impulse at the struck corner, softened for almost parallel rubbing.
  const angular = lever * Math.max(0, closing) * car.impactYaw * M.smoothstep(Math.abs(across), 0, 0.38);
  s.yaw = M.clamp(s.yaw + angular, -2.3, 2.3);
  if (hit > 1.3 && s.elapsed - s.impactTime > 0.13) {
    s.impactTime = s.elapsed;
    s.impactSide = -Math.sign(lateral);
    s.impact = Math.min(1, hit / 13);
  }
}

export function drive(s, p, track, keys, dt, assist, car = italia) {
  const down = (a, b) => keys.has(a) || keys.has(b);
  const gas = down('KeyW', 'ArrowUp'),
    brake = down('KeyS', 'ArrowDown'),
    hand = keys.has('Space');
  const turn = Number(down('KeyA', 'ArrowLeft')) - Number(down('KeyD', 'ArrowRight'));
  const v = Math.abs(s.speed);
  const applyingPower = gas && !hand && !brake;
  if (
    applyingPower &&
    !s.gas &&
    s.speed >= 0 &&
    v < car.launchSpeed &&
    s.elapsed - s.launchTime > car.launchCooldown
  ) {
    s.launchTime = s.elapsed;
  }
  s.gas = applyingPower;
  s.braking = hand || (brake && s.speed >= 0);
  s.steer = M.damp(s.steer, turn, turn ? car.steerRate : 12, dt);
  s.load = M.damp(s.load, s.gas && !s.shift ? 1 : 0, s.gas ? 10 : 17, dt);
  transmission(s, car, dt);
  if (!brake) s.reverseDelay = 0;
  if (hand) s.speed = slow(s.speed, dt * car.handBrake);
  else if (brake && s.speed > 0) {
    s.speed = slow(s.speed, dt * car.braking);
    s.reverseDelay = 0.11;
  } else if (brake && s.reverseDelay > 0) s.reverseDelay -= dt;
  else if (brake) s.speed = Math.max(-car.reverse, s.speed - dt * 6);
  else if (gas)
    s.speed += dt * (s.speed < 0 ? car.braking : car.acceleration * (1 - 0.005 * v) * (s.shift ? 0.15 : 1));
  else s.speed = slow(s.speed, dt * car.coast);
  s.speed = slow(s.speed, dt * (car.drag * v * v + 0.085 * Math.abs(s.slide)));

  // Braking and cornering share the available grip. Lift before turn-in,
  // then roll onto the throttle as steering unwinds.
  // Reserve some steering beyond peak grip without saturating on tiny key taps.
  const lock = Math.atan((car.steeringReserve * car.grip * car.wheelbase) / Math.max(1, v * v));
  const steer = s.steer * Math.min(car.steering / (1 + 0.032 * v), lock);
  const demand = (Math.tan(steer) * s.speed) / car.wheelbase;
  const surface = M.lerp(1, car.shoulderGrip, s.shoulder);
  const budget = car.grip * surface * (brake ? car.brakeGrip : M.lerp(1, car.powerGrip, s.load));
  const cap = budget / Math.max(12, v);
  const target = cap * Math.tanh(demand / cap) * (hand ? 1.88 : 1);
  s.yaw = M.damp(s.yaw, target, car.yawResponse, dt);
  const angle = s.yaw * dt;
  s.heading += angle;
  // Rotate both components into the new body frame before tire forces.
  const u = s.speed * Math.cos(angle) + s.slide * Math.sin(angle);
  const lateral = s.slide * Math.cos(angle) - s.speed * Math.sin(angle);
  const correcting = Math.sign(lateral) === Math.sign(steer * s.speed);
  const recovery = car.slideRecovery * (assist ? 1.45 : 1) * (correcting ? 1.24 : 1);
  const grip = hand ? 0.28 : M.lerp(1, car.rearTraction, s.load * Math.abs(s.steer));
  s.slide = slow(lateral, Math.min(Math.abs(lateral) * recovery, budget * 1.25) * grip * dt);
  s.speed = u;
  if (hand && Math.abs(u) < 0.1) {
    s.speed = 0;
    s.slide = slow(s.slide, dt * car.handBrake);
  }
  s.slip = M.clamp((Math.abs(s.slide) - 1.6) / 6 + (hand ? v * 0.04 : 0), 0, 1);
  forward.set(Math.sin(s.heading), 0, Math.cos(s.heading));
  left.set(forward.z, 0, -forward.x);
  velocity.copy(forward).multiplyScalar(s.speed).addScaledVector(left, s.slide);
  p.addScaledVector(velocity, dt);
  contact(s, p, track, car, dt);
  return steer;
}
