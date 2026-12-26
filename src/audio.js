// Every sound is synthesised here, so there are no sound files and nothing borrowed.
let ac, out, wet, noise, ear = { x: 0, y: 0, z: 0, yaw: 0 }, vol = 0.7, live = 0;

export function initAudio() {
  if (ac) { ac.resume(); return; }
  try { ac = new AudioContext(); } catch (_) { return; }
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; out = ac.createGain(); out.gain.value = vol; out.connect(comp).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 1.3, ac.sampleRate); for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2); }
  const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.32; wet.connect(cv).connect(out);
  // harbour: wind and a far away hum
  const w = ac.createBufferSource(); w.buffer = noise; w.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const g = ac.createGain(); g.gain.value = 0.045; const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 0.09; lg.gain.value = 0.02; l.connect(lg).connect(g.gain); l.start(); w.connect(f).connect(g).connect(out); w.start();
  for (const h of [55, 82.6]) { const o = ac.createOscillator(), k = ac.createGain(); o.type = 'sine'; o.frequency.value = h; k.gain.value = 0.012; o.connect(k).connect(out); o.start(); }
}
export const setVolume = v => { vol = v; if (out) out.gain.value = v; };
export const setEar = (p, yaw) => { ear.x = p.x; ear.y = p.y; ear.z = p.z; ear.yaw = yaw; };

function chan(at, gain, reach = 60) {                              // volume and panning from the position in the world
  const g = ac.createGain(), p = ac.createStereoPanner(); let v = gain, far = 0;
  if (at) { const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, dz, (at.y || 0) - ear.y); far = Math.min(1, d / reach); v *= Math.pow(1 - far, 2) / (1 + d * 0.06); p.pan.value = Math.max(-0.85, Math.min(0.85, (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / (d + 1.5))); }
  if (v < 0.004) return null; g.gain.value = v; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 18000 * Math.pow(1 - far, 2) + 500; g.connect(f).connect(p); p.connect(out); p.connect(wet); return g;
}
function hiss(to, t, dur, freq, q, gain, type = 'bandpass', end) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, t); if (end) f.frequency.exponentialRampToValueAtTime(end, t + dur); f.Q.value = q; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + dur); live++; s.onended = () => live--;
}
function tone(to, t, dur, a, b, gain, type = 'sine') { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, b), t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(to); o.start(t); o.stop(t + dur); }

