"""Server lokal undangan: menyajikan file situs + API buku ucapan.

Jalankan:  python3 server.py   lalu buka http://localhost:8080/ide-3/
  GET  /api/ucapan  -> daftar ucapan (terbaru di depan)
  POST /api/ucapan  -> {"nama": "...", "pesan": "..."} disimpan ke ucapan.json
Semua tamu yang membuka situs dari server ini melihat ucapan yang sama.
"""
import json
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

DATA = Path(__file__).with_name('ucapan.json')
MAX_NAMA, MAX_PESAN, MAX_BODY = 60, 600, 4096
lock = threading.Lock()  # ponytail: satu kunci untuk satu file JSON; pindah ke database bila tamunya ribuan


def read_all():
    return json.loads(DATA.read_text('utf-8')) if DATA.exists() else []


def clean(body):
    """Validasi masukan tamu: wajib teks, dipangkas, dibatasi panjangnya. None = ditolak."""
    if not isinstance(body, dict):
        return None
    nama = ' '.join(str(body.get('nama', '')).split())[:MAX_NAMA]
    pesan = str(body.get('pesan', '')).strip()[:MAX_PESAN]
    return {'nama': nama, 'pesan': pesan, 'waktu': int(time.time() * 1000)} if nama and pesan else None


class Handler(SimpleHTTPRequestHandler):
    def reply(self, code, data):
        raw = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(raw)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path.split('?')[0] != '/api/ucapan':
            return super().do_GET()
        with lock:
            self.reply(200, read_all())

    def do_POST(self):
        if self.path != '/api/ucapan':
            return self.reply(404, {'error': 'tidak ditemukan'})
        size = int(self.headers.get('Content-Length') or 0)
        if size > MAX_BODY:
            return self.reply(413, {'error': 'pesan terlalu panjang'})
        try:
            item = clean(json.loads(self.rfile.read(size) or b'null'))
        except ValueError:
            item = None
        if not item:
            return self.reply(400, {'error': 'nama dan ucapan wajib diisi'})
        with lock:
            data = read_all()
            data.insert(0, item)
            DATA.write_text(json.dumps(data, ensure_ascii=False, indent=1), 'utf-8')
        self.reply(201, item)


def demo():
    assert clean({'nama': '  Budi   S ', 'pesan': ' Selamat! '})['nama'] == 'Budi S'
    assert clean({'nama': '', 'pesan': 'x'}) is None and clean(['x']) is None
    assert len(clean({'nama': 'a' * 99, 'pesan': 'b' * 999})['pesan']) == MAX_PESAN


if __name__ == '__main__':
    demo()
    print('http://localhost:8080/')
    ThreadingHTTPServer(('', 8080), partial(Handler, directory=Path(__file__).parent)).serve_forever()
