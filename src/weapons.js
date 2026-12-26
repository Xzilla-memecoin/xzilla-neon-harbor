// Weapon numbers and models. All names and shapes are our own.
import * as T from 'three';
import { Kit } from './kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// dmg: [close, far], range: [full damage until, minimum from] in metres. spread in degrees. kick: camera climb per shot in degrees
export const GUNS = {
  ar: { name: 'FANG-7', type: 'ASSAULT RIFLE', rpm: 700, auto: true, mag: 30, spare: 150, dmg: [31, 23], range: [22, 48], head: 1.5, hip: 2.6, ads: 0.12, kick: [0.62, 0.26], adsTime: 0.24, zoom: 1.45, reload: 2.0, move: 1, sound: 'ar', bars: [62, 68, 74, 66] },
  smg: { name: 'VENOM-9', type: 'SMG', rpm: 930, auto: true, mag: 36, spare: 180, dmg: [25, 15], range: [11, 27], head: 1.35, hip: 1.9, ads: 0.28, kick: [0.46, 0.34], adsTime: 0.17, zoom: 1.28, reload: 1.7, move: 1.08, sound: 'smg', bars: [48, 92, 40, 92] },
  shotgun: { name: 'QUAKE-12', type: 'SHOTGUN', rpm: 78, auto: false, mag: 7, spare: 42, dmg: [19, 5], range: [7, 19], head: 1.2, pellets: 9, hip: 3.4, ads: 2.5, kick: [3.2, 0.8], adsTime: 0.24, zoom: 1.2, reload: 2.5, move: 1.02, sound: 'shotgun', pump: true, bars: [96, 18, 20, 78] },
  sniper: { name: 'LONGSPINE', type: 'SNIPER RIFLE', rpm: 46, auto: false, mag: 5, spare: 30, dmg: [98, 98], range: [99, 100], head: 2.5, hip: 7, ads: 0, kick: [3.6, 0.6], adsTime: 0.36, zoom: 4.6, scope: true, reload: 2.7, move: 0.93, sound: 'sniper', pump: true, bars: [100, 10, 100, 40] },
  pistol: { name: 'TUSK', type: 'PISTOL', rpm: 380, auto: false, mag: 12, spare: 60, dmg: [36, 22], range: [12, 28], head: 1.6, hip: 1.7, ads: 0.25, kick: [1.1, 0.35], adsTime: 0.14, zoom: 1.2, reload: 1.35, move: 1.12, sound: 'pistol', bars: [] },
  // hidden weapons: found on the map, gone when empty. hex: glow colour, tip: one line shown when picked up
  rocket: { secret: 1, hex: '#ff7a1f', tip: 'Rocket launcher. Mind the blast', name: 'MOONSHOT', rpm: 70, auto: false, mag: 1, spare: 4, hip: 1.4, ads: 0.2, kick: [3.4, 0.8], adsTime: 0.3, zoom: 1.35, reload: 1.7, move: 0.9, sound: 'launcher', heavy: 1, launch: 'rocket', speed: 36, up: 0 },
  sticky: { secret: 1, hex: '#ffd23d', tip: 'Bombs that stick to walls and scammers', name: 'STICKY BAG', rpm: 150, auto: false, mag: 4, spare: 8, hip: 1.2, ads: 0.4, kick: [1.8, 0.5], adsTime: 0.22, zoom: 1.2, reload: 1.9, move: 1, sound: 'sticky', heavy: 1, launch: 'sticky', speed: 25, up: 2 },
  hole: { secret: 1, hex: '#b04dff', tip: 'Opens a black hole that swallows a crowd', name: 'BLACK SWAN', rpm: 50, auto: false, mag: 1, spare: 2, hip: 1.2, ads: 0.3, kick: [2.6, 0.5], adsTime: 0.28, zoom: 1.25, reload: 2.2, move: 0.95, sound: 'hole', heavy: 1, launch: 'hole', speed: 19, up: 2.5 },
  rail: { secret: 1, hex: '#8dff2a', tip: 'Rail sniper. One beam goes through everybody in line', name: 'WHALE HUNTER', rpm: 60, auto: false, mag: 1, spare: 8, dmg: [240, 240], range: [99, 100], head: 1.25, hip: 4.5, ads: 0, kick: [3.8, 0.5], adsTime: 0.3, zoom: 4, scope: true, reload: 1.35, move: 0.94, sound: 'rail', heavy: 1, pierce: 1 },
  volt: { secret: 1, hex: '#4fd8ff', tip: 'Lightning that jumps from one enemy to the next', name: 'GAS FEE', rpm: 460, auto: true, mag: 90, spare: 0, dmg: [27, 27], range: [20, 21], head: 1, hip: 1, ads: 0.6, kick: [0.12, 0.2], adsTime: 0.2, zoom: 1.2, reload: 2, move: 1.02, sound: 'volt', volt: 18 },
  flame: { secret: 1, hex: '#ff4d1f', tip: 'Flamethrower. Get close', name: 'TOKEN BURNER', rpm: 720, auto: true, mag: 130, spare: 0, dmg: [15, 15], range: [10, 11], head: 1, hip: 1.5, ads: 1, kick: [0.05, 0.1], adsTime: 0.25, zoom: 1.1, reload: 2, move: 1.04, sound: 'flame', flame: 10 },
  mini: { secret: 1, hex: '#ff3b8d', tip: 'Minigun. Hold fire to spin it up', name: 'LIQUIDATOR', rpm: 1250, auto: true, mag: 200, spare: 0, dmg: [24, 15], range: [20, 46], head: 1.3, hip: 2.7, ads: 1.3, kick: [0.2, 0.3], adsTime: 0.35, zoom: 1.15, reload: 2, move: 0.82, sound: 'mini', spin: 0.55 },
};

