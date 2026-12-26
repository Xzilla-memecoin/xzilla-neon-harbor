// Sounds and voices come from sounds/ (made with tools/make-sounds.mjs). Until a file has arrived, or if it never does, a synthesised one plays instead.
let ac, out, wet, noise, ear = { x: 0, y: 0, z: 0, yaw: 0 }, vol = 0.7, live = 0, hum = [], place = 'harbor';

export function initAudio() {
  if (ac) { ac.resume(); return; }
  try { ac = new AudioContext(); } catch (_) { return; }
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; out = ac.createGain(); out.gain.value = vol; out.connect(comp).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 1.3, ac.sampleRate); for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2); }
  const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.32; wet.connect(cv).connect(out);
  // harbour: wind and a far away hum
  const w = ac.createBufferSource(); w.buffer = noise; w.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const g = ac.createGain(); g.gain.value = 0.045; const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 0.09; lg.gain.value = 0.02; l.connect(lg).connect(g.gain); l.start(); const h0 = ac.createGain(); w.connect(f).connect(g).connect(h0).connect(out); w.start(); hum.push(h0);
  for (const h of [55, 82.6]) { const o = ac.createOscillator(), k = ac.createGain(); o.type = 'sine'; o.frequency.value = h; k.gain.value = 0.012; o.connect(k).connect(h0); o.start(); }
  load(); breathe();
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

