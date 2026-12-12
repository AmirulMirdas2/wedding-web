"""Membuat model 3D bingkai foto (bingkai-3d.glb) hanya dengan numpy + Pillow.

Isi model (satuan meter, menghadap +Z):
  - list bingkai emas: penampang (profil) klasik yang "disapukan" mengelilingi persegi panjang
  - deretan mutiara di cekungan list, hiasan mawar + daun di keempat sudut, mahkota kipas di atas
  - passe-partout (karton gading di sekeliling foto) dengan potongan miring
  - foto (material bernama "photo", teksturnya bisa diganti dari website)
  - papan belakang dari kertas gading bertulisan (material "back", teksturnya juga bisa diganti dari website)

Jalankan:  python3 buat-bingkai-3d.py [foto.jpg]
"""
import io, json, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = 'bingkai-3d.glb'
PHOTO = sys.argv[1] if len(sys.argv) > 1 else 'foto-kiri.webp'
# Tulisan contoh di belakang bingkai (di website nanti tiap bingkai bisa punya tulisan sendiri)
BACK_TITLE = 'Rizky & Aisyah'
BACK_TEXT = 'Hari pertama\nkami bertemu'
BACK_DATE = '12 · 02 · 2021'

HW, HH = .185, .235          # setengah lebar/tinggi lubang bingkai
FW = .075                    # lebar list bingkai

# ---------- penampang list bingkai: (u = jarak keluar dari tepi dalam, z = tinggi) ----------
KEY = [(0, .004), (0, .010), (.003, .015), (.007, .016), (.010, .013), (.013, .012), (.020, .016), (.028, .017),
       (.034, .0135), (.040, .016), (.046, .024), (.052, .031), (.058, .034), (.064, .033), (.069, .028),
       (.072, .022), (.075, .018), (.075, 0)]


def catmull_rom(pts, n=5):
    """Haluskan titik-titik penampang menjadi kurva (titik pertama & terakhir dibiarkan tajam)."""
    p = np.array(pts, float)
    out = [p[0]]
    inner = np.vstack([p[1], p[1:-1], p[-2]])
    for i in range(1, len(inner) - 2):
        p0, p1, p2, p3 = inner[i - 1:i + 3]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out += [p[-2], p[-1]]
    return np.array(out)


class Part:
    """Kumpulan segitiga untuk satu material."""
    def __init__(self):
        self.v, self.n, self.uv, self.idx = [], [], [], []

    def tri(self, a, b, c, na, nb, nc, uva=(0, 0), uvb=(0, 0), uvc=(0, 0)):
        a, b, c = map(np.asarray, (a, b, c))
        face = np.cross(b - a, c - a)
        if np.dot(face, np.add(np.add(na, nb), nc)) < 0:      # pastikan sisi depan menghadap arah normal
            b, c, nb, nc, uvb, uvc = c, b, nc, nb, uvc, uvb
        k = len(self.v)
        self.v += [a, b, c]; self.n += [na, nb, nc]; self.uv += [uva, uvb, uvc]; self.idx += [k, k + 1, k + 2]

    def quad(self, a, b, c, d, na, nb, nc, nd, uvs=((0, 0),) * 4):
        self.tri(a, b, c, na, nb, nc, uvs[0], uvs[1], uvs[2])
        self.tri(a, c, d, na, nc, nd, uvs[0], uvs[2], uvs[3])

    def flat_quad(self, a, b, c, d, up, uvs=((0, 0),) * 4):
        n = np.cross(np.subtract(b, a), np.subtract(d, a)); n = n / np.linalg.norm(n)
        if np.dot(n, up) < 0:
            n = -n
        self.quad(a, b, c, d, n, n, n, n, uvs)

    def ellipsoid(self, center, radii, angle=0, seg=(12, 7)):
        cz, sz = np.cos(angle), np.sin(angle)
        R = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
        def pt(i, j):
            th, ph = 2 * np.pi * i / seg[0], np.pi * j / seg[1]
            s = np.array([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)])
            p = center + R @ (s * radii)
            n = R @ (s / radii); return p, n / np.linalg.norm(n)
        for i in range(seg[0]):
            for j in range(seg[1]):
                (a, na), (b, nb), (c, nc), (d, nd) = pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)
                if j > 0: self.tri(a, b, c, na, nb, nc)
                if j < seg[1] - 1: self.tri(a, c, d, na, nc, nd)