const D = '#2b2e35', M = '#565c68', L = '#8a919d', G = '#8dff2a', R = Math.PI / 2;
// Each builder models the gun with -z as forward and the grip near the origin. sight = height of the aiming line.
const SHAPE = {
  ar: { sight: 0.137, muzzle: [0, 0.052, -0.66], eject: [0.03, 0.06, -0.04], mag: [0, -0.02, -0.13], left: [0, 0.0, -0.36], k: k => {
    k.box(0.052, 0.075, 0.28, M, [0, 0.045, -0.08], undefined, 'metal').box(0.046, 0.05, 0.2, D, [0, -0.005, -0.06]).box(0.056, 0.066, 0.25, D, [0, 0.05, -0.34]).box(0.02, 0.014, 0.5, L, [0, 0.09, -0.2], undefined, 'metal');
    for (let i = 0; i < 11; i++) k.box(0.028, 0.008, 0.012, D, [0, 0.099, -0.42 + i * 0.042], undefined, 'metal'); for (let i = 0; i < 4; i++) k.box(0.058, 0.016, 0.034, '#0a0b0d', [0, 0.055, -0.26 - i * 0.052]);
    k.cyl(0.0105, 0.0105, 0.2, L, [0, 0.052, -0.54], [R, 0, 0], 'metal').cyl(0.018, 0.018, 0.07, D, [0, 0.052, -0.63], [R, 0, 0], 'metal').box(0.038, 0.11, 0.052, D, [0, -0.07, 0.03], [0.35, 0, 0]).cyl(0.014, 0.014, 0.12, L, [0, 0.045, 0.11], [R, 0, 0], 'metal');
    k.box(0.044, 0.1, 0.16, M, [0, 0.022, 0.22]).box(0.046, 0.12, 0.018, '#101114', [0, 0.018, 0.305]).box(0.004, 0.007, 0.11, G, [0.0275, 0.062, -0.1], undefined, 'glow').box(0.004, 0.007, 0.11, G, [-0.0275, 0.062, -0.1], undefined, 'glow').box(0.003, 0.022, 0.05, '#c9ced6', [0.0275, 0.034, -0.03], undefined, 'metal').box(0.003, 0.022, 0.05, '#c9ced6', [-0.0275, 0.034, -0.03], undefined, 'metal');
    for (let i = 0; i < 4; i++) k.cone(0.009, 0.034, G, [0, 0.02, -0.26 - i * 0.05], [Math.PI, 0, 0], 'metal', 4); reflex(k, 0.137, -0.06); },
    m: k => { k.box(0.03, 0.09, 0.06, '#24272d', [0, -0.05, 0], [0.12, 0, 0]).box(0.03, 0.08, 0.06, '#24272d', [0, -0.12, -0.014], [0.3, 0, 0]).box(0.032, 0.012, 0.064, G, [0, -0.158, -0.026], [0.3, 0, 0], 'metal'); } },
  smg: { sight: 0.128, muzzle: [0, 0.045, -0.42], eject: [0.03, 0.05, -0.02], mag: [0, -0.03, -0.12], left: [0, -0.03, -0.25], k: k => {
    k.box(0.054, 0.08, 0.32, M, [0, 0.04, -0.1], undefined, 'metal').box(0.058, 0.03, 0.2, '#5b2f86', [0, 0.052, -0.13]).box(0.03, 0.012, 0.28, D, [0, 0.086, -0.12], undefined, 'metal').cyl(0.022, 0.022, 0.15, D, [0, 0.045, -0.34], [R, 0, 0], 'metal');
    k.box(0.038, 0.1, 0.048, D, [0, -0.05, 0.03], [0.3, 0, 0]).box(0.034, 0.09, 0.034, D, [0, -0.04, -0.23], [-0.1, 0, 0]).box(0.012, 0.012, 0.2, L, [0.018, 0.05, 0.14], undefined, 'metal').box(0.012, 0.012, 0.2, L, [-0.018, 0.05, 0.14], undefined, 'metal').box(0.044, 0.09, 0.016, D, [0, 0.025, 0.24]);
    for (let i = 0; i < 3; i++) k.box(0.06, 0.006, 0.02, '#c04dff', [0, 0.05, -0.08 - i * 0.05], undefined, 'glow'); reflex(k, 0.128, -0.04); },
    m: k => k.box(0.026, 0.19, 0.042, '#22242a', [0, -0.08, 0], [0.08, 0, 0]).box(0.029, 0.012, 0.046, '#c04dff', [0, -0.175, -0.008], [0.08, 0, 0], 'metal') },
  shotgun: { sight: 0.093, muzzle: [0, 0.05, -0.72], eject: [0.03, 0.045, -0.06], mag: [0, 0.005, -0.4], left: [0, -0.005, -0.4], pump: true, k: k => {
    k.box(0.054, 0.085, 0.26, M, [0, 0.03, -0.07], undefined, 'metal').cyl(0.017, 0.017, 0.52, D, [0, 0.05, -0.46], [R, 0, 0], 'metal').cyl(0.014, 0.014, 0.44, L, [0, 0.012, -0.42], [R, 0, 0], 'metal').box(0.04, 0.1, 0.05, '#3a2417', [0, -0.055, 0.04], [0.45, 0, 0]).box(0.042, 0.09, 0.24, '#4a2e1c', [0, 0.0, 0.18], [0.12, 0, 0]).box(0.044, 0.11, 0.016, '#101010', [0, -0.018, 0.3], [0.12, 0, 0]);
    k.box(0.01, 0.012, 0.5, D, [0, 0.074, -0.4], undefined, 'metal').ball(0.006, '#ff7a1f', [0, 0.09, -0.7], 1, 'glow', 8).box(0.028, 0.016, 0.012, D, [0, 0.082, -0.02], undefined, 'metal'); for (let i = 0; i < 4; i++) k.cyl(0.009, 0.009, 0.05, '#c23a2a', [0.034, 0.03, -0.13 + i * 0.026], [0, 0, 0]); },
    m: k => { k.box(0.052, 0.05, 0.15, '#4a2e1c', [0, 0, 0]); for (let i = 0; i < 5; i++) k.box(0.055, 0.052, 0.008, '#2a1910', [0, 0, -0.05 + i * 0.026]); } },
  sniper: { sight: 0.142, muzzle: [0, 0.05, -0.98], eject: [0.03, 0.055, -0.04], mag: [0, -0.01, -0.14], left: [0, 0.0, -0.38], k: k => {
    k.box(0.05, 0.07, 0.36, M, [0, 0.04, -0.12], undefined, 'metal').box(0.052, 0.05, 0.36, '#28331f', [0, 0.012, -0.34]).cyl(0.014, 0.018, 0.6, D, [0, 0.05, -0.62], [R, 0, 0], 'metal').box(0.04, 0.04, 0.09, D, [0, 0.05, -0.94], undefined, 'metal').box(0.04, 0.11, 0.05, '#28331f', [0, -0.055, 0.04], [0.35, 0, 0]).box(0.044, 0.09, 0.26, '#28331f', [0, 0.02, 0.2]).box(0.036, 0.03, 0.14, D, [0, 0.082, 0.17]).box(0.046, 0.13, 0.018, '#101010', [0, 0.005, 0.335]);
    k.cyl(0.022, 0.022, 0.2, D, [0, 0.142, -0.08], [R, 0, 0], 'metal').cyl(0.034, 0.024, 0.09, D, [0, 0.142, -0.22], [-R, 0, 0], 'metal').cyl(0.027, 0.024, 0.06, D, [0, 0.142, 0.04], [R, 0, 0], 'metal').cyl(0.03, 0.03, 0.004, '#3dc6ff', [0, 0.142, -0.266], [R, 0, 0], 'metal').box(0.02, 0.05, 0.03, L, [0, 0.1, -0.14], undefined, 'metal').box(0.02, 0.05, 0.03, L, [0, 0.1, -0.01], undefined, 'metal').cyl(0.006, 0.006, 0.06, L, [0.05, 0.05, 0.0], [0, 0, R], 'metal').ball(0.012, G, [0.082, 0.05, 0], 1, 'metal', 8);
    for (let i = 0; i < 6; i++) k.cone(0.008, 0.05, G, [0, 0.09, -0.38 - i * 0.05], undefined, i % 2 ? 'metal' : 'glow', 4); },
    m: k => k.box(0.034, 0.09, 0.09, '#22242a', [0, -0.045, 0]) },
  pistol: { sight: 0.082, muzzle: [0, 0.05, -0.24], eject: [0.02, 0.06, -0.06], mag: [0, -0.06, 0.0], left: [-0.012, -0.05, 0.01], k: k => {
    k.box(0.032, 0.036, 0.23, M, [0, 0.053, -0.1], undefined, 'metal').box(0.03, 0.03, 0.18, D, [0, 0.022, -0.09]).box(0.032, 0.11, 0.05, D, [0, -0.04, 0.008], [0.25, 0, 0]).cyl(0.008, 0.008, 0.02, '#050505', [0, 0.053, -0.22], [R, 0, 0], 'metal').box(0.006, 0.012, 0.01, G, [0, 0.077, -0.2], undefined, 'glow'); for (const x of [-0.009, 0.009]) k.box(0.006, 0.014, 0.01, D, [x, 0.077, 0.005]); for (let i = 0; i < 5; i++) k.box(0.034, 0.026, 0.004, D, [0, 0.055, -0.01 + i * -0.01]); },
    m: k => k.box(0.022, 0.09, 0.036, '#22242a', [0, 0, 0], [0.25, 0, 0]).box(0.034, 0.012, 0.052, G, [0, -0.045, 0.012], [0.25, 0, 0], 'metal') },
};
// hidden weapons
const tube = (k, r, l, c, at, kind = 'metal', seg = 18) => k.cyl(r, r, l, c, at, [R, 0, 0], kind, seg), grip = (k, z = 0.04, c = D) => k.box(0.04, 0.11, 0.05, c, [0, -0.065, z], [0.35, 0, 0]);
Object.assign(SHAPE, {
  rocket: { size: 0.8, sight: 0.136, muzzle: [0, 0.05, -0.66], mag: [0, 0.05, -0.62], left: [0, -0.03, -0.3], k: k => {
    tube(k, 0.066, 0.86, '#4b5a3c', [0, 0.05, -0.18]); tube(k, 0.082, 0.07, D, [0, 0.05, -0.6]); tube(k, 0.08, 0.1, D, [0, 0.05, 0.25]); for (const z of [-0.42, -0.1, 0.12]) tube(k, 0.07, 0.022, '#ff7a1f', [0, 0.05, z], 'glow'); tube(k, 0.058, 0.02, '#08080a', [0, 0.05, 0.302], 'matte');
    grip(k); k.box(0.034, 0.09, 0.04, D, [0, -0.05, -0.28]).box(0.03, 0.05, 0.08, M, [0, 0.13, -0.12], undefined, 'metal').box(0.05, 0.05, 0.004, '#ff7a1f', [0, 0.17, -0.16], undefined, 'glow').box(0.036, 0.036, 0.008, D, [0, 0.17, -0.158]); },
    m: k => { k.cone(0.05, 0.16, '#d9dbe0', [0, 0, -0.06], [-R, 0, 0], 'metal', 16); tube(k, 0.05, 0.1, '#c23a2a', [0, 0, 0.06]); } },
  sticky: { sight: 0.13, muzzle: [0, 0.05, -0.46], mag: [0, 0.03, -0.16], left: [0, -0.02, -0.33], k: k => {
    k.box(0.06, 0.07, 0.24, M, [0, 0.045, -0.02], undefined, 'metal').box(0.05, 0.02, 0.3, D, [0, 0.095, -0.1], undefined, 'metal'); tube(k, 0.042, 0.22, D, [0, 0.05, -0.36]); tube(k, 0.048, 0.025, '#ffd23d', [0, 0.05, -0.46], 'glow'); grip(k); k.box(0.044, 0.09, 0.15, D, [0, 0.02, 0.18]).box(0.036, 0.05, 0.05, D, [0, -0.02, -0.32]).box(0.006, 0.03, 0.006, '#ffd23d', [0, 0.115, -0.24], undefined, 'glow'); },
    m: k => { tube(k, 0.074, 0.13, '#22242a', [0, 0, 0], 'metal', 20); for (let i = 0; i < 6; i++) { const a = i * 1.047; tube(k, 0.02, 0.135, '#ffd23d', [Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0], 'metal', 10); } } },
  hole: { sight: 0.16, muzzle: [0, 0.05, -0.52], mag: [0, 0.055, -0.36], left: [0, -0.03, -0.24], k: k => {
    k.box(0.07, 0.09, 0.3, '#1b1722', [0, 0.04, -0.04], undefined, 'metal'); for (let i = 0; i < 4; i++) { const a = i * R + 0.785; k.box(0.016, 0.016, 0.34, '#6c4a96', [Math.cos(a) * 0.075, 0.055 + Math.sin(a) * 0.075, -0.34], undefined, 'metal'); } for (const z of [-0.2, -0.5]) k.add(new T.TorusGeometry(0.078, 0.011, 8, 26), '#b04dff', [0, 0.055, z], [0, 0, 0], 1, 'glow');
    grip(k); k.box(0.046, 0.1, 0.15, '#1b1722', [0, 0.02, 0.18]).box(0.075, 0.01, 0.16, '#b04dff', [0, 0.06, -0.04], undefined, 'glow'); },
    m: k => { k.ball(0.046, '#050308', [0, 0, 0], 1, 'metal', 18).add(new T.TorusGeometry(0.058, 0.005, 6, 26), '#e2b8ff', [0, 0, 0], [1.2, 0.4, 0], 1, 'glow'); } },
  rail: { size: 0.85, sight: 0.1275, muzzle: [0, 0.05, -1.02], mag: [0, 0.0, -0.02], left: [0, 0, -0.36], k: k => {
    k.box(0.056, 0.08, 0.4, '#1f242b', [0, 0.04, -0.1], undefined, 'metal'); for (const y of [0.028, 0.074]) k.box(0.03, 0.014, 0.74, L, [0, y, -0.65], undefined, 'metal'); k.box(0.01, 0.012, 0.74, G, [0, 0.051, -0.65], undefined, 'glow'); for (let i = 0; i < 7; i++) k.box(0.046, 0.075, 0.02, D, [0, 0.051, -0.36 - i * 0.1], undefined, 'metal').cone(0.008, 0.04, G, [0, 0.105, -0.36 - i * 0.1], undefined, 'metal', 4);
    grip(k); k.box(0.046, 0.1, 0.24, '#28331f', [0, 0.015, 0.2]).box(0.048, 0.13, 0.018, '#101010', [0, 0.005, 0.32]); tube(k, 0.025, 0.24, D, [0, 0.15, -0.08]); tube(k, 0.034, 0.05, G, [0, 0.15, -0.2]); k.box(0.02, 0.05, 0.12, L, [0, 0.105, -0.08], undefined, 'metal'); },
    m: k => k.box(0.034, 0.07, 0.07, '#22242a', [0, -0.05, -0.12]).box(0.037, 0.04, 0.03, G, [0, -0.05, -0.12], undefined, 'glow') },
  volt: { sight: 0.14, muzzle: [0, 0.05, -0.56], mag: [0, 0.05, -0.1], left: [0, -0.02, -0.28], k: k => {
    k.box(0.06, 0.05, 0.34, M, [0, 0.0, -0.08], undefined, 'metal'); for (let i = 0; i < 5; i++) k.add(new T.TorusGeometry(0.044 - i * 0.004, 0.009, 8, 20), '#b8752c', [0, 0.05, -0.27 - i * 0.045], [0, 0, 0], 1, 'metal'); tube(k, 0.012, 0.32, L, [0, 0.05, -0.38]); k.ball(0.028, '#4fd8ff', [0, 0.05, -0.55], 1, 'glow', 14); for (const m of [-1, 1]) k.box(0.007, 0.012, 0.2, L, [m * 0.045, 0.05, -0.47], [0, m * 0.2, 0], 'metal');
    grip(k); k.box(0.044, 0.09, 0.14, D, [0, 0.015, 0.18]).box(0.01, 0.03, 0.01, '#4fd8ff', [0, 0.115, -0.2], undefined, 'glow'); },
    m: k => { tube(k, 0.046, 0.2, '#123a4a', [0, 0, 0]); tube(k, 0.048, 0.05, '#4fd8ff', [0, 0, 0], 'glow'); for (const z of [-0.1, 0.1]) tube(k, 0.052, 0.02, D, [0, 0, z]); } },
  flame: { sight: 0.13, muzzle: [0, 0.04, -0.66], mag: [0, -0.09, -0.17], left: [0, -0.01, -0.4], k: k => {
    k.box(0.06, 0.07, 0.32, '#5a2a20', [0, 0.04, -0.06], undefined, 'metal'); tube(k, 0.02, 0.4, D, [0, 0.045, -0.42]); tube(k, 0.032, 0.08, L, [0, 0.045, -0.62]); for (let i = 0; i < 5; i++) tube(k, 0.028, 0.012, D, [0, 0.045, -0.3 - i * 0.05]); k.cone(0.014, 0.05, '#ff7a1f', [0, -0.002, -0.66], [-R, 0, 0], 'glow', 8); tube(k, 0.008, 0.36, L, [0, 0.002, -0.46]);
    grip(k); k.box(0.044, 0.09, 0.16, D, [0, 0.015, 0.18]).box(0.036, 0.05, 0.06, D, [0, 0.0, -0.4]).box(0.062, 0.012, 0.2, '#ff4d1f', [0, 0.055, -0.06], undefined, 'glow').box(0.008, 0.03, 0.008, '#ff4d1f', [0, 0.115, -0.2], undefined, 'glow'); },
    m: k => { for (const x of [-0.038, 0.038]) { tube(k, 0.036, 0.2, '#a8322a', [x, 0, 0]); k.ball(0.036, '#a8322a', [x, 0, -0.1], 1, 'metal', 12).ball(0.036, '#a8322a', [x, 0, 0.1], 1, 'metal', 12); } } },
  mini: { sight: 0.17, muzzle: [0, 0.02, -0.72], mag: [0, 0.02, -0.42], left: [0, 0.03, -0.12], k: k => {
    k.box(0.11, 0.12, 0.26, M, [0, 0.02, -0.06], undefined, 'metal').box(0.116, 0.03, 0.2, '#ff3b8d', [0, 0.04, -0.06], undefined, 'glow').box(0.1, 0.1, 0.12, D, [0.085, -0.05, -0.04]).box(0.02, 0.02, 0.2, D, [0, 0.12, -0.08], undefined, 'metal'); for (const z of [0.03, -0.17]) k.box(0.02, 0.06, 0.02, D, [0, 0.095, z], undefined, 'metal'); tube(k, 0.06, 0.05, D, [0, 0.02, -0.21]); grip(k, 0.08); },
    m: k => { for (let i = 0; i < 6; i++) { const a = i * 1.047; tube(k, 0.0125, 0.56, L, [Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0], 'metal', 10); } for (const z of [-0.22, -0.02, 0.16]) tube(k, 0.054, 0.022, D, [0, 0, z]); } },
});
// open reflex sight: thin frame, the dot itself is a sprite added to the first-person model
function reflex(k, y, z) {
  k.box(0.034, 0.014, 0.05, D, [0, 0.102, z], undefined, 'metal'); const w = 0.021, h = 0.021;
  for (const m of [-1, 1]) k.box(0.0035, h * 2, 0.024, D, [m * w, y, z], undefined, 'metal'); k.box(w * 2, 0.0035, 0.024, D, [0, y + h, z], undefined, 'metal').box(w * 2, 0.0035, 0.024, D, [0, y - h, z], undefined, 'metal');
}

