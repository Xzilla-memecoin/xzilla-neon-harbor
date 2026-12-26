// Turns a layout from map.js into a lit scene. Every map has its own look in THEME.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, MAT, canvasTexture } from './kit.js';
import { DRESS, SCENERY } from './dress.js';

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const speckle = (g, w, h, n, a, dark = true) => { for (let i = 0; i < n; i++) { const s = 1 + rnd() * 3; g.fillStyle = `rgba(${dark && rnd() < 0.6 ? '0,0,0' : '255,255,255'},${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, s, s); } };
const stains = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 90, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,0,${a * rnd()})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } };

// name -> [texture painter, metres per tile, material options]
const SURF = {
  concrete: [(g, w, h) => { g.fillStyle = '#8d8f98'; g.fillRect(0, 0, w, h); stains(g, w, h, 14, 0.3); speckle(g, w, h, 5000, 0.12); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); for (const x of [0.25, 0.75]) for (const y of [0.25, 0.75]) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x * w, y * h, 6, 0, 7); g.fill(); } }, 3, { roughness: 0.9 }],
  brick: [(g, w, h) => { g.fillStyle = '#3a3238'; g.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let i = -1; i < 8; i++) { const l = 30 + rnd() * 14; g.fillStyle = `hsl(${345 + rnd() * 18},${22 + rnd() * 10}%,${l}%)`; g.fillRect(i * w / 8 + (r % 2) * w / 16 + 2, r * h / 16 + 2, w / 8 - 4, h / 16 - 4); } stains(g, w, h, 10, 0.4); speckle(g, w, h, 3000, 0.12); }, 2, { roughness: 0.92 }],
  roof: [(g, w, h) => { g.fillStyle = '#4c4d57'; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, 0.14); }, 4, { roughness: 0.95 }],
  grate: [(g, w, h) => { g.fillStyle = '#5b6470'; g.fillRect(0, 0, w, h); g.fillStyle = '#7d8896'; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.save(); g.translate((x + 0.5) * w / 16, (y + 0.5) * h / 16); g.rotate((x + y) % 2 ? 0.8 : -0.8); g.fillRect(-10, -3, 20, 6); g.restore(); } stains(g, w, h, 6, 0.4); }, 1.2, { roughness: 0.5, metalness: 0.6 }],
  rail: [(g, w, h) => { g.fillStyle = '#d6a51d'; g.fillRect(0, 0, w, h); g.fillStyle = '#23232a'; for (let i = -1; i < 5; i++) { g.beginPath(); g.moveTo(i * w / 4, h); g.lineTo(i * w / 4 + w / 8, h); g.lineTo(i * w / 4 + w / 8 + h / 4, 0); g.lineTo(i * w / 4 + h / 4, 0); g.fill(); } speckle(g, w, h, 1500, 0.2); }, 1.4, { roughness: 0.6, metalness: 0.3 }],
  metal: [(g, w, h) => { g.fillStyle = '#3b3e48'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2500, 0.12); }, 2, { roughness: 0.45, metalness: 0.8 }],
  machine: [(g, w, h) => { g.fillStyle = '#2c2f3a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#565c70'; g.lineWidth = 5; for (let i = 0; i < 4; i++) g.strokeRect(i * w / 4 + 8, 10, w / 4 - 16, h - 20); speckle(g, w, h, 2500, 0.12); }, 2.2, { roughness: 0.5, metalness: 0.6 }],
  rack: [(g, w, h) => { g.fillStyle = '#15171f'; g.fillRect(0, 0, w, h); for (let y = 0; y < 12; y++) { g.fillStyle = '#252936'; g.fillRect(10, y * h / 12 + 4, w - 20, h / 12 - 8); for (let x = 0; x < 9; x++) { g.fillStyle = rnd() < 0.3 ? '#ff3d5a' : '#59ff3c'; if (rnd() < 0.75) g.fillRect(24 + x * 24, y * h / 12 + 16, 9, 6); } } }, 1.15, { roughness: 0.4, metalness: 0.5, glow: 0.7 }],
  crate: [(g, w, h) => { g.fillStyle = '#4b5a3c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2c3524'; g.lineWidth = 26; g.strokeRect(13, 13, w - 26, h - 26); g.lineWidth = 16; g.beginPath(); g.moveTo(26, 26); g.lineTo(w - 26, h - 26); g.stroke(); g.fillStyle = '#9dff3a'; g.font = `900 ${h * 0.28}px Impact,sans-serif`; g.textAlign = 'center'; g.fillText('XXX', w / 2, h * 0.6); stains(g, w, h, 6, 0.35); speckle(g, w, h, 2500, 0.14); }, 1.2, { roughness: 0.8, local: true }],
  barrier: [(g, w, h) => { g.fillStyle = '#a3a5ab'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8402f'; for (let i = 0; i < 3; i++) g.fillRect(i * w / 3, h * 0.3, w / 6, h * 0.3); stains(g, w, h, 8, 0.4); speckle(g, w, h, 3000, 0.16); }, 1.6, { roughness: 0.85 }],
  deck: [(g, w, h) => { g.fillStyle = '#6a6e79'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 5; for (let i = 0; i < 4; i++) g.strokeRect(0, i * h / 4, w, h / 4); stains(g, w, h, 8, 0.3); speckle(g, w, h, 3000, 0.12); }, 2, { roughness: 0.8 }],
  container: [(g, w, h) => { for (let i = 0; i < 16; i++) { const a = g.createLinearGradient(i * w / 16, 0, (i + 1) * w / 16, 0); a.addColorStop(0, '#8a8a8a'); a.addColorStop(0.3, '#ffffff'); a.addColorStop(0.7, '#d8d8d8'); a.addColorStop(1, '#6d6d6d'); g.fillStyle = a; g.fillRect(i * w / 16, 0, w / 16 + 1, h); } g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, w, h * 0.04); g.fillRect(0, h * 0.96, w, h * 0.04); for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(96,48,20,${0.15 + rnd() * 0.3})`; const x = rnd() * w; g.fillRect(x, rnd() * h * 0.5, 2 + rnd() * 8, 30 + rnd() * 140); } speckle(g, w, h, 2500, 0.1); }, 2.6, { roughness: 0.6, metalness: 0.25 }],
  kiosk: [(g, w, h) => { g.fillStyle = '#5b3f74'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3b274e'; g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, i * h / 6); g.lineTo(w, i * h / 6); g.stroke(); } speckle(g, w, h, 2000, 0.1); }, 2, { roughness: 0.7 }],
  shop: [(g, w, h) => { g.fillStyle = '#5d5866'; g.fillRect(0, 0, w, h); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const lit = rnd() < 0.5; g.fillStyle = '#2a2731'; g.fillRect(x * w / 2 + 34, y * h / 2 + 30, w / 2 - 68, h / 2 - 74); g.fillStyle = lit ? '#ffcf87' : '#39405a'; g.fillRect(x * w / 2 + 42, y * h / 2 + 38, w / 2 - 84, h / 2 - 90); } stains(g, w, h, 8, 0.3); speckle(g, w, h, 3000, 0.1); }, 5, { roughness: 0.85 }],
  floor: [(g, w, h) => { g.fillStyle = '#53555f'; g.fillRect(0, 0, w, h); speckle(g, w, h, 16000, 0.13); stains(g, w, h, 26, 0.32); g.strokeStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < 7; i++) { g.lineWidth = 1 + rnd() * 2; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) g.lineTo(x += rnd() * 70 - 35, y += rnd() * 70 - 35); g.stroke(); } }, 8, { roughness: 0.78, metalness: 0.1 }],
};
// surfaces of the other maps
Object.assign(SURF, {
  snowwall: [(g, w, h) => { g.fillStyle = '#8fa3b5'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(60,80,105,${0.25 + rnd() * 0.2})`; g.fillRect(0, i * h / 4, w, 5); } const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(240,248,255,.95)'); q.addColorStop(0.16, 'rgba(240,248,255,.2)'); q.addColorStop(1, 'rgba(240,248,255,.1)'); g.fillStyle = q; g.fillRect(0, 0, w, h); speckle(g, w, h, 4000, 0.12); }, 3, { roughness: 0.9 }],
  panel: [(g, w, h) => { g.fillStyle = '#66768a'; g.fillRect(0, 0, w, h); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = `hsl(210,16%,${42 + rnd() * 9}%)`; g.fillRect(x * w / 2 + 5, y * h / 2 + 5, w / 2 - 10, h / 2 - 10); for (const [a, b] of [[22, 22], [w / 2 - 22, 22], [22, h / 2 - 22], [w / 2 - 22, h / 2 - 22]]) { g.fillStyle = '#2b3440'; g.beginPath(); g.arc(x * w / 2 + a, y * h / 2 + b, 5, 0, 7); g.fill(); } } g.fillStyle = '#e8a417'; g.fillRect(0, h * 0.94, w, 10); stains(g, w, h, 8, 0.3); speckle(g, w, h, 2500, 0.12); }, 3, { roughness: 0.55, metalness: 0.35 }],
  snowroof: [(g, w, h) => { g.fillStyle = '#dfe9f3'; g.fillRect(0, 0, w, h); stains(g, w, h, 12, 0.12); speckle(g, w, h, 5000, 0.12); }, 5, { roughness: 0.95 }],
  ice: [(g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#8fd6f2'); q.addColorStop(0.5, '#d2f3ff'); q.addColorStop(1, '#6fb7dd'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 16; i++) { g.lineWidth = 0.6 + rnd() * 2.4; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x += rnd() * 150 - 75, y += rnd() * 150 - 75); g.stroke(); } }, 2.4, { roughness: 0.12, metalness: 0.15, glow: 0.12 }],
  snow: [(g, w, h) => { g.fillStyle = '#d3dfec'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 90, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rnd() < 0.5 ? '130,155,190' : '255,255,255'},.28)`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } speckle(g, w, h, 9000, 0.12); }, 9, { roughness: 0.88 }],
  rockwall: [(g, w, h) => { g.fillStyle = '#6d6a72'; g.fillRect(0, 0, w, h); stains(g, w, h, 34, 0.45); g.strokeStyle = 'rgba(20,18,26,.55)'; for (let i = 0; i < 22; i++) { g.lineWidth = 1 + rnd() * 3; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += rnd() * 90 - 45, y += rnd() * 70 - 20); g.stroke(); } speckle(g, w, h, 7000, 0.16); }, 4, { roughness: 1 }],
  hull: [(g, w, h) => { g.fillStyle = '#c9ccd2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,64,76,.7)'; g.lineWidth = 4; g.strokeRect(0, 0, w / 2, h / 2); g.strokeRect(w / 2, h / 2, w / 2, h / 2); g.fillStyle = '#e06a1f'; g.fillRect(0, h * 0.44, w, h * 0.06); g.fillStyle = 'rgba(40,44,54,.8)'; for (let i = 0; i < 8; i++) g.fillRect(i * w / 8 + 10, h * 0.47, 14, 6); stains(g, w, h, 10, 0.28); speckle(g, w, h, 2500, 0.12); }, 3.4, { roughness: 0.45, metalness: 0.3 }],
  pad: [(g, w, h) => { g.fillStyle = '#4a4d57'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); g.strokeStyle = '#e8a417'; g.lineWidth = 12; g.setLineDash([40, 26]); g.strokeRect(30, 30, w - 60, h - 60); g.setLineDash([]); stains(g, w, h, 12, 0.45); speckle(g, w, h, 3500, 0.13); }, 4, { roughness: 0.7, metalness: 0.4 }],
  dust: [(g, w, h) => { g.fillStyle = '#85838c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 22; i++) { const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * rnd() * 60; g.fillStyle = 'rgba(30,28,38,.26)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(225,222,235,.35)'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r, 0.4, 3.4); g.stroke(); } speckle(g, w, h, 15000, 0.17); }, 10, { roughness: 1 }],
  sandwall: [(g, w, h) => { g.fillStyle = '#c99a63'; g.fillRect(0, 0, w, h); for (let r = 0; r < 6; r++) for (let i = -1; i < 4; i++) { g.fillStyle = `hsl(${30 + rnd() * 8},${38 + rnd() * 12}%,${54 + rnd() * 11}%)`; g.fillRect(i * w / 4 + (r % 2) * w / 8 + 3, r * h / 6 + 3, w / 4 - 6, h / 6 - 6); } stains(g, w, h, 10, 0.25); speckle(g, w, h, 5000, 0.13); }, 3.6, { roughness: 0.95 }],
  plaster: [(g, w, h) => { g.fillStyle = '#efe0c6'; g.fillRect(0, 0, w, h); stains(g, w, h, 14, 0.14); for (let i = 0; i < 5; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = 'rgba(150,96,60,.5)'; for (let k = 0; k < 5; k++) g.fillRect(x + (k % 2) * 16 + rnd() * 6, y + k * 13, 24 + rnd() * 18, 10); } speckle(g, w, h, 5000, 0.1); }, 4.4, { roughness: 0.95 }],
  sand: [(g, w, h) => { g.fillStyle = '#c79d68'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsla(${30 + rnd() * 8},${34 + rnd() * 14}%,${50 + rnd() * 12}%,.8)`; g.fillRect(x * w / 8 + (y % 2) * w / 16 + 2, y * h / 8 + 2, w / 8 - 4, h / 8 - 4); } for (let i = 0; i < 14; i++) { const x = rnd() * w, y = rnd() * h, r = 40 + rnd() * 80, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(222,184,126,.9)'); q.addColorStop(1, 'rgba(222,184,126,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } speckle(g, w, h, 12000, 0.12); }, 7, { roughness: 1 }],
});
// sky: horizon, middle and top colour, glow around the sun, clouds, stars, northern lights. sun: direction, key/rim/hemi lights: colour and strength
const THEME = {
  harbor: { floor: 'floor', sky: [[1, .47, .24], [.42, .24, .5], [.1, .13, .33], [1, .55, .25]], cloud: 0.6, stars: 0, aurora: 0, sun: [-0.62, 0.42, 0.66], key: ['#ffc48f', 3.4], rim: ['#8fb4ff', 1.1], hemi: ['#aeb0ff', '#77584c', 1.25], fog: ['#a8637a', 45, 210], env: 0.75 },
  cold: { floor: 'snow', sky: [[.16, .3, .42], [.05, .11, .24], [.012, .025, .08], [.35, .5, .75]], cloud: 0.1, stars: 1, aurora: 1, sun: [0.5, 0.62, -0.6], key: ['#b9d4ff', 2.3], rim: ['#59ffc2', 0.7], hemi: ['#7fa6e0', '#5c7390', 1.25], fog: ['#24415c', 26, 135], env: 1.1, fall: [1700, '#ffffff', 1.5, 0.075] },
  moon: { floor: 'dust', sky: [[.02, .02, .035], [.008, .008, .02], [.004, .004, .012], [.6, .6, .55]], cloud: 0, stars: 1.6, aurora: 0, sun: [-0.7, 0.42, -0.58], key: ['#fff3e0', 4.2], rim: ['#6a9cff', 0.9], hemi: ['#6f7fb8', '#55505c', 0.85], fog: ['#0d0e1a', 60, 260], env: 2.2, fall: [260, '#cfd3e6', 0.12, 0.045] },
  bazaar: { floor: 'sand', sky: [[1, .8, .52], [.42, .62, .82], [.13, .34, .66], [1, .85, .55]], cloud: 0.35, stars: 0, aurora: 0, sun: [0.45, 0.72, 0.52], key: ['#fff0cf', 4.1], rim: ['#ffc98a', 0.8], hemi: ['#bcd8ff', '#b98a58', 1.3], fog: ['#dfb98a', 50, 230], env: 0.6, fall: [240, '#ffe2b0', -0.05, 0.04] },
};
const ENV = {}, CONT = ['#3f7f46', '#8d3b34', '#33628c', '#c07a2a'];

// Box with UVs measured in metres so every surface has the same texel size
function metricBox(s, tile, tint) {
  const w = s.x1 - s.x0, h = s.y1 - s.y0, d = s.z1 - s.z0, g = new T.BoxGeometry(w, h, d);
  g.translate((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.z0 + s.z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, col = new Float32Array(p.count * 3), c = new T.Color(tint || '#ffffff');
  const [ox, oy, oz] = s.mat === 'crate' ? [s.x0, s.y0, s.z0] : s.mat === 'container' ? [s.x0, s.y0, s.z0] : [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) - ox, y = p.getY(i) - oy, z = p.getZ(i) - oz;
    Math.abs(n.getX(i)) > 0.5 ? u.setXY(i, z / tile, y / tile) : Math.abs(n.getY(i)) > 0.5 ? u.setXY(i, x / tile, z / tile) : u.setXY(i, x / tile, y / tile);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); return g;
}

function neon(text, color, w, h, font = 'Impact') {
  const t = canvasTexture(512, Math.round(512 * h / w), (g, W, H) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; let s = H * 0.72; do { g.font = `900 ${s}px ${font},sans-serif`; s -= 4; } while (g.measureText(text).width > W * 0.9);
    g.shadowColor = color; g.shadowBlur = 26; g.strokeStyle = color; g.lineWidth = 7; g.strokeText(text, W / 2, H / 2); g.shadowBlur = 8; g.fillStyle = color; g.fillText(text, W / 2, H / 2); g.fillStyle = '#fff'; g.globalAlpha = 0.45; g.fillText(text, W / 2, H / 2);
  }, false);
  const m = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide }); m.color.setScalar(1.05);
  return new T.Mesh(new T.PlaneGeometry(w, h), m);
}

export function buildWorld(map, stage, renderer) {
  seed = 7; const H = THEME[map.id], scene = new T.Group(); stage.add(scene);
  // ---- sky, also used as the reflection source
  const sun = new T.Vector3(...H.sun).normalize(), col3 = c => ({ value: new T.Vector3(...c) });
  const sky = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { s: { value: sun }, A: col3(H.sky[0]), B: col3(H.sky[1]), D: col3(H.sky[2]), G: col3(H.sky[3]), k: { value: new T.Vector3(H.cloud, H.stars, H.aurora) } },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 s,A,B,D,G,k;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(A,B,smoothstep(0.,.26,y)); c=mix(c,D,smoothstep(.18,.75,y));
        float a=max(dot(v,s),0.); c+=G*(pow(a,6.)*.45+pow(a,90.)*1.2+k.y*4.*step(.9994,a)); vec2 p=v.xz/(y+.12)*1.3; float q=n(p)*.5+n(p*2.1)*.3+n(p*4.3)*.2;
        c=mix(c,mix(vec3(.95,.5,.42),vec3(.3,.2,.4),y*1.6),smoothstep(.48,.8,q)*k.x*smoothstep(.0,.12,y));
        if(k.y>0.){ vec3 g=v*170.; vec3 i=floor(g); float r=h(i.xy+i.z*17.3); c+=k.y*step(.9965,r)*smoothstep(.5,.1,length(fract(g)-.5))*(.5+r)*vec3(.9,.95,1.)*smoothstep(.02,.25,v.y); }
        if(k.z>0.){ vec2 u=v.xz/(y+.25); float w=n(vec2(u.x*1.6+n(u*1.5)*1.4,u.y*.5)); float b=smoothstep(.5,.62,w)*smoothstep(.82,.62,w)*smoothstep(.08,.3,y)*smoothstep(.95,.45,y); c+=k.z*b*mix(vec3(.05,.75,.42),vec3(.45,.15,.7),smoothstep(.3,.7,y))*(.6+.6*n(u*7.)); }
        gl_FragColor=vec4(c,1.); }`,
  }));
  if (!ENV[map.id]) { const env = new T.Scene(); env.add(sky); const pm = new T.PMREMGenerator(renderer); ENV[map.id] = pm.fromScene(env, 0.03).texture; pm.dispose(); } stage.environment = ENV[map.id]; stage.environmentIntensity = H.env;
  scene.add(sky); stage.fog = new T.Fog(...H.fog);

  const key = new T.DirectionalLight(...H.key); key.position.copy(sun).multiplyScalar(80); key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, { left: -48, right: 48, top: 40, bottom: -40, near: 10, far: 170 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04;
  const rim = new T.DirectionalLight(...H.rim); rim.position.set(40, 26, -44); scene.add(key, rim, new T.HemisphereLight(...H.hemi));

  // ---- merged static geometry, one draw call per surface
  const by = {};
  for (const s of map.solids) if (s.mat !== 'hidden') (by[s.mat] ||= []).push(metricBox(s, SURF[s.mat][1], s.mat === 'container' ? CONT[s.col] : s.mat === 'plaster' ? ['#e9c79a', '#d99a78', '#f0e2c8', '#c7a3a0'][s.i ?? 2] : s.mat === 'shop' ? ['#c9b6a4', '#9fb3c4', '#c79a92', '#a6b89b', '#b3a5cc', '#d1b98a'][s.i] : null));
  const { x: X, z: Z } = map.bounds; by[H.floor] = [metricBox({ x0: -X - 1, x1: X + 1, y0: -0.2, y1: 0, z0: -Z - 1, z1: Z + 1, mat: 'floor' }, SURF[H.floor][1])]; const textures = [];
  for (const k in by) {
    const o = { ...SURF[k][2] }, glow = o.glow; delete o.glow; delete o.local;
    const tex = canvasTexture(1024, 1024, (g, w, h) => { g.scale(2, 2); SURF[k][0](g, 512, 512); }); textures.push(tex); const mat = new T.MeshStandardMaterial({ map: tex, bumpMap: k === 'rack' ? null : tex, bumpScale: k === 'container' ? 4 : k === H.floor && k !== 'floor' ? 3 : 1.5, vertexColors: true, ...o });
    if (glow) { mat.emissiveMap = tex; mat.emissive.set('#ffffff'); mat.emissiveIntensity = glow; }
    const mesh = new T.Mesh(mergeGeometries(by[k]), mat); mesh.castShadow = k !== H.floor; mesh.receiveShadow = true; scene.add(mesh);
  }

  // ---- props
  const kit = new Kit(), signs = [];
  const sign = (text, color, w, h, x, y, z, ry = 0) => { const s = neon(text, color, w, h); s.position.set(x, y, z); s.rotation.y = ry; scene.add(s); signs.push(s); };
  const CAR = ['#b8322c', '#d9dbe0', '#2f6db5', '#e0a526'];
  for (const p of map.props) {
    if (DRESS[p.type]) DRESS[p.type](kit, p, sign, scene);
    else if (p.type === 'light') { const l = new T.PointLight(p.c, p.power, p.reach, 1.7); l.position.set(p.x, p.y, p.z); scene.add(l); kit.box(1.6, 0.06, 0.3, p.c, [p.x, p.y + 0.55, p.z], undefined, 'glow'); }
    else if (p.type === 'car') {
      const k = new Kit(), c = CAR[p.col];
      k.box(4.4, 0.5, 1.86, c, [0, 0.58, 0], undefined, 'metal').box(4.2, 0.14, 1.7, '#1b1c22', [0, 0.3, 0]).box(1.1, 0.12, 1.78, c, [1.55, 0.87, 0], [0, 0, -0.06], 'metal').box(0.7, 0.12, 1.78, c, [-1.8, 0.87, 0], undefined, 'metal');
      k.box(2.2, 0.5, 1.58, '#131722', [-0.25, 1.1, 0], undefined, 'metal').box(1.75, 0.09, 1.5, c, [-0.3, 1.39, 0], undefined, 'metal');
      for (const x of [-1.4, 1.4]) for (const z of [-0.84, 0.84]) k.cyl(0.36, 0.36, 0.24, '#141418', [x, 0.36, z], [Math.PI / 2, 0, 0], 'matte', 20).cyl(0.2, 0.2, 0.26, '#8b8f99', [x, 0.36, z], [Math.PI / 2, 0, 0], 'metal', 10);
      for (const z of [-0.65, 0.65]) k.box(0.05, 0.14, 0.36, '#fff0c4', [2.2, 0.66, z], undefined, 'glow').box(0.05, 0.12, 0.36, '#ff2a2a', [-2.2, 0.68, z], undefined, 'glow');
      const g = k.build(); g.position.set(p.x, 0, p.z); if (p.rot) g.rotation.y = -Math.PI / 2; scene.add(g);
    } else if (p.type === 'truck') {
      kit.box(4.5, 2.4, 2.4, '#e9e4d8', [p.x - 0.95, 1.8, p.z]).box(1.8, 1.9, 2.3, '#7a35b8', [p.x + 2.25, 1.35, p.z], undefined, 'metal').box(0.1, 0.8, 2.0, '#10131c', [p.x + 3.17, 1.8, p.z], undefined, 'metal').box(6.2, 0.3, 2, '#17181d', [p.x, 0.5, p.z]);
      for (const x of [-2.4, -1.3, 2.2]) for (const z of [-1.08, 1.08]) kit.cyl(0.46, 0.46, 0.26, '#141418', [p.x + x, 0.46, p.z + z], [Math.PI / 2, 0, 0], 'matte', 20);
      sign('RUG EXPRESS', '#c04dff', 4, 1.3, p.x - 0.95, 1.9, p.z - 1.22, Math.PI); sign('RUG EXPRESS', '#c04dff', 4, 1.3, p.x - 0.95, 1.9, p.z + 1.22);
    } else if (p.type === 'barrel') {
      const c = rnd() < 0.5 ? '#4f8f2b' : '#a8562a';
      kit.cyl(0.3, 0.3, 0.92, c, [p.x, 0.46, p.z], undefined, 'metal', 18); for (const y of [0.04, 0.32, 0.62, 0.92]) kit.cyl(0.32, 0.32, 0.05, '#2b2d33', [p.x, y, p.z], undefined, 'metal', 18);
    } else if (p.type === 'lamp') {
      const dx = p.x > 0 ? -1 : 1; kit.box(1.5, 0.1, 0.16, '#2a2c34', [p.x + dx * 0.6, 5.15, p.z], undefined, 'metal').box(0.8, 0.08, 0.3, p.c, [p.x + dx * 1, 5.07, p.z], undefined, 'glow').cyl(0.22, 0.28, 0.5, '#2a2c34', [p.x, 0.25, p.z], undefined, 'metal');
      const l = new T.PointLight(p.c, 38, 15, 1.8); l.position.set(p.x + dx, 4.8, p.z); scene.add(l);
    } else if (p.type === 'press') {
      kit.cyl(0.9, 0.9, 0.5, '#c9a227', [p.x, 2.45, p.z], undefined, 'metal', 28).cyl(0.7, 0.7, 0.54, '#7dff2a', [p.x, 2.45, p.z], undefined, 'glow', 28).cyl(0.62, 0.62, 0.6, '#1b1d26', [p.x, 2.45, p.z], undefined, 'metal', 28);
      for (const x of [-1.3, 1.3]) kit.cyl(0.12, 0.12, 4.4, '#4b5160', [p.x + x, 4.4, p.z], undefined, 'metal');
      const l = new T.PointLight('#8dff4a', 40, 13, 1.7); l.position.set(p.x, 4, p.z); scene.add(l);
    } else if (p.type === 'kiosk') {
      kit.box(5.6, 0.16, 4, '#2b1d3a', [p.x, 3.05, p.z]).box(3.4, 1.1, 0.06, '#ffcf87', [p.x, 1.7, p.z - 1.62], undefined, 'glow').box(3.8, 0.1, 0.5, '#d8d2e6', [p.x, 1.1, p.z - 1.75]);
      sign('FREE COINS*', '#ff4d6d', 4.2, 0.9, p.x, 2.65, p.z - 1.68, Math.PI); sign('*NOT REALLY', '#ffb347', 3, 0.6, p.x, 2.3, p.z + 1.66);
    } else if (p.type === 'shop') {
      const [t, c] = [['HODL HOTEL', '#33e0ff'], ['MOON PAWN', '#ffb347'], ['XZILLA', '#8dff2a'], ['RAMEN 404', '#ff4d6d'], ['BAG REPAIR', '#c04dff'], ['LAST EXIT', '#7dff2a']][p.i];
      kit.box(p.w - 0.4, 0.14, 1.1, ['#7a2d3a', '#2d5a7a', '#2f5a2a', '#7a5a2d', '#4c2d7a', '#3a3f4c'][p.i], [p.x, 2.95, 24.4], [-0.18, 0, 0]).box(p.w - 0.1, 0.25, 0.3, '#2b2933', [p.x, p.h, 24.8]);
      sign(t, c, Math.min(p.w - 1.2, 7), 1.5, p.x, Math.min(p.h - 1.1, 4.4), 24.72, Math.PI);
    }
  }
  if (map.id === 'harbor') {
  sign('THE VAULT', '#8dff2a', 5, 1.2, -11.26, 3.95, 0, -Math.PI / 2); sign('THE VAULT', '#ff4dd2', 5, 1.2, 11.26, 3.95, 0, Math.PI / 2);
  sign('X X X', '#8dff2a', 2.6, 0.9, -22, 2, -11.72); sign('NO RUGS', '#ff4d6d', 3.4, 1, 9, 3.6, -15.72);
  // paint on the ground
  for (let x = -34; x < 36; x += 5) kit.box(2.4, 0.012, 0.16, '#d8d2b8', [x, 0.007, 16]);
  for (const s of [-1, 1]) kit.box(0.14, 0.012, 14, s < 0 ? '#8dff2a' : '#ff4dd2', [26 * s, 0.007, 0]);
  // skyline, harbour cranes: never reachable, only for depth
  const win = canvasTexture(128, 256, (g, w, h) => { g.fillStyle = '#241c34'; g.fillRect(0, 0, w, h); for (let y = 0; y < 32; y++) for (let x = 0; x < 12; x++) if (rnd() < 0.3) { g.fillStyle = ['#ffca7a', '#ff9ad5', '#8fe8ff', '#b9ff7a'][Math.floor(rnd() * 4)]; g.globalAlpha = 0.4 + rnd() * 0.6; g.fillRect(x * w / 12 + 2, y * 8 + 2, 6, 4); g.globalAlpha = 1; } });
  const city = [];
  for (let i = 0; i < 70; i++) { const a = i / 70 * Math.PI * 2, r = 85 + rnd() * 70, w = 9 + rnd() * 13, h = 16 + rnd() * rnd() * 90, x = Math.cos(a) * r * 1.15, z = Math.sin(a) * r; city.push(metricBox({ x0: x - w / 2, x1: x + w / 2, y0: -1, y1: h, z0: z - w / 2, z1: z + w / 2 }, 22)); }
  scene.add(new T.Mesh(mergeGeometries(city), new T.MeshBasicMaterial({ map: win, vertexColors: true })));
  for (const [x, z] of [[-30, -48], [6, -52], [40, -46]]) kit.box(1.2, 30, 1.2, '#b0442c', [x - 5, 15, z]).box(1.2, 30, 1.2, '#b0442c', [x + 5, 15, z]).box(1.4, 1.6, 46, '#b0442c', [x, 30, z + 8]).box(12, 1.2, 1.2, '#b0442c', [x, 20, z]).box(3, 2.4, 3, '#e5e0d2', [x, 28, z + 4]).box(0.5, 0.5, 0.5, '#ff3030', [x, 31.4, z + 30], undefined, 'glow');
  // crystal spikes growing through the harbour wall: XZILLA was here
  for (let i = 0; i < 26; i++) { const n = i % 2 ? 1 : -1, x = -34 + i * 2.7, h = 1 + rnd() * 2.2; kit.cone(0.25 + rnd() * 0.3, h, rnd() < 0.5 ? '#4fae1d' : '#8dff2a', [x, 6 + h / 2 - 0.1, n * 28.5], [rnd() * 0.5 - 0.25, rnd(), rnd() * 0.5 - 0.25], rnd() < 0.3 ? 'glow' : 'metal'); }
  const inside = new T.PointLight('#c98bff', 26, 14, 1.7); inside.position.set(-7, 2.6, 2); scene.add(inside);
  } else SCENERY[map.id](kit, sign, scene, map.bounds);
  scene.add(kit.build());
  // snow, dust
  let fall = null; if (H.fall) { const [n, c, v, size] = H.fall, p = new Float32Array(n * 3), g = new T.BufferGeometry(), inside = (x, z) => (map.roofed || []).some(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]); for (let i = 0; i < n; i++) { let x, z; do { x = (rnd() * 2 - 1) * X; z = (rnd() * 2 - 1) * Z; } while (inside(x, z)); p.set([x, rnd() * 13, z], i * 3); } g.setAttribute('position', new T.BufferAttribute(p, 3)); fall = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new T.Color(c) }, v: { value: v }, s: { value: size } }, vertexShader: 'uniform float t,v,s; varying float a; void main(){ vec3 p=position; p.y=mod(p.y-t*v*(.7+fract(p.x*7.3)*.6),13.); p.x+=sin(t*.6+p.z*3.)*.25; p.z+=cos(t*.5+p.x*3.)*.25; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(26.,s*900./max(.4,-m.z)); a=smoothstep(.3,1.6,-m.z)*smoothstep(48.,22.,-m.z)*min(1.,(13.-p.y)); }', fragmentShader: 'uniform vec3 c; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c,a*.85*smoothstep(1.,.2,d)); }' })); fall.frustumCulled = false; scene.add(fall); }

  let t = 0;
  const dispose = () => { stage.remove(scene); scene.traverse(o => { o.geometry?.dispose(); if (o.material && !Object.values(MAT).includes(o.material)) { o.material.map?.dispose(); o.material.dispose(); } if (o.isLight) o.dispose?.(); }); textures.forEach(t => t.dispose()); };
  return { sun: key, dispose, update(dt) { t += dt; if (fall) fall.material.uniforms.t.value = t; if (signs.length) signs[4 % signs.length].material.opacity = Math.sin(t * 31) > -0.9 || Math.sin(t * 1.7) > 0 ? 1 : 0.25; } };
}
