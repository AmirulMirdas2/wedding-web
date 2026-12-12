// "A Journey Through Our Love Story" (ide-3), disambung setelah adegan pintu (ide-2).
// Scroll = kamera berjalan maju menembus lorong kenangan. Seret bingkai = memutar, ketuk = membalik (dari galeri ide-2).
// Semua objek punya posisi 3D sendiri (x kiri-kanan, y atas-bawah, z kedalaman; kamera berjalan ke arah z negatif).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SHARED = '../ide-2/assets/';   // aset yang sudah ada di ide-2 (bingkai, foto, kelopak, bunga, lantai, pantulan)
const OWN = '../ide-3/assets/';     // aset ide-3 (cincin, surat, amplop)

// ===== Isi lorong. Ubah di sini: foto = nomor di ide-2/assets/galeri, s = ukuran, ry = arah hadap =====
const FRAMES = [
  // 02 Our Memories: ukuran & posisi bervariasi, kiri-kanan bergantian
  { foto: 1, x: -.8, y: .08, z: -6, s: 1, ry: .35 },
  { foto: 2, x: .95, y: -.14, z: -7.8, s: .8, ry: -.4 },
  { foto: 5, x: -1.1, y: -.2, z: -9.6, s: 1.25, ry: .45 },
  { foto: 6, x: .7, y: .2, z: -11.2, s: .85, ry: -.3 },
  { foto: 3, x: -.55, y: .32, z: -12.9, s: .7, ry: .25 },
  { foto: 7, x: 1.1, y: -.12, z: -13.9, s: 1.15, ry: -.45 },
  // 03 Our Love Story: satu bingkai per keterangan di index.html (keterangan di sisi seberangnya)
  { foto: 1, x: .55, y: .02, z: -17.6, s: 1.1, ry: -.3 },
  { foto: 3, x: -.55, y: 0, z: -20.6, s: 1.1, ry: .3 },
  { foto: 4, x: .55, y: .02, z: -24.6, s: 1.1, ry: -.3 },
  { foto: 7, x: -.55, y: 0, z: -27.6, s: 1.1, ry: .3 },
  // 04 The Promise: tinggal satu bingkai
  { foto: 2, x: .95, y: .1, z: -40.4, s: .8, ry: -.5 },
  // 06 Forever Begins: foto utama besar
  { foto: 8, x: 0, y: .5, z: -50, s: 1.7, ry: 0, main: true },
];
const LETTERS = [   // surat & amplop melayang (gambar = file di assets/, w = lebar)
  { img: 'surat-2', x: -.35, y: .5, z: -10.3, w: .34, rz: .12 },
  { img: 'amplop', x: .95, y: .38, z: -22.8, w: .32, rz: -.1 },
  { img: 'surat-1', x: -.9, y: .12, z: -33.6, w: .3, rz: .14 },
  { img: 'amplop', x: .88, y: -.2, z: -34, w: .38, rz: -.12 },
  { img: 'surat-2', x: -.75, y: -.45, z: -35.6, w: .4, rz: -.07 },
];
const FLOWERS = [   // buket bunga (gambar datar yang selalu menghadap kamera)
  { x: -.72, y: -.45, z: -5.85, w: .5 },
  { x: 1.12, y: -.66, z: -13.75, w: .6 },
  { x: -.5, y: -.38, z: -27.45, w: .5 },
  { x: 0, y: -.5, z: -34.2, w: .6 },
  { x: -.5, y: -.02, z: -49.8, w: .55 },
  { x: .5, y: -.02, z: -49.8, w: .55 },
];
// Tulisan di balik tiap bingkai, menurut nomor foto (ketuk bingkai untuk melihatnya; \n = baris baru)
const JUDUL = 'Rizky & Aisyah';
const BALIK = {
  1: { teks: 'Hari pertama\nkami bertemu', tanggal: '12 · 02 · 2021' },
  2: { teks: 'Kencan pertama', tanggal: '03 · 04 · 2021' },
  3: { teks: 'Liburan pertama\nbersama', tanggal: '17 · 08 · 2022' },
  4: { teks: 'Hari lamaran', tanggal: '14 · 02 · 2026' },
  5: { teks: 'Memilih bunga\npernikahan', tanggal: '05 · 09 · 2026' },
  6: { teks: 'Persiapan\nhari bahagia', tanggal: '10 · 01 · 2027' },
  7: { teks: 'Menghitung hari', tanggal: '01 · 03 · 2027' },
  8: { teks: 'Selamanya\nbersama', tanggal: '20 · 03 · 2027' },
};
const RINGS = { y: 0, z: -34.4 };
// Jalur kamera: [progres scroll 0..1, posisi z kamera]. Dua titik berdekatan = kamera "berhenti" sejenak
// (judul bab, janji, tanggal, kartu, doa & tanda kasih, penutup). Kamera melambat masuk & keluar tiap titik, seperti dolly di film.
const PATH = [[0, 3.5], [.03, 3.2], [.08, -1], [.1, -1.3], [.22, -12.3], [.24, -12.6], [.43, -31.6], [.47, -32.2],
              [.53, -36.6], [.57, -36.9], [.64, -41], [.71, -41.2], [.78, -44.7], [.82, -45], [.92, -47.4], [1, -47.6]];