const GUN = { ar: [0.17, 1700, 150, 1], smg: [0.11, 2400, 190, 0.8], shotgun: [0.36, 900, 105, 1.35], sniper: [0.5, 1150, 95, 1.5], pistol: [0.13, 2000, 210, 0.85], heavy: [0.3, 600, 90, 1.2], launcher: [0.42, 520, 80, 1.3], rail: [0.6, 1900, 70, 1.5], mini: [0.08, 2100, 170, 0.75], volt: [0.09, 3800, 420, 0.5], flame: [0.16, 420, 60, 0.45], hole: [0.55, 300, 50, 1.3] };
export function gunshot(kind, at) {
  if (!ac || (at && live > 46)) return; const [d, f, l, v] = GUN[kind] || GUN.ar, c = chan(at, at ? 0.75 * v : 0.5 * v, 75); if (!c) return; const t = ac.currentTime, r = 0.94 + Math.random() * 0.12;
  hiss(c, t, 0.022, 5200 * r, 0.6, 0.9, 'highpass'); hiss(c, t, d, f * r, 0.7, 1.1, 'bandpass', 280); hiss(c, t + 0.01, d * 2.2, 700, 0.4, 0.28, 'lowpass', 120); tone(c, t, d * 0.8, l * r, 42, 1.0); tone(c, t, 0.03, 900 * r, 160, 0.35, 'square');
}
export function sfx(name, at, k = 1) {
  if (!ac) return; const t = ac.currentTime, c = chan(at, k * 0.6, name === 'boom' ? 95 : 32); if (!c) return;
  switch (name) {
    case 'hit': tone(c, t, 0.045, 1900, 1300, 0.35, 'square'); hiss(c, t, 0.03, 4200, 2, 0.4); break;
    case 'head': tone(c, t, 0.09, 2700, 1900, 0.4, 'triangle'); tone(c, t + 0.02, 0.12, 3600, 2600, 0.25); break;
    case 'kill': tone(c, t, 0.09, 520, 500, 0.4, 'triangle'); tone(c, t + 0.07, 0.16, 780, 770, 0.45, 'triangle'); hiss(c, t, 0.06, 3000, 1, 0.3); break;
    case 'hurt': hiss(c, t, 0.12, 420, 0.8, 1.2, 'lowpass'); tone(c, t, 0.12, 170, 60, 0.7); break;
    case 'step': hiss(c, t, 0.07, 240 + Math.random() * 120, 0.9, 0.75, 'bandpass'); hiss(c, t + 0.012, 0.04, 1500, 1, 0.1); break;
    case 'land': hiss(c, t, 0.14, 180, 0.7, 1.3, 'lowpass'); break;
    case 'slide': hiss(c, t, 0.5, 900, 0.7, 0.4, 'bandpass', 300); break;
    case 'magout': hiss(c, t, 0.04, 2300, 3, 0.8); tone(c, t, 0.03, 480, 220, 0.3, 'square'); break;
    case 'magin': hiss(c, t, 0.05, 1500, 3, 1); tone(c, t, 0.05, 300, 120, 0.45, 'square'); hiss(c, t + 0.16, 0.05, 2600, 4, 0.9); break;
    case 'pump': hiss(c, t, 0.06, 1200, 2, 0.9); hiss(c, t + 0.14, 0.07, 1700, 2, 1); break;
    case 'dry': tone(c, t, 0.025, 1300, 700, 0.3, 'square'); break;
    case 'swap': hiss(c, t, 0.09, 900, 1, 0.4); break;
    case 'claw': hiss(c, t, 0.16, 2400, 1.2, 0.9, 'bandpass', 500); break;
    case 'pin': tone(c, t, 0.04, 2600, 2100, 0.25, 'square'); hiss(c, t + 0.05, 0.12, 800, 1, 0.5); break;
    case 'bounce': tone(c, t, 0.05, 900, 500, 0.4, 'triangle'); break;
    case 'boom': hiss(c, t, 0.05, 3000, 0.5, 2, 'highpass'); hiss(c, t, 1.3, 1100, 0.4, 2.6, 'lowpass', 60); tone(c, t, 0.7, 95, 26, 2.4); break;
    case 'orb': tone(c, t, 0.28, 760, 180, 0.6, 'sawtooth'); hiss(c, t, 0.2, 1500, 2, 0.4); break;
    case 'roar': for (const f of [62, 93, 71]) tone(c, t, 1.3, f * 1.7, f * 0.7, 0.8, 'sawtooth'); hiss(c, t, 1.4, 500, 0.9, 1.4, 'bandpass', 160); break;
    case 'pickup': tone(c, t, 0.07, 660, 660, 0.35, 'triangle'); tone(c, t + 0.06, 0.1, 990, 990, 0.35, 'triangle'); break;
    case 'ready': [392, 523, 784].forEach((f, i) => tone(c, t + i * 0.08, 0.22, f, f, 0.4, 'triangle')); break;
    case 'scan': for (let i = 0; i < 3; i++) tone(c, t + i * 0.22, 0.18, 1250, 1240, 0.35); break;
    case 'go': [196, 294, 392].forEach((f, i) => tone(c, t + i * 0.11, 0.5, f, f, 0.35, 'sawtooth')); break;
    case 'win': [262, 330, 392, 523].forEach((f, i) => tone(c, t + i * 0.14, 0.7, f, f, 0.45, 'triangle')); break;
    case 'lose': [311, 262, 208, 156].forEach((f, i) => tone(c, t + i * 0.2, 0.7, f, f * 0.98, 0.45, 'triangle')); break;
    case 'ui': tone(c, t, 0.04, 820, 980, 0.25, 'triangle'); break;
    case 'heart': tone(c, t, 0.13, 68, 42, 1.2); tone(c, t + 0.19, 0.12, 62, 40, 0.8); break;
  }
}