const cache = {};
const parts = id => cache[id] ||= (() => { const a = new Kit(), b = new Kit(); SHAPE[id].k(a); SHAPE[id].m(b); return { body: a.build(), mag: b.build() }; })();
// real 3D models take the place of the built ones: models/weapons.json lists them, tools/pack-weapon.py makes the files
export async function loadGuns() {
  try {
    const list = await (await fetch('models/weapons.json')).json(), loader = new GLTFLoader();
    await Promise.all(Object.entries(list).map(async ([id, o]) => {
      try {
        const g = (await loader.loadAsync(`models/weapons/${id}.glb`)).scene, body = g.getObjectByName('body'), mag = g.getObjectByName('mag'); if (!SHAPE[id] || !body || !mag) throw new Error('needs the parts body and mag');
        const m = body.material; mag.material = m; m.color.setScalar(o.bright || 1); m.emissiveIntensity = o.glow ?? 1; for (const t of [m.map, m.emissiveMap]) if (t) t.anisotropy = 8; for (const q of [body, mag]) q.castShadow = true;
        const { bright, glow, ...where } = o; Object.assign(SHAPE[id], where); cache[id] = { body, mag };
      } catch (e) { console.warn('weapon model', id, e.message); }   // the built one stays
    }));
  } catch (_) { /* no list, no models */ }
}
export function gunModel(id) { const g = new T.Group(), p = parts(id), m = p.mag.clone(); g.add(p.body.clone()); m.position.set(...SHAPE[id].mag); g.add(m); return g; }

