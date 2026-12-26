// The human: mouse look, WASD, sprint, crouch, slide, jump, climb, weapons.
import { GUNS } from './weapons.js';
import { gunshot, sfx, bark } from './audio.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;

export class Player {
  constructor(game, view) { Object.assign(this, { g: game, view, isPlayer: true, id: 'xrider', name: 'YOU', team: 0, p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, r: 0.34, h: 1.8, yaw: 0, pitch: 0, kills: 0, deaths: 0, score: 0, alive: false, mx: 0, my: 0, seen: 0, slots: ['ar', 'pistol'] }); }
  eye() { return { x: this.p.x, y: this.p.y + this.eyeH, z: this.p.z }; }
  chest() { return { x: this.p.x, y: this.p.y + this.h * 0.62, z: this.p.z }; }
  hitBy(o, d, max) { const ox = o.x - this.p.x, oz = o.z - this.p.z, A = d.x * d.x + d.z * d.z || 1e-9, B = ox * d.x + oz * d.z, C = ox * ox + oz * oz - 0.1, D = B * B - A * C; if (D <= 0) return null; const t = (-B - Math.sqrt(D)) / A, y = o.y + d.y * t; return t > 0 && t < max && y > this.p.y && y < this.p.y + this.h ? { t, head: false } : null; }
  spawn(s, primary) {
    this.slots = [primary, 'pistol']; this.spin = 0; this.p.x = s.x; this.p.y = 0; this.p.z = s.z; this.v.x = this.v.y = this.v.z = 0; this.yaw = Math.atan2(s.x, s.z); this.pitch = 0; this.maxHp = 100; this.hp = 100; this.alive = true; this.lastHurt = 9; this.shield = 1.5; this.ads = 0; this.eyeH = 1.62; this.h = 1.8; this.grounded = true; this.slideT = 0; this.slideCd = 0; this.climb = null; this.cool = 0; this.cycle = 0; this.reloading = false; this.reloadT = 0; this.melee = 0; this.throwing = 0; this.bloom = 0; this.kx = 0; this.ky = 0; this.smooth = 0; this.roll = 0; this.nades = 2; this.air = 0; this.streak = 0; this.stepT = 0; this.crouchOn = false; this.coyote = 0; this.hspeed = 0; this.rage = 0;
    this.ammo = {}; for (const id of this.slots) this.ammo[id] = { mag: GUNS[id].mag, spare: GUNS[id].spare }; this.equip(primary);
  }
  get gun() { return GUNS[this.cur]; }
  equip(id) { if (this.cur === id && this.view.id === id && this.view.swap >= 1) return; this.cur = id; this.reloading = false; this.reloadT = 0; this.cool = 0.28; this.cycle = 0; this.view.show(id); sfx('swap', null, 0.6); }
  swap(n) { const s = this.slots, id = s[n ?? (s.indexOf(this.cur) + 1) % s.length]; if (this.alive && id) this.equip(id); }
  get secret() { return this.slots[2]; }                           // a hidden weapon found on the map, or nothing
  refill() {                                                       // an ammo box: everything full again
    let any = false; for (const id of this.slots) { const g = GUNS[id], a = this.ammo[id], s = g.secret && !g.spare ? 0 : g.spare; if (a.spare < s || (g.secret && !g.spare && a.mag < g.mag)) { any = true; a.spare = s; if (g.secret && !g.spare) a.mag = g.mag; } } if (this.nades < 2) { any = true; this.nades = 2; } return any;
  }
  get needsAmmo() { return this.nades < 2 || this.slots.some(id => { const g = GUNS[id], a = this.ammo[id]; return g.secret && !g.spare ? a.mag < g.mag * 0.7 : a.spare < g.spare; }); }
  give(id, mag = GUNS[id].mag, spare = GUNS[id].spare) { this.slots[2] = id; this.ammo[id] = { mag, spare }; this.cur = null; this.equip(id); }
  startReload() { const a = this.ammo[this.cur]; if (this.reloading || a.mag >= this.gun.mag || a.spare <= 0 || this.throwing > 0) return; this.reloading = true; this.reloadT = 0; this.snd = 0; bark('me_reload', null, 0.4, 9); }
  dir(spread = 0) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * spread * RAD, y = this.yaw + this.ky + Math.cos(a) * r, p = this.pitch + this.kx + Math.sin(a) * r; return { x: -Math.sin(y) * Math.cos(p), y: Math.sin(p), z: -Math.cos(y) * Math.cos(p) }; }
  spread() { const g = this.gun, mv = clamp(this.hspeed / 5, 0, 1.3), hip = g.hip * (1 + mv * 0.45 + (this.grounded ? 0 : 0.7) - (this.h < 1.5 ? 0.25 : 0)) + this.bloom; return hip + (g.ads * (1 + mv * 0.4) - hip) * Math.pow(this.ads, 1.5); }

  update(dt, K, mouse, sens) {
    const g = this.gun, G = this.g, ease = r => 1 - Math.exp(-r * dt);
    // look
    const zoom = 1 + (g.zoom - 1) * this.ads, s = sens * 0.0021 / zoom; this.mx = mouse.dx; this.my = mouse.dy; this.yaw -= mouse.dx * s; this.pitch = clamp(this.pitch - mouse.dy * s, -1.53, 1.53); mouse.dx = mouse.dy = 0;
    this.lastHurt += dt; this.shield -= dt; this.rage = Math.max(0, this.rage - dt); if (this.lastHurt > (this.rage ? 1 : 4.2) && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 42 * dt); if (!this.rage && this.maxHp > 100) { this.maxHp = 100; this.hp = Math.min(this.hp, 100); }
    // intent
    let f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), r = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0); const l = Math.hypot(f, r) || 1; f /= l; r /= l;
    const aim = mouse.right && !this.reloading && this.melee <= 0 && this.throwing <= 0 && this.view.swap > 0.7; this.sprinting = !!(K.ShiftLeft || K.ShiftRight) && f > 0.5 && !aim && !mouse.left && this.h > 1.6 && this.slideT <= 0 && this.melee <= 0;
    this.ads = clamp(this.ads + (aim ? dt : -dt * 1.25) / g.adsTime, 0, 1);
    // crouch and slide
    const fast = this.hspeed > 5.3; this.slideCd -= dt; if (K.hitC) { if (fast && this.grounded && this.slideCd <= 0 && f > 0) { this.slideT = 0.75; this.slideCd = 1.1; const sp = 9.4; this.v.x = -Math.sin(this.yaw) * sp; this.v.z = -Math.cos(this.yaw) * sp; sfx('slide', null, 0.8); this.crouchOn = true; } else this.crouchOn = !this.crouchOn; }
    this.sliding = this.slideT > 0; if (this.sliding) { this.slideT -= dt; if (!this.grounded) this.slideT = 0; if (this.slideT <= 0) this.crouchOn = !!K.KeyC; } if (this.crouchOn && (K.ShiftLeft && f > 0) && !this.sliding && !K.KeyC) this.crouchOn = false;
    const low = this.crouchOn || this.sliding, H = low ? 1.15 : 1.8; if (H < this.h) this.h = H; else if (this.h < H && !G.phys.hit(this.p.x, this.p.y + 0.01, this.p.z, this.r, H)) this.h = H;
    this.eyeH += ((this.h < 1.5 ? (this.sliding ? 0.88 : 1.02) : 1.62) - this.eyeH) * ease(13);
    // jump and climb
    this.coyote = this.grounded ? 0.1 : this.coyote - dt; if (K.hitSpace) this.wantJump = 0.12; this.wantJump = (this.wantJump || 0) - dt;
    if (this.wantJump > 0 && this.coyote > 0 && !this.climb) { if (this.h < 1.5) this.crouchOn = false; this.v.y = 5.6; this.grounded = false; this.coyote = 0; this.wantJump = 0; if (this.sliding) this.slideT = 0; sfx('step', null, 0.6); }
    if (!this.climb && K.Space && f > 0 && this.v.y < 3.6) {
      const dx = -Math.sin(this.yaw) * 0.62, dz = -Math.cos(this.yaw) * 0.62, w = G.phys.hit(this.p.x + dx, this.p.y + 0.15, this.p.z + dz, 0.12, 1.2);
      if (w) { const up = w.y1 - this.p.y; if (up > 0.35 && up < 1.65 && !G.phys.hit(this.p.x + dx * 1.15, w.y1 + 0.01, this.p.z + dz * 1.15, this.r, 1.1)) { this.climb = { t: 0, a: { ...this.p }, b: { x: this.p.x + dx * 1.15, y: w.y1, z: this.p.z + dz * 1.15 }, d: 0.22 + up * 0.16 }; sfx('slide', null, 0.35); } }
    }
    // move
    const wasY = this.p.y;
    if (this.climb) { const c = this.climb; c.t = Math.min(1, c.t + dt / c.d); const u = Math.min(1, c.t * 1.5), h = Math.max(0, (c.t - 0.45) / 0.55); this.p.y = c.a.y + (c.b.y - c.a.y) * u * (2 - u); this.p.x = c.a.x + (c.b.x - c.a.x) * h; this.p.z = c.a.z + (c.b.z - c.a.z) * h; this.v.x = this.v.y = this.v.z = 0; if (c.t >= 1) { this.climb = null; this.grounded = true; this.v.x = -Math.sin(this.yaw) * 3; this.v.z = -Math.cos(this.yaw) * 3; if (G.phys.hit(this.p.x, this.p.y + 0.01, this.p.z, this.r, 1.8)) { this.h = 1.15; this.crouchOn = true; } } }
    else {
      const top = (this.sprinting ? 7 : 4.9) * g.move * (low ? 0.52 : 1) * (1 - this.ads * 0.42) * (this.rage ? 1.2 : 1), wx = (-Math.sin(this.yaw) * f + Math.cos(this.yaw) * r) * top, wz = (-Math.cos(this.yaw) * f - Math.sin(this.yaw) * r) * top;
      const k = this.sliding ? 1.5 : this.grounded ? 13 : 2.6; if (this.sliding) { this.v.x *= 1 - ease(k); this.v.z *= 1 - ease(k); } else if (this.grounded || f || r) { this.v.x += (wx - this.v.x) * ease(k); this.v.z += (wz - this.v.z) * ease(k); }
      this.v.y -= 15 * (G.map.grav || 1) * dt; const air = !this.grounded; G.phys.move(this, dt, 0.5); if (air && this.grounded && this.landed > 2) { this.view.land = Math.min(1.6, this.landed / 6); sfx('land', null, Math.min(1, this.landed / 9)); if (this.landed > 12.5) G.hurt(this, (this.landed - 12.5) * 14, null, {}); } if (this.stepped) this.smooth -= this.stepped;
    }
    this.smooth *= Math.exp(-14 * dt); this.hspeed = Math.hypot(this.v.x, this.v.z); this.roll += ((this.sliding ? 0.06 : 0) - r * 0.012 - this.roll) * ease(8);
    if (this.grounded && !this.sliding && (this.stepT -= dt * this.hspeed) < 0) { this.stepT = this.sprinting ? 2.5 : 2.0; sfx('step', null, low ? 0.15 : this.sprinting ? 0.6 : 0.4); }

    // weapon handling
    this.cool -= dt; this.cycle = Math.max(0, this.cycle - dt * 2.1); this.melee = Math.max(0, this.melee - dt * 2.6); this.throwing = Math.max(0, this.throwing - dt * 2.4); this.bloom = Math.max(0, this.bloom - dt * 9); this.seen -= dt;
    const back = this.cool < 0.05 ? 7 : 1.5; this.kx *= Math.exp(-back * dt); this.ky *= Math.exp(-back * dt); const am = this.ammo[this.cur];
    if (K.hitR) this.startReload();
    if (this.reloading) { this.reloadT += dt / g.reload; if (!this.snd && this.reloadT > 0.14) { this.snd = 1; sfx(g.pump && !g.scope ? 'pump' : 'magout'); } if (this.snd === 1 && this.reloadT > 0.66) { this.snd = 2; sfx('magin'); } if (this.reloadT >= 1) { const n = Math.min(g.mag - am.mag, am.spare); am.mag += n; am.spare -= n; this.reloading = false; this.reloadT = 0; } }
    if (K.hitV && this.melee <= 0) { this.melee = 1; this.reloading = false; this.reloadT = 0; sfx('claw'); G.claw(this); }
    if (K.hitG && this.nades > 0 && this.throwing <= 0) { this.nades--; this.throwing = 1; this.reloading = false; this.reloadT = 0; sfx('pin'); bark('me_frag', null, 0.7, 5); const d = this.dir(), e = this.eye(); G.grenade(this, { x: e.x + d.x * 0.4, y: e.y, z: e.z + d.z * 0.4 }, { x: d.x * 17 + this.v.x * 0.5, y: d.y * 17 + 3.2, z: d.z * 17 + this.v.z * 0.5 }); }
    if (g.spin && mouse.left && !this.spin && am.mag > 0) sfx('spin'); if (g.spin) this.spin = clamp((this.spin || 0) + (mouse.left ? dt : -dt) / g.spin, 0, 1); else this.spin = 0;
    const trig = (g.auto ? mouse.left : mouse.hitLeft) && (!g.spin || this.spin >= 1); if (mouse.hitLeft) this.wantFire = 0.14; this.wantFire = (this.wantFire || 0) - dt;
    if ((trig || (!g.auto && this.wantFire > 0)) && this.cool <= 0 && this.melee <= 0.35 && this.throwing <= 0.3 && !this.climb && this.view.sp < 0.35) {
      if (am.mag <= 0) { if (mouse.hitLeft) sfx('dry'); this.startReload(); this.cool = 0.15; }
      else if (!this.reloading || am.mag > 0) {
        this.reloading = false; this.reloadT = 0; am.mag--; this.cool = 60 / g.rpm; this.wantFire = 0; this.shield = 0; if (g.pump) { this.cycle = 1.12; setTimeout(() => this.alive && sfx('pump', null, 0.8), 240); }
        const e = this.eye(), sp = this.spread(), m = this.muzzle(); gunshot(g.sound); this.view.fire(g); this.seen = 1.6; G.noise(this); G.fire(this, g, e, sp, m); G.fx.light(m, g.hex || '#ffb45a', g.secret ? 12 : 26);
        const a = 1 - this.ads * 0.25; this.kx += g.kick[0] * RAD * a * (0.85 + Math.random() * 0.3); this.pitch = clamp(this.pitch + g.kick[0] * RAD * 0.42 * a, -1.53, 1.53); this.ky += (Math.random() - 0.5) * 2 * g.kick[1] * RAD; this.yaw += (Math.random() - 0.5) * g.kick[1] * RAD; this.bloom = Math.min(3, this.bloom + (g.auto ? 0.42 : 0.9)); G.shake(g.pump || g.heavy ? 0.16 : 0.035);
        if (!g.secret || g.spin) { const c = Math.cos(this.yaw), z = Math.sin(this.yaw); G.fx.toss(G.fx.shells, m.x - this.dir().x * 0.5, m.y + 0.03, m.z - this.dir().z * 0.5, c * 2.2 + this.v.x, 2 + Math.random(), -z * 2.2 + this.v.z); }
      }
    }
    if (am.mag <= 0 && am.spare > 0 && this.cool <= 0 && (!mouse.left || g.secret)) this.startReload();
    if (g.secret && am.mag <= 0 && am.spare <= 0 && this.cool <= 0.15) { this.slots.length = 2; this.equip(this.slots[0]); G.hud.pop(`${g.name} IS EMPTY`, 0); }
  }
  muzzle() { const d = this.dir(), e = this.eye(), s = (1 - this.ads) * 0.13; return { x: e.x + d.x * 0.85 + Math.cos(this.yaw) * s, y: e.y + d.y * 0.85 - 0.05 - s * 0.6, z: e.z + d.z * 0.85 - Math.sin(this.yaw) * s }; }
}
