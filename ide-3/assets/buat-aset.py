"""Aset baru untuk ide-3 (jalankan dari folder ini):  python3 buat-aset.py <folder-foto-mentah>

1. cincin-3d.glb : sepasang cincin emas (pria polos, wanita dengan berlian berfaset), dibuat dari rumus geometri
2. amplop.webp, surat-1.webp, surat-2.webp : foto surat & amplop lama (domain publik) yang dipotong & dihangatkan
"""
import json, struct, sys
import numpy as np
from PIL import Image, ImageFilter

RAW = sys.argv[1] if len(sys.argv) > 1 else 'mentah'


# ================= 1. Cincin 3D =================
class Part:
    """Kumpulan segitiga satu material. Normal tiap titik ikut disimpan (halus atau datar/berfaset)."""
    def __init__(self):
        self.v, self.n, self.idx = [], [], []

    def tri(self, a, b, c, na, nb, nc):
        a, b, c = map(np.asarray, (a, b, c))
        if np.dot(np.cross(b - a, c - a), np.add(np.add(na, nb), nc)) < 0:   # sisi depan searah normal
            b, c, nb, nc = c, b, nc, nb
        k = len(self.v)
        self.v += [a, b, c]; self.n += [na, nb, nc]; self.idx += [k, k + 1, k + 2]

    def facet(self, a, b, c, center):
        n = np.cross(np.subtract(b, a), np.subtract(c, a)); n = n / np.linalg.norm(n)
        if np.dot(n, np.subtract(a, center)) < 0: n = -n                   # normal menghadap keluar
        self.tri(a, b, c, n, n, n)

    def ring(self, rc, a, b, seg=128, prof=40, power=4):
        """Cincin = penampang 'kotak bulat' (superellipse) yang diputar mengelilingi sumbu z."""
        t = np.linspace(0, 2 * np.pi, prof, endpoint=False)
        c, s = np.cos(t), np.sin(t)
        pr = rc + a * np.sign(c) * np.abs(c) ** (2 / power)                   # jari-jari
        pw = b * np.sign(s) * np.abs(s) ** (2 / power)                        # lebar (arah z)
        tang = np.stack([np.roll(pr, -1) - np.roll(pr, 1), np.roll(pw, -1) - np.roll(pw, 1)], 1)
        nrm = np.stack([tang[:, 1], -tang[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1)[:, None]
        if np.dot(nrm[0], [1, 0]) < 0: nrm = -nrm
        th = np.linspace(0, 2 * np.pi, seg + 1)
        P = lambda i, j: np.array([pr[j] * np.cos(th[i]), pr[j] * np.sin(th[i]), pw[j]])
        N = lambda i, j: np.array([nrm[j, 0] * np.cos(th[i]), nrm[j, 0] * np.sin(th[i]), nrm[j, 1]])
        for i in range(seg):
            for j in range(prof):
                k = (j + 1) % prof
                self.tri(P(i, j), P(i + 1, j), P(i + 1, k), N(i, j), N(i + 1, j), N(i + 1, k))
                self.tri(P(i, j), P(i + 1, k), P(i, k), N(i, j), N(i + 1, k), N(i, k))

    def ellipsoid(self, center, radii, seg=(14, 8)):
        def pt(i, j):
            th, ph = 2 * np.pi * i / seg[0], np.pi * j / seg[1]
            s = np.array([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)])
            n = s / radii; return center + s * radii, n / np.linalg.norm(n)
        for i in range(seg[0]):
            for j in range(seg[1]):
                (a, na), (b, nb), (c, nc), (d, nd) = pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)
                if j > 0: self.tri(a, b, c, na, nb, nc)
                if j < seg[1] - 1: self.tri(a, c, d, na, nc, nd)


def diamond(part, base_y, R=.2):
    """Berlian potongan 'brilliant' sederhana: meja segi-8, mahkota, korset segi-16, paviliun runcing ke bawah."""
    gy, ty = base_y + .19, base_y + .19 + .075                               # tinggi korset & meja
    girdle = [np.array([R * np.cos(a), gy, R * np.sin(a)]) for a in np.linspace(0, 2 * np.pi, 16, endpoint=False)]
    table = [np.array([.11 * np.cos(a), ty, .11 * np.sin(a)]) for a in np.linspace(0, 2 * np.pi, 8, endpoint=False) + np.pi / 8]
    center = np.array([0, gy, 0]); culet = np.array([0, base_y, 0])
    for i in range(8):
        part.facet(np.array([0, ty, 0]), table[i], table[(i + 1) % 8], center)                       # meja
        t0, t1 = table[i], table[(i + 1) % 8]
        g0, g1, g2 = girdle[2 * i], girdle[2 * i + 1], girdle[(2 * i + 2) % 16]
        part.facet(t0, g0, g1, center); part.facet(t0, g1, t1, center); part.facet(t1, g1, g2, center)  # mahkota
    for i in range(16):
        part.facet(girdle[i], girdle[(i + 1) % 16], culet, center)                                    # paviliun


