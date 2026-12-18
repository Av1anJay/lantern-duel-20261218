// Synthesized sound effects — WebAudio only, no audio files.
// The context is created lazily on the first user gesture.

let ctx = null;
let master = null;
let muted = false;

export function setMuted(value) {
  muted = !!value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

function tone(freq, dur, { type = 'sine', vol = 0.25, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { vol = 0.2, freq = 1200, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  click()  { tone(660, 0.07, { type: 'triangle', vol: 0.12 }); },
  select() { tone(880, 0.09, { type: 'triangle', vol: 0.14, slide: 220 }); },
  deal()   { noise(0.12, { vol: 0.10, freq: 2400 }); },
  play()   { noise(0.16, { vol: 0.16, freq: 900 }); tone(392, 0.18, { type: 'triangle', vol: 0.16 }); tone(587, 0.22, { type: 'triangle', vol: 0.12, delay: 0.06 }); },
  flip()   { noise(0.10, { vol: 0.12, freq: 3200 }); },
  clash()  { noise(0.18, { vol: 0.28, freq: 500 }); tone(140, 0.22, { type: 'square', vol: 0.10, slide: -70 }); },
  hurt()   { tone(220, 0.25, { type: 'sawtooth', vol: 0.12, slide: -110 }); },
  shield() { tone(1180, 0.28, { type: 'sine', vol: 0.18 }); tone(1770, 0.2, { type: 'sine', vol: 0.08, delay: 0.03 }); },
  death()  { noise(0.35, { vol: 0.18, freq: 700 }); tone(330, 0.4, { type: 'triangle', vol: 0.14, slide: -220 }); },
  heal()   { tone(523, 0.2, { type: 'sine', vol: 0.12 }); tone(784, 0.3, { type: 'sine', vol: 0.12, delay: 0.09 }); },
  error()  { tone(196, 0.16, { type: 'square', vol: 0.08 }); },
  turn()   { tone(440, 0.14, { type: 'triangle', vol: 0.14 }); tone(660, 0.2, { type: 'triangle', vol: 0.14, delay: 0.1 }); },
  win()    { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.42, { type: 'triangle', vol: 0.18, delay: i * 0.13 })); },
  lose()   { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.16, delay: i * 0.17 })); },
};
