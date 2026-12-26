// Co-op with friends. The host's browser runs the match (bots, bosses, damage, score); friends send what they do and show what the host reports.
import * as T from 'three';
import { Body } from './bots.js';
import { gunshot, sfx, bark, bossSay } from './audio.js';
import { GUNS } from './weapons.js';

const V = 3, HZ = 15, LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), Q = new URLSearchParams(location.search);
const SERVER = (LOCAL && /^ws:\/\/(localhost|127\.0\.0\.1):\d+$/.test(Q.get('relay') || '') && Q.get('relay')) || 'wss://xzilla-neon-harbor.kombainain.workers.dev';
const SITE = LOCAL ? 'https://xzilla-memecoin.github.io/xzilla-neon-harbor/' : location.origin + location.pathname;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), v => ABC[v % ABC.length]).join('');
const WHY = { 4404: 'No room with that code. Check it with your friend.', 4409: 'That room is full.', 4410: 'The host closed the room.', 4426: 'You and the host have different versions of the game. Refresh the page (Ctrl + F5).', 4429: 'The connection was cut because it sent too much.' };
const r2 = v => Math.round(v * 100) / 100, num = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0), clean = s => String(s || '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12).toUpperCase();
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 5), codeFromLink = () => cleanCode(Q.get('room'));

class Clock {                                                      // the sender's match time, a little behind so there is always something to blend towards
  constructor() { this.t = null; }
  tick(dt) { if (this.t !== null) this.t += dt; }
  sync(t) { if (this.t === null || Math.abs(t - this.t) > 0.6) this.t = t; else this.t += (t - this.t) * 0.1; }
  get view() { return (this.t ?? 0) - 0.13; }
}

// Someone whose moves arrive over the network: a friend on the host's side, everybody on a friend's side.
export class Puppet extends Body {
  constructor(game, d, clock) {
    super(game, d.id, d.team, { name: d.name, gun: d.gun, tint: d.tint, scale: d.scale }); Object.assign(this, { nid: d.n, human: d.human, boss: d.boss, maxHp: d.hp, hp: d.hp, clock, buf: [], shield: 0, gunId: d.gun, fireT: 0, wait: 0, lastHurt: 9, rage: 0, fl: 0, wind: 0 });
    if (this.human) { this.ch.root.remove(this.tag); this.tag = nameTag(this.name); this.tag.position.y = 2.4; this.tag.visible = false; this.ch.root.add(this.tag); }
  }
  push(t, x, y, z, yaw, pitch, fl, wind = 0) { const l = this.buf.at(-1); if (l && t <= l.t) return; this.buf.push({ t, x, y, z, yaw, pitch }); if (this.buf.length > 20) this.buf.shift(); this.fl = fl; this.wind = wind; }
  revive() { this.alive = true; this.buf = []; this.v.x = this.v.y = this.v.z = 0; if (this.tag) this.tag.visible = true; this.ch.dead = 0; this.ch.root.visible = true; this.ch.root.rotation.set(0, 0, 0); this.ch.legs?.forEach(l => l.a.rotation.set(0, 0, 0)); }
  update(dt) {
    this.seen -= dt; this.fireT -= dt; this.shield -= dt; if (!this.alive) return this.corpse(dt);
    if (this.auth) { this.lastHurt += dt; if (this.rage > 0 && (this.rage -= dt) <= 0) { this.maxHp = 100; this.hp = Math.min(this.hp, 100); } if (this.lastHurt > (this.rage > 0 ? 1 : 4.2)) this.hp = Math.min(this.maxHp, this.hp + 42 * dt); }
    const B = this.buf, t = this.clock.view; while (B.length > 1 && B[1].t <= t) B.shift(); const a = B[0], b = B[1];
    if (a) {
      const s = b ? b.t - a.t : 1, jump = b && Math.hypot(b.x - a.x, b.z - a.z) > 5, k = b && !jump ? num((t - a.t) / s, 0, 1) : 0, e = 1 - Math.exp(-18 * dt), turn = (b || a).yaw - this.yaw;
      this.p.x = a.x + (b ? b.x - a.x : 0) * k; this.p.y = a.y + (b ? b.y - a.y : 0) * k; this.p.z = a.z + (b ? b.z - a.z : 0) * k; this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * e; this.pitch += ((b || a).pitch - this.pitch) * e;
      if (b && !jump) { this.v.x = (b.x - a.x) / s; this.v.y = (b.y - a.y) / s; this.v.z = (b.z - a.z) / s; } else this.v.x = this.v.y = this.v.z = 0;
    }
    this.speed = Math.min(9, Math.hypot(this.v.x, this.v.z)); this.crouch += ((this.fl & 32 ? 1 : 0) - this.crouch) * Math.min(1, dt * 10); if (this.fl & 8) this.seen = Math.max(this.seen, 0.3);
    if ((this.stepT -= dt * this.speed) < 0) { this.stepT = this.boss ? 2.6 : 2.1; if (this.id !== 'neon') sfx(this.boss ? 'stomp' : 'step', this.p, this.boss ? 1.4 : 0.75); }
    this.draw(dt, { reload: !!(this.fl & 4), aiming: !!(this.fl & 16), windup: this.wind });
  }
}
function nameTag(name) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.font = '900 54px "Segoe UI",sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,.75)'; g.fillStyle = '#8dff2a'; g.strokeText(name, 256, 62); g.fillText(name, 256, 62); g.beginPath(); g.moveTo(232, 84); g.lineTo(280, 84); g.lineTo(256, 116); g.closePath(); g.lineWidth = 6; g.stroke(); g.fill();
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, sizeAttenuation: false, transparent: true, fog: false, toneMapped: false })); s.scale.set(0.12, 0.03, 1); return s;
}

