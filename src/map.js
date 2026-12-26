// The maps: pure layout data, no rendering. Units are metres, x = east, z = south, y = up.
// solids: axis-aligned boxes that block movement and bullets. props: things world.js dresses up. high: hiding places that need a climb.
export const MAPS = { harbor: { name: 'NEON HARBOR', call: 'TAKE THE HARBOR', make: harbor }, cold: { name: 'COLD STORAGE', call: 'BREAK THE ICE', make: cold }, moon: { name: 'MOON MINE', call: 'CLAIM THE MOON', make: moon }, bazaar: { name: 'RUG BAZAAR', call: 'CLEAR THE BAZAAR', make: bazaar } };
export function buildMap(id = 'harbor') { return { id, name: MAPS[id].name, call: MAPS[id].call, ...MAPS[id].make() }; }

function tools(X, Z, fence) {
  const solids = [], props = [];
  const box = (cx, y, cz, w, h, d, mat, extra) => {
    const s = { x0: cx - w / 2, x1: cx + w / 2, y0: y, y1: y + h, z0: cz - d / 2, z1: cz + d / 2, mat, ...extra };
    solids.push(s); return s;
  };
  // Wall along an axis with rectangular openings {a,b,y0,y1}
  const wall = (axis, at, from, to, h, th, mat, holes = []) => {
    const cuts = [...new Set([from, to, ...holes.flatMap(o => [o.a, o.b])])].sort((p, q) => p - q);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], mid = (a + b) / 2;
      const open = holes.filter(o => mid > o.a && mid < o.b).sort((p, q) => p.y0 - q.y0);
      let y = 0;
      for (const o of [...open, { y0: h, y1: h }]) {
        if (o.y0 > y + 0.01) axis === 'x' ? box(mid, y, at, b - a, o.y0 - y, th, mat) : box(at, y, mid, th, o.y0 - y, b - a, mat);
        y = o.y1;
      }
    }
  };
  // Everything passed through both() exists twice, rotated half a turn, so neither team has a better side
  const both = f => { f(1); f(-1); };
  // the same wall for side s = 1 or its rotated twin for s = -1
  const twin = (s, axis, at, from, to, h, th, mat, holes = []) => s > 0 ? wall(axis, at, from, to, h, th, mat, holes) : wall(axis, -at, -to, -from, h, th, mat, holes.map(o => ({ ...o, a: -o.b, b: -o.a })));
  box(0, 0, -Z - 0.5, X * 2 + 2, 6, 1, fence); box(0, 0, Z + 0.5, X * 2 + 2, 6, 1, fence);
  box(-X - 0.5, 0, 0, 1, 6, Z * 2, fence); box(X + 0.5, 0, 0, 1, 6, Z * 2, fence);
  const thing = (type, x, z, w, h, d, more = {}) => { box(x, more.y || 0, z, w, h, d, 'hidden'); props.push({ type, x, z, w, h, d, ...more }); };   // a solid box that world.js replaces with a model
  const lamp = (x, z, c) => { box(x, 0, z, 0.2, 5.2, 0.2, 'metal'); props.push({ type: 'lamp', x, z, c }); };
  const glow = (x, y, z, c, power = 26, reach = 13) => props.push({ type: 'light', x, y, z, c, power, reach });
  const xz = list => list.map(([x, z]) => ({ x, z }));
  // first 8 = west team, next 8 = the same places rotated for the east team, the rest belong to nobody
  const spawns = (west, open) => [...west.map(([x, z]) => ({ x, z, team: 0 })), ...west.map(([x, z]) => ({ x: -x, z: -z, team: 1 })), ...open.flatMap(([x, z]) => [{ x, z, team: -1 }, { x: -x, z: -z, team: -1 }])];
  return { solids, props, box, wall, both, twin, thing, lamp, glow, xz, spawns, bounds: { x: X, z: Z } };
}

