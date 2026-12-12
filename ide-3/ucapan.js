// Amplop digital (salin nomor rekening) + buku ucapan berbentuk amplop.
// Ucapan disimpan di server (../server.py, alamat /api/ucapan) supaya semua tamu bisa membacanya.
// Animasi amplop murni CSS; di sini hanya menambah/menghapus kelas sesuai urutan:
//   open  = tutup amplop terbuka, surat naik keluar
//   front + read = surat maju ke depan amplop untuk dibaca / ditulis
const API = '/api/ucapan';
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const tanggal = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

// ----- Buka/tutup jendela -----
document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
  const dlg = document.getElementById(b.dataset.open);
  dlg.showModal();
  if (dlg.id === 'dlg-ucapan') loadList();
}));
document.querySelectorAll('.sheet [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
document.querySelectorAll('.sheet').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));   // klik latar = tutup

// ----- Amplop digital: salin nomor rekening -----
async function copy(text, near) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  // Cadangan untuk browser lama / situs tanpa https: salin lewat teks terpilih (harus di dalam jendela yang terbuka)
  const t = Object.assign(document.createElement('textarea'), { value: text });
  near.append(t);
  t.select();
  const ok = document.execCommand('copy');
  t.remove();
  return ok;
}
document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  const label = b.textContent;
  b.textContent = await copy(b.dataset.copy, b.closest('dialog')) ? 'Tersalin' : 'Salin manual: ' + b.dataset.copy;
  await wait(1600);
  b.textContent = label;
}));

// ----- Daftar ucapan: satu amplop tertutup per tamu -----
const list = document.querySelector('.envelopes');

function envelope(item, fresh) {
  const li = document.createElement('li');
  li.innerHTML = '<button class="env mini" type="button"><span class="env-back"></span><span class="env-front"></span>' +
    '<span class="env-flap"></span><span class="seal">R&amp;A</span><span class="from"></span></button>';
  const btn = li.firstChild;
  btn.querySelector('.from').textContent = `Dari ${item.nama}`;       // textContent: isi tamu tidak pernah dijadikan HTML
  btn.setAttribute('aria-label', `Buka ucapan dari ${item.nama}`);
  btn.addEventListener('click', () => read(item));
  if (fresh) li.classList.add('new');
  return li;
}

async function loadList() {
  try {
    const res = await fetch(API, { cache: 'no-store' });
    if (!res.ok) throw new Error();
    const items = await res.json();
    list.replaceChildren(...items.map((it) => envelope(it)));
    if (!items.length) list.innerHTML = '<li class="empty">Belum ada ucapan. Jadilah yang pertama menulis surat.</li>';
  } catch {
    list.innerHTML = '<li class="empty">Ucapan belum bisa dimuat. Pastikan situs dibuka lewat server.py.</li>';
  }
}

// ----- Membaca: amplop besar muncul, tutupnya terbuka, surat keluar lalu maju ke depan -----
const reader = document.getElementById('dlg-baca');
const rEnv = reader.querySelector('.env');
let busy = false;

async function read(item) {
  rEnv.querySelector('.from').textContent = `Dari ${item.nama}`;
  rEnv.querySelector('.l-msg').textContent = item.pesan;
  rEnv.querySelector('.l-from').textContent = `— ${item.nama}`;
  rEnv.querySelector('.l-date').textContent = tanggal.format(item.waktu);
  rEnv.querySelector('.letter').scrollTop = 0;
  reader.showModal();
  busy = true;
  await wait(450);
  rEnv.classList.add('open');
  await wait(1100);
  rEnv.classList.add('front', 'read');
  busy = false;
}

async function closeReader() {
  if (busy) return;
  busy = true;
  rEnv.classList.remove('read');                // surat kembali ke atas amplop
  await wait(550);
  rEnv.classList.remove('front', 'open');       // surat masuk, tutup amplop menutup, segel kembali
  await wait(1300);
  reader.classList.add('leaving');
  await wait(300);
  reader.classList.remove('leaving');
  reader.close();
  busy = false;
}
reader.querySelector('[data-close]').addEventListener('click', closeReader);
reader.addEventListener('cancel', (e) => { e.preventDefault(); closeReader(); });   // tombol Esc juga memakai animasi tutup
reader.addEventListener('click', (e) => { if (e.target === reader) closeReader(); });

// ----- Menulis: surat dimasukkan ke amplop, disegel, lalu terbang ke tumpukan ucapan -----
const form = document.querySelector('.compose');
const cEnv = form.querySelector('.env');
const status = form.querySelector('.status');
const send = form.querySelector('[type="submit"]');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const nama = form.nama.value.trim(), pesan = form.pesan.value.trim();
  if (!nama || !pesan) { status.textContent = 'Isi nama dan ucapan terlebih dahulu.'; return; }
  send.disabled = true;
  status.textContent = 'Mengirim…';
  let item;
  try {
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nama, pesan }) });
    item = await res.json();
    if (!res.ok) throw new Error(item.error);
  } catch {
    status.textContent = item?.error || 'Ucapan gagal terkirim. Coba lagi sebentar lagi.';
    send.disabled = false;
    return;
  }
  status.textContent = '';
  cEnv.querySelector('.from').textContent = `Dari ${item.nama}`;
  cEnv.classList.remove('read');
  await wait(550);
  cEnv.classList.remove('front', 'open');
  await wait(1500);
  cEnv.classList.add('sent');                   // amplop tersegel meluncur ke daftar di bawah
  list.querySelector('.empty')?.remove();
  list.prepend(envelope(item, true));
  status.textContent = 'Terima kasih! Ucapan Anda sudah masuk ke amplop.';
  await wait(800);
  form.reset();
  cEnv.querySelector('.from').textContent = '';
  cEnv.classList.remove('sent');                // amplop kosong baru muncul lagi, lalu terbuka
  await wait(600);
  cEnv.classList.add('open');
  await wait(1100);
  cEnv.classList.add('front', 'read');
  send.disabled = false;
});
