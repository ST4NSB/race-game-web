import { MathUtils as M, Vector3 } from 'three';

// Arcade tuning, in metres and seconds. Gear limits are in km/h.
export const italia = {
  acceleration: 11.6,
  braking: 19,
  grip: 17,
  wheelbase: 2.65,
  yawResponse: 8,
  gears: [68, 108, 149, 191, 236, 278, 325],
  redline: 9000,
  rebound: 0.24,
};
const velocity = new Vector3(),
  forward = new Vector3(),
  left = new Vector3();
const slow = (v, d) => Math.sign(v) * Math.max(0, Math.abs(v) - d);
export function initialize(s) {
  Object.assign(s, {
    slide: 0,
    yaw: 0,
    gear: 1,
    rpm: 1050,
    shift: 0,
    impact: 0,
    slip: 0,
    braking: false,
    gas: false,
  });
}

export function drive(s, p, track, keys, dt, assist, car = italia) {
  const down = (a, b) => keys.has(a) || keys.has(b);
  const gas = down('KeyW', 'ArrowUp'),
    brake = down('KeyS', 'ArrowDown'),
    hand = keys.has('Space');
  const turn = Number(down('KeyA', 'ArrowLeft')) - Number(down('KeyD', 'ArrowRight'));
  const v = Math.abs(s.speed),
    kph = v * 3.6;
  s.gas = gas && !hand && !brake;
  s.braking = hand || (brake && s.speed >= 0);
  s.steer = M.damp(s.steer, turn, turn ? 7 : 11, dt);
  s.shift = Math.max(0, s.shift - dt);
  if (!s.shift) {
    const old = s.gear;
    if (kph > car.gears[old - 1] * 0.96 && old < car.gears.length) s.gear++;
    else if (old > 1 && kph < car.gears[old - 2] * 0.75) s.gear--;
    if (old !== s.gear) s.shift = 0.105;
  }
  if (hand) s.speed = slow(s.speed, dt * 15);
  else if (brake) s.speed = Math.max(-10, s.speed - dt * (s.speed > 0 ? car.braking : 6));
  else if (gas)
    s.speed += dt * (s.speed < 0 ? car.braking : car.acceleration * (1 - 0.005 * v) * (s.shift ? 0.15 : 1));
  else s.speed = slow(s.speed, dt * 1.35);
  s.speed = slow(s.speed, dt * (0.00085 * v * v + 0.085 * Math.abs(s.slide)));
  s.rpm = M.damp(
    s.rpm,
    Math.min(car.redline, Math.max(1050 + (s.gas ? 1700 : 0), (kph / car.gears[s.gear - 1]) * car.redline)),
    16,
    dt,
  );
  const steer = (s.steer * 0.53) / (1 + 0.049 * v);
  const limit = car.grip / Math.max(13, v);
  const target = M.clamp((Math.tan(steer) * s.speed) / car.wheelbase, -limit, limit) * (hand ? 1.85 : 1);
  s.yaw = M.damp(s.yaw, target, car.yawResponse, dt);
  const angle = s.yaw * dt;
  s.heading += angle;
  // Preserve momentum during yaw. Rear traction recovers on handbrake release.
  s.slide = (s.slide - s.speed * angle) * Math.exp(-dt * (hand ? 1.65 : assist ? 9 : 5));
  s.slip = M.clamp((Math.abs(s.slide) - 1.4) / 6 + (hand ? v * 0.04 : 0), 0, 1);
  forward.set(Math.sin(s.heading), 0, Math.cos(s.heading));
  left.set(forward.z, 0, -forward.x);
  velocity.copy(forward).multiplyScalar(s.speed).addScaledVector(left, s.slide);
  p.addScaledVector(velocity, dt);
  const { offset, tangent: t } = track.nearest(p),
    sign = -Math.sign(offset); // Inward rail normal
  const nx = -t.z * sign,
    nz = t.x * sign;
  const across = nx * forward.x + nz * forward.z;
  const reach = 2.27 * Math.abs(across) + 1.06 * Math.abs(forward.dot(t));
  const penetration = Math.abs(offset) + reach - 10.19;
  s.impact *= Math.exp(-dt * 12);
  if (penetration > 0) {
    p.x -= nx * penetration;
    p.z -= nz * penetration;
    const hit = -(velocity.x * nx + velocity.z * nz);
    if (hit > 0) {
      const along = slow(velocity.dot(t), hit * 0.24 + dt * 2);
      velocity.copy(t).multiplyScalar(along);
      velocity.x += nx * hit * car.rebound;
      velocity.z += nz * hit * car.rebound;
      s.speed = velocity.dot(forward);
      s.slide = velocity.dot(left);
      s.yaw = M.clamp(s.yaw + (nx * left.x + nz * left.z) * across * hit * 0.18, -2, 2);
      s.impact = Math.max(s.impact, Math.min(1, hit / 10));
    }
  }
  return steer;
}
