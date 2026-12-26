// Collision, bullets rays and path finding over the map's boxes. No three.js here, so tools/test-map.mjs can run it in Node.
const E = 1e-4;

export class Physics {
  constructor(map) {
    this.s = map.solids; this.b = map.bounds;
    this.nav = new Nav(this, 0.42, 1.7); this.navBig = new Nav(this, 0.95, 3.4);
  }
  hit(x, y, z, r, h) {
    for (const s of this.s) if (x + r > s.x0 + E && x - r < s.x1 - E && z + r > s.z0 + E && z - r < s.z1 - E && y + h > s.y0 + E && y < s.y1 - E) return s;
    return null;
  }
  // highest surface under the footprint that is not above y
  ground(x, y, z, r) {
    let g = 0;
    for (const s of this.s) if (s.y1 > g && s.y1 <= y + E * 10 && x + r > s.x0 + E && x - r < s.x1 - E && z + r > s.z0 + E && z - r < s.z1 - E) g = s.y1;
    return g;
  }
  // b: {p:{x,y,z}, v:{x,y,z}, r, h, grounded}
  move(b, dt, step = 0.5) {
    const p = b.p, was = b.grounded, y0 = p.y;
    for (const a of ['x', 'z']) {
      const d = b.v[a] * dt; if (!d) continue;
      p[a] += d;
      for (let n = 0; n < 4; n++) {
        const s = this.hit(p.x, p.y, p.z, b.r, b.h); if (!s) break;
        const up = s.y1 - p.y;
        if (was && up > 0 && up <= step && !this.hit(p.x, s.y1 + E, p.z, b.r, b.h)) { p.y = s.y1; break; }
        p[a] = d > 0 ? s[a + '0'] - b.r : s[a + '1'] + b.r; b.v[a] = 0;
      }
    }
    b.landed = 0;
    if (was && b.v.y <= 0) {                                       // walking: stay glued to stairs and ramps
      const g = this.ground(p.x, p.y, p.z, b.r);
      if (p.y - g <= step + 0.05) { p.y = g; b.v.y = 0; b.grounded = true; b.stepped = p.y - y0; return; }
    }
    p.y += b.v.y * dt; b.grounded = false; b.stepped = 0;
    if (p.y <= 0) { b.landed = -b.v.y; p.y = 0; b.v.y = 0; b.grounded = true; return; }
    const s = this.hit(p.x, p.y, p.z, b.r, b.h);
    if (s) {
      if (b.v.y <= 0) { b.landed = -b.v.y; p.y = s.y1; b.grounded = true; } else p.y = s.y0 - b.h - E;
      b.v.y = 0;
    }
  }
  // first solid along a ray. d must be normalised. returns {t, n:[x,y,z], s}
  ray(o, d, max = 200) {
    let t = max, hit = null, ax = 1, sg = 1;
    if (d.y < -1e-6) { const f = -o.y / d.y; if (f >= 0 && f < t) { t = f; hit = 'floor'; ax = 1; sg = 1; } }
    const ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9);
    for (const s of this.s) {
      const x1 = (s.x0 - o.x) * ix, x2 = (s.x1 - o.x) * ix, y1 = (s.y0 - o.y) * iy, y2 = (s.y1 - o.y) * iy, z1 = (s.z0 - o.z) * iz, z2 = (s.z1 - o.z) * iz;
      const nx = Math.min(x1, x2), ny = Math.min(y1, y2), nz = Math.min(z1, z2);
      const near = Math.max(nx, ny, nz), far = Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2));
      if (near > far || near < 0 || near >= t) continue;
      t = near; hit = s; ax = near === nx ? 0 : near === ny ? 1 : 2; sg = -Math.sign(ax === 0 ? d.x : ax === 1 ? d.y : d.z);
    }
    if (!hit) return null;
    const n = [0, 0, 0]; n[ax] = sg; return { t, n, s: hit === 'floor' ? null : hit };
  }
  sees(a, b) {
    const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1;
    return !this.ray(a, { x: x / l, y: y / l, z: z / l }, l - 0.05);
  }
}

