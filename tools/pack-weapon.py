"""Turns a downloaded weapon model into the small file the game uses.
    python tools/pack-weapon.py ar "C:/folder/with/the/model"      (needs: pip install numpy pillow)
The folder holds one GLB (with its colour texture inside) and texture_emissive.png. Result: models/weapons/<id>.glb with
two parts, body and mag, in the game's own space: muzzle towards -z, grip near the origin, metres."""
import io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image

# All boxes are in the space of the downloaded model: (min z, max z, min y, max y).
RECIPE = {
    'ar': dict(glb='base_basic_shaded.glb', turn=180, scale=1.66, move=(0.0058, -0.201, -0.17), mag=(-0.03, 0.11, -1, 0.117), pivot=(0, -0.007, -0.187),
               glass=0.2,                                   # white glowing faces above this height are sight glass: left out, so you can see through
               flat=[(-0.145, -0.083, 0.2, 1)]),            # pressed down to its lower edge and made narrow: the rear iron sight would block the view
}

def main(gun, folder):
    r, src = RECIPE[gun], Path(folder); raw = (src / r['glb']).read_bytes(); n = struct.unpack('<I', raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); data = raw[28 + n:]
    def read(i):
        a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]; t = {5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(data, t, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c).copy()
    prim = doc['meshes'][0]['primitives'][0]; at = prim['attributes']; P, N, U, F = read(at['POSITION']), read(at['NORMAL']), read(at['TEXCOORD_0']), read(prim['indices']).reshape(-1, 3).astype(np.uint32)
    img = doc['images'][0]; v = doc['bufferViews'][img['bufferView']]; color = Image.open(io.BytesIO(data[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB'); glow = Image.open(src / 'texture_emissive.png').convert('RGB')
    mid, uv, E = P[F].mean(1), U[F].mean(1), np.asarray(glow).astype(int); h, w = E.shape[:2]; e = E[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
    keep = ~((mid[:, 1] > r['glass']) & (e[:, 0] > 190) & (e[:, 2] > 190)) if r.get('glass') else np.ones(len(F), bool)
    z0, z1, y0, y1 = r['mag']; mag = (mid[:, 2] > z0) & (mid[:, 2] < z1) & (mid[:, 1] > y0) & (mid[:, 1] < y1)
    for z0, z1, y0, y1 in r.get('flat', []): m = (P[:, 2] > z0) & (P[:, 2] < z1) & (P[:, 1] > y0) & (P[:, 1] < y1); P[m, 1] = y0; P[m, 0] = np.clip(P[m, 0], 0.0035 - 0.012, 0.0035 + 0.012); N[m] = (0, 1, 0)
    a = np.radians(r['turn']); M = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); P = P @ M.T * r['scale'] + r['move']; N = N @ M.T
    out, views, acc, meshes = b'', [], [], []
    def add(b, target=None):
        nonlocal out; out += b'\0' * (-len(out) % 4); views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(b), **({'target': target} if target else {})}); out += b; return len(views) - 1
    for name, pick, base in (('body', keep & ~mag, (0, 0, 0)), ('mag', keep & mag, r['pivot'])):
        used, idx = np.unique(F[pick], return_inverse=True); p = (P[used] - base).astype('<f4'); k = len(acc)
        acc += [{'bufferView': add(p.tobytes(), 34962), 'componentType': 5126, 'count': len(p), 'type': 'VEC3', 'min': p.min(0).tolist(), 'max': p.max(0).tolist()}, {'bufferView': add(N[used].astype('<f4').tobytes(), 34962), 'componentType': 5126, 'count': len(p), 'type': 'VEC3'},
                {'bufferView': add(U[used].astype('<f4').tobytes(), 34962), 'componentType': 5126, 'count': len(p), 'type': 'VEC2'}, {'bufferView': add(idx.reshape(-1).astype('<u2').tobytes(), 34963), 'componentType': 5123, 'count': idx.size, 'type': 'SCALAR'}]
        meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': k, 'NORMAL': k + 1, 'TEXCOORD_0': k + 2}, 'indices': k + 3, 'material': 0}]}); print(name, int(pick.sum()), 'triangles', p.min(0).round(3), p.max(0).round(3))
    def jpg(im, size, q): b = io.BytesIO(); im.resize((size, size), Image.LANCZOS).save(b, 'JPEG', quality=q, subsampling=0); return add(b.getvalue())
    images = [{'mimeType': 'image/jpeg', 'bufferView': jpg(color, 1024, 88)}, {'mimeType': 'image/jpeg', 'bufferView': jpg(glow, 512, 88)}]
    g = {'asset': {'version': '2.0', 'generator': 'pack-weapon'}, 'scene': 0, 'scenes': [{'nodes': [0, 1]}], 'nodes': [{'name': 'body', 'mesh': 0}, {'name': 'mag', 'mesh': 1}], 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'images': images, 'samplers': [{}], 'textures': [{'source': 0, 'sampler': 0}, {'source': 1, 'sampler': 0}],
         'materials': [{'name': gun, 'doubleSided': True, 'emissiveFactor': [1, 1, 1], 'emissiveTexture': {'index': 1}, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.25, 'roughnessFactor': 0.5}}], 'buffers': [{'byteLength': 0}]}
    out += b'\0' * (-len(out) % 4); g['buffers'][0]['byteLength'] = len(out); js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    to = Path(__file__).parent.parent / 'models/weapons'; to.mkdir(parents=True, exist_ok=True); (to / f'{gun}.glb').write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + out); print(gun, (to / f'{gun}.glb').stat().st_size // 1024, 'KB')

main(*sys.argv[1:3])