// ================================================================ NEON HARBOR
function harbor() {
  const { solids, props, box, wall, both, bounds } = tools(38, 28, 'concrete');

  // ---- the Vault: hollow building in the middle
  const H = 6.6;
  for (const x of [-11, 11]) wall('z', x, -8, 8, H, 0.4, 'brick', [
    { a: -1.7, b: 1.7, y0: 0, y1: 3.1 }, { a: 4, b: 6.4, y0: 1.1, y1: 2.6 }, { a: -6.6, b: -4.8, y0: 4.3, y1: 5.6 }]);
  wall('x', -8, -11.2, 11.2, H, 0.4, 'brick', [
    { a: -6.2, b: -3, y0: 0, y1: 3.1 }, { a: 2, b: 5, y0: 1.1, y1: 2.6 }, { a: -8.6, b: -6.4, y0: 4.3, y1: 5.6 }, { a: 6, b: 9, y0: 4.3, y1: 5.6 }]);
  wall('x', 8, -11.2, 11.2, H, 0.4, 'brick', [
    { a: 3, b: 6.2, y0: 0, y1: 3.1 }, { a: -5.4, b: -2.4, y0: 1.1, y1: 2.6 }]);
  // roof with a skylight
  box(0, H, -5.7, 22.8, 0.3, 5, 'roof'); box(0, H, 5.7, 22.8, 0.3, 5, 'roof');
  box(-7.7, H, 0, 7.4, 0.3, 6.4, 'roof'); box(7.7, H, 0, 7.4, 0.3, 6.4, 'roof');
  // gallery on the north side + stairs
  box(0, 3.2, -6.2, 21.6, 0.2, 3.2, 'grate'); box(8.4, 3.2, -3.9, 2.8, 0.2, 1.4, 'grate');
  for (let i = 0; i < 10; i++) box(1.35 + i * 0.6, 0, -3.9, 0.6, 0.34 * (i + 1), 1.4, 'grate');
  box(-4.95, 3.4, -4.62, 11.7, 0.9, 0.08, 'rail'); box(9.8, 3.4, -3.9, 0.08, 0.9, 1.4, 'rail'); box(8.4, 3.4, -3.2, 2.8, 0.9, 0.08, 'rail');
  // inside: server racks, crates, the coin press
  box(0, 0, 1.6, 3.4, 2.2, 2.6, 'machine'); props.push({ type: 'press', x: 0, z: 1.6 });
  box(-7.4, 0, 4.6, 1, 2.3, 3.4, 'rack'); box(7.6, 0, 4.4, 1, 2.3, 2.6, 'rack'); box(-8.2, 0, -5.6, 2.6, 2.3, 1, 'rack');
  box(-6.2, 0, -1.2, 1.2, 1.2, 1.2, 'crate'); box(5.2, 0, -0.6, 1.2, 1.2, 1.2, 'crate'); box(5.9, 0, 0.7, 1.2, 1.2, 1.2, 'crate');
  box(-3.2, 0, 5.8, 2.2, 1.0, 1, 'crate');

  // ---- north lane: container yard
  const cont = (x, z, rot, lvl, col) => box(x, lvl * 2.6, z, rot ? 2.44 : 6.1, 2.6, rot ? 6.1 : 2.44, 'container', { col, rot, detail: true });
  [[-25, -13, 0, 0, 0], [-25, -13, 0, 1, 2], [-19, -22, 1, 0, 1], [-14.5, -14.5, 0, 0, 3], [-10, -23.5, 0, 0, 2], [-10, -23.5, 0, 1, 0],
   [-0.5, -14.6, 0, 0, 1], [1.5, -22, 1, 0, 3], [9, -17, 0, 0, 0], [9, -17, 0, 1, 1], [14, -24.2, 0, 0, 2], [18.5, -13.6, 1, 0, 3], [24.5, -13.2, 0, 0, 1]
  ].forEach(c => cont(...c));
  [[-6, -18.4], [-4.7, -18.4], [5, -20], [13.6, -12.2], [-20.6, -17.4], [22.6, -18]].forEach(([x, z]) => box(x, 0, z, 1.2, 1.2, 1.2, 'crate'));
  box(-6, 1.2, -18.4, 1.0, 1.0, 1.0, 'crate');

  // ---- south lane: Scam Street
  const car = (x, z, rot, col) => {
    const w = rot ? 1.9 : 4.4, d = rot ? 4.4 : 1.9;
    box(x, 0, z, w, 0.95, d, 'hidden'); box(x - (rot ? 0 : 0.2), 0.95, z - (rot ? 0.2 : 0), rot ? 1.6 : 2.3, 0.55, rot ? 2.3 : 1.6, 'hidden');
    props.push({ type: 'car', x, z, rot, col });
  };
  car(-21, 14.2, 0, 0); car(-9.5, 19.6, 0, 1); car(14, 20.4, 0, 3); car(23.5, 14.6, 1, 1);
  box(5.5, 0, 13.3, 6.4, 3, 2.4, 'hidden'); props.push({ type: 'truck', x: 5.5, z: 13.3 });   // blocks the end-to-end sight line
  box(-1.5, 0, 17.4, 5, 3, 3.2, 'kiosk'); props.push({ type: 'kiosk', x: -1.5, z: 17.4 });
  const barrier = (x, z, rot) => box(x, 0, z, rot ? 0.6 : 2.6, 1.05, rot ? 2.6 : 0.6, 'barrier');
  [[-15, 16.6, 1], [-14.6, 11.6, 0], [-5.4, 13.2, 0], [9.6, 16.6, 1], [18.4, 17, 1], [18.8, 11.4, 0], [-25, 16.2, 1], [27.6, 18.6, 1]].forEach(b => barrier(...b));
  // shop fronts close off the south side
  [[-29.5, 9, 7], [-18.5, 11, 5.4], [-7, 10, 8.4], [4, 10, 6.2], [15, 10, 9], [25.5, 9, 5.6]].forEach(([x, w, h], i) => {
    box(x, 0, 26.4, w, h, 3.2, 'shop', { i }); props.push({ type: 'shop', x, w, h, i });
  });
  [[-23.6, 23.4], [-12.6, 23.6], [9.6, 23.8]].forEach(([x, z]) => box(x, 0, z, 1.2, 1.2, 1.2, 'crate'));

  // ---- both ends: spawn cover and raised decks
  both(s => {
    box(-28 * s, 0, 0, 0.6, 3, 9, 'concrete'); box(-22 * s, 0, -6.4 * s, 0.6, 1.1, 3.4, 'barrier'); box(-19.6 * s, 0, 4 * s, 3.4, 1.1, 0.6, 'barrier');
    box(-16.2 * s, 0, -2.6 * s, 1.2, 1.2, 1.2, 'crate'); box(-16.2 * s, 0, -1.3 * s, 1.2, 1.2, 1.2, 'crate'); box(-15.4 * s, 0, 5.8 * s, 1.2, 1.2, 1.2, 'crate');
    box(-34 * s, 0, 19.8 * s, 6, 2.1, 5, 'deck');
    for (let i = 0; i < 6; i++) box((-30.7 + i * 0.6) * s, 0, 19.8 * s, 0.6, 0.35 * (6 - i), 2.2, 'deck');
    box(-31.04 * s, 2.1, 21.6 * s, 0.08, 0.9, 1.4, 'rail'); box(-31.04 * s, 2.1, 18 * s, 0.08, 0.9, 1.4, 'rail'); box(-34 * s, 2.1, 17.34 * s, 6, 0.9, 0.08, 'rail');
    [[-33, 9.6], [-32.2, 9.9], [-32.8, -10.4], [-24.4, 7.6]].forEach(([x, z]) => { box(x * s, 0, z * s, 0.62, 0.95, 0.62, 'hidden'); props.push({ type: 'barrel', x: x * s, z: z * s }); });
  });
  // lamp posts: thin, but solid
  const lamps = [[-17.4, 9.6, '#7dff2a'], [16.6, 9.6, '#ffb347'], [-17, -9.6, '#33e0ff'], [17.2, -9.6, '#c04dff'], [-30, -20, '#ffb347'], [30, 12, '#7dff2a']];
  lamps.forEach(([x, z, c]) => { box(x, 0, z, 0.2, 5.2, 0.2, 'metal'); props.push({ type: 'lamp', x, z, c }); });

  const spawns = [
    [-34, -4], [-34, 0], [-34, 4], [-31, -5.5], [-31, 5.5], [-31.5, 1.5], [-34, 13], [-33, -14],
    [34, -4], [34, 0], [34, 4], [31, -5.5], [31, 5.5], [31.5, 1.5], [34, -13], [33, 14],
    [-22, -25.5], [22, -25.5], [-4, -26], [-14, 21.8], [20.5, 22.4], [2.5, 22], [-24, 10.4], [24, -9.4]
  ].map(([x, z], i) => ({ x, z, team: i < 8 ? 0 : i < 16 ? 1 : -1 }));
  // places worth walking to
  const hot = [[0, -1.5], [-9, 0], [9, 1.5], [-4.6, -10.6], [4.6, 10.4], [-5, -20.6], [6, -13], [15, -19], [-16, -18], [23, -17],
    [-12, 14], [-5, 15.5], [8, 18.5], [15, 14], [-19, 18], [-20, 0], [20, 0], [-24, -9.5], [25, 10]].map(([x, z]) => ({ x, z }));
  return { solids, props, spawns, hot, bounds, high: [[-7, 3.4, -6.4], [9, 3.4, -6.6], [-35.5, 2.1, 21], [35.5, 2.1, -21], [-0.5, 2.6, -14.6], [-14.5, 2.6, -14.5], [24.5, 2.6, -13.2]] };
}

