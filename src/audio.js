// Sample centres follow the dominant V8 firing order in the 458 recording.
const bands = [
  ['idle', 1400],
  ['low', 3000],
  ['mid', 5100],
  ['high', 6900],
];
const clips = [...bands.map(([id]) => id), 'start', 'rain', 'birds', 'skid', 'hit', 'ring'];
const files = clips.map(async (id) => {
  const response = await fetch('/sound/' + id + '.ogg');
  if (!response.ok) throw Error('Missing recording ' + id);
  return [id, await response.arrayBuffer()];
});
const recordings = Promise.all(files).catch((error) => {
  console.error(error);
  return [];
});

export function engine() {
  const ctx = new AudioContext(),
    master = ctx.createGain(),
    limiter = ctx.createDynamicsCompressor();
  const motor = ctx.createBiquadFilter();
  motor.type = 'lowpass';
  motor.Q.value = 0.4;
  motor.connect(master);
  master.connect(limiter).connect(ctx.destination);
  master.gain.value = 0;
  let buffers,
    started,
    lastLaunch = -Infinity,
    lastImpact = -1,
    paused = false;
  const loops = {};
  // First firing surge in the 458 start recording, after the starter motor.
  const firingTime = 0.46;
  const wind = ctx.createBiquadFilter();
  wind.type = 'bandpass';
  wind.Q.value = 0.55;
  wind.connect(master);

  function play(id, gain, rate = 1, loop = false, bus = master) {
    const src = ctx.createBufferSource(),
      amp = ctx.createGain();
    src.buffer = buffers[id];
    src.loop = loop;
    src.playbackRate.value = rate;
    amp.gain.value = gain;
    src.connect(amp).connect(bus);
    src.start();
    return { gain: amp.gain, rate: src.playbackRate };
  }
  recordings
    .then(async (files) => {
      if (!files.length) return;
      buffers = Object.fromEntries(
        await Promise.all(files.map(async ([id, data]) => [id, await ctx.decodeAudioData(data)])),
      );
      for (const [id] of bands) loops[id] = play(id, 0, 1, true, motor);
      for (const id of ['rain', 'birds', 'skid']) loops[id] = play(id, 0, 1, true);
      loops.road = play('rain', 0, 0.52, true);
      loops.scrape = play('skid', 0, 0.38, true);
      loops.wind = play('rain', 0, 0.76, true, wind);
      ignite();
    })
    .catch(console.error);
  function ignite() {
    if (!buffers || ctx.currentTime - started < 2.15) return;
    started = ctx.currentTime;

    const surge = started + firingTime;
    const ignition = play('start', 0.54);
    ignition.gain.setValueAtTime(0.54, surge);
    ignition.gain.linearRampToValueAtTime(1.24, surge + 0.045);
    ignition.gain.exponentialRampToValueAtTime(0.39, surge + 0.58);
    const bark = play('low', 0, 0.86, false, motor);
    bark.gain.setValueAtTime(0, surge);
    bark.gain.linearRampToValueAtTime(0.84, surge + 0.018);
    bark.gain.exponentialRampToValueAtTime(0.001, surge + 0.34);
    bark.rate.setValueAtTime(1.14, surge);
    bark.rate.exponentialRampToValueAtTime(0.63, surge + 0.36);
  }
  function sync() {
    if (paused || document.hidden) ctx.suspend();
    else ctx.resume();
  }
  document.addEventListener('visibilitychange', sync);
  sync();
  const set = (p, v) => p.setTargetAtTime(v, ctx.currentTime, 0.042);
  return {
    ignite,
    ignitionAge() {
      return started === undefined ? Infinity : ctx.currentTime - started - firingTime;
    },
    pause(on) {
      paused = on;
      sync();
    },
    update(s, volume) {
      if (!buffers || document.hidden) return;
      set(master.gain, volume);
      const speed = Math.min(1, Math.abs(s.speed) / 74);
      const startFade = Math.min(1, (ctx.currentTime - started) / 1.8 + s.load);
      set(motor.frequency, 1250 + s.load * 6300 + speed * 1400);
      for (const [i, [id, rpm]] of bands.entries()) {
        const lower = bands[i - 1]?.[1],
          upper = bands[i + 1]?.[1];
        const weight =
          s.rpm < rpm
            ? lower
              ? (s.rpm - lower) / (rpm - lower)
              : 1
            : upper
              ? (upper - s.rpm) / (upper - rpm)
              : 1;
        set(loops[id].rate, Math.min(2.2, Math.max(0.5, s.rpm / rpm)));
        set(
          loops[id].gain,
          Math.sqrt(Math.max(0, weight)) * startFade * (0.47 + 0.62 * s.load) * (s.shift ? 0.58 : 1),
        );
      }
      if (s.launchTime !== lastLaunch && s.elapsed - s.launchTime < 0.25 && ctx.currentTime - started > 0.9) {
        const bark = play('low', 0, 0.75, false, motor);
        const t = ctx.currentTime;
        bark.gain.linearRampToValueAtTime(0.42, t + 0.03);
        bark.gain.exponentialRampToValueAtTime(0.001, t + 0.31);
        bark.rate.linearRampToValueAtTime(1.05, t + 0.26);
      }
      lastLaunch = s.launchTime;
      set(loops.rain.gain, 0.23);
      set(loops.birds.gain, 0.065 * (1 - speed) ** 3);
      const rush = Math.max(0, (speed - 0.27) / 0.73) ** 2;
      set(wind.frequency, 360 + 1050 * rush);
      set(loops.wind.gain, 0.68 * rush);
      set(loops.wind.rate, 0.72 + 0.63 * speed);
      set(loops.road.gain, 0.53 * speed);
      set(loops.road.rate, 0.42 + 0.45 * speed);
      set(loops.skid.gain, 0.7 * s.slip);
      set(loops.skid.rate, 0.8 + speed * 0.4);
      set(loops.scrape.gain, s.scrape * 0.45);
      if (s.impactTime !== lastImpact && s.impact > 0) {
        play('hit', 1.45 * s.impact, 0.57 + 0.2 * speed);
        play('ring', 0.55 * s.impact, 0.68 + 0.18 * s.impact);
      }
      lastImpact = s.impactTime;
    },
  };
}