gold, mat, photo, back = Part(), Part(), Part(), Part()

# ---------- 1. List bingkai: tiap titik penampang mengikuti persegi panjang yang membesar sebesar u ----------
prof = catmull_rom(KEY)
corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
side_out = [(0, -1), (1, 0), (0, 1), (-1, 0)]


def seg_normal(p, q):
    d = q - p; n = np.array([-d[1], d[0]]); return n / np.linalg.norm(n)   # tegak lurus, ke luar/atas


seg_n = [seg_normal(prof[i], prof[i + 1]) for i in range(len(prof) - 1)]
for i in range(len(prof) - 1):
    # normal halus antar segmen, kecuali di sudut tajam (> 45°) supaya tepi tetap tegas
    def blend(a, b):
        return (a + b) / np.linalg.norm(a + b) if np.dot(a, b) > .7 else a
    n0 = blend(seg_n[i], seg_n[i - 1]) if i > 0 else seg_n[i]
    n1 = blend(seg_n[i], seg_n[i + 1]) if i < len(seg_n) - 1 else seg_n[i]
    (u0, z0), (u1, z1) = prof[i], prof[i + 1]
    for k in range(4):
        (sx, sy), (tx, ty), (ox, oy) = corners[k], corners[(k + 1) % 4], side_out[k]
        P = lambda sx, sy, u, z: (sx * (HW + u), sy * (HH + u), z)
        N = lambda n: (ox * n[0], oy * n[0], n[1])
        gold.quad(P(sx, sy, u0, z0), P(tx, ty, u0, z0), P(tx, ty, u1, z1), P(sx, sy, u1, z1), N(n0), N(n0), N(n1), N(n1))

# ---------- 2. Mutiara di cekungan list ----------
ub, zb, r = .034, .0135, .0034
for k in range(4):
    (sx, sy), (tx, ty) = corners[k], corners[(k + 1) % 4]
    a = np.array([sx * (HW + ub), sy * (HH + ub)]); b = np.array([tx * (HW + ub), ty * (HH + ub)])
    L = np.linalg.norm(b - a); count = int((L - .04) / .0095)
    for t in np.linspace(.02 / L, 1 - .02 / L, count):
        x, y = a + (b - a) * t
        gold.ellipsoid(np.array([x, y, zb + r * .55]), np.array([r, r, r * .8]), seg=(8, 5))

# ---------- 3. Hiasan sudut (mawar + daun akantus) dan mahkota kipas di atas ----------
for sx, sy in corners:
    c = np.array([sx * (HW + .05), sy * (HH + .05), .033])
    for k, (dx, dy) in enumerate([(-sx, 0), (0, -sy)]):                 # daun memanjang ke dua sisi bingkai
        for j, (dist, size) in enumerate([(.022, .013), (.040, .010), (.055, .007)]):
            ang = np.arctan2(dy, dx) + (.25 if j % 2 else -.25) * (1 if k else -1)
            gold.ellipsoid(c + [dx * dist, dy * dist, -.003 - j * .002], np.array([size, size * .42, .004]), ang)
    gold.ellipsoid(c + [0, 0, .003], np.array([.011, .011, .008]))
    for j in range(10):
        ang = j * np.pi / 5
        gold.ellipsoid(c + [.0125 * np.cos(ang), .0125 * np.sin(ang), .001], np.array([.0105, .0055, .004]), ang)

top = np.array([0, HH + .052, .03])
for j in range(11):                                                     # kipas/kerang di tengah atas
    ang = np.radians(15 + j * 15)
    gold.ellipsoid(top + [.03 * np.cos(ang), .03 * np.sin(ang), .002 - abs(j - 5) * .0006],
                   np.array([.032, .0065, .006 - abs(j - 5) * .0003]), ang)
