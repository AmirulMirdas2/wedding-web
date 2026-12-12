"""Olah aset mentah (CC0 / public domain) menjadi aset siap pakai untuk ide-2."""
import random
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
from matplotlib.colors import rgb_to_hsv

OUT = f'{Path(__file__).parent}/'   # folder skrip ini
random.seed(7)


def smooth(x, a, b):
    return np.clip((x - a) / (b - a), 0, 1)


def to_img(rgb, alpha=None):
    arr = np.clip(rgb * 255, 0, 255).astype(np.uint8)
    if alpha is not None:
        arr = np.dstack([arr, np.clip(alpha * 255, 0, 255).astype(np.uint8)])
    return Image.fromarray(arr)


# ---------- 1. Daun pintu: cat abu-abu tua -> putih, ukiran emas dipertahankan ----------
door = Image.open('raw/door.jpg').convert('RGB').crop((134, 24, 962, 3872))
a = np.asarray(door).astype(float) / 255
hsv = rgb_to_hsv(a)
gold_w = smooth(hsv[..., 1], .20, .40)[..., None] * smooth(hsv[..., 2], .25, .45)[..., None]
gray = a.mean(axis=2, keepdims=True)
paint = (1 - (1 - gray) * .42) * np.array([1, .993, .975])          # putih gading, relief tetap terlihat
gold = np.clip(a * 1.12 + .03, 0, 1)
out = gold_w * gold + (1 - gold_w) * paint
leaf = to_img(out).resize((330, int(330 * door.height / door.width)), Image.LANCZOS)
leaf.save(OUT + 'door-leaf.webp', quality=86)
print('door-leaf', leaf.size)

# ---------- 2. Tiang emas: buang latar abu-abu netral ----------
st = Image.open('raw/stand.jpg').convert('RGB').crop((140, 262, 660, 1428))
a = np.asarray(st).astype(float) / 255
hsv = rgb_to_hsv(a)
m = (hsv[..., 1] > .16) | (hsv[..., 2] < .45)
m = ndi.binary_opening(m, iterations=2)
m = ndi.binary_fill_holes(m)
lab, n = ndi.label(m)
m = lab == (np.argmax(ndi.sum(m, lab, range(1, n + 1))) + 1)
alpha = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))) / 255
stand = to_img(np.clip(a * 1.1, 0, 1), alpha)
stand = stand.crop(stand.getbbox()).resize((300, int(300 * stand.height / stand.width)), Image.LANCZOS)
stand.save(OUT + 'stand.webp', quality=86)
print('stand', stand.size)

# ---------- 3. Mawar Redouté: potong kepala bunga & daun dari kertas ----------
disk = lambda r: (np.add.outer(np.arange(-r, r + 1) ** 2, np.arange(-r, r + 1) ** 2) <= r * r)
def feather(m, r=1.0):
    return np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))) / 255
blooms, buds, leaves = [], [], []
for name in ['rose12', 'rose13', 'rose14', 'rose15', 'rose16', 'rose19', 'rose21']:
    a = np.asarray(Image.open(f'raw/{name}.jpg').convert('RGB')).astype(float) / 255
    H, W = a.shape[:2]
    paper = np.median(np.concatenate([a[:int(H * .06)].reshape(-1, 3), a[:, :int(W * .05)].reshape(-1, 3)]), axis=0)
    alpha = smooth(np.linalg.norm(a - paper, axis=2), .09, .20)
    alpha[int(H * .82):] = 0
    alpha[:, :int(W * .04)] = 0; alpha[:, -int(W * .04):] = 0; alpha[:int(H * .04)] = 0
    h, s, v = np.moveaxis(rgb_to_hsv(a), 2, 0)
    pink = ((h > .88) | (h < .06)) & (s > .22) & (v > .30) & (alpha > .5)
    pink = ndi.binary_closing(pink, structure=disk(6))
    lab, n = ndi.label(pink)
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        comp = lab == i
        area = comp[sl].sum()
        if area < 3000:
            continue
        keep = ndi.binary_dilation(comp, structure=disk(5)) & (alpha > .3)
        keep = ndi.binary_fill_holes(keep)
        ys, xs = np.where(keep)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        crop = to_img(a[y0:y1, x0:x1], feather(keep[y0:y1, x0:x1] * alpha[y0:y1, x0:x1]))
        (blooms if area > 25000 else buds).append((area, crop))
    green = (h > .13) & (h < .45) & (s > .22) & (alpha > .5)
    lab, n = ndi.label(ndi.binary_opening(green, structure=disk(2)))
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        comp = lab[sl] == i
        if comp.sum() < 9000:
            continue
        keep = ndi.binary_dilation(comp, structure=disk(2)) & (alpha[sl] > .3)
        leaves.append((comp.sum(), to_img(a[sl], feather(keep * alpha[sl]))))
for lst in (blooms, buds, leaves):
    lst.sort(key=lambda t: -t[0])
blooms = [c for _, c in blooms]; buds = [c for _, c in buds]; leaves = [c for _, c in leaves]
print('blooms', len(blooms), 'buds', len(buds), 'leaves', len(leaves))

