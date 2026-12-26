// Computer players: soldiers for both teams, plus the four bosses.
import { Character, CAST } from './characters.js';
import { GUNS } from './weapons.js';
import { gunshot, sfx, bark, bossSay } from './audio.js';

export const LEVELS = {                                            // how good the enemy soldiers are
  easy: { react: 0.75, err: 6.5, settle: 0.9, least: 3.2, wild: 0.6, dmg: 0.42, turn: 4.5 },
  normal: { react: 0.55, err: 5.2, settle: 1.2, least: 2.3, wild: 0.45, dmg: 0.6, turn: 6.5 },
  hard: { react: 0.35, err: 3.8, settle: 1.8, least: 1.5, wild: 0.25, dmg: 0.82, turn: 9 },
};                                                                // err: spread in degrees at first sight, least: spread once settled, wild: share of bursts that start beside the target
export const ALLY = { react: 0.5, err: 5, settle: 1.3, least: 2.1, wild: 0.4, dmg: 0.6, turn: 6.5 };   // computer teammates: about as good as normal enemies
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
export const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

export class Body {                                                       // what soldiers and bosses share
  constructor(game, id, team, o = {}) {
    this.g = game; this.id = id; this.team = team; this.name = o.name || CAST[id].name; this.p = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.scale = o.scale || 1; this.r = 0.35 * Math.min(2.4, this.scale); this.h = 1.8 * this.scale; this.grounded = true;
    this.yaw = 0; this.pitch = 0; this.kills = 0; this.deaths = 0; this.score = 0; this.alive = false; this.path = null; this.repath = 0; this.stuck = 0; this.crouch = 0; this.seen = 0; this.stepT = 0;
    this.ch = new Character(id, { gun: o.gun, scale: this.scale, tint: o.tint }); this.ch.root.visible = false; game.scene.add(this.ch.root);
    this.tag = game.tag(team); this.tag.position.y = (team ? 2.45 : 2.35) + (CAST[id].hover || 0); this.tag.scale.divideScalar(this.scale); this.ch.root.add(this.tag);
  }
  eye() { return { x: this.p.x, y: this.p.y + (1.52 - this.crouch * 0.32) * this.scale + (CAST[this.id].hover || 0) * this.scale, z: this.p.z }; }
  chest() { return { x: this.p.x, y: this.p.y + (1.02 - this.crouch * 0.26) * this.scale + (CAST[this.id].hover || 0) * this.scale, z: this.p.z }; }
  // ray against head and body. returns {t, head} or null
  hitBy(o, d, max) {
    const hv = (CAST[this.id].hover || 0) * this.scale, s = this.scale, hy = this.p.y + hv + (1.5 - this.crouch * 0.3) * s, R = 0.31 * s, ox = o.x - this.p.x, oz = o.z - this.p.z, oy = o.y - hy;
    let best = null, b = ox * d.x + oy * d.y + oz * d.z, c = ox * ox + oy * oy + oz * oz - R * R, q = b * b - c; if (q > 0) { const t = -b - Math.sqrt(q); if (t > 0 && t < max) best = { t, head: true }; }
    const w = (CAST[this.id].big || 1), r = 0.3 * s * w, A = d.x * d.x + d.z * d.z || 1e-9, B = ox * d.x + oz * d.z, C = ox * ox + oz * oz - r * r, D = B * B - A * C;
    if (D > 0) { const t = (-B - Math.sqrt(D)) / A, y = o.y + d.y * t; if (t > 0 && t < max && y > this.p.y + (hv ? hv * 0.6 : 0) && y < hy - R * 0.6 && (!best || t < best.t)) best = { t, head: false }; }
    return best;
  }
  place(s) { this.p.x = s.x; this.p.y = 0; this.p.z = s.z; this.v.x = this.v.y = this.v.z = 0; this.yaw = Math.atan2(s.x, s.z); this.path = null; this.stuck = 0; }
  goTo(t) { this.path = this.nav().path(this.p, t); this.goal = t; }
  nav() { return this.g.phys[this.scale > 1.4 ? 'navBig' : 'nav']; }
  follow(speed, dt) {                                              // steer along the path; returns wanted velocity
    let x = 0, z = 0; if (this.path && this.path.length) { const n = this.path[0], dx = n.x - this.p.x, dz = n.z - this.p.z, d = Math.hypot(dx, dz); if (d < 0.45) this.path.shift(); else { x = dx / d * speed; z = dz / d * speed; } }
    for (const o of this.g.actors) if (o !== this && o.alive) { const dx = this.p.x - o.p.x, dz = this.p.z - o.p.z, d = Math.hypot(dx, dz), m = this.r + o.r + 0.35; if (d < m && d > 0.01) { x += dx / d * (m - d) * 5; z += dz / d * (m - d) * 5; } }
    return { x, z };
  }
  walk(w, dt, acc = 12) {
    const k = 1 - Math.exp(-acc * dt), was = { x: this.p.x, z: this.p.z }; this.v.x += (w.x - this.v.x) * k; this.v.z += (w.z - this.v.z) * k; this.v.y -= 16 * dt; this.g.phys.move(this, dt, 0.5 * Math.max(1, this.scale * 0.6));
    const moved = Math.hypot(this.p.x - was.x, this.p.z - was.z), want = Math.hypot(w.x, w.z); this.speed = moved / dt; this.stuck = want > 1 && moved < want * dt * 0.25 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2); if (this.stuck > 0.7) { this.stuck = 0; this.path = null; this.repath = 0; this.roam = null; }
  }
  look(yaw, pitch, rate, dt) { this.yaw += wrap(yaw - this.yaw) * (1 - Math.exp(-rate * dt)); this.pitch += (pitch - this.pitch) * (1 - Math.exp(-rate * dt)); }
  foes() { return this.g.actors.filter(a => a.alive && a.team !== this.team); }
  draw(dt, x) { const r = this.ch.root; r.position.set(this.p.x, this.p.y, this.p.z); r.rotation.set(0, this.yaw, 0); this.ch.update(dt, { speed: this.speed || 0, crouch: this.crouch, pitch: this.pitch, firing: this.fireT > 0, ...x }); }
  corpse(dt) { this.deadT += dt; const f = this.g.phys.ground(this.p.x, this.p.y, this.p.z, 0.2); this.p.y = Math.max(f, this.p.y - 6 * dt); this.ch.root.position.set(this.p.x, this.p.y - Math.max(0, this.deadT - 2.6) * 0.6, this.p.z); this.ch.fall(Math.min(1, this.deadT / 0.45), this.fallDir); if (this.deadT > 4) this.ch.root.visible = false; }
  die(from) { this.alive = false; if (this.tag) this.tag.visible = false; this.deadT = 0; this.ch.dead = 1; this.fallDir = from && Math.abs(wrap(yawTo(this.p, from) - this.yaw)) < 1.57 ? 1 : -1; }
  remove() { this.g.scene.remove(this.ch.root); }
}

