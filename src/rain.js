// Shared integer hash for WebGL2 and JS. A cell has its own cadence, and
// every impact has a fresh location. The visible streak targets the next hit.
const side = 26,
  roadY = 0.065;
function mix(n) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}
const hit = (cell, cycle) => mix(cell + Math.imul(cycle, 0x9e3779b9));
const jitter = (n) => 0.19 + (0.62 * (n & 65535)) / 65536;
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
      const seed = mix(Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ 0xa511e9b3);
      const period = 0.84 + (seed >>> 16) * (0.72 / 65536);
      const clock = t / period + (seed & 65535) / 65536;
      const cycle = Math.floor(clock),
        age = (clock - cycle) * period;
      const next = hit(seed, cycle + 1);
      const speed = 6.4 + (3.8 * ((next >>> 8) & 255)) / 255;
      const duration = 0.006 + (0.009 * (next & 255)) / 255;
      const remaining = period - age;
      const windX = 0.55 + 0.47 * Math.sin(0.82 * t + z * 0.08) + 0.65 * ((next >>> 24) / 255 - 0.5);
      const windZ = 0.34 * Math.cos(0.64 * t + x * 0.12) + 0.48 * (((next >>> 16) & 255) / 255 - 0.5);
      const u = x + jitter(next) - windX * remaining,
        w = z + jitter(next >>> 16) - windZ * remaining;
      const y = roadY + speed * remaining;
      xyz[k++] = u;
      xyz[k++] = y;
      xyz[k++] = w;
      xyz[k++] = u - windX * duration + sx * duration * 100;
      xyz[k++] = y + speed * duration;
      xyz[k++] = w - windZ * duration + sz * duration * 100;
      if (age > 0.145) continue;
      const last = hit(seed, cycle);
      const ox = x + jitter(last),
        oz = z + jitter(last >>> 16);
      for (let d = 0; d < 3; d++) {
        const a = (last & 255) + d * 2.094,
          dx = Math.sin(a) * 0.59,
          dz = Math.cos(a) * 0.59;
        for (const time of [age, Math.max(0, age - 0.025)]) {
          spray[j++] = ox + dx * time;
          spray[j++] = 0.066 + time * (0.74 + 0.11 * d - 5 * time);
          spray[j++] = oz + dz * time;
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
uint rainHash(uint n){
  n=(n^(n>>16u))*0x7feb352du;
  n=(n^(n>>15u))*0x846ca68bu;
  return n^(n>>16u);
}
vec3 rainImpact(vec2 p){
  uvec2 cell=uvec2(ivec2(floor(p)));
  uint seed=rainHash((cell.x*73856093u)^(cell.y*19349663u)^0xa511e9b3u);
  float period=.84+float(seed>>16u)*(.72/65536.);
  float clock=rainTime/period+float(seed&65535u)/65536.;
  uint last=rainHash(seed+uint(floor(clock))*0x9e3779b9u);
  vec2 local=fract(p)-.19-.62*vec2(last&65535u,last>>16u)/65536.;
  float age=fract(clock)*period;
  float radius=length(local);
  float width=max(.004,fwidth(radius)*.65);
  float phase=(radius-.29*age)/width;
  float fade=(1.-smoothstep(.06,.61,age))*(1.-smoothstep(.009,.046,width));
  float wave=(exp(-phase*phase)-.63*exp(-pow(abs(phase+1.9),2.)))*fade;
  return vec3(local/max(.001,radius)*wave,abs(wave));
}
`;