// ================================================================ COLD STORAGE: two server halls in the snow, a frozen core between them
function cold() {
  const { solids, props, box, both, twin, thing, lamp, glow, xz, spawns, bounds } = tools(38, 28, 'snowwall');
  thing('core', 0, 0, 4.4, 5.2, 4.4);
  both(s => {
    // the hall
    const H = 4.4, door = (a, b) => ({ a, b, y0: 0, y1: 3.1 }), win = (a, b) => ({ a, b, y0: 1.1, y1: 2.5 });
    twin(s, 'x', -8, -14.2, 14.2, H, 0.4, 'panel', [door(-10.2, -6.8), win(-4, -1.4), win(1.4, 4), door(6.8, 10.2)]);
    twin(s, 'x', -19, -14.2, 14.2, H, 0.4, 'panel', [win(-10, -7.4), door(-1.8, 1.8), win(7.4, 10)]);
    for (const x of [-14, 14]) twin(s, 'z', x, -19, -8, H, 0.4, 'panel', [door(-15.2, -11.8)]);
    box(0, H, -13.5 * s, 28.8, 0.3, 11.4, 'snowroof'); box(-5.2 * s, H + 0.3, -8.1 * s, 12, 0.9, 0.2, 'rail'); box(8.6 * s, H + 0.3, -8.1 * s, 8, 0.9, 0.2, 'rail');
    for (const x of [-8.4, -4.4, 4.4, 8.4]) box(x * s, 0, -14 * s, 1, 2.3, 4.4, 'rack'); box(0, 0, -12.4 * s, 2.6, 1.1, 1.1, 'crate'); box(-11.6 * s, 0, -9.6 * s, 1.2, 1.2, 1.2, 'crate'); box(11.8 * s, 0, -17.4 * s, 1.2, 1.2, 1.2, 'crate'); glow(0, 3.4, -13.5 * s, s > 0 ? '#66d9ff' : '#ff6bd0', 34, 17);
    for (let i = 0; i < 14; i++) box((-20.9 + i * 0.5) * s, 0, -17.6 * s, 0.5, 0.335 * (i + 1), 1.6, 'grate');   // stairs to the roof
    box(-3 * s, H + 0.3, -15 * s, 2.4, 1.3, 2, 'machine'); box(7 * s, H + 0.3, -12.5 * s, 1.2, 1.2, 1.2, 'crate');
    // the yard between the halls
    box(-8.2 * s, 0, 2.6 * s, 1.1, 2.7, 4.6, 'ice'); box(-16.6 * s, 0, -3.4 * s, 1.1, 2.4, 4.8, 'ice'); box(-4.6 * s, 0, -4.6 * s, 3, 1.05, 1, 'ice'); box(-12.4 * s, 0, 5.4 * s, 1.2, 1.2, 1.2, 'crate'); box(-11.2 * s, 0, 5.4 * s, 1.2, 1.2, 1.2, 'crate');
    // behind the hall
    box(-7 * s, 0, -23.6 * s, 3.2, 2.2, 1.4, 'ice'); box(5.4 * s, 0, -24.4 * s, 1.4, 2.7, 3.4, 'ice'); box(-1 * s, 0, -21.6 * s, 1.2, 1.2, 1.2, 'crate'); box(15.5 * s, 0, -23.6 * s, 6.1, 2.6, 2.44, 'container', { col: 2, rot: 0 }); box(11 * s, 0, -21.4 * s, 2.6, 1.05, 0.6, 'barrier');
    // ends
    box(-28 * s, 0, 0, 0.6, 3, 9, 'snowwall'); box(-22.4 * s, 0, 5.8 * s, 0.6, 1.1, 3.4, 'barrier'); box(-21 * s, 0, -4.6 * s, 3.4, 1.1, 0.6, 'barrier'); thing('tank', -24.4 * s, 14 * s, 3.4, 4.6, 3.4); thing('tank', -20.4 * s, 14 * s, 3.4, 4.6, 3.4); thing('cat', -25 * s, -13 * s, 4.8, 2.3, 2.3, { rot: 0 });
    box(-31 * s, 0, 20 * s, 6.1, 2.6, 2.44, 'container', { col: 0, rot: 0 }); box(-20.6 * s, 0, 24.4 * s, 2.6, 1.05, 0.6, 'barrier'); thing('pine', -34.5 * s, 23.4 * s, 0.8, 5, 0.8); thing('pine', -13 * s, 25.6 * s, 0.8, 5, 0.8); thing('pine', -32.6 * s, -21 * s, 0.8, 5, 0.8); thing('pine', 1.8 * s, 25.4 * s, 0.8, 5, 0.8);
    for (const [x, z] of [[-33, 9.8], [-32.2, 10.2], [-24.6, 8]]) thing('barrel', x * s, z * s, 0.62, 0.95, 0.62);
    lamp(-17.4 * s, 9 * s, s > 0 ? '#8dff2a' : '#ff6bd0'); lamp(-29.5 * s, -17 * s, '#66d9ff'); 
  });
  lamp(-10, -21, '#ffb347'); lamp(10, 21, '#ffb347');
  return { solids, props, bounds, roofed: [[-14.4, 14.4, -19.2, -7.8], [-14.4, 14.4, 7.8, 19.2]],
    spawns: spawns([[-34, -4], [-34, 0], [-34, 4], [-31, -5.5], [-31, 5.5], [-31.5, 1.5], [-35, 14], [-35, -14]], [[-24, -24.6], [-3, 22.2], [-16.5, -11], [22, -21.6]]),
    hot: xz([[-10.6, -1], [10.6, 1], [0, -5.6], [0, 5.6], [-6.4, -11], [6.4, 11], [6.4, -11], [-6.4, 11], [0, -17], [0, 17], [-12, -22], [12, 22], [-20, 0], [20, 0], [-18, -14], [18, 14], [3, -23], [-3, 23], [-23, 20], [23, -20]]),
    high: [[-11, 4.7, -17], [11, 4.7, 17], [12.5, 4.7, -10], [-12.5, 4.7, 10], [3, 4.7, -17.6]] };
}