export class Soldier extends Body {
  constructor(game, id, team, o = {}) { super(game, id, team, { gun: o.gun || 'ar', ...o }); this.gunId = o.gun || 'ar'; this.lv = o.level; this.maxHp = o.hp || 100; this.fireT = 0; }
  spawn(s) { this.place(s); this.hp = this.maxHp; this.alive = true; if (this.tag) this.tag.visible = true; this.ch.dead = 0; this.ch.root.visible = true; this.ch.root.rotation.set(0, 0, 0); this.ch.legs?.forEach(l => l.a.rotation.set(0, 0, 0)); this.mag = GUNS[this.gunId].mag; this.foe = null; this.think = Math.random() * 0.2; this.roam = null; this.cool = 0; this.rel = 0; this.lastHurt = 9; this.shield = 1.2; this.burst = 0; this.pause = 0; this.aimed = 0; this.memory = null; this.cover = 0; }
  sense() {
    const e = this.eye(); let best = null, bs = 1e9;
    for (const f of this.foes()) {
      const c = f.chest(), d = Math.hypot(c.x - e.x, c.z - e.z), a = Math.abs(wrap(yawTo(this.p, f.p) - this.yaw)); if (d > 62 || (a > 1.15 && d > 3.5 && f !== this.foe && !(this.hurtBy === f && this.lastHurt < 1.5))) continue;
      const s = d + (f === this.foe ? -8 : 0) + a * 5; if (s < bs && (this.g.phys.sees(e, c) || this.g.phys.sees(e, f.eye()))) { bs = s; best = f; }
    }
    if (best) { if (best !== this.foe) { if (this.team === 1) bark('scam_see', this.p, 0.3, 8); this.aimed = -this.lv.react * rnd(0.8, 1.35); this.strafe = pick([-1, 1]); this.duck = Math.random() < 0.25; if (this.lv.wild) { this.fresh = true; this.burst = 0; } } this.foe = best; this.memory = { x: best.p.x, z: best.p.z, t: 5 }; }
    else { if (this.foe && !this.path) this.path = null; this.foe = null; }
  }
  update(dt) {
    if (!this.alive) return this.corpse(dt);
    const g = GUNS[this.gunId], G = this.g; this.lastHurt += dt; this.shield -= dt; this.cool -= dt; this.fireT -= dt; if (this.lastHurt > 5) this.hp = Math.min(this.maxHp, this.hp + 30 * dt);
    if ((this.think -= dt) < 0) { this.think = 0.16 + Math.random() * 0.08; this.sense(); }
    if (this.rel > 0 && (this.rel -= dt) <= 0) this.mag = g.mag;
    let want = { x: 0, z: 0 }; const f = this.foe && this.foe.alive ? this.foe : null; if (this.memory && (this.memory.t -= dt) < 0) this.memory = null;
    if (this.cover > 0 || (f && this.hp < 38 && Math.random() < dt * 1.4 && (this.cover = 3))) {       // hurt: break away
      if (this.cover === 3 || !this.path) { const e = f ? f.eye() : null, c = Array.from({ length: 10 }, () => { const a = Math.random() * 6.28, r = rnd(5, 13); return { x: this.p.x + Math.cos(a) * r, z: this.p.z + Math.sin(a) * r }; }).find(c => Math.abs(c.x) < 36 && Math.abs(c.z) < 26 && (!e || !G.phys.sees(e, { x: c.x, y: 1, z: c.z }))); c && this.goTo(c); }
      this.cover -= dt; want = this.follow(5.6, dt); if (this.mag < g.mag && this.rel <= 0) this.rel = g.reload * 1.2;
    } else if (f) {
      const d = Math.hypot(f.p.x - this.p.x, f.p.z - this.p.z), near = { ar: 9, smg: 4, shotgun: 2.5, sniper: 18, pistol: 7 }[this.gunId], far = { ar: 27, smg: 14, shotgun: 7, sniper: 60, pistol: 16 }[this.gunId];
      if (d > far) { if ((this.repath -= dt) < 0 || !this.path) { this.repath = 1.1; this.goTo(f.p); } want = this.follow(4.4, dt); }
      else { this.path = null; if (Math.random() < dt * 0.9) this.strafe = pick([-1, 1, 0]); const y = this.yaw, s = this.strafe * (this.duck ? 0.4 : 2.7), b = d < near ? 1.6 : 0; want = { x: Math.cos(y) * s + Math.sin(y) * b, z: -Math.sin(y) * s + Math.cos(y) * b }; const sep = this.follow(0, dt); want.x += sep.x; want.z += sep.z; }
    } else {
      if (!this.path || !this.path.length) {
        if (this.memory) { this.goTo(this.memory); this.memory = null; }
        else { const far = G.map.hot.filter(h => Math.hypot(h.x - this.p.x, h.z - this.p.z) > 9), foe = this.foes(); this.goTo(foe.length && Math.random() < G.hunt ? pick(foe).p : pick(far)); }
      }
      want = this.follow(this.memory ? 4 : 5.2, dt);
    }
    this.crouch += ((f && this.duck && this.cover <= 0 ? 1 : 0) - this.crouch) * Math.min(1, dt * 8); this.walk(want, dt);
    // aim and shoot
    if (f && this.cover <= 0) {
      const e = this.eye(), c = f.chest(), d = Math.hypot(c.x - e.x, c.z - e.z); this.look(yawTo(this.p, f.p), Math.atan2(c.y - e.y, d), this.lv.turn, dt); this.aimed += dt;
      if (this.aimed > 0 && this.rel <= 0 && Math.abs(wrap(yawTo(this.p, f.p) - this.yaw)) < 0.16) {
        if (this.pause > 0) this.pause -= dt;
        else if (this.cool <= 0) {
          this.cool = 60 / g.rpm * (g.auto ? 1.12 : this.gunId === 'sniper' ? 1.7 : 1.35); const run = Math.hypot(f.v.x, f.v.z), err = (this.lv.err * Math.exp(-this.aimed * this.lv.settle * 0.5) + this.lv.least + run * (this.lv.wild ? 0.3 : 0.16)) * 0.0175 * (this.gunId === 'sniper' ? (this.lv.wild ? 0.4 : 0.6) : 1);
          if (!this.burst || !g.auto) { this.off = this.fresh || Math.random() < this.lv.wild ? pick([-1, 1]) * rnd(0.9, 1.5) : 0; this.fresh = false; }   // the first shots at a new target always go beside it, then the burst walks in
          const n = g.pellets || 1, beside = Math.atan2(this.off * Math.max(0, 1 - this.burst / 7), Math.max(d, 1)); this.fireT = 0.12; this.ch.kick = 1; this.seen = 1.6; gunshot(g.sound, this.p); G.noise(this);
          for (let i = 0; i < n; i++) { const k = g.pellets ? err + 0.04 : err, yw = Math.atan2(-(c.x - e.x), -(c.z - e.z)) + beside + (Math.random() + Math.random() - 1) * k, pt = Math.atan2(c.y + 0.12 - e.y, d) + (Math.random() + Math.random() - 1) * k, D = { x: -Math.sin(yw) * Math.cos(pt), y: Math.sin(pt), z: -Math.cos(yw) * Math.cos(pt) }; G.shoot(this, e, D, g, { dmg: this.lv.dmg * (this.gunId === 'sniper' ? 0.8 : 1), from: { x: e.x + D.x * 0.8 + Math.cos(this.yaw) * 0.12, y: e.y - 0.42, z: e.z + D.z * 0.8 }, quiet: i > 0 }); }
          if (--this.mag <= 0) this.rel = g.reload * 1.25; if (++this.burst > (g.auto ? 4 + Math.random() * 6 : 1)) { this.burst = 0; this.pause = g.auto ? rnd(0.18, 0.5) : 0.05; }
        }
      }
    } else { const s = Math.hypot(this.v.x, this.v.z); if (this.hurtBy?.alive && this.lastHurt < 1.2) this.look(yawTo(this.p, this.hurtBy.p), 0, 7, dt); else if (s > 0.8) this.look(Math.atan2(-this.v.x, -this.v.z), 0, 7, dt); if (this.mag < g.mag * 0.5 && this.rel <= 0) this.rel = g.reload * 1.2; }
    this.seen -= dt; if ((this.stepT -= dt * (this.speed || 0)) < 0) { this.stepT = 2.1; sfx('step', this.p, 0.75); }
    this.draw(dt, { reload: this.rel > 0, aiming: !!f });
  }
}

