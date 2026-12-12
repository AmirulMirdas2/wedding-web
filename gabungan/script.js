const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ===== 1. Scroll -> variabel CSS --p (0..1) =====
// Scroll mouse bergerak "melompat" per putaran roda. Supaya animasi tidak patah-patah,
// angka yang dipakai CSS (current) mengejar posisi scroll asli (target) sedikit demi sedikit tiap frame.
const scene = document.getElementById('door-scene');
let target = 0, current = 0, running = false;

function measure() {
  const distance = scene.offsetHeight - innerHeight;                 // jarak scroll yang tersedia
  target = Math.min(1, Math.max(0, -scene.getBoundingClientRect().top / distance));
  scene.classList.toggle('done', target >= 1);                     // pintu selesai: layar putihnya disembunyikan, lorong mengambil alih
  if (!running) { running = true; requestAnimationFrame(tick); }
}

function tick() {
  current += (target - current) * (calm ? 1 : 0.12);                 // 12% sisa jarak per frame
  if (Math.abs(target - current) < 0.0005) current = target;
  scene.style.setProperty('--p', current.toFixed(4));
  running = current !== target;
  if (running) requestAnimationFrame(tick);
}

addEventListener('scroll', measure, { passive: true });
addEventListener('resize', measure);
measure();

// ===== 2. Kelopak mawar berjatuhan =====
// Tiap kelopak diberi posisi, ukuran, kecepatan, dan putaran acak lewat variabel CSS;
// gerakannya sendiri murni animasi CSS (ringan karena hanya transform).
if (!calm) {
  const box = document.querySelector('.petals');
  const rand = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 22; i++) {
    const petal = document.createElement('i');
    const t = rand(9, 16);
    petal.style.cssText = `--x:${rand(-5, 100)}vw;--dx:${rand(-15, 25)}vw;--s:${rand(14, 28)}px;` +
      `--t:${t}s;--d:${-rand(0, t)}s;--r:${rand(-300, 300)}deg;--sway:${rand(2.5, 4.5)}s`;
    petal.innerHTML = `<img src="../ide-2/assets/petal-${i % 8 + 1}.webp" alt="">`;
    box.append(petal);
  }
}