gold.ellipsoid(top + [0, .004, .008], np.array([.012, .010, .008]))
for sx in (-1, 1):                                                      # gulungan kecil di kiri-kanan kipas
    gold.ellipsoid(top + [sx * .052, -.006, .002], np.array([.016, .007, .006]), sx * .35)

# ---------- 4. Passe-partout + foto ----------
PW, PH = .150, .200                     # setengah ukuran foto yang terlihat (rasio 3:4)
def rect(hw, hh, z):
    return [(-hw, -hh, z), (hw, -hh, z), (hw, hh, z), (-hw, hh, z)]
outer, top_win, bot_win = rect(HW + .005, HH + .005, .004), rect(PW + .003, PH + .003, .004), rect(PW, PH, .0015)
for k in range(4):
    j = (k + 1) % 4
    mat.flat_quad(outer[k], outer[j], top_win[j], top_win[k], (0, 0, 1))       # permukaan karton
    mat.flat_quad(top_win[k], top_win[j], bot_win[j], bot_win[k], (0, 0, 1))   # potongan miring (bevel)
p = rect(PW + .001, PH + .001, .0015)
photo.flat_quad(p[0], p[1], p[2], p[3], (0, 0, 1), ((0, 1), (1, 1), (1, 0), (0, 0)))

# ---------- 5. Papan belakang ----------
b = rect(HW + FW, HH + FW, 0)
# UV dicerminkan: dilihat dari belakang, kiri penonton adalah sisi +x, jadi tulisan tidak terbalik
back.flat_quad(b[0], b[1], b[2], b[3], (0, 0, -1), ((1, 1), (0, 1), (0, 0), (1, 0)))