class Nav {
  constructor(phys, r, h, c = 0.7) {
    const { x: X, z: Z } = phys.b; this.c = c; this.X = X; this.Z = Z;
    this.w = Math.floor(X * 2 / c); this.d = Math.floor(Z * 2 / c); const n = this.w * this.d;
    this.open = new Uint8Array(n); this.g = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Uint32Array(n); this.done = new Uint32Array(n); this.run = 0;
    for (let i = 0; i < n; i++) { const p = this.pos(i); this.open[i] = Math.abs(p.x) < X - r && Math.abs(p.z) < Z - r && !phys.hit(p.x, 0.02, p.z, r, h) ? 1 : 0; }
    this.joinUp();
  }
  joinUp() {                                                       // keep only the largest connected area, so a path between any two places always exists
    const seen = new Uint8Array(this.open.length); let best = [];
    for (let i = 0; i < seen.length; i++) if (this.open[i] && !seen[i]) { const q = [i]; seen[i] = 1; for (let k = 0; k < q.length; k++) { const c = q[k], x = c % this.w; for (const j of [x ? c - 1 : -1, x < this.w - 1 ? c + 1 : -1, c - this.w, c + this.w]) if (this.open[j] && !seen[j]) { seen[j] = 1; q.push(j); } } if (q.length > best.length) best = q; }
    this.open.fill(0); for (const i of best) this.open[i] = 1;
  }
  pos(i) { return { x: -this.X + (i % this.w + 0.5) * this.c, z: -this.Z + (Math.floor(i / this.w) + 0.5) * this.c }; }
  cell(x, z) {
    const cx = Math.max(0, Math.min(this.w - 1, Math.floor((x + this.X) / this.c))), cz = Math.max(0, Math.min(this.d - 1, Math.floor((z + this.Z) / this.c)));
    if (this.open[cz * this.w + cx]) return cz * this.w + cx;
    for (let r = 1; r < 12; r++) {                                 // nearest open cell
      let best = -1, bd = 1e9;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const a = cx + i, b = cz + j; if (a < 0 || b < 0 || a >= this.w || b >= this.d || !this.open[b * this.w + a]) continue;
        if (i * i + j * j < bd) { bd = i * i + j * j; best = b * this.w + a; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  clear(a, b) {                                                    // straight walk between two points
    const dx = b.x - a.x, dz = b.z - a.z, n = Math.ceil(Math.hypot(dx, dz) / (this.c * 0.4));
    for (let i = 0; i <= n; i++) {
      const cx = Math.floor((a.x + dx * i / (n || 1) + this.X) / this.c), cz = Math.floor((a.z + dz * i / (n || 1) + this.Z) / this.c);
      if (!this.open[cz * this.w + cx]) return false;
    }
    return true;
  }
  path(a, b) {
    const S = this.cell(a.x, a.z), T = this.cell(b.x, b.z); if (S < 0 || T < 0) return null;
    const run = ++this.run, w = this.w, tx = T % w, tz = Math.floor(T / w), heap = [];
    const h = i => { const x = Math.abs(i % w - tx), z = Math.abs(Math.floor(i / w) - tz); return Math.max(x, z) + 0.414 * Math.min(x, z); };
    const push = (i, f) => { let k = heap.length; heap.push([f, i]); while (k) { const q = (k - 1) >> 1; if (heap[q][0] <= heap[k][0]) break; [heap[q], heap[k]] = [heap[k], heap[q]]; k = q; } };
    const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { let m = k, c = 2 * k + 1; if (c < heap.length && heap[c][0] < heap[m][0]) m = c; c++; if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
    this.g[S] = 0; this.mark[S] = run; this.from[S] = -1; push(S, h(S));
    while (heap.length) {
      const i = pop(); if (this.done[i] === run) continue; this.done[i] = run; if (i === T) break;
      const x = i % w, z = Math.floor(i / w);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue; const a1 = x + dx, b1 = z + dz; if (a1 < 0 || b1 < 0 || a1 >= w || b1 >= this.d) continue;
        const j = b1 * w + a1; if (!this.open[j] || this.done[j] === run) continue;
        if (dx && dz && !(this.open[z * w + a1] && this.open[b1 * w + x])) continue;
        const g = this.g[i] + (dx && dz ? 1.414 : 1); if (this.mark[j] === run && this.g[j] <= g) continue;
        this.mark[j] = run; this.g[j] = g; this.from[j] = i; push(j, g + h(j));
      }
    }
    if (this.done[T] !== run) return null;
    const raw = []; for (let i = T; i >= 0; i = this.from[i]) raw.push(this.pos(i)); raw.reverse();
    const out = []; let k = 0;                                     // pull the string tight
    while (k < raw.length - 1) { let j = raw.length - 1; while (j > k + 1 && !this.clear(raw[k], raw[j])) j--; out.push(raw[j]); k = j; }
    return out.length ? out : [raw[0]];
  }
}
