export function engine() {
  const ctx = new AudioContext(),
    master = ctx.createGain();
  master.connect(ctx.destination);
  function channel(source, amount) {
    const gain = ctx.createGain();
    gain.gain.value = amount;
    source.connect(gain).connect(master);
    return gain.gain;
  }
  const tones = [1, 2, 4, 8].map((n, i) => {
    const o = ctx.createOscillator();
    o.type = i ? 'triangle' : 'sine';
    o.frequency.value = 40 * n;
    o.frequency.exponentialRampToValueAtTime(7 * n, ctx.currentTime + 0.12);
    const volume = channel(o, 0.025);
    o.start();
    return { o, n, volume };
  });
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  function noise(freq, q) {
    const src = ctx.createBufferSource(),
      f = ctx.createBiquadFilter();
    src.buffer = buffer;
    src.loop = true;
    src.connect(f);
    src.start();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    return channel(f, 0);
  }
  const road = noise(650, 0.6),
    skid = noise(1660, 6),
    hit = noise(145, 0.7);
  const set = (param, value) => param.setTargetAtTime(value, ctx.currentTime, 0.028);
  return {
    pause: (on) => (on ? ctx.suspend() : ctx.resume()),
    update(s, volume) {
      set(master.gain, volume);
      for (const { o, n, volume } of tones) {
        if (ctx.currentTime > 0.14)
          set(o.frequency, n * (s.rpm / 60 + Math.max(0, 0.68 - ctx.currentTime) * 46));
        set(volume, (s.gas ? 0.115 : 0.052) * (n === 4 ? 1.4 : 0.75) * (s.shift ? 0.45 : 1));
      }
      set(road, Math.abs(s.speed) * 0.002);
      set(skid, s.slip * 0.42);
      set(hit, s.impact * 1.5);
    },
  };
}
