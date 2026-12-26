// NEON HARBOR: pure layout data, no rendering. Units are metres, x = east, z = south, y = up.
// solids: axis-aligned boxes that block movement and bullets. props: things world.js dresses up.
export const BOUNDS = { x: 38, z: 28 };

export function buildMap() {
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

  // ---- perimeter
  const { x: X, z: Z } = BOUNDS;
  box(0, 0, -Z - 0.5, X * 2 + 2, 6, 1, 'concrete'); box(0, 0, Z + 0.5, X * 2 + 2, 6, 1, 'concrete');
  box(-X - 0.5, 0, 0, 1, 6, Z * 2, 'concrete'); box(X + 0.5, 0, 0, 1, 6, Z * 2, 'concrete');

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
  return { solids, props, spawns, hot, bounds: BOUNDS };
}
