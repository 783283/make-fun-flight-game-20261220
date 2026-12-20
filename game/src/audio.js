// Procedural WebAudio: propeller engine, slipstream wind, gate chimes,
// and a soft dawn pad. Everything is synthesised; no audio files.

let ctx = null, engineOsc = null, engineGain = null, windGain = null, master = null;

export function startAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);

  // Engine: two detuned saws through a low-pass, pitch follows throttle.
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
  engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
  const sub = ctx.createOscillator(); sub.type = 'square';
  const subGain = ctx.createGain(); subGain.gain.value = 0.5;
  engineOsc.connect(filter); sub.connect(subGain); subGain.connect(filter);
  filter.connect(engineGain); engineGain.connect(master);
  engineOsc.frequency.value = 55; sub.frequency.value = 27.5;
  engineOsc.start(); sub.start();
  engineOsc._sub = sub;

  // Wind: filtered noise, gain follows airspeed.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer; noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.6;
  windGain = ctx.createGain(); windGain.gain.value = 0.0;
  noise.connect(band); band.connect(windGain); windGain.connect(master);
  noise.start();

  dawnPad();
}

function dawnPad() {
  // Slow major-seventh pad, very quiet, under everything.
  const notes = [220, 277.18, 329.63, 415.3];
  for (const f of notes) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const g = ctx.createGain(); g.gain.value = 0.012;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + Math.random() * 0.05;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.006;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    o.connect(g); g.connect(master);
    o.start(); lfo.start();
  }
}

export function updateAudio(throttle, speed, muted) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const rpm = 48 + throttle * 72;
  engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
  engineOsc._sub.frequency.setTargetAtTime(rpm / 2, t, 0.08);
  engineGain.gain.setTargetAtTime(muted ? 0 : 0.05 + throttle * 0.075, t, 0.1);
  windGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.11, speed / 900), t, 0.15);
}

const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51,
               1567.98, 1760, 2093, 2349.32];

export function gateChime(index) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const f = SCALE[index % SCALE.length];
  for (const [mult, gain] of [[1, 0.16], [2, 0.05]]) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mult;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 1.15);
  }
}

export function thud() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(90, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.35);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.3, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + 0.45);
}

export function fanfare() {
  if (!ctx) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const t = ctx.currentTime + i * 0.16;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.95);
  });
}
