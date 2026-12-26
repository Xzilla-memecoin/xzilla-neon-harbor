// node tools/test-map.mjs : checks that nobody can spawn inside a wall and that every place can be reached on foot
import { buildMap, MAPS } from '../src/map.js'; import { Physics } from '../src/physics.js';
let bad = 0; for (const id in MAPS) { const map = buildMap(id), ph = new Physics(map), was = bad;
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + id + ': ' + m); } };
for (const s of map.spawns) ok(!ph.hit(s.x, 0.02, s.z, 0.4, 1.8), `spawn ${s.x},${s.z} is inside something`);
for (const h of map.hot) ok(!ph.hit(h.x, 0.02, h.z, 0.4, 1.8), `hot spot ${h.x},${h.z} is inside something`);
const all = [...map.spawns, ...map.hot];
for (const a of all) ok(ph.nav.path(map.spawns[0], a), `no path to ${a.x},${a.z}`);
for (const a of map.spawns) ok(ph.navBig.path(map.spawns[1], a), `no boss path to ${a.x},${a.z}`);
for (const a of map.hot) ok(ph.navBig.path(map.spawns[9], a), `a boss has no path towards ${a.x},${a.z}`);
// walk up the stairs to the gallery and up a deck
const walk = (x, z, vx, vz, t) => { const b = { p: { x, y: 0, z }, v: { x: vx, y: 0, z: vz }, r: 0.35, h: 1.8, grounded: true }; for (let i = 0; i < t * 60; i++) { b.v.x = vx; b.v.z = vz; b.v.y -= 14 / 60; ph.move(b, 1 / 60); } return b.p; };
if (id === 'harbor') { const g = walk(0.4, -3.9, 4, 0, 2); ok(Math.abs(g.y - 3.4) < 0.01, `gallery stairs end at y=${g.y}`);
const d = walk(-26.4, 19.8, -4, 0, 1.6); ok(Math.abs(d.y - 2.1) < 0.01, `deck stairs end at y=${d.y}`); }
if (id === 'cold') { const g = walk(-22, -17.6, 4, 0, 3); ok(Math.abs(g.y - 4.7) < 0.02, `roof stairs end at y=${g.y}`); }
const f = walk(-20, 0, 30, 3, 3); ok(Math.abs(f.x) < map.bounds.x && f.y >= 0, 'player left the map');
// open spawn sight lines: the two home spawns must not see each other
for (const a of map.spawns.filter(s => s.team === 0)) for (const b of map.spawns.filter(s => s.team === 1)) ok(!ph.sees({ x: a.x, y: 1.6, z: a.z }, { x: b.x, y: 1.6, z: b.z }), `spawns see each other ${a.x},${a.z} -> ${b.x},${b.z}`);
const t0 = performance.now(); for (let i = 0; i < 200; i++) ph.nav.path(all[i % all.length], all[(i * 7 + 3) % all.length]); const ms = ((performance.now() - t0) / 200).toFixed(2); if (ms > 3) console.log(id, 'path avg ms', ms);
console.log(id, `${map.solids.length} solids`, bad > was ? bad - was + ' problems' : 'all good'); }
process.exit(bad ? 1 : 0);