// ================================================================ MOON MINE: open crater, domes, a rocket on its pad. Everybody jumps higher
function moon() {
  const { solids, props, box, both, twin, thing, lamp, glow, xz, spawns, bounds } = tools(38, 28, 'rockwall');
  box(0, 0, 0, 12, 1.2, 10, 'pad'); thing('rocket', 0, 0, 3, 10, 3, { y: 1.2 });
  both(s => {
    box(-6.35 * s, 0, 0, 0.7, 0.8, 4, 'pad'); box(-7.05 * s, 0, 0, 0.7, 0.4, 4, 'pad'); box(-4.4 * s, 1.2, 3.4 * s, 1.2, 1.2, 1.2, 'crate'); box(-4.8 * s, 1.2, -3.6 * s, 1.8, 1, 0.5, 'barrier');
    // living quarters: one room, doors on three sides
    const H = 3.6, door = (a, b) => ({ a, b, y0: 0, y1: 3 });
    twin(s, 'x', -12, -15.2, -3.8, H, 0.4, 'hull', [door(-11.2, -7.8), { a: -6.6, b: -4.8, y0: 1.1, y1: 2.4 }]); twin(s, 'x', -20.4, -15.2, -3.8, H, 0.4, 'hull', [{ a: -11, b: -8, y0: 1.1, y1: 2.4 }]);
    for (const x of [-15, -4]) twin(s, 'z', x, -20.4, -12, H, 0.4, 'hull', [door(-18, -14.8)]); box(-9.5 * s, H, -16.2 * s, 11.8, 0.3, 8.8, 'hull');
    box(-9.5 * s, 0, -19.4 * s, 3.4, 1.1, 1, 'machine'); box(-13.8 * s, 0, -13 * s, 1.2, 1.2, 1.2, 'crate'); box(-5.4 * s, 0, -19.4 * s, 1, 2.3, 1, 'rack'); glow(-9.5 * s, 3, -16.2 * s, s > 0 ? '#8dff2a' : '#ff9a3d', 30, 13); props.push({ type: 'dome', x: -9.5 * s, z: -16.2 * s, y: H + 0.3 });
    // silos and the ore line
    thing('silo', 6 * s, -18 * s, 4.4, 7.5, 4.4); thing('silo', 12.4 * s, -18 * s, 4.4, 7.5, 4.4); box(9.2 * s, 0, -12 * s, 5, 1.1, 0.7, 'barrier'); box(1.2 * s, 0, -11 * s, 0.7, 1.1, 3.4, 'barrier'); thing('cart', 16.5 * s, -13.6 * s, 3, 1.7, 1.9);
    // rocks
    for (const [x, z, w, h, d] of [[-17.4, -6.6, 3, 2.5, 2.6], [-13, 6.8, 2.6, 2, 2.4], [-18.6, 3, 2.2, 1.5, 2.2], [-6.4, 9.4, 2.2, 1.6, 2], [15.6, -7.4, 3.4, 2.9, 2.8], [22, -18.6, 3.4, 3, 3.4], [-22.6, -21, 3, 2.6, 3], [27.6, -10.8, 2.4, 2, 2.4], [-0.6, -24.6, 3.4, 2.5, 2.4], [-29, 15.4, 3.2, 2.7, 3], [-34.6, -21, 3, 3.4, 3], [13.6, 1.8, 1.8, 1.3, 1.8]]) thing('rock', x * s, z * s, w, h, d);
    box(-28 * s, 0, 0, 1, 3, 9, 'rockwall'); box(-23.4 * s, 0, -4.4 * s, 0.6, 1.1, 3.4, 'barrier'); box(-23 * s, 0, 6.4 * s, 3.4, 1.1, 0.6, 'barrier'); thing('rover', -22 * s, 13.6 * s, 4.4, 1.9, 2.4); thing('solar', -31 * s, -13.6 * s, 4.4, 1.5, 1.8); thing('solar', -31 * s, -17 * s, 4.4, 1.5, 1.8);
    for (const [x, z] of [[-33, 9.6], [-32.2, 10.1]]) thing('barrel', x * s, z * s, 0.62, 0.95, 0.62); box(-17 * s, 0, 21.4 * s, 1.2, 1.2, 1.2, 'crate'); box(-15.8 * s, 0, 21.4 * s, 1.2, 1.2, 1.2, 'crate'); box(-16.4 * s, 1.2, 21.4 * s, 1.1, 1.1, 1.1, 'crate');
    lamp(-20 * s, -11 * s, s > 0 ? '#8dff2a' : '#ff9a3d'); lamp(-10 * s, 13 * s, '#cfe6ff'); lamp(-30 * s, 20.5 * s, '#7fb4ff');
  });
  return { solids, props, bounds, grav: 0.5, roofed: [[-15.4, -3.6, -20.6, -11.8], [3.6, 15.4, 11.8, 20.6]],
    spawns: spawns([[-34, -4], [-34, 0], [-34, 4], [-31, -5.5], [-31, 5.5], [-31.5, 1.5], [-35, 13], [-35, -10.5]], [[-27, -25], [-8, 24], [16, -24.5], [-25, 22]]),
    hot: xz([[-9.4, 0], [9.4, 0], [0, -7.6], [0, 7.6], [-9.5, -15], [9.5, 15], [-18, -16.4], [18, 16.4], [9.2, -14.2], [-9.2, 14.2], [-20, 0], [20, 0], [-9, -23.6], [9, 23.6], [25.5, -14.5], [-25.5, 14.5], [16, -11], [-16, 11], [3.6, -23], [-3.6, 23]]),
    high: [[4.6, 1.2, -3.6], [-9.5, 3.9, -13.2], [9.5, 3.9, 13.2], [-13.5, 3.9, -19], [13.5, 3.9, 19]] };
}

