// Match rules, damage, killstreaks, input and the frame loop.
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildMap, MAPS } from './map.js';
import { Physics } from './physics.js';
import { buildWorld } from './world.js';
import { FX } from './fx.js';
import { GUNS, ViewModel, loadGuns } from './weapons.js';
import { Player } from './player.js';
import { Soldier, Boss, LEVELS, ALLY } from './bots.js';
const CREW = 4, NPCS = [['HODLER', 'hodler', 'ar'], ['SPIKE', 'xrider', 'smg', 1], ['DIAMOND', 'hodler', 'sniper']];   // the player's team is always four
import { loadModels } from './characters.js';
import { Showcase } from './showcase.js';
import { HUD } from './hud.js';
import { SECRETS, hideouts, findModel } from './finds.js';
import { Net, Puppet, cleanCode, codeFromLink, cleanTalk } from './net.js';
import { initAudio, setVolume, setEar, setPlace, sfx, gunshot, say, bark, bossSay, heard } from './audio.js';

const $ = id => document.getElementById(id), TEST = new URLSearchParams(location.search).has('test'), pick = a => a[Math.floor(Math.random() * a.length)];
const store = { get: () => { try { return JSON.parse(localStorage.xzfps || '{}'); } catch (_) { return {}; } }, set: o => { try { localStorage.xzfps = JSON.stringify(o); } catch (_) {} } };
const opt = { mode: 'tdm', map: 'harbor', gun: 'ar', level: 'normal', sens: 1, fov: 80, vol: 0.7, gfx: 'high', xp: 0, name: '', ...store.get() };
const save = () => store.set(opt);