// Pergantian bab: posisi kamera saat lorong tertutup kabut sejenak (judul bab tetap terlihat, seperti kartu judul di film)
const MIST = [-1.15, -12.45, -27.2];
// Warna suasana tiap bab [posisi z, warna]: gading → keemasan (kenangan) → merah muda lembut (janji) → putih (hari H)
const GRADE = [[0, '#f8f4ed'], [-13, '#f8f4ed'], [-16, '#f7eee0'], [-27, '#f7eee0'], [-30, '#f9ece9'], [-38, '#f9ece9'], [-42, '#ffffff']];
const Q_CARD = .675;   // progres saat kartu acara pas di depan kamera (dipakai tombol "Lihat undangan")

// ===== Hitung mundur (berjalan juga di tampilan tanpa 3D) =====
const cd = document.querySelector('.countdown');
const cdNums = cd.querySelectorAll('b');
function tickCountdown() {
  let s = Math.max(0, (new Date(cd.dataset.date) - Date.now()) / 1000);
  [86400, 3600, 60, 1].forEach((unit, i) => { cdNums[i].textContent = Math.floor(s / unit); s %= unit; });
}
tickCountdown();
setInterval(tickCountdown, 1000);

// ===== Mode 3D hanya bila WebGL tersedia & pengguna tidak meminta "kurangi gerakan" =====
const canWebGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (canWebGL && !matchMedia('(prefers-reduced-motion: reduce)').matches) await start3D();