export const cleanTalk = s => (typeof s === 'string' ? s : '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);

export class Net {
  // ui: { room(state), gone(message) }
  constructor(game, opt, ui) { Object.assign(this, { g: game, opt, ui, peers: new Map(), out: [], by: new Map(), clock: new Clock(), acc: 0, nid: 0, me: 0, ended: false }); }
  open(code, host) {
    this.code = code; this.host = host; this.guest = !host; clearTimeout(this.slow); this.slow = setTimeout(() => this.fail('The game server does not answer. Try again in a moment.'), 9000);
    let ws; try { ws = this.ws = new WebSocket(`${SERVER}/room/${code}${host ? '?host' : ''}`); } catch (_) { return this.fail('Could not connect.'); }
    ws.onopen = () => { clearInterval(this.ping); this.ping = setInterval(() => ws.readyState === 1 && ws.send('p'), 20000); if (host) this.openT = setTimeout(() => this.ready(), 350); else ws.send(JSON.stringify({ k: 'hi', v: V, name: clean(this.opt.name), gun: this.opt.gun })); };
    ws.onmessage = e => { if (ws !== this.ws || e.data === 'q') return; let m, id = 0; try { if (host && e.data[0] !== '{') { id = +e.data[0]; m = JSON.parse(e.data.slice(1)); } else m = JSON.parse(e.data); } catch (_) { return; } if (m.k === 'bye') return this.bye(m.c); try { host ? this.fromFriend(id, m) : this.fromHost(m); } catch (err) { console.error(err); } };
    ws.onclose = e => { if (ws === this.ws) this.bye(e.code); };
  }
  create() { this.open(newCode(), true); }
  join(code) { this.open(cleanCode(code), false); }
  bye(c) { if (c === 4412) { clearTimeout(this.openT); const old = this.ws; this.ws = null; old.close(); return this.create(); } this.fail(WHY[c] || 'The connection was lost.'); }
  ready() { clearTimeout(this.slow); this.up = true; this.lobby(); }
  fail(msg) { if (this.ended) return; this.leave(); this.ui.gone(msg); }
  leave() { this.ended = true; clearTimeout(this.slow); clearTimeout(this.openT); clearInterval(this.ping); this.background(false); const w = this.ws; this.ws = null; try { w?.close(1000); } catch (_) {} }
  get link() { return `${SITE}?room=${this.code}`; }
  tell(m, to = '*') { if (this.ws?.readyState === 1) this.ws.send((this.host ? to : '') + JSON.stringify(m)); }
  ev(...e) { if (this.up && (this.guest || this.peers.size)) this.out.push(e); }
  say(t) { if (this.up) this.tell(this.host ? { k: 'say', i: 0, n: clean(this.opt.name) || 'XRIDER', t } : { k: 'say', t }); }
  id(a) { return a ? (a.nid ??= ++this.nid) : 0; }
  // keeps the match running while the window is hidden: browsers stop drawing hidden pages, and that would freeze everyone
  background(on) {
    if (!on) { this.timer?.terminate(); this.timer = null; return; } if (this.timer) return;
    const u = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 40)'])); this.timer = new Worker(u); URL.revokeObjectURL(u); this.timer.onmessage = () => { if (this.g.state === 'play' && performance.now() - this.g.last > 150) this.g.pulse(); };
  }

  // ---------------------------------------------------------------- host
  lobby() { if (!this.up) return; const s = { k: 'room', names: [clean(this.opt.name) || 'XRIDER', ...[...this.peers.values()].map(p => p.name)], mode: this.opt.mode, level: this.opt.level, map: this.opt.map }; if (this.host) { this.tell(s); this.ui.room(s); } }
  fromFriend(id, m) {
    const p = this.peers.get(id), G = this.g;
    if (m.k === 'hi') { if (m.v !== V) return this.tell({ k: 'bye', c: 4426 }, id); if (p) return; const q = { id, name: clean(m.name) || 'FRIEND ' + id, gun: GUNS[m.gun] && !GUNS[m.gun].secret ? m.gun : 'ar', clock: new Clock(), c: 0 }; this.peers.set(id, q); this.tell({ k: 'hi', id }, id); this.lobby(); if (G.state === 'play') { this.tell(this.startMsg(), id); G.addFriend(q); G.fill(); } return; }
    if (!p) return; if (m.k === 'left') { this.peers.delete(id); if (p.actor) G.removeFriend(p); this.lobby(); if (G.state === 'play') G.hud.banner(`${p.name} LEFT`, '', 2); return; }
    if (m.k === 'gun') { if (GUNS[m.gun] && !GUNS[m.gun].secret) p.gun = m.gun; return; }
    if (m.k === 'say') { const t = cleanTalk(m.t), now = performance.now(); p.said = (p.said || []).filter(x => now - x < 5000); if (!t || p.said.length >= 6) return; p.said.push(now); this.tell({ k: 'say', i: id, n: p.name, t }); G.heardChat(p.name, t); return; }   // at most six lines in five seconds
    const a = p.actor; if (m.k !== 'p' || !a || G.state !== 'play' || m.c !== p.c) return;
    if (a.alive) { const s = m.p; p.clock.sync(num(m.t, 0, 1e7)); a.push(num(m.t, 0, 1e7), num(s[0], -39, 39), num(s[1], 0, 30), num(s[2], -29, 29), num(s[3], -1e4, 1e4), num(s[4], -1.6, 1.6), s[5] | 0); if (GUNS[s[6]] && s[6] !== a.gunId) { a.gunId = s[6]; a.ch.hold(s[6]); this.ev('g', this.id(a), s[6]); } } a.score = num(s0(m.p[7]), 0, 1e7);
    for (const e of (m.e || []).slice(0, 60)) this.deed(a, e);
  }
  deed(a, e) {                                                     // something a friend did, checked and carried out here
    const G = this.g, v = i => ({ x: num(e[i], -200, 200), y: num(e[i + 1], -20, 200), z: num(e[i + 2], -200, 200) }); if (!a.alive) return;
    if (e[0] === 's' && GUNS[e[2]]) { this.showShot(a, e); this.ev('s', this.id(a), e[2], ...e.slice(3, 9).map(x => r2(num(x, -200, 200))), e[9] | 0); a.shield = 0; G.noise(a); }
    else if (e[0] === 'h') { const t = G.actors.find(o => o.nid === e[1]); if (t && t.team !== a.team) G.hurt(t, num(e[2], 0, 480), a, e[5] ? { how: 'CLAW' } : { head: !!e[3], gun: GUNS[a.gunId].name, dist: num(e[4], 0, 200) }); }
    else if (e[0] === 'n') G.grenade(a, v(1), v(4), KINDS.includes(e[7]) ? e[7] : 'frag');
    else if (e[0] === 't') { const f = G.finds.find(f => f.n === e[1]); if (f && Math.hypot(f.p.x - a.p.x, f.p.z - a.p.z) < 4) G.take(f, a, GUNS[e[2]]?.secret ? [e[2], num(e[3], 0, GUNS[e[2]].mag), num(e[4], 0, GUNS[e[2]].spare)] : null); }
    else if (e[0] === 'st') G.strike({ x: num(e[1], -60, 60), z: num(e[2], -60, 60) }, a);
    else if (e[0] === 'r') { a.rage = 14; a.maxHp = a.hp = 260; }
    else if (e[0] === 'f') G.hurt(a, num(e[1], 0, 300), null, {});
  }
  def(a) { return { n: this.id(a), id: a.id, team: a.team, name: a.isPlayer ? clean(this.opt.name) || 'XRIDER' : a.name, gun: a.isPlayer ? a.cur : a.gunId, tint: a.tint || 0, scale: a.scale || 1, boss: a.boss, hp: Math.round(a.maxHp || 100), human: a.isPlayer || a.human ? 1 : 0, peer: a.isPlayer ? 0 : a.peer?.id }; }
  startMsg() { return { k: 'start', kind: this.g.match.kind, map: this.g.map.id, finds: this.g.finds.map(f => [f.n, f.id, f.p.x, f.p.y, f.p.z, f.mag, f.spare]), defs: [...this.by.values()].filter(a => this.g.actors.includes(a)).map(a => this.def(a)) }; }
  began() { this.by.clear(); this.out.length = 0; this.tell(this.startMsg()); this.background(this.peers.size > 0); }
  match() { const M = this.g.match; return M.kind === 'tdm' ? [M.s[0], M.s[1], r2(M.time)] : [M.wave, M.lives, M.queue.length, M.size, M.cap]; }
  report() {
    const G = this.g, d = [], rm = [], P = G.player; for (const a of G.actors) if (!this.by.has(this.id(a))) { this.by.set(a.nid, a); d.push(this.def(a)); } for (const [n, a] of this.by) if (!G.actors.includes(a)) { this.by.delete(n); rm.push(n); }
    const a = G.actors.map(a => { const low = a.isPlayer ? (a.h < 1.5 ? 32 : 0) : (a.fl & 32) || (a.crouch > 0.5 ? 32 : 0), rel = a.isPlayer ? a.reloading : a.human ? a.fl & 4 : a.rel > 0; return [a.nid, r2(a.p.x), r2(a.p.y), r2(a.p.z), r2(a.isPlayer ? a.yaw + a.ky : a.yaw), r2(a.pitch), Math.ceil(a.hp), (a.alive ? 1 : 0) | (rel ? 4 : 0) | (a.seen > 0 ? 8 : 0) | low, r2(a.act ? (a.act.t < a.act.w ? a.act.t / a.act.w : Math.max(0, 1 - (a.act.t - a.act.w) * 3)) : 0), a.kills, a.deaths, a.score]; });
    if (P.cur !== this.held) { this.held = P.cur; this.out.push(['g', this.id(P), P.cur]); } this.tell({ k: 's', t: r2(G.t), d, e: this.out.splice(0), a, rm, m: this.match() });
  }

  // ---------------------------------------------------------------- friend
  fromHost(m) {
    const G = this.g;
    if (m.k === 'hi') { this.me = m.id; this.up = true; clearTimeout(this.slow); } else if (m.k === 'room') { this.ui.room(m); if (m.over && G.state !== 'menu') G.toMenu(); }
    else if (m.k === 'say') { const t = cleanTalk(m.t); if (t && m.i !== this.me) G.heardChat(clean(m.n) || 'FRIEND', t); }
    else if (m.k === 'start') { this.by.clear(); this.out.length = 0; this.clock.t = null; G.startFriend(m.kind, m.map); for (const f of m.finds || []) G.addFind(...f.map(v => v ?? undefined)); this.background(true); this.meet(m.defs); } else if (m.k === 's' && (G.state === 'play')) this.news(m);
  }
  meet(defs) { const G = this.g; for (const d of defs) { if (this.by.has(d.n)) continue; if (d.peer === this.me) { G.player.nid = d.n; this.by.set(d.n, G.player); continue; } const a = new Puppet(G, d, this.clock); this.by.set(d.n, a); G.actors.push(a); if (d.boss) G.bossIn(a); } }
  news(m) {
    const G = this.g, P = G.player; this.clock.sync(m.t); this.meet(m.d); for (const e of m.e) { this.event(e); if (G.state !== 'play') return; }
    for (const [n, x, y, z, yaw, pitch, hp, fl, wind, kills, deaths, score] of m.a) { const a = this.by.get(n); if (!a) continue; a.kills = kills; a.deaths = deaths; if (a === P) { if (P.alive && fl & 1) P.hp = Math.min(P.maxHp, hp); continue; } a.hp = hp; a.score = score; if (fl & 1 && !a.alive) a.revive(); else if (!(fl & 1) && a.alive) a.die(null); if (fl & 1) a.push(m.t, x, y, z, yaw, pitch, fl, wind); }
    for (const n of m.rm) { const a = this.by.get(n); if (a && a !== P) { a.alive = false; a.remove(); G.actors.splice(G.actors.indexOf(a), 1); } this.by.delete(n); }
    const M = G.match, q = m.m; if (M.kind === 'tdm') { M.s = [q[0], q[1]]; M.time = q[2]; } else { M.wave = q[0]; M.lives = q[1]; M.queue.length = q[2]; M.size = q[3]; M.cap = q[4]; }
  }
  event(e) {
    const G = this.g, P = G.player, a = this.by.get(e[1]);
    switch (e[0]) {
      case 's': if (a && a !== P) this.showShot(a, e); break;
      case 'k': { const v = this.by.get(e[1]), by = this.by.get(e[2]); if (v && v.alive) G.kill(v, by, e[3]); break; }
      case 'H': if (a === P && P.alive) { const by = this.by.get(e[3]); P.lastHurt = 0; sfx('hurt', null, 0.7); G.shake(Math.min(0.35, e[2] / 90)); if (by && by !== P) G.hud.damageFrom(Math.atan2(-(by.p.x - P.p.x), -(by.p.z - P.p.z))); } break;
      case 'sp': if (a === P) { this.c = e[4]; P.spawn({ x: e[2], z: e[3] }, this.opt.gun); G.back(); } break;
      case 'g': if (a && a !== P && GUNS[e[2]]) { a.gunId = e[2]; a.ch.hold(e[2]); } break;
      case 'n': if (a && a !== P) G.grenade(a, { x: e[2], y: e[3], z: e[4] }, { x: e[5], y: e[6], z: e[7] }, e[8]); break;
      case 'fw': G.addFind(...e.slice(1)); break;
      case 'ft': { const i = G.finds.findIndex(f => f.n === e[1]); if (i >= 0) { G.scene.remove(G.finds[i].m); G.finds.splice(i, 1); } if (this.by.get(e[2]) === P) G.got(e[3], e[4] ?? undefined, e[5] ?? undefined); break; }
      case 'hm': if (a === P) { G.hud.hit(''); sfx('hit', null, 0.7); } break;
      case 'st': if (a && a !== P) G.strike({ x: e[2], z: e[3] }, a); break;
      case 'o': if (a) { G.projectile({ ...e[2], from: a, target: this.by.get(e[3]) }); if (G.t - (this.orbT ?? -1) > 0.1 || G.t < this.orbT) { this.orbT = G.t; sfx('orb', a.p, 1.3); } } break;
      case 'bs': if (a) G.slamFx(e[2], e[3], e[4]); break;
      case 'bb': G.fx.burst({ x: e[1], y: e[2], z: e[3] }, 40, 6, 0.6, 0.25, e[4], { drag: 2 }); sfx('orb', { x: e[1], z: e[3], y: e[2] }, 1.5); break;
      case 'ro': if (a) { sfx('roar_' + a.id, a.p, 0.8); bossSay(a.id, 'hey', a.p, 0.4); } break;
      case 'pu': if (a === P && P.alive) { P.v.x += e[2]; P.v.z += e[3]; P.v.y = 4; P.grounded = false; G.shake(0.5); } break;
      case 'd': G.drop({ x: e[1], z: e[2] }); break;
      case 'w': G.waveCall(e[1], e[2], e[3], e[4]); break;
      case 'c': G.cleared(); break;
      case 'end': G.finish(e[1], e[2]); break;
    }
  }
  tellSelf() {
    const P = this.g.player; if (this.c === undefined) return;
    this.tell({ k: 'p', t: r2(this.g.t), c: this.c, p: [r2(P.p.x), r2(P.p.y), r2(P.p.z), r2(P.yaw + P.ky), r2(P.pitch + P.kx), (P.reloading ? 4 : 0) | (P.h < 1.5 ? 32 : 0), P.cur, P.score], e: this.out.splice(0) });
  }

  // ---------------------------------------------------------------- both
  showShot(a, e) { const f = { x: +e[3], y: +e[4], z: +e[5] }, to = { x: +e[6], y: +e[7], z: +e[8] }, k = { rail: 'rail', volt: 'volt', flame: 'flame' }[e[2]]; k ? this.g.trace(k, f, to) : this.g.fx.tracer(f, to); gunshot(GUNS[e[2]].sound, a.p); a.ch.kick = 1; a.fireT = 0.12; if (a.team === 1) bark('scam_see', a.p, 0.04, 8); a.seen = 1.6; if (e[9]) this.g.fx.burst(to, 5, 3, 0.3, 0.05, e[9] === 2 ? [2.4, 0.5, 2.2] : [1.4, 1.2, 0.9], { g: 8 }); }
  shot(from, gun, o, at, hit) { if (!this.up || (this.guest && !from.isPlayer)) return; const v = [gun, r2(o.x), r2(o.y), r2(o.z), r2(at.x), r2(at.y), r2(at.z), hit]; this.guest ? this.ev('s', 0, ...v) : this.ev('s', this.id(from), ...v); }
  tick(dt) { if (!this.up || this.g.state !== 'play') return; this.clock.tick(dt); for (const p of this.peers.values()) p.clock.tick(dt); if ((this.acc += dt) < 1 / HZ) return; this.acc = Math.min(this.acc - 1 / HZ, 1 / HZ); this.host ? this.peers.size && this.report() : this.tellSelf(); }
}
const KINDS = ['frag', 'rocket', 'sticky', 'hole'];
const s0 = v => +v || 0;