def recolor(img, sat, light, tint=(1, 1, 1)):
    arr = np.asarray(img).astype(float) / 255
    hsv = rgb_to_hsv(arr[..., :3]); hsv[..., 1] *= sat
    from matplotlib.colors import hsv_to_rgb
    rgb = hsv_to_rgb(hsv); rgb = (rgb + (1 - rgb) * light) * np.array(tint)
    return to_img(rgb, arr[..., 3])

# palet pernikahan: gading, blush, merah muda lembut
palette = []
for b in blooms:
    palette += [recolor(b, .10, .42, (1, .985, .95)), recolor(b, .45, .30), recolor(b, .85, .08)]
ivory = palette[0::3]; blush = palette[1::3]; soft = palette[2::3]


def paste(canvas, img, cx, cy, size, angle=0, flip=False):
    if flip:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    s = size / max(img.size)
    img = img.resize((max(1, int(img.width * s)), max(1, int(img.height * s))), Image.LANCZOS)
    if angle:
        img = img.rotate(angle, expand=True, resample=Image.BICUBIC)
    canvas.alpha_composite(img, (int(cx - img.width / 2), int(cy - img.height / 2)))


def pick(i):
    # urutan warna: gading paling banyak, lalu blush, sesekali merah muda
    seq = [ivory, blush, ivory, soft, blush, ivory]
    lst = seq[i % len(seq)]
    return lst[(i // len(seq) + i) % len(lst)]


# ---------- 4. Rangkaian bunga berbentuk kubah (di atas tiang), simetris ----------
W, H = 1000, 760
c = Image.new('RGBA', (W, H))
bx, by = W / 2, H * .78
# daun & kuncup: susun separuh kiri, lalu cerminkan ke kanan supaya simetris
half = Image.new('RGBA', (W, H))
for i, ang in enumerate([-88, -72, -56, -40, -24, -8]):
    r = W * .36
    paste(half, leaves[i % len(leaves)], bx + r * np.sin(np.radians(ang)), by - r * np.cos(np.radians(ang)) * .8,
          W * .30, -ang + 20, False)
for k, ang in enumerate([-82, -62, -42]):
    r = W * .44
    paste(half, buds[k % len(buds)], bx + r * np.sin(np.radians(ang)), by - r * np.cos(np.radians(ang)) * .75, W * .09, -ang)
c.alpha_composite(half); c.alpha_composite(half.transpose(Image.FLIP_LEFT_RIGHT))
pts = []
for rad, angs, size in [(.33, [-75, -50, -25, 0, 25, 50, 75], .19), (.21, [-60, -30, 0, 30, 60], .22), (.09, [-40, 40], .24), (0, [0], .26)]:
    for ang in angs:
        x = bx + rad * W * np.sin(np.radians(ang))
        y = by - rad * W * np.cos(np.radians(ang)) * .85 - (.30 - rad) * H * .45
        pts.append((y, x, size))
pts.sort()
for j, (y, x, size) in enumerate(pts):
    paste(c, pick(j), x, y, size * W * random.uniform(.95, 1.05), random.uniform(-15, 15), j % 2)
c = c.crop(c.getbbox()); c.save(OUT + 'flowers-stand.webp', quality=86); print('flowers-stand', c.size)

# ---------- 5. Untaian bunga (garland) untuk atas pintu: tebal di tengah, menipis ke samping ----------
W, H = 2200, 640
c = Image.new('RGBA', (W, H))
def arc_y(x):
    t = (x - W / 2) / (W / 2)
    return H * .28 + (1 - t * t) * H * .18
for i in range(40):
    x = W * (.02 + .96 * i / 39)
    paste(c, leaves[i % len(leaves)], x, arc_y(x) + (35 if i % 2 else -30), random.uniform(190, 250),
          (-60 if i % 2 else 60) + random.uniform(-20, 20), i % 2)
for k in range(10):
    x = W * (.06 + .88 * k / 9)
    paste(c, buds[k % len(buds)], x, arc_y(x) - 70, 90, random.uniform(-30, 30), k % 2)
xs = [W * (.05 + .90 * k / 22) for k in range(23)]
order = sorted(range(23), key=lambda k: abs(xs[k] - W / 2), reverse=True)     # tengah digambar terakhir (paling depan)
for j, k in enumerate(order):
    x = xs[k]; center = 1 - abs(x - W / 2) / (W / 2)
    paste(c, pick(k), x, arc_y(x) + (18 if k % 2 else -14), 150 + 120 * center, random.uniform(-15, 15), k % 2)
c = c.crop(c.getbbox()); c.save(OUT + 'garland.webp', quality=86); print('garland', c.size)


def save(img, name):
    img.save(OUT + name, quality=84)
    print(name, img.size)


# ---------- 6. Karpet: kain damask merah asli (Poly Haven) + pinggiran tenun ----------
tex = np.asarray(Image.open('raw/jacquard.jpg').convert('RGB')).astype(float) / 255
field = tex[:, :480]
field = np.clip((field - field.mean(axis=(0, 1))) * 1.5 + field.mean(axis=(0, 1)) * .78, 0, 1)  # pola lebih tegas, merah lebih dalam
lum = tex[:, 480:540].mean(axis=2, keepdims=True)
lum = lum / lum.mean()
border = np.clip(lum * np.array([.34, .05, .09]), 0, 1)                 # merah anggur gelap, tekstur tenun tetap
gold_line = np.clip(lum[:, :8] * np.array([.80, .64, .36]), 0, 1)        # benang emas
dark = border[:, :3] * .6
side = np.concatenate([dark, border[:, :34], gold_line, border[:, 34:44]], axis=1)
carpet = np.concatenate([side, field, side[:, ::-1]], axis=1)
# sedikit gelap di tepi kiri-kanan supaya terasa tebal
x = np.linspace(-1, 1, carpet.shape[1])
carpet *= (1 - .18 * np.abs(x) ** 6)[None, :, None]
save(to_img(carpet), 'carpet.webp')

# ---------- 7. Lantai: ubin marmer dibuat gading pucat ----------
m = np.asarray(Image.open('raw/marble.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(float) / 255
g = m.mean(axis=2, keepdims=True)
m = np.clip(.64 + g * .38, 0, 1) * np.array([1, .985, .965])            # merah muda -> abu gading lembut
save(to_img(m), 'floor.webp')

# ---------- 8. Bingkai foto emas (MET): buang latar & lubang tengah yang hitam ----------
f = np.asarray(Image.open('raw/frame.jpg').convert('RGB')).astype(float) / 255
lum = f.max(axis=2)
solid = ndi.binary_closing(lum > .16, structure=disk(3))
outer = ndi.binary_fill_holes(solid)
lab, n = ndi.label(~solid)
hole = lab == lab[f.shape[0] // 2, f.shape[1] // 2]                      # area gelap di tengah = tempat foto
hole = ndi.binary_opening(hole, structure=disk(4))
alpha = feather(outer & ~hole, 1.2)
ys, xs = np.where(outer)
frame = to_img(f, alpha).crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
hy, hx = np.where(hole)
W0, H0 = xs.max() + 1 - xs.min(), ys.max() + 1 - ys.min()
print('lubang foto (%):', 'left', round((hx.min() - xs.min()) / W0 * 100, 2), 'top', round((hy.min() - ys.min()) / H0 * 100, 2),
      'right', round((xs.max() - hx.max()) / W0 * 100, 2), 'bottom', round((ys.max() - hy.max()) / H0 * 100, 2))
frame = frame.resize((560, int(560 * frame.height / frame.width)), Image.LANCZOS)
save(frame, 'frame.webp')

# ---------- 9. Kelopak bunga untuk animasi jatuh: tekstur dari lukisan mawar ----------
from PIL import ImageDraw
def petal_mask(S, seed):
    rnd = random.Random(seed)
    big = Image.new('L', (S * 4, S * 4)); d = ImageDraw.Draw(big)
    pts = []
    for k in range(80):
        t = 2 * np.pi * k / 80
        r = 1 + .08 * np.cos(2 * t) + rnd.uniform(-.015, .015)
        x = np.sin(t) * r * (.42 + .5 * (1 - np.cos(t)) / 2) * 1.15           # pangkal (bawah) sempit, ujung (atas) lebar
        y = np.cos(t) * r
        pts.append(((x * .45 + .5) * S * 4, (y * .45 + .5) * S * 4))
    d.polygon(pts, fill=255)
    d.ellipse([S * 4 * .44, S * 4 * -.05, S * 4 * .56, S * 4 * .05], fill=0)   # lekukan kecil di ujung kelopak
    return np.asarray(big.resize((S, S), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.6))) / 255

S = 120
sources = [blush[0], soft[1], blush[1], soft[2], blush[3], soft[0], blush[2], ivory[0]]
for i, src in enumerate(sources):
    a = np.asarray(src).astype(float) / 255
    h, w = a.shape[:2]
    hsv = rgb_to_hsv(a[..., :3])
    bad = ((hsv[..., 0] > .08) & (hsv[..., 0] < .5) & (hsv[..., 1] > .12)) | (a[..., 3] < .95)   # daun, benang sari, latar
    rnd = random.Random(i)
    best = None
    for _ in range(400):                                   # cari potongan yang isinya kelopak saja
        cy, cx = rnd.randrange(S // 2, h - S // 2), rnd.randrange(S // 2, w - S // 2)
        score = bad[cy - S // 2: cy + S // 2, cx - S // 2: cx + S // 2].mean()
        if best is None or score < best[0]:
            best = (score, cy, cx)
    _, cy, cx = best
    patch = a[cy - S // 2: cy + S // 2, cx - S // 2: cx + S // 2, :3]
    yy = np.linspace(-1, 1, S)[:, None]
    shade = (1.08 - .22 * (yy + 1) / 2) * (1 - .10 * np.abs(np.linspace(-1, 1, S))[None, :] ** 2)  # pangkal lebih gelap
    rgb = np.clip(patch * shade[..., None] + .04, 0, 1)
    save(to_img(rgb, petal_mask(S, i)).resize((64, 64), Image.LANCZOS), f'petal-{i + 1}.webp')
