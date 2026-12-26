// The menu stage. Everyone here is the very model that walks around in the match, at the same size.
import * as T from 'three';
import { canvasTexture } from './kit.js';
import { Character } from './characters.js';

// at: x, z. turn: rotation. gun: what they carry in a match. boss: size in a match
const CAST = {
  xrider: { at: [-0.42, 3.5], turn: 0.32, gun: 'ar' }, hodler: { at: [0.72, 3.0], turn: -0.3, gun: 'ar' },
  rugger: { at: [-2.8, 1.5], turn: 0.42, gun: 'smg' }, fudster: { at: [-1.42, 1.0], turn: 0.25, gun: 'ar' }, kol: { at: [1.55, 1.15], turn: -0.2, gun: 'shotgun' }, snake: { at: [2.45, 1.5], turn: -0.42, gun: 'sniper' },
  rugboss: { at: [-2.6, -1.7], turn: 0.3, boss: 2.1, smoke: '#d63cff' }, neon: { at: [-1.0, -2.3], turn: 0.1, boss: 1.8, smoke: '#35c8ff' }, titan: { at: [0.95, -2.2], turn: -0.08, boss: 2.2, smoke: '#8dff2a' }, drill: { at: [2.85, -1.7], turn: -0.28, boss: 2.4, smoke: '#ff8a1a' },
};
const R = Math.random, spot = (g, x, y, r, c0, c1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };

export class Showcase {
  constructor(environment, gun) {
    const s = this.scene = new T.Scene(); s.background = new T.Color('#07070d'); s.environment = environment; s.environmentIntensity = 0.35; s.fog = new T.Fog('#0b0a16', 14, 44);
    this.camera = new T.PerspectiveCamera(30, 1, 0.1, 120); this.t = 0; this.mx = this.my = this.tx = this.ty = 0;
    addEventListener('mousemove', e => { this.tx = e.clientX / innerWidth - 0.5; this.ty = e.clientY / innerHeight - 0.5; });
    this.floor(s); this.city(s); this.lights(s); this.haze(s);
    this.cast = {}; for (const k in CAST) { const c = CAST[k], m = this.cast[k] = new Character(k, { gun: c.boss ? null : k === 'xrider' ? gun : c.gun, scale: c.boss || 1 }); m.root.position.set(c.at[0], 0, c.at[1]); m.root.rotation.y = Math.PI + c.turn; s.add(m.root); }
  }
  floor(s) {                                                       // wet asphalt that catches the coloured lights
    const tex = canvasTexture(1024, 1024, (g, w, h) => { g.fillStyle = '#23242b'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '190,195,215'},${R() * 0.2})`; g.fillRect(R() * w, R() * h, 2, 2); } for (let i = 0; i < 26; i++) spot(g, R() * w, R() * h, 40 + R() * 130, 'rgba(0,0,0,.6)', 'rgba(0,0,0,0)'); }); tex.repeat.set(9, 9);
    const f = new T.Mesh(new T.PlaneGeometry(90, 90), new T.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 2, roughness: 1, metalness: 0.1 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; s.add(f);
  }
  city(s) {                                                        // night skyline far behind
    const tex = canvasTexture(2048, 512, (g, w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#07070d'); q.addColorStop(0.55, '#171029'); q.addColorStop(1, '#4a1f52'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      for (let l = 0; l < 2; l++) for (let x = 0; x < w;) { const b = 46 + R() * 90, t = (l ? 120 : 210) + R() * 190; g.fillStyle = l ? '#090812' : '#150f24'; g.fillRect(x, h - t, b, t); for (let i = 1; i < t / 13; i++) for (let j = 0; j < b / 11 - 1; j++) if (R() < 0.13) { g.fillStyle = ['#ffb46a', '#c04dff', '#35c8ff', '#8dff2a'][Math.floor(R() * 4)]; g.globalAlpha = l ? 0.55 : 0.3; g.fillRect(x + 5 + j * 11, h - t + i * 13, 4, 5); g.globalAlpha = 1; } x += b + R() * 12; }
    }, false);
    const m = new T.Mesh(new T.PlaneGeometry(96, 24), new T.MeshBasicMaterial({ map: tex, fog: false })); m.position.set(0, 11.6, -30); s.add(m);
  }
  lights(s) {                                                      // key from the front, two hard rims from behind so black figures stand out
    const key = new T.SpotLight('#ffe9d2', 560, 40, 0.55, 0.7, 1.7); key.position.set(-6, 10, 13); key.target.position.set(0, 1.5, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03;
    const l = new T.DirectionalLight('#b78bff', 3.2), r = new T.DirectionalLight('#a9d8ff', 2.4); l.position.set(-9, 7, -9); r.position.set(9, 6, -8); s.add(key, key.target, l, r, new T.HemisphereLight('#8f9cff', '#2a1838', 1.5));
    for (const k in CAST) if (CAST[k].boss) { const c = CAST[k], p = new T.PointLight(c.smoke, c.boss ? 14 : 0, 8, 1.8); p.position.set(c.at[0] * 1.1, 2.4, c.at[1] - 1.4); s.add(p); }
  }
  haze(s) {
    const puff = canvasTexture(256, 256, g => { for (let i = 0; i < 34; i++) { const a = R() * 6.28, d = R() * 52; spot(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 26 + R() * 46, 'rgba(255,255,255,.13)', 'rgba(255,255,255,0)'); } }, false);
    this.smoke = []; for (const k in CAST) for (let i = 0; i < (CAST[k].boss ? 6 : 0); i++) { const c = CAST[k], m = new T.Sprite(new T.SpriteMaterial({ map: puff, color: c.smoke, transparent: true, depthWrite: false, opacity: 0.3, blending: T.AdditiveBlending, rotation: R() * 6 })); m.scale.setScalar(2.4 + R() * 2.6); this.smoke.push({ m, x: c.at[0] + (R() - 0.5) * 3.6, y: (k === 'neon' ? 1.6 : 0) + 0.3 + R() * 1.5, z: c.at[1] - 1.2 - R(), o: R() * 9, v: 0.1 + R() * 0.15 }); s.add(m); }
    const n = 90, g = new T.BufferGeometry(); this.em = new Float32Array(n * 3); for (let i = 0; i < n; i++) this.em.set([(R() - 0.5) * 13, R() * 7, (R() - 0.5) * 9], i * 3); g.setAttribute('position', new T.BufferAttribute(this.em, 3)); this.embers = new T.Points(g, new T.PointsMaterial({ color: '#b8ff5a', size: 0.035, transparent: true, opacity: 0.8, depthWrite: false })); this.embers.frustumCulled = false; s.add(this.embers);
  }
  arm(gun) { this.cast.xrider.hold(gun); }                         // XRIDER shows the weapon picked in the menu
  // keep the group inside the gap between the two menu panels, whatever the window size
  fit(w, h) { const C = this.camera; C.aspect = w / h; const gap = w > 900 ? Math.max(0.34, (w - 900) / w) : 0.9, half = Math.tan(C.fov * Math.PI / 360); this.dist = Math.max(8.3 / gap / (2 * half * C.aspect), 6.2 / (2 * half)); C.updateProjectionMatrix(); }
  update(dt) {
    const t = this.t += dt, C = this.camera, e = Math.min(1, dt * 3), d = this.dist; this.mx += (this.tx - this.mx) * e; this.my += (this.ty - this.my) * e; const a = this.mx * 0.22 + Math.sin(t * 0.13) * 0.05;
    C.position.set(Math.sin(a) * d + 0.05, 1.7 - this.my * 0.8, Math.cos(a) * d + 1); C.lookAt(0.05, 1.95, 0);
    for (const k in this.cast) { const m = this.cast[k], c = CAST[k]; m.update(dt * 0.8, { speed: 0, pitch: 0 }); if (m.torso) { m.torso.rotation.y += Math.sin(t * 0.5 + c.at[0]) * 0.05; m.head.rotation.y = Math.sin(t * 0.37 + c.at[0] * 2) * 0.16 - c.turn * 0.5; } }
    for (const p of this.smoke) { const q = t * p.v + p.o; p.m.position.set(p.x + Math.sin(q) * 0.7, p.y + Math.sin(q * 0.7) * 0.35, p.z); p.m.material.rotation += dt * 0.05; p.m.material.opacity = 0.15 + Math.sin(q * 1.3) * 0.07; }
    for (let i = 0; i < this.em.length; i += 3) { this.em[i + 1] += dt * (0.18 + (i % 7) * 0.05); this.em[i] += Math.sin(t + i) * dt * 0.1; if (this.em[i + 1] > 7) this.em[i + 1] = 0; } this.embers.geometry.attributes.position.needsUpdate = true;
  }
}