const GUN = { ar: [0.17, 1700, 150, 1], smg: [0.11, 2400, 190, 0.8], shotgun: [0.36, 900, 105, 1.35], sniper: [0.5, 1150, 95, 1.5], pistol: [0.13, 2000, 210, 0.85], heavy: [0.3, 600, 90, 1.2], launcher: [0.42, 520, 80, 1.3], sticky: [0.3, 500, 95, 1.1], rail: [0.6, 1900, 70, 1.5], mini: [0.08, 2100, 170, 0.75], volt: [0.09, 3800, 420, 0.5], flame: [0.16, 420, 60, 0.45], hole: [0.55, 300, 50, 1.3] };
let mine = null; const MIX = { ar: 0.6 };                            // how much of the synthesised shot is laid under the recorded one
export function gunshot(kind, at) {
  if (!ac || (at && live > 46)) return; const [d, f, l, v] = GUN[kind] || GUN.ar, c = chan(at, at ? 0.75 * v : 0.5 * v, 75); if (!c) return; const t = ac.currentTime, long = kind === 'flame' || kind === 'volt';
  const s = play('gun_' + kind, c, 1, 1, long ? 0.24 : 0); if (s) { if (!at) { mine?.gain.setTargetAtTime(0, t, long ? 0.05 : 0.035); mine = s; } if (!MIX[kind]) return; }   // the next shot of your own gun cuts the tail of the last one
  const r = 0.94 + Math.random() * 0.12, x = s ? MIX[kind] : 1;
  hiss(c, t, 0.022, 5200 * r, 0.6, 0.9 * x, 'highpass'); hiss(c, t, d, f * r, 0.7, 1.1 * x, 'bandpass', 280); hiss(c, t + 0.01, d * 2.2, 700, 0.4, 0.28 * x, 'lowpass', 120); tone(c, t, d * 0.8, l * r, 42, x); tone(c, t, 0.03, 900 * r, 160, 0.35 * x, 'square');
}
const LIKE = { void: 'roar', strike: 'roar', rage: 'roar', roar_rugboss: 'roar', roar_neon: 'roar', roar_titan: 'roar', roar_drill: 'roar', beep: 'dry', stomp: 'land', splash: 'orb' };
let grunt = 0;
export function sfx(name, at, k = 1) {
  if (!ac) return; const t = ac.currentTime, c = chan(at, k * 0.6, name === 'boom' || LIKE[name] === 'roar' ? 95 : 32); if (!c) return;
  if (name === 'hurt') { if (t > grunt) { grunt = t + 0.9; play('hurt', c); } } else if (play(name === 'step' ? 'step_' + place : name, c)) return; name = LIKE[name] || name;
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

// ---------------------------------------------------------------- sound files
const DIR = new URL('../sounds/', import.meta.url), bank = {}, last = {}; let started = false;
// how loud each one is next to the others; everything not listed is 1
const LEVEL = { step_harbor: 0.2, step_cold: 0.22, step_moon: 0.22, step_bazaar: 0.2, swap: 0.3, land: 0.4, slide: 0.45, bounce: 0.45, dry: 0.4, beep: 0.5, magout: 0.8, magin: 0.65, pump: 0.6, pin: 0.6, claw: 0.8, pickup: 0.6, kill: 0.8, hurt: 0.6, die: 0.7, scan: 0.7, ready: 0.7, heart: 0.8, orb: 0.8, splash: 0.7, stomp: 0.8, spin: 0.5, boom: 3.6, gun_ar: 1.5, gun_smg: 1.5, gun_pistol: 1.4, gun_mini: 1.5, gun_shotgun: 1.5, gun_sniper: 1.7, gun_rail: 1.7, gun_launcher: 1.4, gun_sticky: 1.4, gun_hole: 1.5, gun_volt: 1.8, gun_flame: 1.7 };
const TAIL = { gun_ar: 0.55, gun_smg: 0.45, gun_mini: 0.4, gun_pistol: 0.5, step_harbor: 0.35, step_cold: 0.45, step_moon: 0.4, step_bazaar: 0.35, bounce: 0.5, dry: 0.3 };   // seconds kept of sounds that would drag on
const bytes = f => fetch(new URL(f, DIR)).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b));
async function load() {
  if (started) return; started = true; let list; try { list = await (await fetch(new URL('list.json', DIR))).json(); } catch (_) { return; }
  const files = Object.entries(list).filter(([n]) => !n.startsWith('air_')).flatMap(([n, k]) => Array.from({ length: k }, (_, i) => [n, `${n}_${i + 1}.mp3`]));
  await Promise.all(Array.from({ length: 6 }, async () => { for (let f; (f = files.shift());) try { (bank[f[0]] ||= []).push(measure(await bytes(f[1]))); } catch (_) { /* the synthesised one stays */ } }));
}
function measure(b) {                                              // where the sound really starts and ends, and what makes it as loud as the rest
  const d = b.getChannelData(0), n = d.length, w = Math.round(b.sampleRate * 0.05); let peak = 1e-4, top = 1e-6, sum = 0; for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; sum += v * v; if (i >= w) sum -= d[i - w] * d[i - w]; if (sum > top) top = sum; }
  let a = 0, z = n - 1; while (a < n && Math.abs(d[a]) < peak * 0.05) a++; while (z > a && Math.abs(d[z]) < peak * 0.008) z--;
  return { b, from: Math.max(0, a / b.sampleRate - 0.004), to: Math.min(b.duration, z / b.sampleRate + 0.03), k: Math.min(0.3 / Math.sqrt(top / w), 1.4 / peak, 12) };
}
function play(name, to, k = 1, rate = 1, slice = 0, done) {
  const l = bank[name]; if (!l?.length) return null; let i = Math.floor(Math.random() * l.length); if (i === last[name] && l.length > 1) i = (i + 1) % l.length; last[name] = i;
  const x = l[i], s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime, v = x.k * k * (LEVEL[name] ?? 1), r = rate * (done ? 1 : 0.96 + Math.random() * 0.08); s.buffer = x.b; s.playbackRate.value = r; s.connect(g).connect(to);
  if (slice) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.025); g.gain.setValueAtTime(v, t + slice * 0.55); g.gain.linearRampToValueAtTime(0, t + slice); s.start(t, x.from + 0.15 + Math.random() * Math.max(0, x.to - x.from - slice - 0.3), slice + 0.02); }
  else { const n = Math.min(x.to - x.from, TAIL[name] || 9) / r; g.gain.setValueAtTime(v, t); if (TAIL[name]) { g.gain.setValueAtTime(v, t + n * 0.6); g.gain.linearRampToValueAtTime(0, t + n); } s.start(t, x.from, n * r); } live++; s.onended = () => { live--; done?.(); }; return g;
}

