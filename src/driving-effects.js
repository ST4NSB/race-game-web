import { shower } from './rain.js';
import * as T from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export function drivingEffects(scene) {
  function lines(array, color, opacity) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(array, 3).setUsage(T.DynamicDrawUsage));
    const obj = new T.LineSegments(
      g,
      new T.LineBasicMaterial({ color, opacity, transparent: true, depthWrite: false }),
    );
    obj.frustumCulled = false;
    scene.add(obj);
    return obj;
  }
  const rain = shower(lines);
  // Spawn at physics frequency. Particles retain their world-space origin as
  // the car moves along the rail, even when several steps share one frame.
  const pool = Array.from({ length: 96 }, () => ({ born: -Infinity, life: 0 }));
  const flash = new Float32Array(pool.length * 6);
  const sparks = lines(flash, 0xffac41, 1);
  sparks.material.color.multiplyScalar(5);
  sparks.material.blending = T.AdditiveBlending;
  let cursor = 0,
    carry = 0;
  function reset() {
    for (const particle of pool) particle.born = -Infinity;
    carry = cursor = 0;
  }
  function contact(s) {
    const c = s.contact;
    if (!c) {
      carry = 0;
      return;
    }
    const strike = s.impactTime === s.elapsed;
    const speed = Math.hypot(c.vx, c.vz);
    if (speed > 3) carry += Math.min(3, speed * 0.08);
    if (strike) carry += Math.ceil(10 + 20 * s.impact);
    while (carry >= 1) {
      carry--;
      const q = pool[cursor];
      cursor = (cursor + 1) % pool.length;
      const inward = 0.45 + Math.random() * 2.2;
      const follow = 0.23 + 0.59 * Math.random();
      Object.assign(q, {
        born: s.elapsed,
        life: 0.09 + 0.19 * Math.random(),
        x: c.x + c.nx * 0.035,
        z: c.z + c.nz * 0.035,
        y: 0.46 + 0.28 * Math.random(),
        vx: c.vx * follow + c.nx * inward,
        vz: c.vz * follow + c.nz * inward,
        vy: (Math.random() - 0.31) * (strike ? 6 : 3.7),
      });
    }
  }
  const mist = new T.Points(
    new T.BufferGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { amount: { value: 0 } },
      vertexShader: `varying float fade;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        fade=clamp(1.-position.y*2.,0.,1.);
        gl_PointSize=clamp(160.*(.14+position.y)/max(.4,-mv.z),2.,95.);
      }`,
      fragmentShader: `varying float fade;uniform float amount;
      void main(){vec2 d=gl_PointCoord-.5;gl_FragColor=vec4(.42,.46,.49,amount*fade*(1.-smoothstep(.0,.25,dot(d,d))));}`,
    }),
  );
  const plume = new Float32Array(170 * 3);
  mist.geometry.setAttribute('position', new T.BufferAttribute(plume, 3));
  mist.frustumCulled = false;
  scene.add(mist);
  const exhaust = new T.Points(new T.BufferGeometry(), mist.material.clone());
  const vapor = new T.BufferAttribute(new Float32Array(36 * 3), 3);
  exhaust.geometry.setAttribute('position', vapor);
  exhaust.frustumCulled = false;
  // Exhaust has its own expansion and fade, independent of tire spray height.
  exhaust.material.vertexShader = `varying float fade;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mv;
      fade=1.;
      gl_PointSize=clamp(235.*(.34+abs(position.z+2.25))/max(.4,-mv.z),8.,155.);
    }`;
  scene.add(exhaust);
  // Outlet centres in vehicle-local metres. The three tips sit above the diffuser.
  const pipeY = 0.409,
    pipeZ = -2.265,
    pitch = 0.11;
  const flare = new T.Points(
    new T.BufferGeometry().setFromPoints([-pitch, 0, pitch].map((x) => new T.Vector3(x, pipeY, pipeZ))),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { intensity: { value: 0 } },
      vertexShader: `void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mv;gl_PointSize=190./max(.4,-mv.z);
    }`,
      fragmentShader: `uniform float intensity;
    void main(){
      vec2 uv=gl_PointCoord-.5;
      float r=length(uv*vec2(1.13,.91));
      vec3 fire=mix(vec3(5.,2.2,.65),vec3(1.,.11,.006),smoothstep(.0,.18,r));
      gl_FragColor=vec4(fire,intensity*(1.-smoothstep(.02,.46,r)));
    }`,
    }),
  );
  scene.add(flare);
  const pass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, speed: { value: 0 } },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float speed;
      void main(){
        vec2 d=v-vec2(.5,.53);
        float sides=smoothstep(.207,.49,abs(d.x))*(1.-smoothstep(.62,.86,v.y));
        float mask=max(sides,1.-smoothstep(.0,.115,v.y));
        vec2 stepUV=d*mask*speed*.0068;
        vec4 c=texture2D(tDiffuse,v);
        if(mask>0.)for(int i=1;i<9;i++)c+=texture2D(tDiffuse,v-stepUV*float(i));
        gl_FragColor=mask>0.?c/9.:c;
      }`,
  });
  const wrap = T.MathUtils.euclideanModulo;
  return {
    pass,
    contact,
    reset,
    update(camera, car, s, inspection, ignitionAge = Infinity) {
      const t = s.elapsed,
        p = camera.position,
        v = Math.abs(s.speed);
      const strength = inspection ? 0 : T.MathUtils.smoothstep(v, 19, 70);
      pass.uniforms.speed.value = strength;
      pass.enabled = strength > 0;
      rain(p, t, strength, s.heading);
      const launchAge = t - s.launchTime;
      const launching = launchAge < ignitionAge || ignitionAge < 0;
      const age = launching ? launchAge : ignitionAge;
      flare.visible = age >= 0 && age < 0.32;
      if (flare.visible) {
        flare.position.copy(car.position);
        flare.quaternion.copy(car.quaternion);
        flare.material.uniforms.intensity.value =
          (1 - T.MathUtils.smoothstep(age, 0.12, 0.32)) * (0.77 + 0.22 * Math.cos(age * 54));
      }
      exhaust.visible = age >= 0 && age < (launching ? 0.62 : 1.4);
      if (exhaust.visible) {
        exhaust.position.copy(car.position);
        exhaust.quaternion.copy(car.quaternion);
        exhaust.material.uniforms.amount.value =
          0.095 * (1 - T.MathUtils.smoothstep(age, 0.18, launching ? 0.62 : 1.4));
        for (let i = 0; i < vapor.count; i++) {
          const a = Math.max(0, age - i * 0.012);
          const spread = 0.022 + a * 0.38;
          vapor.setXYZ(
            i,
            ((i % 3) - 1) * pitch + spread * Math.sin(i * 4),
            pipeY + 0.25 * a + spread * 0.47 * Math.cos(i * 7),
            pipeZ - a * (1.05 + 0.39 * Math.sin(i)),
          );
        }
        vapor.needsUpdate = true;
      }
      mist.position.copy(car.position);
      mist.quaternion.copy(car.quaternion);
      mist.material.uniforms.amount.value = 0.073 * T.MathUtils.smoothstep(v, 6, 56);
      for (let i = 0; i < plume.length / 3; i++) {
        const a = wrap(i * 0.618 + t * 3, 1),
          k = i * 3;
        plume[k] = (i % 2 ? 1 : -1) * (0.81 + a * (0.23 + 0.14 * Math.sin(i)));
        plume[k + 1] = 0.04 + a * (0.28 + 0.18 * Math.cos(i));
        plume[k + 2] = -1.5 - a * 2.7;
      }
      mist.geometry.attributes.position.needsUpdate = true;
      let k = 0;
      for (const q of pool) {
        const age = t - q.born;
        if (age >= q.life) continue;
        for (const a of [age, Math.max(0, age - 0.014 * (1 - age / q.life))]) {
          flash[k++] = q.x + q.vx * a;
          flash[k++] = Math.max(0.09, q.y + q.vy * a - 6 * a * a);
          flash[k++] = q.z + q.vz * a;
        }
      }
      sparks.visible = k > 0;
      sparks.geometry.setDrawRange(0, k / 3);
      if (k) sparks.geometry.attributes.position.needsUpdate = true;
    },
  };
}