# ---------- 6. Tekstur foto: potong tengah ke rasio 3:4 ----------
im = Image.open(PHOTO).convert('RGB')
w, h = im.size
cw = min(w, int(h * .75)); ch = int(cw / .75)
im = im.crop(((w - cw) // 2, (h - ch) // 2, (w + cw) // 2, (h + ch) // 2)).resize((600, 800), Image.LANCZOS)


def jpeg(img):
    buf = io.BytesIO(); img.save(buf, 'JPEG', quality=86); return buf.getvalue()


# ---------- 6b. Tekstur belakang: kertas gading + garis emas + tulisan ----------
def back_texture(title, text, date):
    W, H = 780, 930                                     # sebanding dengan ukuran papan 0.52 x 0.62 m
    rng = np.random.default_rng(3)
    grain = Image.fromarray((rng.normal(0, 10, (H, W)) + 128).clip(0, 255).astype(np.uint8), 'L')   # 128 = netral
    grain = np.asarray(grain.filter(ImageFilter.GaussianBlur(1.2))).astype(int) - 128                 # serat kertas halus
    paper = np.full((H, W, 3), (246, 241, 231)) + grain[..., None]
    img = Image.fromarray(paper.clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img)
    gold_c, ink, soft = (176, 141, 82), (110, 80, 36), (96, 84, 70)
    d.rectangle([34, 34, W - 35, H - 35], outline=gold_c, width=3)
    d.rectangle([48, 48, W - 49, H - 49], outline=gold_c, width=1)
    if not title:                                       # versi kosong: website menulis teksnya sendiri
        return img
    font = lambda name, size, var=None: (f := ImageFont.truetype('fonts/' + name, size), var and f.set_variation_by_name(var), f)[2]
    script, italic, serif = font('PinyonScript-Regular.ttf', 86), font('CormorantGaramond-Italic.ttf', 52, 'Italic'), font('CormorantGaramond.ttf', 36, 'Medium')
    d.text((W / 2, 300), title, font=script, fill=ink, anchor='mm')
    y = 395                                             # garis pemisah dengan belah ketupat di tengah
    d.line([(W / 2 - 150, y), (W / 2 - 18, y)], fill=gold_c, width=2); d.line([(W / 2 + 18, y), (W / 2 + 150, y)], fill=gold_c, width=2)
    d.polygon([(W / 2, y - 9), (W / 2 + 9, y), (W / 2, y + 9), (W / 2 - 9, y)], fill=gold_c)
    d.multiline_text((W / 2, 500), text, font=italic, fill=soft, anchor='mm', align='center', spacing=10)
    d.text((W / 2, 620), date, font=serif, fill=gold_c, anchor='mm')
    return img


jpg_photo = jpeg(im)
jpg_back = jpeg(back_texture(BACK_TITLE, BACK_TEXT, BACK_DATE))
back_texture('', '', '').save('kertas-belakang.jpg', quality=86)    # kertas tanpa tulisan, untuk galeri di website

# ---------- 7. Tulis file .glb (glTF 2.0 biner) ----------
bin_data, views, accessors = bytearray(), [], []


def add_view(data, target=None):
    while len(bin_data) % 4: bin_data.append(0)
    view = {'buffer': 0, 'byteOffset': len(bin_data), 'byteLength': len(data)}
    if target: view['target'] = target
    bin_data.extend(data); views.append(view); return len(views) - 1


def add_accessor(arr, kind, comp, target):
    acc = {'bufferView': add_view(arr.tobytes(), target), 'componentType': comp, 'count': len(arr), 'type': kind}
    if kind == 'VEC3' and target == 34962 and comp == 5126:
        acc['min'] = arr.min(0).tolist(); acc['max'] = arr.max(0).tolist()
    accessors.append(acc); return len(accessors) - 1


materials = [
    {'name': 'gold', 'pbrMetallicRoughness': {'baseColorFactor': [1.0, .70, .30, 1], 'metallicFactor': 1, 'roughnessFactor': .25}},
    {'name': 'mat', 'pbrMetallicRoughness': {'baseColorFactor': [1, .98, .94, 1], 'metallicFactor': 0, 'roughnessFactor': .9},
     'emissiveFactor': [.22, .21, .19]},
    {'name': 'photo', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .55}},
    {'name': 'back', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 1}, 'metallicFactor': 0, 'roughnessFactor': .9},
     'emissiveTexture': {'index': 1}, 'emissiveFactor': [.4, .4, .4]},   # sedikit bercahaya agar tetap gading walau di sisi gelap
]
prims = []
for m, part in enumerate([gold, mat, photo, back]):
    # titik kembar (posisi + normal + uv sama) digabung supaya file kecil
    rows = np.hstack([np.array(part.v), np.array(part.n), np.array(part.uv)]).astype(np.float32)
    uniq, inverse = np.unique(rows.round(6), axis=0, return_inverse=True)
    attrs = {'POSITION': add_accessor(uniq[:, :3].copy(), 'VEC3', 5126, 34962),
             'NORMAL': add_accessor(uniq[:, 3:6].copy(), 'VEC3', 5126, 34962)}
    if part in (photo, back):
        attrs['TEXCOORD_0'] = add_accessor(uniq[:, 6:8].copy(), 'VEC2', 5126, 34962)
    idx = inverse.ravel()[np.array(part.idx)].astype(np.uint32)
    prims.append({'attributes': attrs, 'indices': add_accessor(idx, 'SCALAR', 5125, 34963), 'material': m})
img_views = [add_view(jpg_photo), add_view(jpg_back)]
gltf = {
    'asset': {'version': '2.0', 'generator': 'buat-bingkai-3d.py'},
    'scene': 0, 'scenes': [{'nodes': [0]}],
    'nodes': [{'name': 'BingkaiFoto', 'mesh': 0}],
    'meshes': [{'name': 'BingkaiFoto', 'primitives': prims}],
    'materials': materials,
    'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
    'images': [{'bufferView': v, 'mimeType': 'image/jpeg'} for v in img_views],
    'textures': [{'sampler': 0, 'source': 0}, {'sampler': 0, 'source': 1}],
    'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': 0}],
}
while len(bin_data) % 4: bin_data.append(0)
gltf['buffers'][0]['byteLength'] = len(bin_data)
js = json.dumps(gltf, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_data))
glb += struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_data), 0x004E4942) + bin_data
open(OUT, 'wb').write(glb)
print(OUT, f'{len(glb) / 1024:.0f} KB,', sum(len(p.idx) for p in (gold, mat, photo, back)) // 3, 'segitiga')