groom, bride, stone = Part(), Part(), Part()
groom.ring(rc=.9, a=.09, b=.2)                                  # cincin pria: lebar & polos
bride.ring(rc=.86, a=.065, b=.11)                               # cincin wanita: ramping
top = .86 + .065
diamond(stone, top + .02)
for ang in np.radians([45, 135, 225, 315]):                     # 4 cakar penjepit berlian
    bride.ellipsoid(np.array([.17 * np.cos(ang), top + .14, .17 * np.sin(ang)]), np.array([.028, .13, .028]))
bride.ellipsoid(np.array([0, top + .02, 0]), np.array([.12, .04, .12]))   # dudukan berlian


def write_glb(path, nodes, materials):
    """nodes: [(nama, [(Part, indeks_material), ...])]. Titik kembar digabung supaya file kecil."""
    bin_data, views, accessors = bytearray(), [], []
    def add(arr, kind, comp, target):
        while len(bin_data) % 4: bin_data.append(0)
        views.append({'buffer': 0, 'byteOffset': len(bin_data), 'byteLength': arr.nbytes, 'target': target})
        bin_data.extend(arr.tobytes())
        acc = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr), 'type': kind}
        if kind == 'VEC3' and target == 34962: acc['min'] = arr.min(0).tolist(); acc['max'] = arr.max(0).tolist()
        accessors.append(acc); return len(accessors) - 1
    meshes, gnodes = [], []
    for name, parts in nodes:
        prims = []
        for part, m in parts:
            rows = np.hstack([np.array(part.v), np.array(part.n)]).astype(np.float32)
            uniq, inv = np.unique(rows.round(6), axis=0, return_inverse=True)
            prims.append({'attributes': {'POSITION': add(uniq[:, :3].copy(), 'VEC3', 5126, 34962),
                                         'NORMAL': add(uniq[:, 3:].copy(), 'VEC3', 5126, 34962)},
                          'indices': add(inv.ravel()[np.array(part.idx)].astype(np.uint32), 'SCALAR', 5125, 34963), 'material': m})
        meshes.append({'name': name, 'primitives': prims}); gnodes.append({'name': name, 'mesh': len(meshes) - 1})
    while len(bin_data) % 4: bin_data.append(0)
    gltf = {'asset': {'version': '2.0', 'generator': 'buat-aset.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(gnodes)))}],
            'nodes': gnodes, 'meshes': meshes, 'materials': materials, 'accessors': accessors, 'bufferViews': views,
            'buffers': [{'byteLength': len(bin_data)}]}
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    glb = struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_data))
    glb += struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_data), 0x004E4942) + bin_data
    open(path, 'wb').write(glb)
    print(path, f'{len(glb) / 1024:.0f} KB')


write_glb('cincin-3d.glb', [('CincinPria', [(groom, 0)]), ('CincinWanita', [(bride, 0), (stone, 1)])], [
    {'name': 'gold', 'pbrMetallicRoughness': {'baseColorFactor': [1.0, .70, .30, 1], 'metallicFactor': 1, 'roughnessFactor': .16}},
    {'name': 'diamond', 'pbrMetallicRoughness': {'baseColorFactor': [.96, .98, 1, 1], 'metallicFactor': 1, 'roughnessFactor': .02}},
])


# ================= 2. Surat & amplop =================
def paper_crop(path, pad=4):
    """Potong ke batas kertas (latar foto museum yang putih/abu dibuang) lalu hangatkan warnanya."""
    im = Image.open(path).convert('RGB')
    a = np.asarray(im).astype(float)
    bg = np.median(np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3), a[:, :8].reshape(-1, 3)]), 0)
    mask = np.linalg.norm(a - bg, axis=2) > 18
    mask = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(9))) > 128
    rows, cols = np.where(mask.any(1))[0], np.where(mask.any(0))[0]
    box = (cols[0] + pad, rows[0] + pad, cols[-1] - pad, rows[-1] - pad)
    a = a[box[1]:box[3], box[0]:box[2]] / 255
    a = np.clip(a * np.array([1.02, .99, .94]) + .03, 0, 1)                # sedikit lebih gading
    return a


env = paper_crop(f'{RAW}/envelope.jpg')
h, w = env.shape[:2]
y0, y1, x0, x1 = int(h * .80), int(h * .97), int(w * .70), int(w * .99)   # tutup label nomor arsip di pojok
env[y0:y1, x0:x1] = env[y0 - (y1 - y0):y0, x0:x1]
hsv_red = (env[..., 0] > env[..., 1] * 1.8) & (env[..., 0] > .35)        # segel lilin merah -> merah mawar
env[hsv_red] = np.clip(env[hsv_red] * np.array([.95, .55, .62]) + np.array([.05, .08, .1]), 0, 1)
for name, arr in [('amplop.webp', env), ('surat-1.webp', paper_crop(f'{RAW}/letterA.jpg')), ('surat-2.webp', paper_crop(f'{RAW}/letterB.jpg'))]:
    img = Image.fromarray((arr * 255).astype(np.uint8))
    img.thumbnail((900, 900), Image.LANCZOS)
    img.save(name, quality=82); print(name, img.size)
