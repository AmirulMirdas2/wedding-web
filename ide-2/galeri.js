// Galeri 3D: bingkai foto (assets/bingkai-3d.glb) melayang di ruang putih.
// Scroll = kamera maju melewati bingkai. Seret bingkai = memutar, ketuk = membalik ke tulisan belakang.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ===== Isi galeri: ganti foto, teks (boleh 2 baris dengan \n), dan tanggal sesuai cerita kalian =====
const JUDUL = 'Rizky & Aisyah';
const GALERI = [
  { foto: 'assets/galeri/1.webp', teks: 'Hari pertama\nkami bertemu', tanggal: '12 · 02 · 2021' },
  { foto: 'assets/galeri/2.webp', teks: 'Kencan pertama', tanggal: '03 · 04 · 2021' },
  { foto: 'assets/galeri/3.webp', teks: 'Liburan pertama\nbersama', tanggal: '17 · 08 · 2022' },
  { foto: 'assets/galeri/4.webp', teks: 'Hari lamaran', tanggal: '14 · 02 · 2026' },
  { foto: 'assets/galeri/5.webp', teks: 'Memilih bunga\npernikahan', tanggal: '05 · 09 · 2026' },
  { foto: 'assets/galeri/6.webp', teks: 'Persiapan\nhari bahagia', tanggal: '10 · 01 · 2027' },
  { foto: 'assets/galeri/7.webp', teks: 'Menghitung hari', tanggal: '01 · 03 · 2027' },
  { foto: 'assets/galeri/8.webp', teks: 'Selamanya\nbersama', tanggal: '20 · 03 · 2027' },
];
const GAP = 1.4;                                   // jarak antar bingkai (meter, searah kamera)
const START = .3, END = -1.6 - (GALERI.length - 1) * GAP - 1.4;   // posisi kamera awal & akhir

const section = document.getElementById('gallery');
const canvas = section.querySelector('canvas');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ----- Renderer, kamera, cahaya -----
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#ffffff');
scene.fog = new THREE.Fog('#ffffff', 1.6, 7.5);     // bingkai di kejauhan memudar ke putih
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 30);

const loader = new THREE.TextureLoader();
loader.load('assets/pantulan-ruang.jpg', (env) => {  // foto panorama ruangan = sumber pantulan emas
  env.mapping = THREE.EquirectangularReflectionMapping;
  env.colorSpace = THREE.SRGBColorSpace;
  scene.environment = env;
});

// ----- Tekstur foto: dipotong tengah (seperti object-fit: cover) ke rasio lubang bingkai 3:4 -----
function photoTexture(url) {
  const tex = loader.load(url, () => {
    const a = tex.image.width / tex.image.height, t = 3 / 4;
    if (a > t) { tex.repeat.set(t / a, 1); tex.offset.set((1 - t / a) / 2, 0); }
    else { tex.repeat.set(1, a / t); tex.offset.set(0, (1 - a / t) / 2); }
  });
  tex.flipY = false;                               // aturan UV glTF: tekstur tidak dibalik
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ----- Tekstur belakang: kertas kosong + tulisan, digambar di <canvas> (tata letak sama dengan skrip Python) -----
function backTexture(paper, { teks, tanggal }) {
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
  g.font = 'italic 52px "Cormorant Garamond"';
  const lines = teks.split('\n');
  lines.forEach((line, i) => g.fillText(line, 390, 500 + (i - (lines.length - 1) / 2) * 62));
  g.fillStyle = '#b08d52';
  g.font = '500 36px "Cormorant Garamond"';
  g.fillText(tanggal, 390, 620);
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ----- Muat model, kertas, dan font, lalu buat satu bingkai per foto -----
const [gltf, paper] = await Promise.all([
  new GLTFLoader().loadAsync('assets/bingkai-3d.glb'),
  new Promise((ok) => { const img = new Image(); img.onload = () => ok(img); img.src = 'assets/kertas-belakang.jpg'; }),
  ...['86px "Pinyon Script"', 'italic 52px "Cormorant Garamond"', '500 36px "Cormorant Garamond"'].map((f) => document.fonts.load(f)),
]);

const hitbox = new THREE.BoxGeometry(.56, .7, .06);             // kotak tak terlihat untuk deteksi klik (lebih ringan dari model asli)
const hidden = new THREE.MeshBasicMaterial({ visible: false });
const frames = GALERI.map((data, i) => {
  const frame = gltf.scene.clone(true);
  frame.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material.name === 'photo') { o.material = o.material.clone(); o.material.map = photoTexture(data.foto); }
    if (o.material.name === 'back') {
      o.material = o.material.clone();
      o.material.map = o.material.emissiveMap = backTexture(paper, data);
    }
  });
  const hit = new THREE.Mesh(hitbox, hidden);
  hit.position.set(0, .015, .01);
  hit.userData.frame = i;
  frame.add(hit);
  frame.userData = { side: i % 2 ? 1 : -1, spin: 0, target: 0, hit };
  scene.add(frame);
  return frame;
});

// ----- Tata letak: kiri-kanan bergantian, sedikit menghadap ke jalur kamera -----
function layout() {
  const narrow = camera.aspect < .8;                            // HP: bingkai lebih kecil & lebih rapat ke tengah
  frames.forEach((f, i) => {
    const u = f.userData;
    u.y = -u.side * (narrow ? .2 : .1) + [0, .04, -.03][i % 3];   // kiri lebih tinggi, kanan lebih rendah: zig-zag
    f.position.set(u.side * (narrow ? .3 : .6), u.y, -1.6 - i * GAP);
    f.scale.setScalar(narrow ? .85 : 1);
    u.base = -u.side * (narrow ? .25 : .38);                     // bingkai kiri berputar ke kanan, dan sebaliknya
  });
}
function resize() {
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.aspect = canvas.clientWidth / canvas.clientHeight;
  camera.fov = camera.aspect < .8 ? 64 : 50;                    // layar tegak: sudut pandang lebih lebar supaya bingkai tidak terpotong
  camera.updateProjectionMatrix();
  layout();
}
addEventListener('resize', resize);
resize();

// ----- Seret untuk memutar, ketuk untuk membalik -----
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
const release = () => {
  if (drag && drag.moved < 6) drag.frame.userData.target += Math.PI;   // ketuk tanpa geser = balik bingkai
  drag = null;
  canvas.style.cursor = '';
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', () => { drag = null; });     // mis. jari ternyata scroll vertikal

// ----- Animasi: kamera mengikuti scroll (dihaluskan), bingkai melayang pelan -----
let q = 0;
const clock = new THREE.Clock();
function render() {
  const t = clock.getElapsedTime();
  const distance = section.offsetHeight - innerHeight;
  const target = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / distance));
  q += (target - q) * (calm ? 1 : .1);
  section.style.setProperty('--q', q.toFixed(4));
  camera.position.z = START + (END - START) * q;
  for (const [i, f] of frames.entries()) {
    const u = f.userData;
    u.spin += (u.target - u.spin) * .12;
    f.rotation.y = u.base + u.spin + (calm ? 0 : Math.sin(t * .5 + i) * .08);
    f.rotation.z = calm ? 0 : Math.sin(t * .4 + i * 2) * .02;
    f.position.y = u.y + (calm ? 0 : Math.sin(t * .8 + i * 1.7) * .03);
  }
  renderer.render(scene, camera);
}
// gambar hanya saat galeri terlihat di layar, supaya hemat baterai
new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? render : null)).observe(section);
