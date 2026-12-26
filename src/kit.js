// Small modelling kit: throw coloured primitives in, get at most three merged meshes out (matte, metal, glow).
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const MAT = {
  matte: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05 }),
  metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.75 }),
  glow: new T.MeshBasicMaterial({ vertexColors: true }),
};
const c = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3();

export class Kit {
  constructor() { this.g = { matte: [], metal: [], glow: [] }; }
  add(geo, color, at = [0, 0, 0], rot = [0, 0, 0], scale = 1, kind = 'matte') {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv');
    sc.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
    m.compose(v.set(...at), q.setFromEuler(e.set(...rot)), sc); g.applyMatrix4(m);
    c.set(color); if (kind === 'glow') c.multiplyScalar(1.15);
    const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new T.BufferAttribute(a, 3)); this.g[kind].push(g); return this;
  }
  box(w, h, d, color, at, rot, kind) { return this.add(new T.BoxGeometry(w, h, d), color, at, rot, 1, kind); }
  cyl(r1, r2, h, color, at, rot, kind, seg = 14) { return this.add(new T.CylinderGeometry(r1, r2, h, seg), color, at, rot, 1, kind); }
  ball(r, color, at, scale, kind, seg = 18) { return this.add(new T.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), color, at, [0, 0, 0], scale, kind); }
  cone(r, h, color, at, rot, kind, seg = 5) { return this.add(new T.ConeGeometry(r, h, seg), color, at, rot, 1, kind); }
  pill(r, l, color, at, rot, kind) { return this.add(new T.CapsuleGeometry(r, l, 4, 12), color, at, rot, 1, kind); }
  build(shadow = true, mats = MAT) {
    const out = new T.Group();
    for (const k in this.g) if (this.g[k].length) { const s = new T.Mesh(mergeGeometries(this.g[k]), mats[k]); s.castShadow = shadow && k !== 'glow'; s.receiveShadow = k !== 'glow'; out.add(s); }
    return out;
  }
}

export function canvasTexture(w, h, draw, repeat = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