// ================================================================ RUG BAZAAR: narrow streets, stalls and a fountain square
function bazaar() {
  const { solids, props, box, both, twin, thing, lamp, glow, xz, spawns, bounds } = tools(34, 26, 'sandwall');
  thing('fountain', 0, 0, 4.6, 1.15, 4.6); 
  both(s => {
    const house = (x, z, w, d, h, i) => { box(x * s, 0, z * s, w, h, d, 'plaster', { i }); props.push({ type: 'house', x: x * s, z: z * s, w, h, d, i, s }); };
    house(-17, -9, 9, 7, 5.6, 0); house(-17.5, 9.6, 8, 6, 4.4, 1); house(8.6, -18, 8, 6, 6.6, 2); house(-26, -20, 7, 6, 4.6, 3); house(-24.8, 20.6, 7, 5.6, 6, 0); house(-9, 20.8, 6.4, 5.4, 4.2, 2); house(18.6, -18.6, 5.4, 6, 4.8, 1);
    // the covered arcade
    const H = 4.2, arch = (a, b) => ({ a, b, y0: 0, y1: 3.1 }), win = (a, b) => ({ a, b, y0: 1.1, y1: 2.5 });
    twin(s, 'x', -11, -9.2, 3.2, H, 0.5, 'plaster', [arch(-7.6, -4.2), win(-2.4, 0.4)]); twin(s, 'x', -20, -9.2, 3.2, H, 0.5, 'plaster', [arch(-2, 1.4), win(-6.8, -4.2)]); for (const x of [-9, 3]) twin(s, 'z', x, -20, -11, H, 0.5, 'plaster', [arch(-17.2, -13.8)]);
    box(-3 * s, H, -15.5 * s, 12.8, 0.3, 9.6, 'plaster', { i: 3 }); box(-5 * s, 0, -15.6 * s, 1.1, H, 1.1, 'plaster'); box(-1 * s, 0, -15.6 * s, 1.1, H, 1.1, 'plaster'); box(-3 * s, 0, -12.4 * s, 2, 1.1, 1, 'crate'); box(1.6 * s, 0, -18.8 * s, 1.2, 1.2, 1.2, 'crate'); glow(-3 * s, 3.4, -15.5 * s, '#ffb35c', 30, 13); props.push({ type: 'rugs', x: -3 * s, z: -10.68 * s, rot: s > 0 ? 0 : Math.PI });
    // stalls and clutter
    [[-9, -6.2, 0], [-5.4, 7.4, 0], [-11, 4, 1], [-22.6, -1.6, 1], [8, -11.8, 0], [11.4, -8, 1], [-14, 16.6, 1], [-2, 23, 0], [25, -13.6, 1]].forEach(([x, z, rot], i) => thing('stall', x * s, z * s, rot ? 1.4 : 2.8, 1.05, rot ? 2.8 : 1.4, { rot, i: i + (s < 0 ? 3 : 0) }));
    for (const [x, z] of [[-12, -4.4], [-11.4, -3.9], [-20.8, 5.6], [4, -10], [13.4, -14], [-30, 9.4], [-29.2, 9.9], [-13, 23.6]]) thing('pot', x * s, z * s, 0.7, 0.9, 0.7);
    box(-25 * s, 0, 0, 0.6, 3, 12.4, 'plaster', { i: 1 }); box(-20.4 * s, 0, -4.2 * s, 1.2, 1.2, 1.2, 'crate'); box(-13.8 * s, 0, 5.6 * s, 1.2, 1.2, 1.2, 'crate'); box(4.4 * s, 0, -24 * s, 1.2, 1.2, 1.2, 'crate'); box(-16 * s, 0, -23 * s, 2.6, 1.05, 0.6, 'barrier');
    thing('palm', -29.6 * s, -13 * s, 0.6, 6, 0.6); thing('palm', -5.6 * s, -5 * s, 0.6, 6, 0.6); thing('palm', -16 * s, 23.6 * s, 0.6, 6, 0.6); 
    lamp(-12 * s, 9.2 * s, '#ffcf6b'); lamp(-27.6 * s, 13.4 * s, '#ff9a3d'); lamp(13.4 * s, -22.6 * s, '#8dff2a');
  });
  return { solids, props, bounds, roofed: [],
    spawns: spawns([[-30.5, -4], [-30.5, 0], [-30.5, 4], [-28, -5.5], [-28, 5.5], [-28, 1.5], [-31, 14], [-31, -9]], [[-19, -21], [-4, 18.4], [31.5, -21], [19.5, -24]]),
    hot: xz([[-7, 0], [7, 0], [0, -6.4], [0, 6.4], [-3, -14], [3, 14], [-11, -16], [11, 16], [6, -12.8], [-6, 13], [-17, 0], [17, 0], [-10.6, -22.6], [10.6, 22.6], [-21, 14.8], [21, -14.8], [-22.4, -14.4], [22.4, 14.4], [0, -22.4], [0, 22.4]]),
    high: [] };
}