// ---------------------------------------------------------------- voices
const line = []; let busy = false; const wait = {};
export function say(name, rank = 1) {                               // the announcer: one line at a time, important ones first, late ones dropped
  if (!ac || !bank[name]) return; if (rank > 3) line.length = 0; line.push({ name, rank, until: ac.currentTime + (rank > 2 ? 6 : 2.5) }); line.sort((a, b) => b.rank - a.rank); next();
}
function next() {
  if (busy) return; let l; while ((l = line.shift()) && l.until < ac.currentTime); if (!l) return; const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 130; g.gain.value = 0.72; g.connect(f).connect(out); const w = ac.createGain(); w.gain.value = 0.25; f.connect(w).connect(wet);
  busy = !!play(l.name, g, 1, 1, 0, () => { busy = false; next(); });
}
export function bark(name, at, chance = 1, gap = 5, rate = 1) {     // short shouts of people on the map
  if (!ac || !bank[name] || Math.random() > chance || ac.currentTime < (wait[name] || 0)) return; const c = chan(at, at ? 0.75 : 0.42, 38); if (!c) return; wait[name] = ac.currentTime + gap; play(name, c, 1, rate);
}
const BEAST = { rugboss: 0.8, neon: 0.92, titan: 0.72, drill: 0.8 }; let bite;
export function bossSay(id, part, at, chance = 1) {                 // deep, dirty and loud enough to hear across the map
  const name = `${id}_${part}`; if (!ac || !bank[name] || Math.random() > chance || (part === 'hey' && ac.currentTime < (wait.boss || 0))) return; const c = chan(at, 0.8, 130); if (!c) return; wait.boss = ac.currentTime + 9;
  if (!bite) { bite = new Float32Array(1024); for (let i = 0; i < 1024; i++) bite[i] = Math.tanh((i / 512 - 1) * 2.6) * 0.62; } const d = ac.createWaveShaper(); d.curve = bite; d.connect(c); play(name, d, 1, BEAST[id]); if (id === 'neon') { const e = ac.createDelay(0.1), k = ac.createGain(); e.delayTime.value = 0.028; k.gain.value = 0.6; d.connect(e).connect(k).connect(c); }
}

// ---------------------------------------------------------------- the sound of the place
let air = null, airOf = '';
export function setPlace(id) { place = id; breathe(); }
async function breathe() {
  if (!ac || airOf === place) return; const id = airOf = place; let b; try { b = await bytes(`air_${id}_1.mp3`); } catch (_) { if (airOf === id) airOf = ''; return; } if (airOf !== id) return;
  const r = b.sampleRate, skip = Math.round(r * 0.06), x = Math.round(r * 0.8), n = b.length - skip * 2 - x, o = ac.createBuffer(b.numberOfChannels, n, r); let sum = 0;   // the end is mixed into the beginning, so the loop has no seam
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), q = o.getChannelData(c); for (let i = 0; i < n; i++) { q[i] = d[skip + i]; if (i < x) { const u = i / x; q[i] = q[i] * Math.sqrt(u) + d[skip + n + i] * Math.sqrt(1 - u); } sum += q[i] * q[i]; } }
  const t = ac.currentTime, s = ac.createBufferSource(), g = ac.createGain(); s.buffer = o; s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(Math.min(1.5, 0.028 / Math.sqrt(sum / n / b.numberOfChannels + 1e-9)), t + 1.5); s.connect(g).connect(out); s.start();
  if (air) { air.g.gain.cancelScheduledValues(t); air.g.gain.setTargetAtTime(0, t, 0.4); air.s.stop(t + 2.5); } air = { s, g }; for (const h of hum) h.gain.setTargetAtTime(0, t, 0.5);
}
export const heard = () => ({ on: !!ac, loaded: Object.values(bank).reduce((n, l) => n + l.length, 0), names: Object.keys(bank), air: airOf, bank, ac, out, sfx, gunshot, say, bark, bossSay, MIX, measure });   // for the tests