class Game {
  constructor() {
    this.STREAKS = [{ key: '3', name: 'SPIKE SCAN', need: 3 }, { key: '4', name: 'CLAW STRIKE', need: 5 }, { key: '5', name: 'KAIJU RAGE', need: 8 }];
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(opt.fov, 1, 0.08, 600); this.camera.rotation.order = 'YXZ';
    const r = this.renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; $('view').append(r.domElement);
    this.setMap('harbor'); this.fx = new FX(this.scene, this.phys);
    // the gun lives in its own scene so it never pokes into walls
    this.gunScene = new T.Scene(); this.gunScene.environment = this.scene.environment; this.gunScene.environmentIntensity = 0.9; this.gunCam = new T.PerspectiveCamera(52, 1, 0.01, 10); const l = new T.DirectionalLight('#ffd0a0', 2.4); l.position.set(-1.5, 2, 1.2); this.gunScene.add(l, new T.HemisphereLight('#b9b4ff', '#4a3a40', 0.9)); this.view = new ViewModel(this.gunScene);
    this.composer = new EffectComposer(r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); const a = this.mainPass = new RenderPass(this.scene, this.camera), b = this.gunPass = new RenderPass(this.gunScene, this.gunCam); b.clear = false; b.clearDepth = true; this.bloom = new UnrealBloomPass(new T.Vector2(4, 4), 0.38, 0.5, 0.8); this.composer.addPass(a); this.composer.addPass(b); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    this.hud = new HUD(); this.hud.setMap(this.map); this.player = new Player(this, this.view); this.actors = []; this.drops = []; this.shots = []; this.nades = []; this.pools = []; this.finds = []; this.later = []; this.ready = [0, 0, 0]; this.scan = 0; this.hunt = 0.55; this.trauma = 0; this.state = 'menu'; this.match = { kind: 'tdm', s: [0, 0], goal: 1, time: 0, queue: [] };
    this.keys = {}; this.mouse = { dx: 0, dy: 0, left: false, right: false, hitLeft: false }; this.t = 0; this.last = performance.now();
    this.orbMat = {}; this.orbGeo = new T.IcosahedronGeometry(1, 2); this.dropGeo = new T.BoxGeometry(0.34, 0.2, 0.22); this.dropMat = new T.MeshStandardMaterial({ color: '#3f5a2a', emissive: '#8dff2a', emissiveIntensity: 0.55, roughness: 0.5 }); this.nadeMat = new T.MeshStandardMaterial({ color: '#2a3a1c', emissive: '#8dff2a', emissiveIntensity: 0.4 });
    this.stage = new Showcase(this.scene.environment, opt.gun);
    this.input(); this.menu(); this.screen('menu'); this.resize(); addEventListener('resize', () => this.resize()); r.compile(this.scene, this.camera); requestAnimationFrame(() => this.frame());
  }
  get live() { return this.state === 'play' && !this.paused; }      // the player is in control
  resize() { const w = innerWidth, h = innerHeight, hi = opt.gfx === 'high', pr = hi ? Math.min(devicePixelRatio, 1.5) : Math.min(devicePixelRatio, 1) * 0.85; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h); this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.camera.aspect = this.gunCam.aspect = w / h; this.gunCam.updateProjectionMatrix(); this.camera.updateProjectionMatrix(); this.fx.pts.material.uniforms.h.value = h * pr * 0.75; this.bloom.enabled = hi; this.stage.fit(w, h); this.world.sun.castShadow = hi || opt.gfx === 'medium'; }

  setMap(id) {                                                     // swaps the whole place: layout, paths, looks, radar
    setPlace(id);
    if (!MAPS[id]) id = 'harbor'; if (this.map?.id === id) return; this.world?.dispose(); this.map = buildMap(id); this.phys = new Physics(this.map); this.world = buildWorld(this.map, this.scene, this.renderer); if (!this.fx) return;
    this.fx.phys = this.phys; this.fx.dec.count = this.fx.dn = 0; this.hud.setMap(this.map); this.gunScene.environment = this.scene.environment; this.world.sun.castShadow = opt.gfx !== 'low'; this.renderer.compile(this.scene, this.camera);
  }
  // for the menu: shows the loading screen first, because building a map freezes the page for a moment
  bossIn(b) { sfx('roar_' + b.id, null, 1); this.later.push({ t: 1.7, f: () => bossSay(b.id, 'in', null) }); }
  nextMap() {                                                      // random: never the same map twice in a row, and all of them before one comes back
    const all = Object.keys(MAPS), other = l => l.filter(k => k !== opt.played); let id = opt.map, left = (Array.isArray(opt.left) ? opt.left : all).filter(k => MAPS[k]); if (!other(left).length) left = all;
    if (id === 'random') id = pick(other(left)); opt.left = left.filter(k => k !== id); opt.played = id; save(); return id;
  }
  async loadMap(id) { if (this.map.id === id) return; $('load').textContent = `LOADING ${MAPS[id].name}…`; $('load').hidden = false; await new Promise(r => setTimeout(r, 40)); this.setMap(id); $('load').hidden = true; }

  // ---------------------------------------------------------------- input
  input() {
    const K = this.keys, M = this.mouse, el = this.renderer.domElement;
    addEventListener('keydown', e => { if (!this.live || this.typing) return; if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); if (!e.repeat) this.chat(true); return; } if (['Tab', 'Space', 'F1', 'F3', 'Quote', 'Slash', 'ArrowUp', 'ArrowDown'].includes(e.code) || (e.ctrlKey && e.code !== 'KeyC')) e.preventDefault(); if (e.repeat) return; K[e.code] = 1; const h = { KeyC: 'hitC', Space: 'hitSpace', KeyR: 'hitR', KeyV: 'hitV', KeyG: 'hitG', KeyE: 'hitE' }[e.code]; if (h) K[h] = 1; if (e.code === 'Digit1') this.player.swap(0); if (e.code === 'Digit2') this.player.swap(1); if (e.code === 'KeyF') this.player.swap(2); if (e.code === 'KeyQ') this.player.swap(); const n = ['Digit3', 'Digit4', 'Digit5'].indexOf(e.code); if (n >= 0) this.useStreak(n); });
    addEventListener('keyup', e => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; M.left = M.right = false; });
    addEventListener('mousemove', e => { if (!this.live || (!TEST && document.pointerLockElement !== el)) return; if (Math.abs(e.movementX) < 600 && Math.abs(e.movementY) < 600) { M.dx += e.movementX; M.dy += e.movementY; } });
    addEventListener('mousedown', e => { if (!this.live) return; if (this.typing) return e.preventDefault(); if (!TEST && document.pointerLockElement !== el) return this.lock(); if (e.button === 0) M.left = M.hitLeft = true; if (e.button === 2) M.right = true; });
    addEventListener('mouseup', e => { if (e.button === 0) M.left = false; if (e.button === 2) M.right = false; }); addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { if (this.state === 'play' && !this.wheelT) { this.player.swap(); this.wheelT = 0.25; } }, { passive: true });
    const ci = $('chatin'); ci.onblur = () => this.chat(false); ci.onkeydown = e => { e.stopPropagation(); if (e.isComposing || e.repeat && e.key === 'Enter') return; if (e.key === 'Tab') e.preventDefault(); if (e.key === 'Escape') this.chat(false); if (e.key === 'Enter') { e.preventDefault(); const t = cleanTalk(ci.value), now = performance.now(); this.said = (this.said || []).filter(x => now - x < 5500); if (t && this.said.length >= 6) return this.hud.pop('SLOW DOWN A LITTLE', 0); if (t && this.net) { this.said.push(now); this.net.say(t); this.hud.chat('YOU', t, true); } this.chat(false); } };
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.state === 'play' && !TEST) this.pause(); });
    addEventListener('beforeunload', e => { if (this.state === 'play' && !TEST) e.preventDefault(); });
  }
  async lock() { if (TEST) return true; try { await this.renderer.domElement.requestPointerLock({ unadjustedMovement: true }); return true; } catch (e) { if (e.name === 'NotSupportedError') try { await this.renderer.domElement.requestPointerLock(); return true; } catch (_) {} return false; } }

  // ---------------------------------------------------------------- menus
  menu() {
    const seg = (name, key) => document.querySelectorAll(`[data-${name}]`).forEach(b => { const v = b.dataset[name], on = () => document.querySelectorAll(`[data-${name}]`).forEach(x => x.setAttribute('aria-pressed', x.dataset[name] === String(opt[key]))); b.onclick = () => { initAudio(); sfx('ui'); opt[key] = v; save(); on(); if (key === 'mode' || key === 'level' || key === 'map') this.net?.lobby(); if (key === 'gun') { if (this.net?.guest) this.net.tell({ k: 'gun', gun: v }); } if (key === 'gfx') this.resize(); if (key === 'gun') { this.gunCard(); this.stage.arm(v); } }; on(); });
    document.querySelectorAll('.maps').forEach(e => { e.innerHTML = Object.keys(MAPS).map(k => `<button data-map="${k}">${MAPS[k].name.split(' ').map(w => w[0] + w.slice(1).toLowerCase()).join(' ')}</button>`).join('') + '<button data-map="random">Random</button>'; }); if (!MAPS[opt.map] && opt.map !== 'random') opt.map = 'harbor'; seg('map', 'map'); seg('mode', 'mode'); seg('gun', 'gun'); seg('level', 'level'); seg('gfx', 'gfx'); this.gunCard(); this.rank();
    for (const [id, key, f] of [['sens', 'sens', v => (+v).toFixed(2)], ['fov', 'fov', v => v + '°'], ['vol', 'vol', v => Math.round(v * 100) + '%']]) { const i = $(id), o = $(id + 'v'); i.value = opt[key]; o.textContent = f(opt[key]); i.oninput = () => { opt[key] = +i.value; o.textContent = f(i.value); save(); if (key === 'vol') setVolume(opt.vol); }; }
    $('play').onclick = () => this.start(); $('again').onclick = () => this.start(); $('resume').onclick = () => this.resume(); $('quit').onclick = () => { if (this.net?.guest) this.leaveRoom(); else this.toMenu(); }; $('tomenu').onclick = () => this.toMenu(); this.roomMenu();
    $('streaks').innerHTML = this.STREAKS.map(s => `<div><kbd>${s.key}</kbd><span>${s.name}</span></div>`).join('');
  }
  gunCard() { const g = GUNS[opt.gun]; $('gcard').innerHTML = `<h3>${g.name}</h3><p>${g.type}</p>` + ['DAMAGE', 'FIRE RATE', 'RANGE', 'MOBILITY'].map((n, i) => `<div class="bar"><span>${n}</span><i style="--v:${g.bars[i]}%"></i></div>`).join(''); }
  rank() { const l = Math.floor(Math.sqrt(opt.xp / 400)) + 1, a = (l - 1) ** 2 * 400, b = l ** 2 * 400; $('rank').textContent = `RANK ${l}`; $('xpfill').style.width = (opt.xp - a) / (b - a) * 100 + '%'; $('xpt').textContent = `${opt.xp - a} / ${b - a} XP`; }
  screen(id) { for (const s of ['menu', 'pause', 'end', 'room']) $(s).hidden = s !== id; $('settings').hidden = !id || id === 'end'; if (id && id !== 'end') $(id).querySelector('.slot').append($('settings')); }
  // chat: Enter opens the line, Enter sends it, Esc closes it. The player stands still meanwhile
  chat(on) {
    if (on && !this.net) return this.hud.pop('CHAT WORKS WHEN YOU PLAY WITH A FRIEND', 0); if (!!this.typing === on) return; this.typing = on; const i = $('chatin'); i.value = ''; i.hidden = !on; $('chat').className = on ? 'on' : '';
    if (on) { for (const k in this.keys) this.keys[k] = 0; this.mouse.left = this.mouse.right = false; i.focus(); } else i.blur();
  }
  heardChat(name, text) { if (this.state !== 'play') return; this.hud.chat(name, text); sfx('ui', null, 1.6); }
  pause() { if (!this.live) return; this.chat(false); if (this.net) this.paused = true; else this.state = 'pause'; $('pnote').textContent = this.net ? 'The match keeps running while this menu is open.' : ''; this.screen('pause'); for (const k in this.keys) this.keys[k] = 0; this.mouse.left = this.mouse.right = false; $('board').hidden = true; }
  async resume() { initAudio(); if (await this.lock()) { this.screen(null); if (this.paused) this.paused = false; else { this.state = 'play'; this.last = performance.now(); } } else $('pnote').textContent = 'The browser needs a second. Click RESUME again.'; }
  toMenu() { this.state = 'menu'; this.paused = false; if (this.net?.host) { this.net.background(false); this.net.tell({ k: 'room', over: 1, ...this.roomState }); } if (document.pointerLockElement) document.exitPointerLock(); this.wipe(); this.hud.show(false); this.screen(this.net ? 'room' : 'menu'); this.rank(); }
  wipe() { this.chat(false); for (const a of this.actors) if (!a.isPlayer) a.remove(); for (const l of [this.drops, this.shots, this.nades, this.pools, this.finds]) { l.forEach(o => this.scene.remove(o.m)); l.length = 0; } this.actors = []; this.later = []; this.hud.clear(); }

  // ---------------------------------------------------------------- match
  fresh() { this.wipe(); const P = this.player; P.kills = P.deaths = P.score = 0; P.best = 0; P.heads = 0; this.actors = [P]; this.ready = [0, 0, 0]; this.scan = 0; this.multi = 0; this.t = 0; this.asked = 0; this.near = null; this.lastKill = -99; this.shotsFired = this.shotsHit = 0; return P; }
  go() { this.hud.show(true); this.screen(null); $('respawn').hidden = true; this.paused = false; this.state = 'play'; this.last = performance.now(); sfx('go'); }
  async start() {
    if (this.net?.guest) return; if (this.net && !this.net.peers.size) return this.toMenu(); initAudio(); setVolume(opt.vol); this.lock();
    if (this.loading) return; this.loading = true; await this.loadMap(this.nextMap()); this.loading = false; if (this.net && !this.net.peers.size) return this.toMenu();
    const P = this.fresh(), pals = this.net ? [...this.net.peers.values()] : [];
    const add = (id, team, o) => { const s = new Soldier(this, id, team, { level: LEVELS[opt.level], ...o }); this.actors.push(s); return s; };
    if (opt.mode === 'tdm') {
      this.match = { kind: 'tdm', s: [0, 0], goal: 50, time: 600, queue: [] }; this.hunt = 0.55;
      [['RUGGER', 'rugger', 'smg'], ['FUDSTER', 'fudster', 'ar'], ['KOL', 'kol', 'ar'], ['SNAKE', 'snake', 'sniper'], ['PONZI', 'rugger', 'shotgun']].forEach(([name, id, gun]) => add(id, 1, { name, gun }));
      const c = [0, 0]; for (const a of this.actors) { const s = this.map.spawns.filter(s => s.team === a.team)[c[a.team]++]; a.isPlayer ? a.spawn(s, opt.gun) : a.spawn(s); a.shield = 3; }
      this.hud.banner(this.map.call, 'First crew to 50 kills', 3.2); say('call_' + this.map.id, 3);
    } else {
      this.match = { kind: 'boss', s: [0, 0], wave: 0, lives: (opt.level === 'easy' ? 5 : 3) + pals.length * 2, cap: 5 + pals.length * 2, queue: [], size: 1, rest: 2.5, t: 0 }; this.hunt = 1; P.spawn(this.map.spawns[1], opt.gun);
      this.hud.banner('BOSS RUSH', 'Survive 12 waves. A boss every third.', 3.2); say('call_boss', 3);
    }
    this.net?.began(); pals.forEach(p => this.addFriend(p, this.map.spawns[p.id + 1])); this.fill(true); this.hide(); this.go();   // friends start side by side
  }
  fill(start) {                                                    // people first, computer teammates in the empty places
    const crew = () => this.actors.filter(a => a.team === 0), npc = a => !a.isPlayer && !a.human;
    while (crew().length > CREW && crew().some(npc)) { const a = crew().filter(npc).pop(); a.alive = false; a.remove(); this.actors.splice(this.actors.indexOf(a), 1); }
    for (const [name, id, gun, tint] of NPCS) {
      if (crew().length >= CREW) break; if (crew().some(a => npc(a) && a.name === name)) continue;
      const at = start ? this.map.spawns.find(s => s.team === 0 && !crew().some(a => Math.hypot(a.p.x - s.x, a.p.z - s.z) < 1)) : this.spawnPoint(0), a = new Soldier(this, id, 0, { name, gun, tint, level: ALLY, hp: this.match.kind === 'boss' ? 240 : 100 });
      this.actors.push(a); a.spawn(at); a.shield = 3;
    }
  }

  // ---------------------------------------------------------------- co-op
  startFriend(kind, map) {                                              // a friend's screen: the host runs the match, this only prepares the stage
    initAudio(); setVolume(opt.vol); this.wipe(); this.setMap(map); const P = this.fresh(); this.match = { kind, s: [0, 0], goal: 50, time: 600, wave: 0, lives: 3, cap: 5, size: 1, queue: [] }; P.nid = undefined; P.spawn(this.map.spawns[1], opt.gun); this.lock();
    this.hud.banner(kind === 'tdm' ? this.map.call : 'BOSS RUSH', kind === 'tdm' ? 'First crew to 50 kills' : 'Survive 12 waves. A boss every third.', 3.2); say(kind === 'tdm' ? 'call_' + map : 'call_boss', 3); this.go();
  }
  addFriend(p, at = this.spawnPoint(0)) {
    const tint = p.id === 1 ? 3 : p.id === 2 ? 4 : 1, a = p.actor = new Puppet(this, { id: 'xrider', team: 0, name: p.name, gun: p.gun, tint, hp: 100, human: 1 }, p.clock); a.tint = tint; a.auth = true; a.peer = p;
    this.actors.push(a); this.spawnFriend(a, at); a.shield = 3; this.net.background(true); if (this.state === 'play') this.hud.banner(`${p.name} JOINED`, '', 2);
  }
  spawnFriend(a, s) { a.place(s); a.revive(); a.hp = a.maxHp = 100; a.rage = 0; a.lastHurt = 9; a.shield = 1.5; a.peer.clock.t = null; this.net.ev('sp', this.net.id(a), s.x, s.z, ++a.peer.c); }
  removeFriend(p) { const a = p.actor, i = this.actors.indexOf(a); p.actor = null; a.alive = false; a.remove(); if (i >= 0) this.actors.splice(i, 1); if (this.state === 'play') this.fill(); }
  back() { $('respawn').hidden = true; }
  roomMenu() {
    const name = $('rname'), code = $('rcode'), say = t => { $('rmsg').textContent = t; }, show = on => { $('rjoin').hidden = on; $('rin').hidden = !on; }; name.value = opt.name; name.oninput = () => { opt.name = name.value; save(); }; code.oninput = () => { code.value = cleanCode(code.value); };
    const enter = f => { initAudio(); sfx('ui'); this.net?.leave(); say('Connecting…'); $('rjoin').classList.add('busy'); const n = this.net = new Net(this, opt, { room: s => { if (n === this.net) draw(s); }, gone: t => { if (n === this.net) { this.net = null; if (this.state !== 'menu') this.toMenu(); this.screen('room'); show(false); $('rjoin').classList.remove('busy'); say(t); } } }); f(n); };
    const draw = s => { const old = this.roomState?.code === this.net.code ? this.roomState.names : null, fresh = old ? s.names.filter(t => !old.includes(t)) : []; if (fresh.length) sfx('ready'); this.roomState = { code: this.net.code, names: s.names, mode: s.mode, level: s.level, map: s.map }; const n = this.net; show(true); $('rjoin').classList.remove('busy'); say(''); $('rbig').textContent = n.code; $('rlist').replaceChildren(...s.names.map((t, i) => { const l = document.createElement('li'); l.textContent = t + (i ? '' : ' (host)'); if (fresh.includes(t)) l.className = 'new'; return l; })); if (s.names.length < 2) { const l = document.createElement('li'); l.className = 'empty'; l.textContent = 'Waiting for a friend…'; $('rlist').append(l); } $('rstart').disabled = s.names.length < 2; $('rhost').hidden = n.guest; $('rstart').hidden = n.guest; $('rwait').textContent = n.guest ? `${s.mode === 'tdm' ? 'Team Deathmatch' : 'Boss Rush'}, ${MAPS[s.map]?.name || 'random map'}, ${s.level}. The host starts the match.` : s.names.length < 2 ? 'Send the link to a friend. You can start when they are here.' : `${s.names.slice(1).join(', ')} ${s.names.length > 2 ? 'are' : 'is'} in the room. Computer teammates fill the team up to four.`; $('again').hidden = n.guest; };
    $('coop').onclick = () => { initAudio(); sfx('ui'); show(false); say(''); this.screen('room'); }; $('rback').onclick = () => this.leaveRoom(); $('rmake').onclick = () => enter(n => n.create()); $('rgo').onclick = () => { if (code.value.length < 5) return say('The code has 5 characters.'); enter(n => n.join(code.value)); }; code.onkeydown = e => { if (e.key === 'Enter') $('rgo').click(); }; $('rstart').onclick = () => this.start();
    $('rcopy').onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(this.net.link); } catch (_) { ok = false; } $('rcopy').textContent = ok ? 'Link copied' : this.net.link; setTimeout(() => { $('rcopy').textContent = 'Copy link for a friend'; }, 2500); };
    if (codeFromLink().length === 5) { code.value = codeFromLink(); this.invited = true; }
  }
  leaveRoom() { this.net?.leave(); this.net = null; $('again').hidden = false; $('rjoin').classList.remove('busy'); this.toMenu(); }
  spawnPoint(team) {                                               // far from enemies, out of their sight
    const foes = this.actors.filter(a => a.alive && a.team !== team), pals = this.actors.filter(a => a.alive && a.team === team); let best = null, bs = -1e9;
    for (const s of this.map.spawns) { let d = 60; for (const f of foes) { const k = Math.hypot(f.p.x - s.x, f.p.z - s.z); d = Math.min(d, k); if (k < 45 && this.phys.sees(f.eye(), { x: s.x, y: 1.5, z: s.z })) d -= 14; } for (const p of pals) if (Math.hypot(p.p.x - s.x, p.p.z - s.z) < 1.5) d -= 40; const v = Math.min(d, 34) + (s.team === team ? 9 : s.team < 0 ? 4 : 0) + Math.random() * 7; if (v > bs) { bs = v; best = s; } }
    return best;
  }
  rules(dt) {
    const M = this.match, P = this.player;
    if (M.kind === 'tdm') { M.time -= dt; if (M.time <= 0 || Math.max(...M.s) >= M.goal) return this.finish(M.s[0] > M.s[1], M.s[0] === M.s[1]); }
    else {
      const left = this.actors.filter(a => a.team === 1 && a.alive).length;
      if (M.rest > 0) { if ((M.rest -= dt) <= 0) this.nextWave(); }
      else { if ((M.t -= dt) < 0 && M.queue.length && left < (opt.level === 'hard' ? 7 : 5)) { M.t = 0.7; M.queue.shift()(); } if (!M.queue.length && !left) { if (M.wave >= 12) return this.finish(true); M.rest = 5; this.cleared(); this.net?.ev('c'); for (const a of this.actors) if (a.team === 0 && !a.isPlayer && !a.human && !a.alive) this.later.push({ t: 1.5, f: () => this.actors.includes(a) && a.spawn(this.spawnPoint(0)) }); } }
    }
    for (const a of [...this.actors]) if (!a.alive) {
      if (a.isPlayer || a.human) { a.wait -= dt; const out = M.kind === 'boss' && M.lives <= 0 && !a.again; if (a.isPlayer) this.waiting(out); if (a.wait > 0) continue; if (out) { if (!this.actors.some(o => o.alive && (o.isPlayer || o.human))) return this.finish(false); continue; } a.again = 0; const s = this.spawnPoint(0); if (a.human) this.spawnFriend(a, s); else { this.back(); a.spawn(s, opt.gun); } }
      else if (M.kind === 'tdm') { if (a.deadT > 4.2) a.spawn(this.spawnPoint(a.team)); }
      else if (a.team === 1 && a.deadT > 4.2) { a.gone = 1; a.remove(); this.actors.splice(this.actors.indexOf(a), 1); }
    }
  }
  waiting(out) { const w = this.player.wait, late = out && w <= 0; $('rlab').textContent = late ? 'BACK AT THE' : 'BACK IN'; $('rtime').textContent = late ? 'NEXT WAVE' : Math.max(1, Math.ceil(w)); }
  cleared() { const P = this.player; P.score += 250; this.hud.pop('WAVE CLEARED', 250, 1); sfx('ready', null, 0.8); say('cleared', 2); for (const id of P.slots) if (P.alive && !GUNS[id].secret) P.ammo[id].spare = GUNS[id].spare; P.nades = 2; }
  waveCall(w, n, boss, line) { if (boss) { this.hud.banner(boss, `"${line}"`, 4, 'bad'); say('boss_in', 3); } else { say('wave_' + w, 2); this.hud.banner(`WAVE ${w}`, `${n} scammers incoming`, 2.4); sfx('go', null, 0.7); } }
  nextWave() {
    for (const a of this.actors) if (!a.alive && (a.isPlayer || a.human)) a.again = 1;   // whoever ran out of lives is back for the new wave
    const M = this.match, w = ++M.wave, lv = LEVELS[opt.level], n = 3 + Math.floor(w * 1.35), boss = w % 3 ? null : ['rugboss', 'neon', 'titan', 'drill'][w / 3 - 1], kinds = [['rugger', 'smg'], ['fudster', 'ar'], ['kol', 'shotgun'], ['snake', 'sniper'], ['rugger', 'pistol']];
    for (let i = 0; i < (boss ? Math.ceil(n / 2) : n); i++) { const [id, gun] = kinds[Math.floor(Math.random() * Math.min(kinds.length, 2 + w / 2))]; M.queue.push(() => { const s = new Soldier(this, id, 1, { gun, level: { ...lv, dmg: lv.dmg * 0.6 }, hp: 70 + w * 3 }); this.actors.push(s); s.spawn(this.spawnPoint(1)); }); }
    if (boss) { const b = new Boss(this, boss, { easy: 0.7, normal: 1, hard: 1.35 }[opt.level]); M.queue.unshift(() => { this.actors.push(b); b.spawn(this.map.spawns[9]); }); this.waveCall(w, n, b.name, b.line); this.net?.ev('w', w, n, b.name, b.line); } else { this.waveCall(w, n); this.net?.ev('w', w, n); }
    M.size = M.queue.length;
  }
  finish(win, draw) {
    this.chat(false);
    if (this.net?.host) { this.net.ev('end', !!win, !!draw); if (this.net.peers.size) this.net.report(); this.net.background(false); } this.paused = false; $('again').hidden = !!this.net?.guest;
    this.state = 'end'; if (document.pointerLockElement) document.exitPointerLock(); const P = this.player, M = this.match, xp = P.score + (win ? 500 : 150); opt.xp += xp; save(); sfx(win ? 'win' : 'lose'); say(draw ? 'draw' : win ? 'won' : 'lost', 4); $('etitle').textContent = draw ? 'DRAW' : win ? 'VICTORY' : 'DEFEAT'; $('end').className = 'screen ' + (win ? 'won' : 'lost');
    $('esub').textContent = M.kind === 'tdm' ? `${M.s[0]} : ${M.s[1]}` : win ? 'All four bosses are down.' : `You reached wave ${M.wave} of 12.`; $('estats').innerHTML = [['KILLS', P.kills], ['DEATHS', P.deaths], ['HEADSHOTS', P.heads], ['BEST STREAK', P.best], ['ACCURACY', Math.round(this.shotsHit / Math.max(1, this.shotsFired) * 100) + '%'], ['XP EARNED', '+' + xp]].map(([a, b]) => `<div><b>${b}</b><span>${a}</span></div>`).join(''); this.hud.show(false); $('respawn').hidden = true; this.screen('end');
  }

  // ---------------------------------------------------------------- combat
  // arrow over the head: blue for friends, seen through walls; red for enemies, only when the enemy is in plain sight
  tag(team) {
    const m = (this.tagMat ||= {})[team] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = team ? '#ff0d24' : '#5cc8ff'; g.strokeStyle = team ? 'rgba(20,0,4,.9)' : 'rgba(0,0,0,.6)'; g.lineWidth = team ? 7 : 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(10, 14); g.lineTo(54, 14); g.lineTo(32, 50); g.closePath(); g.stroke(); g.fill(); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; return new T.SpriteMaterial({ map, depthTest: !!team, depthWrite: false, sizeAttenuation: false, transparent: true, fog: false, toneMapped: false }); })();
    const s = new T.Sprite(m); s.scale.setScalar(team ? 0.055 : 0.03); if (team) s.center.set(0.5, 0.2); return s;   // the tip stays above the head at any distance
  }
  noise(who) { for (const a of this.actors) if (!a.isPlayer && !a.boss && a.alive && a.team !== who.team && !a.foe && Math.hypot(a.p.x - who.p.x, a.p.z - who.p.z) < 24 && Math.random() < 0.3) a.memory = { x: who.p.x, z: who.p.z, t: 5 }; }
  shoot(from, o, d, g, x) {
    const w = this.phys.ray(o, d, 160); let max = w ? w.t : 160, hit = null; const line = []; for (const a of this.actors) if (a.alive && a.team !== from.team) { const h = a.hitBy(o, d, max); if (h && g.pierce) line.push({ a, head: h.head, t: h.t }); else if (h) { hit = { a, head: h.head }; max = h.t; } }
    if (line.length) { line.sort((p, q) => p.t - q.t); hit = line.shift(); for (const h of line) this.hurt(h.a, g.dmg[0] * (h.head ? g.head : 1) * x.dmg, from, { head: h.head, gun: g.name, dist: h.t }); }
    const at = { x: o.x + d.x * max, y: o.y + d.y * max, z: o.z + d.z * max }; if (g.pierce) this.trace('rail', x.from || o, at); else if (!x.quiet || Math.random() < 0.4) this.fx.tracer(x.from || o, at);
    if (!x.quiet) this.net?.shot(from, from.isPlayer ? from.cur : from.gunId, x.from || o, at, hit ? 2 : w ? 1 : 0);
    if (from.isPlayer) this.shotsFired += 1 / (g.pellets || 1);
    if (hit) { const [near, far] = g.range, k = Math.max(0, Math.min(1, (max - near) / (far - near))), dmg = (g.pierce ? g.dmg[0] : g.dmg[0] + (g.dmg[1] - g.dmg[0]) * k) * (hit.head ? g.head : 1) * x.dmg; if (from.isPlayer) this.shotsHit += 1 / (g.pellets || 1); this.fx.burst(at, 6, 3.5, 0.35, 0.05, hit.a.team ? [2.4, 0.5, 2.2] : [1, 2.6, 0.4], { g: 8 }); this.hurt(hit.a, dmg, from, { head: hit.head, gun: g.name, dist: max }); }
    else if (w) this.fx.impact(at, w.n, w.s?.mat);
    if (!from.isPlayer && this.player.alive && from.team === 1 && (!hit || !hit.a.isPlayer)) { const e = this.player.eye(), t = (e.x - o.x) * d.x + (e.y - o.y) * d.y + (e.z - o.z) * d.z; if (t > 2 && t < max && Math.hypot(o.x + d.x * t - e.x, o.y + d.y * t - e.y, o.z + d.z * t - e.z) < 0.9) this.shake(0.05); }
  }
  hurt(a, dmg, by, x) {
    if (this.net?.guest) {                                         // the host decides; this side reports its own hits and shows the marker at once
      const P = this.player; if (this.state !== 'play' || !a.alive) return; if (a === P) { if (!by) this.net.ev('f', dmg); return; } if (by !== P || !(x.gun || x.how === 'CLAW')) return;
      this.net.ev('h', a.nid, Math.round(dmg * 10) / 10, x.head ? 1 : 0, Math.round(x.dist || 0), x.how === 'CLAW' ? 1 : 0); this.hud.hit(x.head ? 'head' : ''); sfx(x.head ? 'head' : 'hit', null, 0.8); if (a.boss) P.score += Math.round(dmg / 12); return;
    }
    if (!a.alive || a.shield > 0 || this.state !== 'play') return; if (a.boss && x.head) dmg *= 0.85; if (by?.boss && (a.isPlayer || a.human)) dmg *= { easy: 0.55, normal: 0.75, hard: 1 }[opt.level]; a.hp -= dmg; a.lastHurt = 0; if (by) a.hurtBy = by; const P = this.player;
    if (a.isPlayer) { sfx('hurt', null, 0.7); this.shake(Math.min(0.35, dmg / 90)); if (by && by !== a) this.hud.damageFrom(Math.atan2(-(by.p.x - a.p.x), -(by.p.z - a.p.z))); }
    if (by?.human && x.how && x.how !== 'CLAW' && a !== by) this.net?.ev('hm', this.net.id(by)); if (a.human) this.net?.ev('H', a.nid, Math.round(dmg), this.net.id(by));
    if (by === P && a !== P) { this.hud.hit(a.hp <= 0 ? 'kill' : x.head ? 'head' : ''); if (a.hp > 0) sfx(x.head ? 'head' : 'hit', null, 0.8); if (a.boss) P.score += Math.round(dmg / 12); }
    if (a.hp <= 0) this.kill(a, by, x);
  }
  kill(a, by, x) {
    if (this.net?.host) this.net.ev('k', this.net.id(a), this.net.id(by), { head: x.head ? 1 : 0, how: x.how, gun: x.gun, dist: Math.round(x.dist || 0) }); else if (this.net && by === this.player && a !== by) this.hud.hit('kill');
    const P = this.player, M = this.match, how = (x.head ? '✦ ' : '') + (x.how || x.gun || (by?.boss ? 'SMASH' : 'FALL')); a.deaths++; this.hud.kill(by === a ? null : by, a, how, by === P || a === P);
    if (by && by !== a) { by.kills++; if (!by.isPlayer && !by.human) by.score += 100; if (M.kind === 'tdm') M.s[by.team]++; } else if (M.kind === 'tdm') M.s[1 - a.team]++;
    const c = a.chest(); if (a.team === 1) { this.fx.coinsOut(c, a.boss ? 90 : 9); this.fx.burst(c, a.boss ? 90 : 16, a.boss ? 9 : 4, 0.6, 0.12, [2, 0.6, 2.4], { g: 5, drag: 1 }); }
    if (a.isPlayer) { a.alive = false; a.wait = 3.5; a.best = Math.max(a.best, a.streak); a.streak = 0; this.multi = 0; this.killer = by !== a ? by : null; if (M.kind === 'boss') M.lives--; this.deathCam = { p: a.eye(), t: 0 }; $('rby').textContent = by && by !== a ? `TAKEN DOWN BY ${by.name}` : 'YOU WENT DOWN'; $('respawn').hidden = false; return; }
    if (a.human) { a.wait = 3.5; if (M.kind === 'boss') M.lives--; } a.die(by ? by.p : null); if (a.boss) { sfx('roar_' + a.id, null, 1); bossSay(a.id, 'out', null); this.later.push({ t: 1.8, f: () => say('boss_out', 3) }); this.fx.explode(c, 7); sfx('boom'); this.shake(0.8); this.hud.banner(`${a.name} IS DOWN`, 'The savings are back. +1 life', 3.5); if (M.kind === 'boss') M.lives = Math.min(M.cap || 5, M.lives + 1); for (const o of this.actors) if (o.team === 1 && !o.boss && o.alive) o.hp = Math.min(o.hp, 40); }
    if (a.team === 1 && !a.boss) sfx('die', c, 1.1); if (a.team === 1 && by?.team === 0 && !by.isPlayer && !by.human) bark('crew_kill', by.p, 0.4, 7);
    if (a.team === 1 && !this.net?.guest && (Math.random() < 0.6 || a.boss)) { this.drop(a.p); this.net?.ev('d', a.p.x, a.p.z); }
    if (by === P) {
      P.streak++; P.best = Math.max(P.best, P.streak); let pts = a.boss ? 1000 : 100; sfx('kill'); this.hud.pop(a.boss ? 'BOSS SMASHED' : `${a.name} BUSTED`, pts, 1); const extra = (t, n, m) => { pts += n; this.hud.pop(t, n); m && this.hud.medal(t); };
      if (x.head) { P.heads++; extra('HEADSHOT', 50, 1); } if (x.dist > 32) extra('LONG SHOT', 50, 1); if (x.how === 'CLAW') extra('CLAWED', 50, 1); if (this.t - (this.lastKill ?? -99) < 4) { this.multi++; extra(['', 'DOUBLE SMASH', 'TRIPLE SMASH', 'RAMPAGE'][Math.min(3, this.multi)], 50 * this.multi, 1); say('smash_' + Math.min(4, this.multi + 1), 2); } else this.multi = 0; this.lastKill = this.t; P.score += pts;
      this.STREAKS.forEach((s, i) => { if (P.streak === s.need || (P.streak > 8 && (P.streak - s.need) % 10 === 0)) { this.ready[i]++; this.hud.banner(s.name + ' READY', `Press ${s.key}`, 2.2); sfx('ready'); say('streak_' + i, 2); } });
    }
  }
  // one pull of the trigger, whatever the weapon is
  fire(P, g, e, sp, m) {
    const k = P.rage ? 1.6 : 1;
    if (g.launch) { const d = P.dir(sp); this.grenade(P, { x: e.x + d.x * 0.4, y: e.y + d.y * 0.4 - 0.06, z: e.z + d.z * 0.4 }, { x: d.x * g.speed, y: d.y * g.speed + g.up, z: d.z * g.speed }, g.launch); return; }
    if (g.volt || g.flame) return this.zap(P, g, e, m, k);
    for (let i = 0; i < (g.pellets || 1); i++) this.shoot(P, e, P.dir(sp), g, { dmg: k, from: m, quiet: i > 2 });
  }
  zap(P, g, e, m, k) {                                             // lightning picks a target near the crosshair and jumps on; flames hit everybody in front
    const d = P.dir(), w = this.phys.ray(e, d, g.volt || g.flame), far = w ? w.t : g.volt || g.flame, end = { x: e.x + d.x * far, y: e.y + d.y * far, z: e.z + d.z * far }, foes = [];
    for (const a of this.actors) if (a.alive && a.team !== P.team) { const c = a.chest(), x = c.x - e.x, y = c.y - e.y, z = c.z - e.z, l = Math.hypot(x, y, z) || 0.1, side = l * Math.sqrt(Math.max(0, 1 - ((x * d.x + y * d.y + z * d.z) / l) ** 2)) - a.r; if (x * d.x + y * d.y + z * d.z > 0 && l - a.r < (g.volt || g.flame) && side < (g.volt ? 0.5 + l * 0.1 : 0.35 + l * 0.14) && this.phys.sees(e, c)) foes.push({ a, c, l, side }); }
    if (g.flame) { this.trace('flame', m, end); this.net?.shot(P, 'flame', m, end, 0); for (const f of foes) this.hurt(f.a, g.dmg[0] * k * (1 - Math.max(0, f.l - 4) / 12), P, { gun: g.name, dist: f.l }); return; }
    let at = foes.sort((p, q) => p.side - q.side)[0], from = m, dmg = g.dmg[0] * k; if (!at) { this.trace('volt', m, end); this.net?.shot(P, 'volt', m, end, 0); return; }
    const done = new Set(); for (let n = 0; at && n < 4; n++) { done.add(at.a); this.trace('volt', from, at.c); this.net?.shot(P, 'volt', from, at.c, 0); this.hurt(at.a, dmg, P, { gun: g.name, dist: at.l }); dmg *= 0.75; from = at.c; let best = null, bd = 6.5; for (const a of this.actors) if (a.alive && a.team !== P.team && !done.has(a)) { const c = a.chest(), l = Math.hypot(c.x - from.x, c.y - from.y, c.z - from.z); if (l < bd && this.phys.sees(from, c)) { bd = l; best = { a, c, l: at.l + l }; } } at = best; }
  }
  trace(kind, a, b) {                                              // what a shot looks like: beam, lightning, flames
    const F = this.fx, x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1, R = () => Math.random() - 0.5;
    if (kind === 'rail') { F.tracer(a, b); const n = Math.min(150, Math.ceil(l / 0.3)); for (let i = 0; i < n; i++) { const k = i / n, s = i * 0.7; F.puff(a.x + x * k, a.y + y * k, a.z + z * k, Math.cos(s) * 0.25, Math.sin(s) * 0.25, 0, 0.75, 0.1, [0.9, 3, 0.4], 0.9, 0, 0, 0.6); } F.burst(b, 14, 5, 0.4, 0.09, [1.2, 3, 0.5]); }
    else if (kind === 'volt') { const n = Math.ceil(l / 0.22); let ox = 0, oy = 0, oz = 0; for (let i = 0; i <= n; i++) { const k = i / n, w = Math.min(1, Math.min(i, n - i) / 4); ox += R() * 0.26 - ox * 0.12; oy += R() * 0.26 - oy * 0.12; oz += R() * 0.26 - oz * 0.12; F.puff(a.x + x * k + ox * w, a.y + y * k + oy * w, a.z + z * k + oz * w, 0, 0, 0, 0.11, 0.1, [0.9, 2.4, 3.4]); } F.burst(b, 4, 3, 0.2, 0.05, [1, 2.6, 3.4]); }
    else if (kind === 'flame') { const s = 15; for (let i = 0; i < 4; i++) { const v = s * (0.75 + Math.random() * 0.4); F.puff(a.x, a.y, a.z, x / l * v + R() * 3, y / l * v + R() * 2.4 + 0.6, z / l * v + R() * 3, Math.min(0.62, l / s) * (0.7 + Math.random() * 0.4), 0.22, i ? [3, 1.1 + R() * 0.6, 0.2] : [3.2, 2.2, 0.8], 0.75, -2, 0.8, 4.5); } if (Math.random() < 0.3) F.puff(a.x + x * 0.7, a.y + y * 0.7 + 0.2, a.z + z * 0.7, 0, 1.3, 0, 0.9, 0.5, [0.14, 0.12, 0.12], 0.35, 0, 0, 1.5); }
  }
  claw(P) { const e = P.eye(), d = P.dir(), reach = P.rage ? 4 : 2.7; let b = null, bd = reach; for (const a of this.actors) if (a.alive && a.team !== P.team) { const c = a.chest(), dx = c.x - e.x, dy = Math.max(0, Math.abs(c.y - e.y) - a.h * 0.4), dz = c.z - e.z, l = Math.hypot(dx, dz), k = Math.max(0, l - a.r); if (k < bd && dy < 1.6 && (dx * d.x + dz * d.z) / (l || 1) > 0.55 && this.phys.sees(e, c)) { b = a; bd = k; } } if (b) { this.fx.burst(b.chest(), 14, 5, 0.3, 0.09, [1.4, 3, 0.5]); this.hurt(b, P.rage ? 260 : 120, P, { how: 'CLAW' }); } }
  grenade(from, p, v, kind = 'frag') { if (kind !== 'frag' && !from.isPlayer) gunshot(kind === 'rocket' ? 'launcher' : kind, p); if (this.net) { const c = [p.x, p.y, p.z, v.x, v.y, v.z].map(n => Math.round(n * 1000) / 1000); if (this.net.host) this.net.ev('n', this.net.id(from), ...c, kind); else if (from.isPlayer) this.net.ev('n', ...c, kind); } const m = this.shell(kind); m.position.set(p.x, p.y, p.z); this.scene.add(m); this.nades.push({ from, p, v, kind, t: { frag: 2.1, rocket: 4, sticky: 8, hole: 0.85 }[kind], m }); }
  shell(kind) {
    const S = this.shells ||= { frag: [new T.IcosahedronGeometry(0.085, 1), this.nadeMat], rocket: [new T.CapsuleGeometry(0.06, 0.34, 4, 12).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: '#d9dbe0', emissive: '#ff5a1f', emissiveIntensity: 0.6, roughness: 0.4 })], sticky: [new T.IcosahedronGeometry(0.11, 1), new T.MeshStandardMaterial({ color: '#ffc933', emissive: '#ff9a00', emissiveIntensity: 0.9, roughness: 0.4 })], hole: [new T.SphereGeometry(0.16, 20, 14), new T.MeshBasicMaterial({ color: '#050208' })], halo: [new T.TorusGeometry(1, 0.05, 10, 56), new T.MeshBasicMaterial({ color: new T.Color('#b04dff').multiplyScalar(2.4) })] };
    const m = new T.Mesh(...S[kind]); m.castShadow = kind !== 'hole'; if (kind === 'hole') { const r = m.halo = new T.Mesh(...S.halo); r.scale.setScalar(0.22); r.rotation.x = 1.2; m.add(r); } return m;
  }
  fly(n, dt) {                                                     // rockets, sticky bombs and black holes; true when it is over
    n.t -= dt; const p = n.p, foes = this.actors.filter(a => a.alive && a.team !== n.from.team);
    if (n.open) {
      const k = Math.min(1, (3.2 - n.t) * 4) * (n.t < 0.25 ? n.t * 4 : 1); n.m.scale.setScalar(0.3 + k * 3.6); n.m.halo.rotation.z += dt * 6; n.m.halo.rotation.x += dt * 1.3; for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = 2.5 + Math.random() * 4; this.fx.puff(p.x + Math.cos(a) * r, p.y + Math.random() * 2 - 0.8, p.z + Math.sin(a) * r, -Math.cos(a) * r * 2.2 - Math.sin(a) * 2, 0, -Math.sin(a) * r * 2.2 + Math.cos(a) * 2, 0.42, 0.1, [1.7, 0.6, 3], 0.9); }
      if (!this.net?.guest) { const bite = (n.bite = (n.bite || 0) - dt) < 0; if (bite) n.bite = 0.25; for (const a of foes) { const x = p.x - a.p.x, z = p.z - a.p.z, d = Math.hypot(x, z); if (d > 8.5 || Math.abs(p.y - a.p.y - 1) > 4) continue; if (d > 0.35) { const v = (3 + 10 * (1 - d / 8.5)) * (a.boss ? 0.2 : 1), old = a.v; a.v = { x: x / d * v, y: 0, z: z / d * v }; this.phys.move(a, Math.min(dt, d / v), 0.5); a.v = old; } if (bite && d < 3) this.hurt(a, 13, n.from, { how: 'BLACK SWAN' }); } }
      if (n.t <= 0) { this.blast(p, 6.4, 190, n.from, 'BLACK SWAN', 0.15); this.fx.burst(p, 50, 14, 0.6, 0.14, [1.8, 0.7, 3.2], { drag: 2 }); return true; } return false;
    }
    if (n.on) { if (n.on.alive) { const c = n.on.chest(); p.x = c.x + n.off.x; p.y = c.y + n.off.y; p.z = c.z + n.off.z; } }
    else if (!n.stuck) {
      if (n.kind !== 'rocket') n.v.y -= 14 * (this.map.grav || 1) * dt; const l = Math.hypot(n.v.x, n.v.y, n.v.z) || 1e-3, d = { x: n.v.x / l, y: n.v.y / l, z: n.v.z / l }, w = this.phys.ray(p, d, l * dt + 0.1), go = w ? Math.max(0, w.t - 0.1) : l * dt; p.x += d.x * go; p.y = Math.max(0.08, p.y + d.y * go); p.z += d.z * go;
      const a = foes.find(a => Math.hypot(a.p.x - p.x, a.p.z - p.z) < a.r + 0.35 && p.y > a.p.y - 0.1 && p.y < a.p.y + a.h + 0.25);
      if (n.kind === 'rocket') { n.m.lookAt(p.x + d.x, p.y + d.y, p.z + d.z); this.fx.puff(p.x, p.y, p.z, Math.random() - 0.5, 0.3, Math.random() - 0.5, 0.7, 0.24, [0.55, 0.5, 0.5], 0.5, 0, 1, 1.6); this.fx.puff(p.x, p.y, p.z, 0, 0, 0, 0.12, 0.26, [3, 1.4, 0.4]); if (w || a || n.t <= 0) { this.blast(p, 5.6, 210, n.from, 'MOONSHOT', 0.4); return true; } }
      else if (w || a) { if (n.kind === 'hole') n.t = 0; else { n.stuck = 1; n.t = 1.25; if (a) { const c = a.chest(); n.on = a; n.off = { x: p.x - c.x, y: p.y - c.y, z: p.z - c.z }; } } sfx('bounce', p, 1); }
    }
    n.m.position.set(p.x, p.y, p.z);
    if (n.kind === 'sticky') { n.m.scale.setScalar(n.stuck ? 1 + 0.35 * Math.abs(Math.sin(n.t * n.t * 9)) : 1); if (n.stuck && Math.floor(n.t * 5) !== n.beep) { n.beep = Math.floor(n.t * 5); sfx('beep', p, 0.9); } if (n.t <= 0) { this.blast(p, 4.8, 160, n.from, 'STICKY BAG', 0.45); return true; } }
    if (n.kind === 'hole' && n.t <= 0) { n.open = 1; n.t = 3.2; p.y = Math.max(p.y, this.phys.ground(p.x, p.y, p.z, 0.1) + 1.1); n.m.position.y = p.y; sfx('void', p, 1.2); }
    return false;
  }

  // ---------------------------------------------------------------- hidden weapons and ammo
  hide() {
    this.spots = hideouts(this.map, this.phys); this.fid = 0; const w = [...SECRETS]; for (let i = 0; i < 5; i++) this.hideOne(w.splice(Math.floor(Math.random() * w.length), 1)[0]); for (let i = 0; i < 7; i++) this.hideOne('ammo');
  }
  hideOne(id) {
    id ||= pick(SECRETS.filter(s => !this.finds.some(f => f.id === s))); const people = this.actors.filter(a => a.isPlayer || a.human), free = this.spots.filter(s => !this.finds.some(f => Math.hypot(f.p.x - s.x, f.p.z - s.z) < 3)), s = pick(free.filter(s => people.every(a => Math.hypot(a.p.x - s.x, a.p.z - s.z) > 11))) || pick(free); if (s) this.addFind(++this.fid, id, s.x, s.y, s.z);
  }
  addFind(n, id, x, y, z, mag, spare) { if (this.net?.host) this.net.ev('fw', n, id, x, y, z, mag, spare); const m = findModel(id); m.position.set(x, y, z); m.rotation.y = n * 2.1; this.scene.add(m); this.finds.push({ n, id, p: { x, y, z }, mag, spare, m }); }
  // who picks something up. old: the hidden weapon they were carrying, left on the same spot
  take(f, who, old) {
    if (this.net?.guest) { if (this.t < (this.asked || 0) || this.t < 0.3) return; this.asked = this.t + 0.5; this.net.ev('t', f.n, ...(old || [])); return; }
    const i = this.finds.indexOf(f); if (i < 0) return; this.scene.remove(f.m); this.finds.splice(i, 1); this.net?.ev('ft', f.n, this.net.id(who), f.id, f.mag, f.spare); if (who === this.player) this.got(f.id, f.mag, f.spare);
    if (old && old[1] + old[2] > 0) this.addFind(++this.fid, old[0], f.p.x, f.p.y, f.p.z, old[1], old[2]); else this.later.push({ t: f.id === 'ammo' ? 14 : 20, f: () => this.hideOne(f.id === 'ammo' ? 'ammo' : null) });
  }
  got(id, mag, spare) { const P = this.player; if (!P.alive) return; if (id === 'ammo') { P.refill(); sfx('pickup'); this.hud.pop('AMMO FULL', 0, 1); return; } P.give(id, mag, spare); sfx('ready'); say('got_' + id, 1); this.hud.banner(GUNS[id].name, GUNS[id].tip, 2.8); }
  lookForFinds(dt) {
    const P = this.player; this.near = null; for (const f of [...this.finds]) {
      if (f.id !== 'ammo') { f.m.gun.rotation.y += dt * 1.5; f.m.gun.position.y = 0.78 + Math.sin(this.t * 2.2 + f.n) * 0.07; } if (!P.alive) continue;
      const d = Math.hypot(P.p.x - f.p.x, P.p.z - f.p.z), up = Math.abs(P.p.y - f.p.y); if (f.id !== 'ammo' && d < 9 && up < 2.5 && !f.told) { f.told = 1; sfx('scan', null, 0.35); this.hud.pop('SOMETHING IS HIDDEN NEARBY', 0); }
      if (d > 1.45 || up > 1.3) continue; if (f.id === 'ammo') { if (P.needsAmmo) this.take(f, P); }
      else if (!P.secret) this.take(f, P); else { this.near = f; if (this.wantTake) { const a = P.ammo[P.secret]; this.take(f, P, [P.secret, a.mag, a.spare]); } }
    }
  }
  blast(at, r, dmg, by, how, self = 0.6) { this.fx.explode(at, r); sfx('boom', at); const u = { x: at.x, y: at.y + 0.3, z: at.z }; for (const a of [...this.actors]) if (a.alive && (a.team !== by.team || a === by)) { const c = a.chest(), d = Math.max(0, Math.hypot(c.x - u.x, c.y - u.y, c.z - u.z) - a.r); if (d < r && (this.phys.sees(u, c) || this.phys.sees(u, a.eye()))) this.hurt(a, dmg * (1 - d / r * 0.75) * (a === by ? self : 1), by, { how }); } const q = this.player, d = Math.hypot(q.p.x - at.x, q.p.z - at.z); if (d < 24) this.shake(0.75 * (1 - d / 24)); }
  slamFx(x, z, hex) { const at = { x, y: 0.1, z }, q = this.player, d = Math.hypot(q.p.x - x, q.p.z - z); this.fx.ring(at, 7.5, hex, 0.55); this.fx.burst(at, 40, 9, 0.8, 0.5, [0.5, 0.44, 0.46], { a: 0.6, drag: 2, grow: 1 }); sfx('boom', at, 0.9); if (d < 14) this.shake(0.6 * (1 - d / 14)); }
  projectile(o) { if (this.net?.host) { const { from, target, ...s } = o; this.net.ev('o', this.net.id(from), s, this.net.id(target)); } const m = new T.Mesh(this.orbGeo, this.orbMat[o.hex] ||= new T.MeshBasicMaterial({ color: new T.Color(o.hex).multiplyScalar(2) })); m.scale.setScalar(o.r); this.scene.add(m); this.shots.push({ ...o, m, t: 6 }); }
  drop(p) { if (this.drops.length > 12) { this.scene.remove(this.drops[0].m); this.drops.shift(); } const m = new T.Mesh(this.dropGeo, this.dropMat); m.position.set(p.x, 0.3, p.z); m.castShadow = true; this.scene.add(m); this.drops.push({ p: { x: p.x, z: p.z }, m, t: 25 }); }
  shake(k) { this.trauma = Math.min(1, this.trauma + k); }
  useStreak(i) {
    const P = this.player; if (!P.alive || this.ready[i] <= 0) return; const s = this.STREAKS[i];
    if (i === 0) { this.scan = 22; sfx('scan'); }
    if (i === 1) { const w = this.phys.ray(P.eye(), P.dir(), 120), d = P.dir(), e = P.eye(); if (!w) return; this.strike({ x: e.x + d.x * w.t, z: e.z + d.z * w.t }, P); }
    if (i === 2) { P.rage = 14; P.maxHp = 260; P.hp = 260; if (this.net?.guest) this.net.ev('r'); sfx('rage'); this.shake(0.7); this.fx.ring(P.p, 6, '#8dff2a', 0.6); }
    this.ready[i]--; this.hud.banner(s.name, ['Enemies show on radar', 'Incoming on your mark', 'Stronger, faster, tougher'][i], 1.8);
  }
  strike(c, P) {
    if (this.net?.host) this.net.ev('st', this.net.id(P), c.x, c.z); else if (P.isPlayer) this.net?.ev('st', c.x, c.z); sfx('strike', null, 0.9); for (let n = 0; n < 6; n++) this.later.push({ t: 1.1 + n * 0.22, f: () => { const a = Math.random() * 6.28, r = n ? 1.5 + Math.random() * 4.5 : 0, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = this.phys.ground(x, 9, z, 0.1); this.fx.tracer({ x: x - 12, y: 50, z: z + 8 }, { x, y, z }); this.blast({ x, y: y + 0.2, z }, 6, 170, P, 'CLAW STRIKE', 0.25); } }); this.fx.ring({ x: c.x, y: 0.05, z: c.z }, 7, '#8dff2a', 1.1);
  }

  // ---------------------------------------------------------------- moving things that are not characters
  things(dt) {
    this.scan = Math.max(0, this.scan - dt); this.wheelT = Math.max(0, (this.wheelT || 0) - dt); for (const l of this.later) l.t -= dt; const due = this.later.filter(l => l.t <= 0); this.later = this.later.filter(l => l.t > 0); due.forEach(l => l.f());
    const cull = (list, f) => { for (let i = list.length - 1; i >= 0; i--) if (f(list[i])) { this.scene.remove(list[i].m); list.splice(i, 1); } };
    this.lookForFinds(dt); cull(this.nades, n => { if (n.kind !== 'frag') return this.fly(n, dt); n.t -= dt; n.v.y -= 14 * (this.map.grav || 1) * dt; let left = dt; for (let k = 0; k < 3 && left > 1e-4; k++) { const l = Math.hypot(n.v.x, n.v.y, n.v.z); if (l < 0.05) break; const d = { x: n.v.x / l, y: n.v.y / l, z: n.v.z / l }, h = this.phys.ray(n.p, d, l * left + 0.09); if (!h) { n.p.x += n.v.x * left; n.p.y += n.v.y * left; n.p.z += n.v.z * left; break; } const go = Math.max(0, h.t - 0.09); n.p.x += d.x * go; n.p.y += d.y * go; n.p.z += d.z * go; left -= go / l + 1e-3; const q = n.v.x * h.n[0] + n.v.y * h.n[1] + n.v.z * h.n[2]; n.v.x = (n.v.x - 1.45 * q * h.n[0]) * 0.72; n.v.y = (n.v.y - 1.45 * q * h.n[1]) * 0.72; n.v.z = (n.v.z - 1.45 * q * h.n[2]) * 0.72; if (Math.abs(q) > 2) sfx('bounce', n.p, 0.8); } n.p.y = Math.max(0.08, n.p.y); n.m.position.set(n.p.x, n.p.y, n.p.z); n.m.rotation.x += dt * 9; if (n.t <= 0) { this.blast(n.p, 6.2, 150, n.from, 'FRAG'); return true; } });
    cull(this.shots, s => {
      s.t -= dt; s.v.y -= s.grav * dt; if (s.home && s.target?.alive) { const c = s.target.chest(), l = Math.hypot(c.x - s.p.x, c.y - s.p.y, c.z - s.p.z) || 1, k = s.home * dt; for (const a of ['x', 'y', 'z']) s.v[a] += ((c[a] - s.p[a]) / l * 21 - s.v[a]) * k; }
      const l = Math.hypot(s.v.x, s.v.y, s.v.z), d = { x: s.v.x / l, y: s.v.y / l, z: s.v.z / l }, w = this.phys.ray(s.p, d, l * dt + s.r); let boom = !!w || s.t <= 0; for (const a of this.actors) if (a.alive && a.team !== s.from.team) { const c = a.chest(); if (Math.hypot(c.x - s.p.x, (c.y - s.p.y) * 0.6, c.z - s.p.z) < s.r + 0.5) boom = true; }
      s.p.x += s.v.x * dt; s.p.y += s.v.y * dt; s.p.z += s.v.z * dt; s.m.position.set(s.p.x, s.p.y, s.p.z); if (Math.random() < 0.6) this.fx.puff(s.p.x, s.p.y, s.p.z, 0, 0.3, 0, 0.35, s.r * 1.5, s.col, 0.6, 0, 0, -0.6);
      if (boom) { this.fx.burst(s.p, 18, 6, 0.4, 0.2, s.col, { drag: 3 }); this.fx.light(s.p, s.hex, 90); sfx('splash', s.p, 0.9); for (const a of this.actors) if (a.alive && a.team !== s.from.team) { const c = a.chest(), q = Math.hypot(c.x - s.p.x, (c.y - s.p.y) * 0.6, c.z - s.p.z); if (q < s.splash + 0.5) this.hurt(a, s.dmg * (1 - Math.max(0, q - 0.6) / (s.splash + 0.5)), s.from, {}); }
        if (s.pool) { const m = new T.Mesh(new T.CircleGeometry(1.7, 28), new T.MeshBasicMaterial({ color: s.hex, transparent: true, opacity: 0.45, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(s.p.x, this.phys.ground(s.p.x, s.p.y, s.p.z, 0.1) + 0.03, s.p.z); this.scene.add(m); this.pools.push({ m, t: s.pool, from: s.from, tick: 0, y: m.position.y }); } return true; }
    });
    cull(this.pools, o => { o.t -= dt; o.tick -= dt; o.m.material.opacity = Math.min(0.45, o.t * 0.4); if (Math.random() < 0.2) this.fx.puff(o.m.position.x + Math.random() * 2.4 - 1.2, o.y + 0.1, o.m.position.z + Math.random() * 2.4 - 1.2, 0, 0.9, 0, 0.7, 0.14, [1.2, 2.6, 0.2], 0.7); if (o.tick < 0) { o.tick = 0.4; for (const a of this.actors) if (a.alive && a.team !== o.from.team && Math.hypot(a.p.x - o.m.position.x, a.p.z - o.m.position.z) < 1.8 && Math.abs(a.p.y - o.y) < 0.6) this.hurt(a, 7, o.from, { how: 'ACID' }); } return o.t <= 0; });
    const P = this.player; cull(this.drops, d => { d.t -= dt; d.m.rotation.y += dt * 1.6; d.m.position.y = 0.32 + Math.sin(this.t * 3 + d.p.x) * 0.06; if (P.alive && Math.hypot(P.p.x - d.p.x, P.p.z - d.p.z) < 1.3 && P.p.y < 1) { const g = P.slots[0], a = P.ammo[g], n = Math.min(GUNS[g].mag, GUNS[g].spare - a.spare), pi = P.ammo.pistol, k = Math.min(12, GUNS.pistol.spare - pi.spare), b = P.nades < 2 && Math.random() < 0.35; if (n <= 0 && k <= 0 && !b) return d.t <= 0; a.spare += Math.max(0, n); pi.spare += Math.max(0, k); if (b) P.nades++; sfx('pickup'); this.hud.pop(b ? 'AMMO + FRAG' : 'AMMO', 0); return true; } return d.t <= 0; });
  }

  // the announcer keeps an eye on the score
  calls() {
    const M = this.match; if (M.kind === 'boss') { if (M.lives === 1 && M.had > 1) say('last_life', 3); M.had = M.lives; return; }
    const d = Math.sign(M.s[0] - M.s[1]); if (d && d !== M.led && this.t > 1) { if (M.led !== undefined && M.s[0] + M.s[1] > 5 && this.t > (M.told || 0)) { say(d > 0 ? 'lead' : 'behind', 1); M.told = this.t + 15; } M.led = d; } if (M.s[0] >= 40 && !M.near && M.s[0] < 46) { M.near = 1; say('nearly', 2); }
  }
  step(dt) {
    const P = this.player, K = this.keys; this.t += dt; if (P.alive) P.update(dt, K, this.mouse, opt.sens); else this.mouse.dx = this.mouse.dy = 0; this.wantTake = K.hitE; for (const h of ['hitC', 'hitSpace', 'hitR', 'hitV', 'hitG', 'hitE']) K[h] = 0; this.mouse.hitLeft = false;
    for (const a of [...this.actors]) if (!a.isPlayer) a.update(dt); this.things(dt); if (!this.net?.guest) this.rules(dt); else if (!P.alive) { P.wait -= dt; this.waiting(this.match.kind === 'boss' && this.match.lives <= 0); } if (this.state === 'play') this.calls(); if (P.alive && P.hp < 35 && (this.beat = (this.beat || 0) - dt) < 0) { this.beat = 0.95; sfx('heart'); }
  }
  frame() {
    requestAnimationFrame(() => this.frame()); const now = performance.now(), raw = Math.min(0.1, (now - this.last) / 1000); this.last = now; if (this.manual) return; this.tick(raw);
  }
  pulse() { const now = performance.now(), raw = Math.min(0.3, (now - this.last) / 1000); this.last = now; if (!this.manual) this.tick(raw, false); }   // match time without drawing
  tick(raw, draw = true) {
    const P = this.player, C = this.camera; if (this.state === 'play') { let left = raw; while (left > 1e-5 && this.state === 'play') { const d = Math.min(1 / 60, left); this.step(d); left -= d; } this.net?.tick(raw); }
    if (!draw) return;
    const dt = raw, e = Math.exp(-5 * dt); this.trauma *= Math.exp(-5.5 * dt); const s = this.trauma * this.trauma, n = f => Math.sin(now2() * f) * s; let fov = opt.fov;
    const menu = this.state === 'menu'; this.mainPass.scene = menu ? this.stage.scene : this.scene; this.mainPass.camera = menu ? this.stage.camera : C; if (menu) this.stage.update(dt);
    else if (P.alive) { const k = Math.min(1, P.hspeed / 6) * (P.grounded && !P.sliding ? 1 : 0) * (1 - P.ads * 0.8); C.position.set(P.p.x, P.p.y + P.eyeH + P.smooth - this.view.land * 0.07 + Math.abs(Math.sin(this.view.bob)) * -0.022 * k, P.p.z); C.rotation.set(P.pitch + P.kx + n(47) * 0.045, P.yaw + P.ky + n(39) * 0.045, P.roll + n(31) * 0.04 + Math.sin(this.view.bob) * 0.0025 * k); fov = 2 * Math.atan(Math.tan(opt.fov * Math.PI / 360) / (1 + (P.gun.zoom - 1) * P.ads)) * 180 / Math.PI + (P.sprinting ? 4 : 0) + (P.sliding ? 7 : 0) + (P.rage ? 5 : 0); }
    else if (this.deathCam) { const d = this.deathCam; d.t += dt; C.position.set(d.p.x, Math.max(0.35, d.p.y - Math.min(1.2, d.t * 2.4)), d.p.z); C.rotation.z += (0.5 - C.rotation.z) * (1 - e); if (this.killer?.alive) { const c = this.killer.chest(), y = Math.atan2(-(c.x - C.position.x), -(c.z - C.position.z)); C.rotation.y += Math.atan2(Math.sin(y - C.rotation.y), Math.cos(y - C.rotation.y)) * (1 - e); C.rotation.x += (Math.atan2(c.y - C.position.y, Math.hypot(c.x - C.position.x, c.z - C.position.z)) - C.rotation.x) * (1 - e); } }
    this.fov = this.fov ? this.fov + (fov - this.fov) * (1 - Math.exp(-22 * dt)) : fov; if (Math.abs(C.fov - this.fov) > 0.01) { C.fov = this.fov; C.updateProjectionMatrix(); }
    setEar(C.position, C.rotation.y); this.gunPass.enabled = this.state !== 'menu' && this.state !== 'end' && P.alive; if (this.state === 'play') { if (P.alive) this.view.update(dt, P); this.fx.update(dt); this.hud.update(dt, this); this.hud.board(this, !!this.keys.Tab); $('grab').hidden = !this.net || TEST || this.paused || !!document.pointerLockElement; } else $('grab').hidden = true;
    if (!menu) this.world.update(dt); if (opt.gfx === 'low') { this.renderer.autoClear = true; this.renderer.render(this.mainPass.scene, this.mainPass.camera); if (this.gunPass.enabled) { this.renderer.autoClear = false; this.renderer.clearDepth(); this.renderer.render(this.gunScene, this.gunCam); } } else this.composer.render(dt);
  }
}
const now2 = () => performance.now() / 1000;

try { await Promise.all([loadModels(), loadGuns()]); const g = new Game(); if (TEST) { window.game = g; window.opt = opt; window.heard = heard; } $('load').hidden = true; if (g.invited) g.screen('room'); }
catch (e) { console.error(e); $('load').textContent = 'The game could not start: ' + e.message + '. Try Chrome or Edge with hardware acceleration on.'; }
