// One drop per square metre per cycle. Exact integer arithmetic gives the
// CPU splash and GLSL reflection the same impact position and phase.
const period = 1.125,
  side = 26,
  fall = 8;
const mod = (n, d) => ((n % d) + d) % d;
export function shower(lines) {
  const xyz = new Float32Array(side * side * 6),
    spray = new Float32Array(side * side * 18);
  const drops = lines(xyz, 0xe5f2ff, 0.13),
    splashes = lines(spray, 0xdbe8ec, 0.37);
  return function update(p, t, strength, heading) {
    const streak = strength * 0.36,
      sx = Math.sin(heading) * streak,
      sz = Math.cos(heading) * streak;
    let k = 0,
      j = 0;
    for (let i = 0; i < side * side; i++) {
      const x = Math.floor(p.x) - side / 2 + (i % side),
        z = Math.floor(p.z) - side / 2 + Math.floor(i / side);
      const seed = mod(73 * x + 157 * z, 997);
      const u = x + 0.19 + (0.62 * mod(seed * 137, 991)) / 991,
        w = z + 0.19 + (0.62 * mod(seed * 349, 983)) / 983;
      const age = mod(t + (period * seed) / 997, period);
      const y = 0.065 + fall * (period - age);
      xyz[k++] = u - y * 0.0775;
      xyz[k++] = y;
      xyz[k++] = w;
      xyz[k++] = u - y * 0.0775 - 0.008 + sx;
      xyz[k++] = y + 0.085;
      xyz[k++] = w + sz;
      if (age > 0.145) continue;
      for (let d = 0; d < 3; d++) {
        const a = seed + d * 2.094,
          dx = Math.sin(a) * 0.59,
          dz = Math.cos(a) * 0.59;
        for (const time of [age, Math.max(0, age - 0.025)]) {
          spray[j++] = u + dx * time;
          spray[j++] = 0.066 + time * (0.74 + 0.11 * d - 5 * time);
          spray[j++] = w + dz * time;
        }
      }
    }
    drops.geometry.attributes.position.needsUpdate = true;
    splashes.geometry.setDrawRange(0, j / 3);
    splashes.geometry.attributes.position.needsUpdate = true;
  };
}

export const rainFilm = `
uniform float rainTime;
vec3 rainImpact(vec2 p){
  vec2 cell=floor(p);
  float seed=mod(dot(cell,vec2(73.,157.)),997.);
  vec2 m=vec2(991.,983.);
  vec2 local=fract(p)-.19-.62*mod(seed*vec2(137.,349.),m)/m;
  float age=fract(rainTime/${period}+seed/997.)*${period};
  float radius=length(local);
  float width=max(.004,fwidth(radius)*.65);
  float phase=(radius-.29*age)/width;
  float fade=(1.-smoothstep(.06,.61,age))*(1.-smoothstep(.009,.046,width));
  float wave=(exp(-phase*phase)-.63*exp(-pow(abs(phase+1.9),2.)))*fade;
  return vec3(local/max(.001,radius)*wave,abs(wave));
}
`;