const handKit = () => {                                            // XRIDER's glove and sleeve
  const k = new Kit(); k.pill(0.036, 0.03, '#16171a', [0, 0, 0], [0, 0, R]); for (let i = 0; i < 4; i++) k.pill(0.0125, 0.03, '#1d1f23', [-0.027 + i * 0.018, 0.016, -0.034], [R * 0.8, 0, 0]).cone(0.007, 0.02, G, [-0.027 + i * 0.018, 0.034, -0.012], undefined, 'metal', 4);
  k.pill(0.013, 0.03, '#1d1f23', [0.036, 0.022, 0.004], [0.4, 0, -0.5]).cyl(0.034, 0.04, 0.07, '#141518', [0, -0.012, 0.06], [R, 0, 0]).cyl(0.043, 0.043, 0.014, G, [0, -0.012, 0.09], [R, 0, 0], 'glow').cyl(0.044, 0.06, 0.3, '#1b1c20', [0, -0.012, 0.245], [R, 0, 0]);
  k.box(0.05, 0.004, 0.009, G, [0, 0.036, 0.16], [0, 0.7, 0], 'glow').box(0.05, 0.004, 0.009, G, [0, 0.036, 0.16], [0, -0.7, 0], 'glow'); return k.build();
};

// ---------------------------------------------------------------- first-person view
export class ViewModel {
  constructor(renderScene) {
    this.scene = renderScene; this.pivot = new T.Group(); renderScene.add(this.pivot); this.guns = {}; this.sway = { x: 0, y: 0 }; this.k = 0; this.kr = 0; this.bob = 0; this.land = 0; this.swap = 1; this.sp = 0; this.sl = 0;
    const flash = document.createElement('canvas'); flash.width = flash.height = 128; const g = flash.getContext('2d'); g.translate(64, 64); const q = g.createRadialGradient(0, 0, 2, 0, 0, 60); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#ffe9a0'); q.addColorStop(0.6, 'rgba(255,140,30,.5)'); q.addColorStop(1, 'rgba(255,90,0,0)'); g.fillStyle = q;
    for (let i = 0; i < 7; i++) { g.rotate(0.9); g.beginPath(); g.moveTo(-9, 0); g.lineTo(0, -34 - (i % 3) * 13); g.lineTo(9, 0); g.fill(); } g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill();
    this.flash = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(flash), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); this.flash.visible = false;
    const dot = document.createElement('canvas'); dot.width = dot.height = 64; const d = dot.getContext('2d'); d.strokeStyle = '#7dff2a'; d.lineWidth = 3; d.beginPath(); d.arc(32, 32, 22, 0, 7); d.stroke(); d.fillStyle = '#d6ff9c'; d.beginPath(); d.arc(32, 32, 4, 0, 7); d.fill();
    this.dotTex = new T.CanvasTexture(dot); this.light = new T.PointLight('#ffb45a', 0, 4); renderScene.add(this.light);
    for (const id in GUNS) {
      const S = SHAPE[id], p = parts(id), grp = new T.Group(), mag = p.mag.clone(); grp.add(p.body.clone()); mag.position.set(...S.mag); grp.add(mag);
      const r = handKit(), l = handKit(); r.position.set(0.006, -0.055, 0.045); r.rotation.set(0.25, 0.1, -0.5); l.scale.x = -1; l.position.set(S.left[0] - 0.012, S.left[1] - 0.03, S.left[2]); l.rotation.set(0.5, -0.55, 0.35); grp.add(r, l);
      if (id === 'ar' || id === 'smg') { const s = new T.Sprite(new T.SpriteMaterial({ map: this.dotTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); s.scale.setScalar(0.02); s.position.set(0, S.sight, S.dot ?? -0.09); grp.add(s); }
      grp.traverse(o => { o.castShadow = o.receiveShadow = false; }); grp.visible = false; grp.scale.setScalar(S.size || 1); this.pivot.add(grp); this.guns[id] = { grp, mag, l, lp: l.position.clone(), mp: mag.position.clone(), S };
    }
    this.pivot.add(this.flash);
  }
  show(id) { for (const k in this.guns) this.guns[k].grp.visible = k === id; this.id = id; this.swap = 0; }
  fire(g) { this.k = 1; this.kr = Math.random() - 0.5; this.flash.position.set(...this.guns[this.id].S.muzzle); this.flash.material.rotation = Math.random() * 6; this.flash.scale.setScalar(g.volt || g.flame ? 0.12 : g.pellets || g.scope || g.heavy ? 0.34 : 0.19 + Math.random() * 0.07); this.ft = 0.045; }
  // p: player state
  update(dt, p) {
    const o = this.guns[this.id]; if (!o) return; const a = p.ads, S = o.S, g = GUNS[this.id], e = (r) => 1 - Math.exp(-r * dt);
    this.k += (0 - this.k) * e(g.pump ? 9 : 17); this.swap = Math.min(1, this.swap + dt * 3.4); this.land += (0 - this.land) * e(9); this.sp += ((p.sprinting ? 1 : 0) - this.sp) * e(11); this.sl += ((p.sliding ? 1 : 0) - this.sl) * e(11);
    this.sway.x += (T.MathUtils.clamp(-p.mx * 0.0009, -0.05, 0.05) - this.sway.x) * e(10); this.sway.y += (T.MathUtils.clamp(p.my * 0.0009, -0.05, 0.05) - this.sway.y) * e(10);
    this.bob += dt * p.hspeed * 1.75; const w = (p.grounded && !p.sliding ? Math.min(1, p.hspeed / 5) : 0.1) * (1 - a * 0.88), bx = Math.sin(this.bob) * 0.011 * w * (1 + this.sp * 1.6), by = -Math.abs(Math.cos(this.bob)) * 0.012 * w * (1 + this.sp), br = Math.sin(performance.now() * 0.0016) * 0.0016 * (1 - a * 0.7);
    const L = T.MathUtils.lerp, s = a * a * (3 - 2 * a), hx = this.id === 'pistol' ? 0.12 : 0.145, hy = this.id === 'pistol' ? -0.15 : -0.185, hz = this.id === 'pistol' ? -0.42 : -0.43, az = this.id === 'pistol' ? -0.34 : g.scope ? -0.16 : -0.2;
    const P = this.pivot.position, Q = this.pivot.rotation, sw = 1 - this.swap, rl = p.reloading ? p.reloadT : 0;
    P.set(L(hx, 0, s) + bx + this.sway.x * (1 - a * 0.7), L(hy, -S.sight, s) + by + br + this.sway.y * (1 - a * 0.7) - this.land * 0.05 - sw * sw * 0.3, L(hz, az, s) + this.k * (g.pump || g.heavy ? 0.09 : 0.032) * (1 - a * 0.35));
    Q.set(this.k * (g.pump || g.heavy ? 0.16 : 0.035) * (1 - a * 0.75) - sw * 0.7 + this.sway.y * 1.4, this.sway.x * 1.6 + this.kr * this.k * 0.02 * (1 - a), this.sway.x * -1.5 + this.kr * this.k * 0.06 * (1 - a) - bx * 1.2);
    P.x -= this.sp * 0.05; P.y -= this.sp * 0.03; Q.y += this.sp * 0.75; Q.x -= this.sp * 0.22; Q.z += this.sp * 0.12; Q.z += this.sl * 0.35; P.y += this.sl * 0.03;
    // reload: tilt, mag out, mag in, charge
    if (g.spin) o.mag.rotation.z += dt * 26 * (p.spin || 0); else if (g.launch === 'hole') o.mag.rotation.y += dt * 2; o.mag.visible = g.launch !== 'rocket' || p.ammo[this.id]?.mag > 0 || rl > 0.45; o.mag.position.copy(o.mp); o.l.position.copy(o.lp);
    if (rl > 0) {
      const t = Math.sin(Math.min(1, rl * 5) * R) * Math.sin(Math.min(1, (1 - rl) * 6) * R); Q.z -= t * 0.42; Q.x += t * 0.2; P.y -= t * 0.03;
      if (S.pump) { const c = Math.sin(rl * Math.PI * 10); o.l.position.y -= t * (0.05 + c * 0.03); o.l.position.z += t * 0.24; }
      else { const d = rl < 0.45 ? Math.max(0, (rl - 0.14) / 0.31) : Math.max(0, 1 - (rl - 0.45) / 0.25), y = d * d * 0.32; o.mag.position.y -= y; o.mag.position.z += y * 0.15; const r = Math.min(1, rl * 7) * Math.min(1, Math.max(0, (0.86 - rl) * 7)); o.l.position.lerp(new T.Vector3(o.mp.x - 0.01, o.mp.y - 0.13 - y, o.mp.z + 0.02), r); if (rl > 0.8 && rl < 0.9) P.z += 0.012; }
    } else if (S.pump && p.cycle > 0) { const c = Math.sin(Math.min(1, p.cycle) * Math.PI); o.mag.position.z += c * 0.1; o.l.position.z += c * 0.1; Q.z += c * 0.06; }
    else if (g.pump && p.cycle > 0) { const c = Math.sin(Math.min(1, p.cycle) * Math.PI); Q.z += c * 0.22; P.y -= c * 0.02; }
    if (p.melee > 0) { const c = Math.sin((1 - p.melee) * Math.PI); P.z -= c * 0.22; P.x -= c * 0.16; Q.y += c * 0.9; Q.z += c * 0.5; }
    if (p.throwing > 0) { P.y -= Math.sin(p.throwing * Math.PI) * 0.2; }
    this.ft = Math.max(0, (this.ft || 0) - dt); this.flash.visible = this.ft > 0; this.light.intensity = this.ft > 0 ? 3 : 0; this.light.position.set(P.x, P.y + 0.1, P.z - 0.7);
    this.pivot.visible = !(g.scope && a > 0.88);
  }
}
