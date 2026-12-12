// Nama tamu dari link, contoh: index.html?to=Budi+Santoso
// textContent (bukan innerHTML) supaya isi link tidak bisa menyisipkan HTML/script.
const guest = new URLSearchParams(location.search).get('to');
if (guest) document.getElementById('guest').textContent = guest.slice(0, 60);

// Sampul: kunci scroll sampai tombol diklik, lalu jalankan animasi hero
const cover = document.getElementById('cover');
document.body.classList.add('locked');
document.getElementById('open').addEventListener('click', () => {
  cover.classList.add('open');
  document.body.classList.remove('locked');
  document.body.classList.add('ready');
  setTimeout(() => cover.remove(), 1200); // buang setelah animasi selesai, supaya tidak menghalangi apa pun
});

// Hitung mundur ke tanggal di atribut data-date
const countdown = document.getElementById('countdown');
const target = new Date(countdown.dataset.date).getTime();
const units = { d: 86400000, h: 3600000, m: 60000, s: 1000 };
function tick() {
  let left = Math.max(0, target - Date.now());
  for (const [unit, ms] of Object.entries(units)) {
    countdown.querySelector(`[data-unit="${unit}"]`).textContent = String(Math.floor(left / ms)).padStart(2, '0');
    left %= ms;
  }
}
tick();
setInterval(tick, 1000);

// Elemen .reveal muncul perlahan saat masuk layar
const observer = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) {
      e.target.classList.add('in');
      observer.unobserve(e.target);
    }
  }
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

// RSVP: browser sudah mengecek isian (required/min/max); di sini kita susun pesan lalu buka WhatsApp (tanpa server)
const form = document.getElementById('rsvp-form');
const rsvpStatus = document.getElementById('rsvp-status');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(form);
  const msg = `Halo, saya ${f.get('nama')}.\nKehadiran: ${f.get('hadir')} (${f.get('jumlah')} orang)\nUcapan: ${f.get('ucapan') || '-'}`;
  window.open(`https://wa.me/${form.dataset.wa}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  rsvpStatus.textContent = `Terima kasih, ${f.get('nama')}. WhatsApp sudah dibuka di tab baru.`;
});

// Tombol salin nomor rekening
document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      btn.textContent = 'Tersalin';
    } catch {
      btn.textContent = btn.dataset.copy; // clipboard diblokir: tampilkan nomornya saja
    }
    setTimeout(() => (btn.textContent = 'Salin nomor'), 2000);
  });
});
