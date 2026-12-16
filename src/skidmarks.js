import * as T from 'three';
import { ROAD_HALF_WIDTH } from './track.js';

const capacity = 2048,
  halfTread = 0.143,
  lifetime = 32;
export function skidmarks(scene, car, track) {
  const geometry = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage);
  const ink = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('ink', ink);
  const indices = [];
  for (let i = 0; i < capacity * 4; i += 4) indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  geometry.setIndex(indices);
  const now = { value: 0 };
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      uniforms: { now, lifetime: { value: lifetime } },
      vertexShader: `attribute vec3 ink; varying vec3 mark;
   void main(){mark=ink;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 mark;uniform float now,lifetime;
   void main(){
     float u=abs(mark.x);
     float tread=1.-.33*smoothstep(.72,1.,cos(u*12.));
     float alpha=mark.y*(1.-smoothstep(.76,1.,u))*(1.-smoothstep(.28,1.,(now-mark.z)/lifetime));
     gl_FragColor=vec4(.004,.005,.006,tread*alpha);
   }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.name = 'Tire marks';
  mesh.renderOrder = 2;
  scene.add(mesh);
  const last = new Map(),
    point = new T.Vector3();
  let next = 0,
    count = 0,
    stamp = -Infinity;
  function reset() {
    last.clear();
    next = count = 0;
    geometry.setDrawRange(0, 0);
  }
  reset();
  function update(s) {
    now.value = s.elapsed;
    if (count && s.elapsed - stamp > lifetime) reset();
    if (s.slip < 0.09 || Math.abs(s.speed) < 1.5) {
      last.clear();
      return;
    }
    const c = Math.cos(s.heading),
      b = Math.sin(s.heading);
    const dx = c * halfTread,
      dz = -b * halfTread;
    const opacity = 0.12 + 0.55 * s.slip;
    for (const { pivot, steer } of car.wheels) {
      if (steer) continue;
      const { x, z } = pivot.position;
      point.set(car.group.position.x + c * x + b * z, 0.062, car.group.position.z + c * z - b * x);
      const prev = last.get(pivot);
      const distance = prev ? Math.hypot(point.x - prev.x, point.z - prev.z) : Infinity;
      if (distance < 0.16) continue;
      if (Math.abs(track.nearest(point).offset) > ROAD_HALF_WIDTH - halfTread) {
        last.delete(pivot);
        continue;
      }
      if (distance < 1.4) {
        const i = next * 4;
        for (const side of [-1, 1]) {
          const j = i + (side === 1 ? 1 : 0);
          pos.setXYZ(j, prev.x + side * prev.dx, 0.062, prev.z + side * prev.dz);
          pos.setXYZ(j + 2, point.x + side * dx, 0.062, point.z + side * dz);
          ink.setXYZ(j, side, prev.opacity, prev.time);
          ink.setXYZ(j + 2, side, opacity, s.elapsed);
        }
        for (const attr of [pos, ink]) {
          attr.addUpdateRange(i * 3, 12);
          attr.needsUpdate = true;
        }
        next = (next + 1) % capacity;
        count = Math.min(capacity, count + 1);
        geometry.setDrawRange(0, count * 6);
        stamp = s.elapsed;
      }
      last.set(pivot, { x: point.x, z: point.z, dx, dz, time: s.elapsed, opacity });
    }
  }
  return { update, reset };
}
