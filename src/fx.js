// Particles, tracers, bullet marks, shells, coins, explosions. Everything is pooled: nothing is allocated while playing.
import * as T from 'three';
const V = () => new T.Vector3(), tmp = V(), tmp2 = V(), Zp = new T.Vector3(0, 0, 1), M = new T.Matrix4(), Q = new T.Quaternion(), S1 = V();

export class FX {
  constructor(scene, phys) {
    this.scene = scene; this.phys = phys; const N = (this.N = 1400);
    this.p = Array.from({ length: N }, () => ({ on: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0, m: 1, s: 1, g: 0, drag: 0, grow: 0 })); this.pi = 0;
    const g = new T.BufferGeometry(); this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 4); this.siz = new Float32Array(N); this.base = new Float32Array(N * 4);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('aColor', new T.BufferAttribute(this.col, 4)); g.setAttribute('aSize', new T.BufferAttribute(this.siz, 1));
    this.pts = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 900 } },
      vertexShader: 'attribute vec4 aColor; attribute float aSize; uniform float h; varying vec4 c; void main(){ c=aColor; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(420.,aSize*h/max(.1,-p.z)); }',
      fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=c.a*smoothstep(1.,.25,d); if(a<.01) discard; gl_FragColor=vec4(c.rgb,a); }' }));
    this.pts.frustumCulled = false; scene.add(this.pts);
    // tracers
    const tm = new T.MeshBasicMaterial({ color: '#ffd28a', transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }), tg = new T.BoxGeometry(0.022, 0.022, 1);
    this.tr = Array.from({ length: 48 }, () => { const m = new T.Mesh(tg, tm); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 0, a: V(), d: V(), len: 0 }; }); this.ti = 0;
    // bullet marks
    const dc = document.createElement('canvas'); dc.width = dc.height = 64; const x = dc.getContext('2d'), q = x.createRadialGradient(32, 32, 2, 32, 32, 30); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.28, 'rgba(12,10,10,.95)'); q.addColorStop(0.36, 'rgba(120,115,110,.55)'); q.addColorStop(1, 'rgba(60,55,55,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64);
    this.dec = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(dc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 220); this.dec.count = 0; this.dn = 0; this.dec.frustumCulled = false; scene.add(this.dec);
    // small solid bits: 0..59 shells, 60..159 coins
    const mk = (geo, mat, n) => { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = true; for (let i = 0; i < n; i++) m.setMatrixAt(i, M.makeScale(0, 0, 0)); scene.add(m); return { m, i: 0, b: Array.from({ length: n }, () => ({ on: 0, p: V(), v: V(), r: V(), w: V() })) }; };
    this.shells = mk(new T.CylinderGeometry(0.008, 0.008, 0.035, 6), new T.MeshStandardMaterial({ color: '#d8a03a', metalness: 0.9, roughness: 0.3 }), 60);
    this.coins = mk(new T.CylinderGeometry(0.07, 0.07, 0.018, 14), new T.MeshStandardMaterial({ color: '#ffc933', metalness: 0.9, roughness: 0.25, emissive: '#7a4a00' }), 100);
    this.lights = Array.from({ length: 3 }, () => { const l = new T.PointLight('#ffb060', 0, 16, 1.6); scene.add(l); return l; }); this.li = 0;
    this.rings = Array.from({ length: 5 }, () => { const m = new T.Mesh(new T.RingGeometry(0.86, 1, 48), new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return { m, t: 0, d: 1, r: 1 }; }); this.ri = 0;
  }
  puff(x, y, z, vx, vy, vz, life, size, c, a = 1, g = 0, drag = 0, grow = 0) {
    const i = this.pi = (this.pi + 1) % this.N, p = this.p[i]; p.on = 1; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.l = p.m = life; p.s = size; p.g = g; p.drag = drag; p.grow = grow; this.base.set([c[0], c[1], c[2], a], i * 4);
  }
  burst(at, n, speed, life, size, c, o = {}) { for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), s = speed * (0.3 + Math.random() * 0.7); this.puff(at.x, at.y, at.z, r * Math.cos(a) * s, u * s + (o.up || 0), r * Math.sin(a) * s, life * (0.5 + Math.random() * 0.5), size * (0.6 + Math.random() * 0.8), c, o.a ?? 1, o.g ?? 0, o.drag ?? 0, o.grow ?? 0); } }
  light(at, color, power) { const l = this.lights[this.li = (this.li + 1) % 3]; l.position.set(at.x, at.y, at.z); l.color.set(color); l.intensity = power; }
  tracer(a, b) { const t = this.tr[this.ti = (this.ti + 1) % this.tr.length]; t.a.set(a.x, a.y, a.z); t.d.set(b.x, b.y, b.z).sub(t.a); t.len = t.d.length(); if (t.len < 2) return; t.d.divideScalar(t.len); t.t = 0; t.on = 1; t.m.quaternion.setFromUnitVectors(Zp, t.d); }
  impact(at, n, mat) {
    const metal = /metal|container|grate|rail|machine|rack|hidden|kiosk/.test(mat || '');
    for (let i = 0; i < (metal ? 9 : 5); i++) this.puff(at.x, at.y, at.z, n[0] * 3 + (Math.random() - 0.5) * 5, n[1] * 3 + Math.random() * 3, n[2] * 3 + (Math.random() - 0.5) * 5, 0.25 + Math.random() * 0.2, 0.035, [3, 1.9, 0.7], 1, 12);
    for (let i = 0; i < 4; i++) this.puff(at.x + n[0] * 0.05, at.y + n[1] * 0.05, at.z + n[2] * 0.05, n[0] * (0.6 + Math.random()), n[1] * 0.6 + 0.4, n[2] * (0.6 + Math.random()), 0.5 + Math.random() * 0.4, 0.16, [0.5, 0.46, 0.46], 0.4, 0, 2, 0.6);
    const i = this.dn++ % 220; tmp.set(...n); Q.setFromUnitVectors(Zp, tmp); const s = 0.1 + Math.random() * 0.05; M.compose(tmp2.set(at.x + n[0] * 0.006, at.y + n[1] * 0.006, at.z + n[2] * 0.006), Q, S1.set(s, s, s)); this.dec.setMatrixAt(i, M); this.dec.count = Math.min(220, this.dn); this.dec.instanceMatrix.needsUpdate = true;
  }
  toss(pool, x, y, z, vx, vy, vz) { const b = pool.b[pool.i = (pool.i + 1) % pool.b.length]; b.on = pool === this.coins ? 5 : 1.6; b.p.set(x, y, z); b.v.set(vx, vy, vz); b.r.set(Math.random() * 6, Math.random() * 6, 0); b.w.set(Math.random() * 20 - 10, Math.random() * 20 - 10, 0); }
  coinsOut(at, n) { for (let i = 0; i < n; i++) this.toss(this.coins, at.x, at.y, at.z, (Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5); }
  ring(at, r, color, d = 0.5) { const k = this.rings[this.ri = (this.ri + 1) % 5]; k.t = 0; k.d = d; k.r = r; k.on = 1; k.m.position.set(at.x, at.y + 0.06, at.z); k.m.material.color.set(color); }
  explode(at, r, color = [3, 1.5, 0.5], hex = '#ffa040') {
    this.burst(at, 34, r * 2.6, 0.45, 0.8, color, { drag: 3, grow: 1.6 }); this.burst(at, 40, r * 5, 0.8, 0.07, [3.2, 2, 0.8], { g: 11 }); this.burst(at, 22, r * 0.9, 1.8, 1.1, [0.16, 0.14, 0.16], { a: 0.5, up: 1.3, drag: 1.2, grow: 1.2 }); this.light(at, hex, 420); this.ring(at, r * 1.2, hex);
  }
  update(dt) {
    const { pos, col, siz, base } = this;
    for (let i = 0; i < this.N; i++) { const p = this.p[i]; if (!p.on) continue; p.l -= dt; if (p.l <= 0) { p.on = 0; siz[i] = 0; col[i * 4 + 3] = 0; continue; }
      const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g && p.y < 0.03) { p.y = 0.03; p.vy *= -0.4; }
      const f = p.l / p.m; pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 4] = base[i * 4]; col[i * 4 + 1] = base[i * 4 + 1]; col[i * 4 + 2] = base[i * 4 + 2]; col[i * 4 + 3] = base[i * 4 + 3] * Math.min(1, f * 1.6); siz[i] = p.s * (1 + p.grow * (1 - f)); }
    const at = this.pts.geometry.attributes; at.position.needsUpdate = at.aColor.needsUpdate = at.aSize.needsUpdate = true;
    for (const t of this.tr) if (t.on) { t.t += dt * 230; const a = Math.max(0, t.t - 7), b = Math.min(t.len, t.t); if (a >= t.len) { t.on = 0; t.m.visible = false; continue; } t.m.visible = true; t.m.scale.z = Math.max(0.1, b - a); t.m.position.copy(t.a).addScaledVector(t.d, (a + b) / 2); }
    for (const pool of [this.shells, this.coins]) { let any = false; pool.b.forEach((b, i) => { if (!b.on) return; any = true; b.on = Math.max(0, b.on - dt); b.v.y -= 14 * dt; b.p.addScaledVector(b.v, dt); const f = pool === this.coins ? 0.07 : 0.01; if (b.p.y < f) { b.p.y = f; b.v.multiplyScalar(0.45); b.v.y = Math.abs(b.v.y); b.w.multiplyScalar(0.5); } b.r.addScaledVector(b.w, dt); const s = Math.min(1, b.on * 2); M.compose(b.p, Q.setFromEuler(new T.Euler(b.r.x, b.r.y, 0)), S1.set(s, s, s)); pool.m.setMatrixAt(i, M); }); if (any) pool.m.instanceMatrix.needsUpdate = true; }
    for (const l of this.lights) l.intensity = l.intensity < 1 ? 0 : l.intensity * Math.exp(-11 * dt);
    for (const k of this.rings) if (k.on) { k.t += dt / k.d; if (k.t >= 1) { k.on = 0; k.m.visible = false; continue; } k.m.visible = true; k.m.scale.setScalar(k.r * Math.sqrt(k.t)); k.m.material.opacity = 1 - k.t; }
  }
}
