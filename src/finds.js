// Hidden weapons: where they can hide, and how they look lying around.
import * as T from 'three';
import { GUNS, gunModel } from './weapons.js';
import { Kit } from './kit.js';

export const SECRETS = Object.keys(GUNS).filter(id => GUNS[id].secret);
// Places at a wall that few busy spots can see. Everything here can be reached on foot; map.high adds places that need a climb.
export function hideouts(map, phys) {
  const N = phys.nav, eyes = map.hot.map(h => ({ x: h.x, y: 1.6, z: h.z })), all = [];
  for (let i = 0; i < N.open.length; i += 1 + Math.floor(Math.random() * 3)) {
    if (!N.open[i] || (N.open[i - 1] && N.open[i + 1] && N.open[i - N.w] && N.open[i + N.w])) continue;
    const p = N.pos(i); if (map.spawns.some(s => s.team >= 0 && Math.hypot(s.x - p.x, s.z - p.z) < 5)) continue;
    all.push({ x: p.x, y: 0, z: p.z, v: eyes.filter(e => phys.sees(e, { x: p.x, y: 0.6, z: p.z })).length + Math.random() * 3 });
  }
  all.sort((a, b) => a.v - b.v); const out = (map.high || []).map(([x, y, z]) => ({ x, y, z }));
  for (const p of all) { if (out.length >= 22) break; if (out.every(o => Math.hypot(o.x - p.x, o.z - p.z) > 6)) out.push(p); }
  return out;
}

const beam = new T.CylinderGeometry(0.34, 0.5, 1, 20, 1, true), disc = new T.RingGeometry(0.42, 0.52, 32), mats = {};
let box;
function ammoModel() {
  box ||= (() => { const k = new Kit(); k.box(0.62, 0.34, 0.4, '#4b5a3c', [0, 0.17, 0]).box(0.66, 0.06, 0.44, '#2c3524', [0, 0.36, 0]).box(0.1, 0.36, 0.42, '#2c3524', [0, 0.18, 0]).box(0.64, 0.05, 0.42, '#8dff2a', [0, 0.27, 0], undefined, 'glow'); for (let i = 0; i < 5; i++) k.cyl(0.024, 0.024, 0.16, '#d8a03a', [-0.24 + i * 0.07, 0.46, 0.06], undefined, 'metal', 10).cone(0.024, 0.06, '#b8752c', [-0.24 + i * 0.07, 0.57, 0.06], undefined, 'metal', 10); return k.build(); })();
  return box.clone();
}
export function findModel(id) {
  if (id === 'ammo') { const g = new T.Group(); g.add(ammoModel()); return g; }
  const hex = GUNS[id].hex, g = new T.Group(), gun = gunModel(id), m = mats[id] ||= new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.13, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false });
  gun.scale.setScalar(1.25); gun.position.y = 0.75; gun.rotation.x = 0.25; const b = new T.Mesh(beam, m), r = new T.Mesh(disc, m); b.position.y = 0.5; r.rotation.x = -Math.PI / 2; r.position.y = 0.03; g.add(gun, b, r); g.gun = gun; return g;
}