// ---------------------------------------------------------------- bosses
const BOSS = {
  rugboss: { hp: 2600, scale: 2.1, speed: 3.6, keep: 0, moves: ['charge', 'slam', 'orb'], rate: 2.3, orb: { n: 5, fan: 0.16, v: 17, dmg: 15, r: 0.26, col: [2.6, 0.5, 2.6], hex: '#ff3df0', splash: 1.6 }, line: 'YOUR BAGS ARE MINE.' },
  neon: { hp: 3000, scale: 1.8, speed: 3.4, keep: 14, moves: ['orb', 'orb', 'blink', 'ring'], rate: 1.7, orb: { n: 3, fan: 0.09, v: 21, dmg: 17, r: 0.22, col: [0.5, 2, 3], hex: '#33d6ff', splash: 1.4, home: 1.5 }, line: 'I SEE EVERY WALLET IN THIS CITY.' },
  titan: { hp: 4000, scale: 2.2, speed: 2.7, keep: 9, moves: ['lob', 'lob', 'slam'], rate: 2.0, orb: { n: 3, fan: 0.22, v: 13, dmg: 20, r: 0.34, col: [1.2, 2.6, 0.2], hex: '#a6ff1f', splash: 2.4, pool: 5 }, line: 'BREATHE DEEP.' },
  drill: { hp: 5200, scale: 2.4, speed: 3.1, keep: 5, moves: ['charge', 'orb', 'slam', 'charge'], rate: 1.8, orb: { n: 4, fan: 0.07, v: 19, dmg: 22, r: 0.26, col: [3, 1.4, 0.3], hex: '#ff9a1f', splash: 2.6 }, line: 'DRILLING TO ZERO.' },
};
export class Boss extends Body {
  constructor(game, id, hard = 1) { const c = BOSS[id]; super(game, id, 1, { scale: c.scale }); this.c = c; this.boss = true; this.maxHp = this.hp = c.hp * hard; this.cool = 2.5; this.act = null; this.fireT = 0; this.line = c.line; this.i = 0; }
  spawn(s) { this.place(s); this.alive = true; this.ch.root.visible = true; this.shield = 0; this.g.bossIn(this); }
  target() { let b = null, d = 1e9; for (const f of this.foes()) { const k = Math.hypot(f.p.x - this.p.x, f.p.z - this.p.z) * (f.isPlayer || f.human ? 0.75 : 1); if (k < d) { d = k; b = f; } } return b; }
  update(dt) {
    if (!this.alive) return this.corpse(dt); const G = this.g, C = this.c, f = this.target(), rage = this.hp < this.maxHp * 0.4 ? 1.35 : 1; let want = { x: 0, z: 0 }, wind = 0; this.seen = 1;
    if (f) {
      const dx = f.p.x - this.p.x, dz = f.p.z - this.p.z, d = Math.hypot(dx, dz), e = this.eye(), sees = G.phys.sees(e, f.chest()) || G.phys.sees(e, f.eye()); if (!this.act || this.act.k !== 'charge') this.look(yawTo(this.p, f.p), sees ? Math.atan2(f.chest().y - e.y, d) : 0, 5, dt);
      if (this.act) {
        const a = this.act; a.t += dt; wind = a.t < a.w ? a.t / a.w : Math.max(0, 1 - (a.t - a.w) * 3);
        if (a.k === 'charge') { if (a.t < a.w) this.look(yawTo(this.p, f.p), 0, 6, dt); else { want = { x: -Math.sin(this.yaw) * 14 * rage, z: -Math.cos(this.yaw) * 14 * rage }; if (Math.random() < 0.5) G.fx.puff(this.p.x, 0.2, this.p.z, rnd(-1, 1), 1, rnd(-1, 1), 0.8, 0.8, [0.45, 0.4, 0.42], 0.5, 0, 1, 1); for (const o of this.foes()) if (!a.hit.has(o) && Math.hypot(o.p.x - this.p.x, o.p.z - this.p.z) < this.r + 1.3 && o.p.y < 2.5) { a.hit.add(o); G.hurt(o, 42, this, {}); if (o.isPlayer) { o.v.x += want.x * 0.8; o.v.z += want.z * 0.8; o.v.y = 4; o.grounded = false; G.shake(0.5); } else if (o.human) G.net?.ev('pu', o.nid, want.x * 0.8, want.z * 0.8); } if (a.t > a.w + 0.2 && this.speed < 3) a.t = 99; } if (a.t > a.w + 0.95) this.act = null; }
        else if (a.t >= a.w && !a.done) { a.done = 1; this[a.k](f); } if (this.act && a.t > a.w + 0.35 && a.k !== 'charge') this.act = null;
      } else {
        if ((this.repath -= dt) < 0) { this.repath = 0.8; d > C.keep || !sees ? this.goTo(f.p) : (this.path = null); } want = this.follow(C.speed * rage, dt); if (sees && d < C.keep) want = { x: Math.cos(this.yaw) * 1.6 * Math.sin(this.ch.t * 0.2), z: -Math.sin(this.yaw) * 1.6 * Math.sin(this.ch.t * 0.2) };
        if ((this.cool -= dt * rage) < 0) { let k = C.moves[this.i++ % C.moves.length]; if (d < 4.6 && C.moves.includes('slam')) k = 'slam'; else if (k === 'slam' && d > 7) k = C.moves.find(m => m !== 'slam' && m !== 'charge') || 'charge'; if (!sees && k !== 'blink') { this.cool = 0.3; } else { this.act = { k, t: 0, w: { charge: 0.75, slam: 0.6, blink: 0.3, ring: 0.7 }[k] || 0.45, hit: new Set() }; this.cool = C.rate * rnd(0.85, 1.2); if (k === 'charge' || k === 'slam') { sfx('roar_' + this.id, this.p, 0.8); bossSay(this.id, 'hey', this.p, 0.4); G.net?.ev('ro', G.net.id(this)); } } }
      }
    }
    if (f && !this.act && !G.phys.sees(this.eye(), f.chest()) && (this.speed || 0) < 0.4) { if ((this.lost = (this.lost || 0) + dt) > 5) { this.lost = 0; this.blink(f); } } else this.lost = 0;   // cannot get to the player: show up somewhere else
    this.walk(want, dt, this.act?.k === 'charge' ? 30 : 8); if ((this.stepT -= dt * (this.speed || 0)) < 0 && !CAST[this.id].hover) { this.stepT = 2.6; sfx('stomp', this.p, 1.4); const q = G.player; Math.hypot(q.p.x - this.p.x, q.p.z - this.p.z) < 10 && G.shake(0.08); }
    this.draw(dt, { windup: wind });
  }
  fan(f, n, fan, lob) {
    const o = this.c.orb, e = this.chest(), c = f.chest(), d = Math.hypot(c.x - e.x, c.z - e.z), lead = d / o.v * 0.55, tx = c.x + f.v.x * lead, tz = c.z + f.v.z * lead, y = Math.atan2(-(tx - e.x), -(tz - e.z)); sfx('orb', this.p, 1.3);
    for (let i = 0; i < n; i++) { const a = y + (i - (n - 1) / 2) * fan, t = Math.max(0.35, d / o.v), vy = lob ? (0.2 - e.y + 4.9 * t * t * 1.0) / t : (c.y - e.y) / t; this.g.projectile({ ...o, from: this, p: { x: e.x - Math.sin(a) * this.r, y: e.y, z: e.z - Math.cos(a) * this.r }, v: { x: -Math.sin(a) * o.v, y: vy, z: -Math.cos(a) * o.v }, grav: lob ? 9.8 : 0, target: f }); }
  }
  orb(f) { this.fan(f, this.c.orb.n, this.c.orb.fan); }
  lob(f) { this.fan(f, this.c.orb.n, this.c.orb.fan, true); }
  ring(f) { this.fan(f, 14, Math.PI * 2 / 14); }
  slam() { const at = { x: this.p.x, y: 0.1, z: this.p.z }, R = 7.5; this.g.slamFx(at.x, at.z, this.c.orb.hex); this.g.net?.ev('bs', this.g.net.id(this), at.x, at.z, this.c.orb.hex); for (const o of this.foes()) { const d = Math.hypot(o.p.x - this.p.x, o.p.z - this.p.z); if (d < R && o.p.y < 0.6) this.g.hurt(o, 40 * (1 - d / R * 0.6), this, {}); } }
  poof() { const c = this.chest(); this.g.fx.burst(c, 40, 6, 0.6, 0.25, this.c.orb.col, { drag: 2 }); this.g.net?.ev('bb', c.x, c.y, c.z, this.c.orb.col); }
  blink(f) { this.poof(); const s = this.g.map.hot.filter(h => { const d = Math.hypot(h.x - f.p.x, h.z - f.p.z); return d > 8 && d < 20 && this.nav().open[this.nav().cell(h.x, h.z)]; }); if (s.length) { const c = pick(s), n = this.nav(), q = n.pos(n.cell(c.x, c.z)); this.p.x = q.x; this.p.z = q.z; this.path = null; } this.poof(); sfx('orb', this.p, 1.5); }
}
