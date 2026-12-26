// Everything drawn on top of the 3D view.
import { GUNS } from './weapons.js';
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };

export class HUD {
  constructor() {
    this.e = Object.fromEntries(['hud', 'cross', 'hitm', 'mag', 'spare', 'gname', 'nades', 'hpfill', 'hpnum', 'hurt', 'feed', 'pops', 'banner', 'bossbar', 'bossname', 'bossfill', 'scope', 'prompt', 'time', 'sa', 'sb', 'fa', 'fb', 'mode', 'dirs', 'radar', 'streaks', 'rage', 'board', 'respawn', 'medal', 'aim', 'gname2'].map(k => [k, $(k)]));
    this.rx = this.e.radar.getContext('2d'); this.hm = 0; this.ban = 0; this.med = 0;
  }
  setMap(map) {                                                    // picture of the map for the radar
    this.map = map; const S = 8, c = this.bg = document.createElement('canvas'); c.width = map.bounds.x * 2 * S; c.height = map.bounds.z * 2 * S; const g = c.getContext('2d'); g.fillStyle = 'rgba(30,36,40,.9)'; g.fillRect(0, 0, c.width, c.height);
    for (const s of [...map.solids].sort((a, b) => a.y1 - b.y1)) if (!/roof/.test(s.mat) && s.y0 < 2.5 && s.y1 > 0.9) { g.fillStyle = s.y1 > 1.5 ? '#8a939c' : '#5b646c'; g.fillRect((s.x0 + map.bounds.x) * S, (s.z0 + map.bounds.z) * S, Math.max(3, (s.x1 - s.x0) * S), Math.max(3, (s.z1 - s.z0) * S)); }
    this.S = S;
  }
  show(v) { this.e.hud.hidden = !v; }
  hit(kind) { const h = this.e.hitm; h.className = kind; this.hm = kind === 'kill' ? 0.32 : 0.16; }
  pop(text, pts, big) { const d = document.createElement('div'); d.innerHTML = `${pts ? `<b>+${pts}</b> ` : ''}${esc(text)}`; if (big) d.className = 'big'; this.e.pops.prepend(d); while (this.e.pops.children.length > 5) this.e.pops.lastChild.remove(); setTimeout(() => d.remove(), 1700); }
  medal(t) { set(this.e.medal, t); this.e.medal.className = ''; void this.e.medal.offsetWidth; this.e.medal.className = 'on'; }
  banner(t, sub = '', d = 2.6, tone = '') { this.e.banner.innerHTML = `<h2>${esc(t)}</h2><p>${esc(sub)}</p>`; this.e.banner.className = 'on ' + tone; this.ban = d; }
  kill(k, v, how, mine) { const d = document.createElement('div'); d.className = mine ? 'mine' : ''; d.innerHTML = `<span class="t${k ? k.team : 1}">${esc(k ? k.name : this.map.name)}</span><i>${esc(how)}</i><span class="t${v.team}">${esc(v.name)}</span>`; this.e.feed.append(d); while (this.e.feed.children.length > 5) this.e.feed.firstChild.remove(); setTimeout(() => d.remove(), 5500); }
  chat(name, text, mine) { const d = document.createElement('div'); d.innerHTML = `<b${mine ? ' class="mine"' : ''}>${esc(name)}</b> ${esc(text)}`; const l = $('chatlog'); l.append(d); while (l.children.length > 6) l.firstChild.remove(); setTimeout(() => d.classList.add('old'), 9000); }
  damageFrom(a) { const d = document.createElement('i'); d.dataset.a = a; this.e.dirs.append(d); while (this.e.dirs.children.length > 6) this.e.dirs.firstChild.remove(); setTimeout(() => d.remove(), 1100); }
  clear() { for (const k of ['feed', 'pops', 'dirs']) this.e[k].innerHTML = ''; $('chatlog').innerHTML = ''; this.e.banner.className = ''; this.ban = 0; this.e.medal.className = ''; }
  board(G, on) {
    this.e.board.hidden = !on; if (!on) return; const row = a => `<tr class="${a.isPlayer ? 'me' : ''}"><td>${esc(a.name)}</td><td>${a.score}</td><td>${a.kills}</td><td>${a.deaths}</td></tr>`, t = (n, c) => `<table class="t${n}"><caption>${c}</caption><tr><th>NAME</th><th>SCORE</th><th>KILLS</th><th>DEATHS</th></tr>${G.actors.filter(a => a.team === n && !a.boss && (a.alive || !a.gone)).sort((a, b) => b.score - a.score).map(row).join('')}</table>`;
    this.e.board.innerHTML = t(0, 'XZILLA CREW') + t(1, 'SCAM SYNDICATE');
  }
  update(dt, G) {
    const P = G.player, E = this.e, g = P.gun, am = P.ammo[P.cur];
    // crosshair follows the real spread
    const sp = P.spread() * Math.PI / 180, px = Math.max(3, Math.tan(sp) / Math.tan(G.camera.fov * Math.PI / 360) * innerHeight / 2), op = P.alive && P.ads < 0.5 && !P.sprinting && P.melee <= 0 ? 1 - P.ads * 2 : 0; E.cross.style.opacity = op; E.cross.style.setProperty('--g', px.toFixed(1) + 'px'); E.scope.hidden = !(g.scope && P.ads > 0.88 && P.alive);
    this.hm -= dt; E.hitm.style.opacity = this.hm > 0 ? 1 : 0; if ((this.ban -= dt) < 0 && E.banner.className) E.banner.className = '';
    set(E.mag, String(am.mag)); set(E.spare, String(am.spare)); E.mag.className = am.mag <= g.mag * 0.25 ? 'low' : ''; set(E.gname, g.name); set(E.gname2, P.secret && P.cur !== P.secret ? `F  ${GUNS[P.secret].name}` : ''); set(E.nades, '◆'.repeat(P.nades) || '–');
    const h = Math.max(0, P.hp) / P.maxHp; E.hpfill.style.width = h * 100 + '%'; set(E.hpnum, String(Math.ceil(Math.max(0, P.hp)))); E.hurt.style.opacity = P.alive ? Math.min(1, (1 - Math.min(1, P.hp / 100)) * 1.15) : 0.9; E.rage.style.opacity = P.rage > 0 ? Math.min(1, P.rage) : 0;
    set(E.prompt, !P.alive ? '' : G.near ? `E  TAKE ${GUNS[G.near.id].name}` : P.reloading ? 'RELOADING' : am.mag <= 0 && am.spare <= 0 ? 'NO AMMO: PRESS 1 / 2' : am.mag <= g.mag * 0.25 ? 'R  RELOAD' : '');
    for (const d of E.dirs.children) d.style.transform = `rotate(${(P.yaw - d.dataset.a)}rad)`;
    if ((this.at = (this.at || 0) - dt) < 0) { this.at = 0.1; const o = P.eye(), d = P.dir(), w = G.phys.ray(o, d, 70); let m = w ? w.t : 70, n = ''; for (const a of G.actors) if (a.alive && a.team && !a.boss) { const h = a.hitBy(o, d, m); if (h) { m = h.t; n = a.name; } } set(E.aim, P.alive ? n : ''); }
    // match line
    const M = G.match; set(E.mode, M.kind === 'tdm' ? 'TEAM DEATHMATCH' : 'BOSS RUSH'); if (M.kind === 'tdm') { const t = Math.max(0, Math.ceil(M.time)); set(E.time, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`); set(E.sa, String(M.s[0])); set(E.sb, String(M.s[1])); E.fa.style.width = M.s[0] / M.goal * 100 + '%'; E.fb.style.width = M.s[1] / M.goal * 100 + '%'; }
    else { set(E.time, `WAVE ${M.wave}`); set(E.sa, '♥'.repeat(Math.max(0, M.lives)) || '0'); const n = G.actors.filter(a => a.team === 1 && a.alive).length + M.queue.length; set(E.sb, String(n)); E.fa.style.width = M.lives / (M.cap || 5) * 100 + '%'; E.fb.style.width = Math.min(1, n / Math.max(1, M.size)) * 100 + '%'; }
    const b = G.actors.find(a => a.boss && a.alive); E.bossbar.hidden = !b; if (b) { set(E.bossname, b.name); E.bossfill.style.width = b.hp / b.maxHp * 100 + '%'; }
    [...E.streaks.children].forEach((el, i) => { const s = G.STREAKS[i], ready = G.ready[i] > 0; el.className = ready ? 'ready' : ''; el.style.setProperty('--p', Math.min(1, ready ? 1 : P.streak / s.need)); });
    // radar: player in the middle, view direction up
    const c = this.rx, W = 200, z = 3.1, S = this.S; c.clearRect(0, 0, W, W); c.save(); c.beginPath(); c.arc(100, 100, 98, 0, 7); c.clip(); c.fillStyle = 'rgba(8,10,14,.72)'; c.fillRect(0, 0, W, W); c.translate(100, 100); c.rotate(P.yaw); c.scale(z / S, z / S); c.drawImage(this.bg, -(P.p.x + this.map.bounds.x) * S, -(P.p.z + this.map.bounds.z) * S); c.restore();
    c.save(); c.beginPath(); c.arc(100, 100, 98, 0, 7); c.clip(); const cs = Math.cos(P.yaw), sn = Math.sin(P.yaw);
    if (G.scan > 0) { const r = (1 - (G.scan % 2) / 2) * 110; c.strokeStyle = 'rgba(141,255,42,.5)'; c.lineWidth = 2; c.beginPath(); c.arc(100, 100, r, 0, 7); c.stroke(); }
    for (const a of G.actors) { if (a === P || !a.alive || (a.team === 1 && !(a.seen > 0) && !(G.scan > 0))) continue; const dx = (a.p.x - P.p.x) * z, dz = (a.p.z - P.p.z) * z; let x = dx * cs - dz * sn, y = dx * sn + dz * cs; const d = Math.hypot(x, y); if (d > 90) { if (a.team === 1 && !a.boss) continue; x *= 90 / d; y *= 90 / d; } c.fillStyle = a.team ? '#ff3b5c' : '#5cc8ff'; c.globalAlpha = a.team && !(G.scan > 0) ? Math.min(1, a.seen) : 1; c.beginPath(); c.arc(100 + x, 100 + y, a.boss ? 8 : 4.5, 0, 7); c.fill(); }
    c.globalAlpha = 1; for (const d of G.drops) { const dx = (d.p.x - P.p.x) * z, dz = (d.p.z - P.p.z) * z; c.fillStyle = '#ffd23d'; c.fillRect(98 + dx * cs - dz * sn, 98 + dx * sn + dz * cs, 4, 4); }
    // hidden things: only when close, or while SPIKE SCAN runs
    c.font = '900 17px sans-serif'; c.textAlign = 'center'; for (const f of G.finds) { const dx = (f.p.x - P.p.x) * z, dz = (f.p.z - P.p.z) * z, d = Math.hypot(dx, dz); if (d > 92 || (d > 14 * z && !(G.scan > 0))) continue; const x = 100 + dx * cs - dz * sn, y = 100 + dx * sn + dz * cs; if (f.id === 'ammo') { c.fillStyle = '#ffd23d'; c.fillRect(x - 4, y - 3, 8, 6); } else { c.fillStyle = GUNS[f.id].hex; c.fillText('?', x, y + 6); } }
    c.fillStyle = '#8dff2a'; c.beginPath(); c.moveTo(100, 91); c.lineTo(106, 107); c.lineTo(100, 103); c.lineTo(94, 107); c.fill(); c.restore();
  }
}