async function start3D() {
  const journey = document.getElementById('journey');
  const canvas = journey.querySelector('canvas');
  const glow = journey.querySelector('.glow');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const grade = GRADE.map(([z, c]) => [z, new THREE.Color(c)]);
  scene.background = grade[0][1].clone();
  scene.fog = new THREE.Fog(scene.background, 2, 13);   // objek jauh memudar ke warna latar = kesan kedalaman
  const camera = new THREE.PerspectiveCamera(50, 1, .05, 30);

  const loader = new THREE.TextureLoader();
  const tex = async (url, srgb = true) => {
    const t = await loader.loadAsync(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  const [frameGltf, ringGltf, env, floorTex, flowerTex, petalTex, letterTex, paper] = await Promise.all([
    new GLTFLoader().loadAsync(SHARED + 'bingkai-3d.glb'),
    new GLTFLoader().loadAsync(OWN + 'cincin-3d.glb'),
    tex(SHARED + 'pantulan-ruang.jpg'),
    tex(SHARED + 'floor.webp'),
    tex(SHARED + 'flowers-stand.webp'),
    Promise.all([...Array(8)].map((_, i) => tex(`${SHARED}petal-${i + 1}.webp`))),
    Promise.all(['amplop', 'surat-1', 'surat-2'].map((n) => tex(`${OWN}${n}.webp`))).then(([a, b, c]) => ({ amplop: a, 'surat-1': b, 'surat-2': c })),
    new Promise((ok) => { const img = new Image(); img.onload = () => ok(img); img.src = SHARED + 'kertas-belakang.jpg'; }),
    ...['86px "Pinyon Script"', 'italic 500 52px "Cormorant Garamond"', '500 36px "Cormorant Garamond"'].map((f) => document.fonts.load(f)),
  ]);
  env.mapping = THREE.EquirectangularReflectionMapping;   // panorama ruangan = cahaya lembut & pantulan emas
  scene.environment = env;
  document.documentElement.classList.add('deep');

  // ----- Lantai marmer gading -----
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(6, 90);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 120), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .3, emissive: '#fff', emissiveIntensity: .3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -1.25, -50);
  scene.add(floor);

  // ----- Tulisan belakang bingkai: kertas kosong + teks, digambar di <canvas> (sama dengan galeri ide-2) -----
  function backTexture({ teks, tanggal }) {
    const c = document.createElement('canvas');
    c.width = 780; c.height = 930;
    const g = c.getContext('2d');
    g.drawImage(paper, 0, 0);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#6e5024';
    g.font = '86px "Pinyon Script"';
    g.fillText(JUDUL, 390, 300);
    g.fillStyle = g.strokeStyle = '#b08d52';                     // garis pemisah + belah ketupat
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(240, 395); g.lineTo(372, 395); g.moveTo(408, 395); g.lineTo(540, 395); g.stroke();
    g.beginPath(); g.moveTo(390, 386); g.lineTo(399, 395); g.lineTo(390, 404); g.lineTo(381, 395); g.fill();
    g.fillStyle = '#605446';
    g.font = 'italic 500 52px "Cormorant Garamond"';
    const lines = teks.split('\n');
    lines.forEach((line, i) => g.fillText(line, 390, 500 + (i - (lines.length - 1) / 2) * 62));
    g.fillStyle = '#b08d52';
    g.font = '500 36px "Cormorant Garamond"';
    g.fillText(tanggal, 390, 620);
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // ----- Bingkai foto (model .glb dari ide-2, satu salinan per bingkai) -----
  const hitbox = new THREE.BoxGeometry(.56, .7, .06);           // kotak tak terlihat untuk deteksi ketukan (lebih ringan dari model asli)
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const frames = FRAMES.map((d, i) => {
    const f = frameGltf.scene.clone(true);
    f.traverse((o) => {
      if (o.isMesh && o.material.name === 'back') {
        o.material = o.material.clone();
        o.material.map = o.material.emissiveMap = backTexture(BALIK[d.foto]);
      }
      if (!o.isMesh || o.material.name !== 'photo') return;
      o.material = o.material.clone();
      o.material.map = loader.load(`${SHARED}galeri/${d.foto}.webp`, (t) => {   // potong tengah ke rasio 3:4
        const a = t.image.width / t.image.height, r = 3 / 4;
        if (a > r) { t.repeat.set(r / a, 1); t.offset.set((1 - r / a) / 2, 0); } else { t.repeat.set(1, a / r); t.offset.set(0, (1 - a / r) / 2); }
      });
      o.material.map.flipY = false;
      o.material.map.colorSpace = THREE.SRGBColorSpace;
    });
    const hit = new THREE.Mesh(hitbox, hidden);
    hit.position.set(0, .015, .01);
    hit.userData.frame = i;
    f.add(hit);
    f.userData = { ...d, ph: i * 1.7, spin: 0, target: 0, hit };
    scene.add(f);
    return f;
  });

  // ----- Sepasang cincin 3D yang saling bertaut, berputar pelan -----
  const rings = ringGltf.scene;
  rings.scale.setScalar(.3);
  rings.position.set(0, RINGS.y, RINGS.z);
  const groom = rings.getObjectByName('CincinPria'), bride = rings.getObjectByName('CincinWanita');
  groom.position.x = -.5; groom.rotation.set(.25, .75, 0);
  bride.position.x = .5; bride.rotation.set(-.2, -.6, .15);
  scene.add(rings);

  // ----- Surat & amplop -----
  const letters = LETTERS.map((d, i) => {
    const map = letterTex[d.img];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.w * map.image.height / map.image.width),
      new THREE.MeshStandardMaterial({ map, emissive: '#fff', emissiveMap: map, emissiveIntensity: .35, roughness: .85, side: THREE.DoubleSide }));
    m.userData = { ...d, ph: i * 2.3 };
    scene.add(m);
    return m;
  });

  // ----- Buket bunga -----
  const flowers = FLOWERS.map((d) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flowerTex, toneMapped: false }));
    s.scale.set(d.w, d.w * flowerTex.image.height / flowerTex.image.width, 1);
    s.userData = d;
    scene.add(s);
    return s;
  });

  // ----- Kain sutra transparan yang menjuntai di kiri-kanan lorong -----
  const silkMat = new THREE.MeshPhysicalMaterial({ color: '#fffaf3', roughness: .35, sheen: 1, sheenColor: '#ffe9e4', envMapIntensity: 1.6,
    transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false });
  const silks = [];
  for (let z = -1; z > -48; z -= 5.5) for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(1.1, 3.6, 28, 30);
    geo.translate(0, -1.8, 0);                                   // titik gantung di ujung atas kain
    const m = new THREE.Mesh(geo, silkMat);
    m.position.set(side * 1.8, 2.35, z + side * 1.3);
    m.rotation.y = -side * .55;
    m.userData = { side, base: geo.attributes.position.array.slice(), ph: Math.random() * 6 };
    scene.add(m);
    silks.push(m);
  }

  // ----- Partikel cahaya kecil (dua ukuran) untuk memperkuat kedalaman -----
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const g = dot.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const dotTex = new THREE.CanvasTexture(dot);
  const dust = [[520, .018, '#d4b06f'], [140, .045, '#e2a9ae']].map(([n, size, color]) => {
    const pos = new Float32Array(n * 3).map((_, i) => [Math.random() * 5 - 2.5, Math.random() * 3.4 - 1.2, 4 - Math.random() * 60][i % 3]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ size, color, map: dotTex, transparent: true, opacity: .75, depthWrite: false }));
    scene.add(p);
    return p;
  });

  // ----- Kelopak mawar jatuh: 8 jenis x 7 kelopak, selalu di sekitar kamera -----
  const rand = (a, b) => a + Math.random() * (b - a);
  const petalGeo = new THREE.PlaneGeometry(.07, .07);
  const petals = [];
  const petalMeshes = petalTex.map((map) => {
    const m = new THREE.InstancedMesh(petalGeo, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: .2,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), 7);
    m.frustumCulled = false;
    for (let i = 0; i < 7; i++) petals.push({ m, i, x: rand(-2, 2), y: rand(-1.2, 2.2), z: 3.5 - rand(0, 14), v: rand(.08, .3),
      ph: rand(0, 6.3), w: [rand(-1.5, 1.5), rand(-1, 1), rand(-1.5, 1.5)] });
    scene.add(m);
    return m;
  });
  const dummy = new THREE.Object3D();

  // ----- Tulisan HTML yang "hidup" di dunia 3D -----
  const floats = [...document.querySelectorAll('.float')].map((el) => ({ el, x: +el.dataset.x || 0, y: +el.dataset.y || 0, z: +el.dataset.z }))
    .sort((a, b) => b.z - a.z);                                  // urut dari depan ke belakang lorong
  const v = new THREE.Vector3(), box = new THREE.Box3();
  const blockers = [...frames, ...letters];                      // benda padat yang bisa menutupi tulisan di belakangnya
  const screenRect = (o) => {                                    // kotak benda di layar, dalam piksel
    box.setFromObject(o);
    const r = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
      r[0] = Math.min(r[0], sx); r[1] = Math.min(r[1], sy); r[2] = Math.max(r[2], sx); r[3] = Math.max(r[3], sy);
    }
    return r;
  };
  let W = 0, H = 0;

  // ----- Ukuran layar: HP (tegak) = semua objek lebih rapat ke tengah & sudut pandang lebih lebar -----
  let xs = 1;
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.5 : 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.fov = camera.aspect < .8 ? 64 : 50;
    camera.updateProjectionMatrix();
    xs = camera.aspect < .8 ? .5 : 1;
    for (const f of frames) f.scale.setScalar(f.userData.s * (camera.aspect < .8 && !f.userData.main ? .8 : 1));
    for (const s of silks) s.position.x = s.userData.side * (xs < 1 ? 1.15 : 1.8);
    for (const f of floats) { f.w = f.el.offsetWidth; f.h = f.el.offsetHeight; }   // ukuran tulisan disimpan agar tidak diukur tiap frame
  }
  addEventListener('resize', resize);
  resize();
  document.fonts.ready.then(resize);

  // ----- Tombol di akhir: kembali ke awal / ke kartu undangan -----
  const scrollToProgress = (p) => scrollTo({ top: journey.offsetTop + p * (journey.offsetHeight - innerHeight), behavior: 'smooth' });
  document.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    if (a.dataset.go === 'card') scrollToProgress(Q_CARD);
    else scrollTo({ top: 0, behavior: 'smooth' });              // kembali ke pintu
  }));

  // ----- Seret bingkai untuk memutar, ketuk untuk membalik (dari galeri ide-2) -----
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const hits = frames.map((f) => f.userData.hit);
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(hits)[0];
    return hit && frames[hit.object.userData.frame];
  }
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    const frame = pick(e);
    if (!frame) return;
    drag = { frame, x: e.clientX, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) { canvas.style.cursor = pick(e) ? 'grab' : ''; return; }
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.moved += Math.abs(dx);
    drag.frame.userData.target += dx * .012;
  });
  canvas.addEventListener('pointerup', () => {
    if (drag && drag.moved < 6) drag.frame.userData.target += Math.PI;   // ketuk tanpa geser = balik bingkai
    drag = null;
    canvas.style.cursor = '';
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });   // mis. jari ternyata menggulir halaman

  // ----- Animasi tiap frame -----
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => x * x * (3 - 2 * x);
  // Kurva halus melewati semua titik PATH (Hermite monoton): kecepatan tidak pernah melompat,
  // melambat saat mendekati titik berhenti, dan kamera tidak pernah mundur.
  const slope = PATH.slice(1).map(([q, z], i) => (z - PATH[i][1]) / (q - PATH[i][0]));
  const tangent = PATH.map((_, i) => {
    const a = slope[i - 1], b = slope[i];
    return a === undefined || b === undefined || a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
  const camZAt = (p) => {
    const i = PATH.findIndex(([q]) => q >= p) - 1;
    if (i < 0) return PATH[0][1];
    const [q0, z0] = PATH[i], [q1, z1] = PATH[i + 1], h = q1 - q0, t = (p - q0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * z0 + (t3 - 2 * t2 + t) * h * tangent[i] + (3 * t2 - 2 * t3) * z1 + (t3 - t2) * h * tangent[i + 1];
  };
  const gradeAt = (z) => {
    const k = grade.findIndex(([gz]) => gz <= z);
    if (k <= 0) return scene.background.copy(grade[k < 0 ? grade.length - 1 : 0][1]);
    const [z0, c0] = grade[k - 1], [z1, c1] = grade[k];
    return scene.background.copy(c0).lerp(c1, smooth((z0 - z) / (z0 - z1)));
  };
  let q = 0;
  const clock = new THREE.Clock();
  function draw() {
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
    const target = clamp01(-journey.getBoundingClientRect().top / (journey.offsetHeight - innerHeight));
    q += (target - q) * .08;                                         // kamera menyusul scroll dengan halus

    // Sambungan dari pintu: layar putih (akhir adegan pintu) perlahan berubah menjadi lorong
    const intro = clamp01(q / .025);
    canvas.style.opacity = intro.toFixed(3);
    document.body.classList.toggle('in-lorong', intro > .5);
    const z = camZAt(q);
    camera.position.set(Math.sin(z * .18) * .12 * xs, Math.sin(z * .23) * .03, z);   // langkah sedikit berkelok
    camera.rotation.set(0, Math.sin(z * .18 + 1) * .025, 0);

    // Lorong makin terang menjelang hari pernikahan, dengan kilatan putih sebelum foto utama
    const light = clamp01((-z - 38) / 4);
    scene.fog.color.copy(gradeAt(z));                                 // warna latar & kabut mengikuti suasana bab
    const veil = smooth(Math.max(0, ...MIST.map((m) => 1 - Math.abs(z - m) / 1.4)));   // 1 = tepat di pergantian bab
    scene.fog.near = 2 - 1.6 * veil;
    scene.fog.far = 13 - 7.5 * veil;                                  // tetap tersisa siluet samar, tidak kosong total
    renderer.toneMappingExposure = 1.1 + light * .3;
    glow.style.opacity = (light * .25 + Math.max(0, 1 - Math.abs(z + 46) / 1.3) * .75).toFixed(3);

    for (const f of frames) {                                         // bingkai melayang & bergoyang sedikit
      const u = f.userData;
      f.position.set(u.x * xs + Math.sin(t * .3 + u.ph) * .04, u.y + Math.sin(t * .8 + u.ph) * .03, u.z);
      u.spin += (u.target - u.spin) * .12;                          // putaran dari seret/ketuk, dihaluskan
      f.rotation.set(0, u.ry * (u.main ? 1 : xs < 1 ? .6 : 1) + u.spin + Math.sin(t * .5 + u.ph) * .07, Math.sin(t * .4 + u.ph) * .02);
    }
    rings.rotation.set(Math.sin(t * .5) * .15, t * .45, 0);
    // Dua cincin datang dari arah berbeda lalu bertaut tepat saat "A promise for forever." muncul: dua jalan hidup menjadi satu
    const apart = 1 - smooth(clamp01((-z - 25.5) / 6));
    groom.position.x = -.5 - apart * 2.4; groom.rotation.y = .75 + apart * 1.5;
    bride.position.x = .5 + apart * 2.4; bride.rotation.y = -.6 - apart * 1.5;
    rings.position.y = RINGS.y + Math.sin(t * .9) * .025;
    for (const l of letters) {
      const u = l.userData;
      l.position.set(u.x * xs, u.y + Math.sin(t * .7 + u.ph) * .04, u.z);
      l.rotation.set(Math.sin(t * .5 + u.ph) * .2, Math.sin(t * .4 + u.ph) * .35, u.rz + Math.sin(t * .6 + u.ph) * .06);
    }
    for (const s of flowers) s.position.set(s.userData.x * xs, s.userData.y, s.userData.z);

    for (const s of silks) {                                          // kain bergelombang, hanya yang dekat kamera
      if (Math.abs(s.position.z - z + 6) > 9) continue;
      const p = s.geometry.attributes.position, b = s.userData.base, ph = s.userData.ph;
      for (let i = 0; i < p.count; i++) {
        const x = b[i * 3], y = b[i * 3 + 1], w = -y / 3.6;            // w: 0 di atas (terikat) .. 1 di bawah (bebas)
        p.array[i * 3] = x * (.3 + .7 * Math.sqrt(w)) + Math.sin(t * .6 + y * .9 + ph) * .06 * w;   // terikat sempit di atas, melebar ke bawah
        p.array[i * 3 + 2] = Math.sin(x * 28) * (.025 + .04 * w) + Math.sin(t * .9 + y * 1.4 + x * 2 + ph) * .14 * w;   // lipatan + ombak
      }
      p.needsUpdate = true;
      s.geometry.computeVertexNormals();
    }
    dust[0].position.y = Math.sin(t * .2) * .08;
    dust[1].position.set(Math.sin(t * .15) * .1, Math.sin(t * .25 + 1) * .12, 0);

    for (const p of petals) {                                         // kelopak jatuh dengan kecepatan berbeda
      p.y -= p.v * dt;
      if (p.y < -1.25) p.y += 3.5;
      if (p.z > z + .6) p.z -= 14; else if (p.z < z - 13.4) p.z += 14;   // kelopak yang terlewati muncul lagi di depan
      dummy.position.set(p.x + Math.sin(t * .7 + p.ph) * .15, p.y, p.z);
      dummy.rotation.set(p.ph + t * p.w[0], t * p.w[1], p.ph + t * p.w[2]);
      dummy.updateMatrix();
      p.m.setMatrixAt(p.i, dummy.matrix);
    }
    for (const m of petalMeshes) m.instanceMatrix.needsUpdate = true;

    // Tulisan: diproyeksikan ke layar, ukurannya = 3 / jarak (ukuran asli saat berjarak 3 meter)
    W = canvas.clientWidth; H = canvas.clientHeight;
    const near = blockers.filter((b) => z - b.position.z > .3 && z - b.position.z < 6).map((b) => ({ d: z - b.position.z, r: screenRect(b), a: 1 }));
    for (const f of floats) {
      const d = z - f.z;
      let o = Math.min(clamp01((6 - d) / 1.5), clamp01((d - 1.6) / .8)) * intro;    // jelas penuh pada jarak 2,4–4,5; tidak ada teks raksasa yang setengah pudar
      if (o <= 0) { f.el.style.visibility = 'hidden'; continue; }
      v.set(f.x * xs, f.y, f.z).project(camera);
      const cx = (v.x + 1) / 2 * W, cy = (1 - v.y) / 2 * H, k = 3 / d;
      const hw = f.w * k * .35, hh = f.h * k * .35;   // inti tulisan, tanpa kabut di tepinya
      for (const b of near) {                                        // HTML selalu di atas kanvas, jadi tulisan yang ada di belakang benda dipudarkan
        if (b.d > d - .4) continue;
        const ix = Math.min(cx + hw, b.r[2]) - Math.max(cx - hw, b.r[0]), iy = Math.min(cy + hh, b.r[3]) - Math.max(cy - hh, b.r[1]);
        if (ix > 0 && iy > 0) o *= clamp01(1 - ix * iy / (4 * hw * hh) * 6 * b.a);   // tertutup ±17% saja sudah hilang
      }
      if (o <= .01) { f.el.style.visibility = 'hidden'; continue; }
      f.el.style.visibility = 'visible';
      f.el.style.opacity = o.toFixed(3);
      f.el.style.zIndex = Math.round(100 - d * 10);                  // yang lebih dekat menutupi yang jauh
      f.el.style.pointerEvents = o > .7 ? 'auto' : 'none';
      near.push({ d, r: [cx - hw, cy - hh, cx + hw, cy + hh], a: o });   // tulisan di depan juga menutupi tulisan di belakangnya (bergantian memudar)
      f.el.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0) translate(-50%,-50%) scale(${k.toFixed(4)})`;
    }
    renderer.render(scene, camera);
  }
  // Gambar hanya saat lorong terlihat (hemat baterai selama adegan pintu)
  new IntersectionObserver(([e]) => {
    renderer.setAnimationLoop(e.isIntersecting ? draw : null);
    if (e.isIntersecting) return;
    for (const f of floats) f.el.style.visibility = 'hidden';
    document.body.classList.remove('in-lorong');
  }).observe(journey);
}
