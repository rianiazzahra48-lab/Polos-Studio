'use strict';
// Toko Online - Pertemuan 2. Server tanpa dependensi (hanya modul bawaan Node).
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUB = path.join(__dirname, 'public');
const CFG = {
  nama: process.env.TOKO_NAMA || 'Polos Studio',
  wa: (process.env.WA_NUMBER || '6283873176540').replace(/\D/g, ''),
  rekening: process.env.REKENING || 'SeaBank 901556470342 a.n. Dinda Aulia Rahmadani',
  ga: process.env.GA_ID || '',
  alamat: process.env.ALAMAT || 'Jl. Merdeka No. 10, Bandung',
};
const ADMIN_PW = process.env.ADMIN_PASSWORD || 'admin123';
const VIEWER_PW = process.env.VIEWER_PASSWORD || 'dosen123';
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(24).toString('hex');

const STATUS = ['Baru', 'Dikonfirmasi', 'Dikirim', 'Selesai', 'Batal'];
const METODE = ['Transfer', 'QRIS', 'COD'];
const KURIR = { 'JNE Reguler': 15000, 'J&T Express': 14000, 'Kurir Toko (Bandung)': 8000 };

// ---------- Data ----------
const SEED = {
  seq: 0,
  products: (() => {
    const w = [['hitam', 'Hitam', '#111111'], ['putih', 'Putih', '#f2f2f2'], ['abu', 'Abu Charcoal', '#4a4a4a'], ['krem', 'Krem', '#e9e0d0']];
    const out = []; let n = 0;
    w.forEach(([k, nm, c]) => ['M', 'L'].forEach(u => { n++; out.push({ id: 'P' + String(n).padStart(3, '0'), nama: `Boxy Long Sleeve Tee ${nm}`, grup: k, warnaNama: nm, ukuran: u, kategori: 'Kaos Lengan Panjang', hpp: 58000, harga: 99000, stok: u === 'M' ? 30 : 25, foto: `/foto/${k}.jpg`, ikon: '👕', warna: c, deskripsi: '' }); }));
    return out;
  })(),
  coupons: [
    { kode: 'HEMAT10', tipe: 'persen', nilai: 10, min: 50000, aktif: true, ket: 'Diskon 10% untuk belanja min. Rp50.000' },
    { kode: 'ONGKIR5', tipe: 'nominal', nilai: 5000, min: 0, aktif: true, ket: 'Potongan Rp5.000 untuk semua pesanan' },
    { kode: 'LEBARAN', tipe: 'persen', nilai: 20, min: 100000, aktif: false, ket: 'Promo musiman (tidak aktif)' },
  ],
  orders: [], feedback: [],
};
let db;
function load() {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { db = JSON.parse(JSON.stringify(SEED)); save(); }
}
function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
load();

const withMargin = p => ({ ...p, margin: p.harga - p.hpp, marginPct: p.harga ? +(((p.harga - p.hpp) / p.harga) * 100).toFixed(1) : 0 });
const pub = p => ({ id: p.id, nama: p.nama, grup: p.grup || p.id, warnaNama: p.warnaNama || '', ukuran: p.ukuran || '', kategori: p.kategori, harga: p.harga, stok: p.stok, foto: p.foto || '', ikon: p.ikon, warna: p.warna, deskripsi: p.deskripsi });

// ---------- Auth (editor / penampil) ----------
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('hex');
function makeToken(role) { const b = Buffer.from(JSON.stringify({ role, exp: Date.now() + 8 * 3600e3 })).toString('base64url'); return b + '.' + sign(b); }
function auth(req) {
  const t = (req.headers.authorization || '').replace('Bearer ', ''); const [b, s] = t.split('.');
  if (!b || !s || sign(b) !== s) return null;
  try { const d = JSON.parse(Buffer.from(b, 'base64url').toString()); return d.exp > Date.now() ? d.role : null; } catch { return null; }
}
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// ---------- Helpers ----------
const clean = (s, n = 200) => String(s ?? '').replace(/[<>]/g, '').trim().slice(0, n);
function json(res, code, obj) { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b); }
function body(req) {
  return new Promise((ok, no) => {
    let d = ''; req.on('data', c => { d += c; if (d.length > 50e3) { no(new Error('Terlalu besar')); req.destroy(); } });
    req.on('end', () => { try { ok(d ? JSON.parse(d) : {}); } catch { no(new Error('JSON tidak valid')); } });
  });
}
const hits = new Map();
function limited(ip, max = 40) { const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 60e3); a.push(now); hits.set(ip, a); return a.length > max; }

function hitungCoupon(kode, subtotal) {
  if (!kode) return { diskon: 0 };
  const c = db.coupons.find(x => x.kode === String(kode).toUpperCase());
  if (!c || !c.aktif) return { error: 'Kupon tidak berlaku' };
  if (subtotal < c.min) return { error: `Kupon butuh belanja minimal Rp${c.min.toLocaleString('id-ID')}` };
  return { diskon: c.tipe === 'persen' ? Math.round(subtotal * c.nilai / 100) : Math.min(c.nilai, subtotal), kode: c.kode };
}

// ---------- API ----------
async function api(req, res, url) {
  const m = req.method, p = url.pathname, role = auth(req);
  const ip = req.socket.remoteAddress;
  if (m === 'POST' && limited(ip, 30)) return json(res, 429, { error: 'Terlalu banyak permintaan, coba lagi sebentar' });

  if (p === '/api/config') return json(res, 200, { nama: CFG.nama, wa: CFG.wa, rekening: CFG.rekening, alamat: CFG.alamat, metode: METODE, kurir: KURIR, status: STATUS });
  if (p === '/api/products' && m === 'GET') return json(res, 200, db.products.map(pub));
  if (p === '/api/coupons' && m === 'GET') return json(res, 200, db.coupons.filter(c => c.aktif).map(({ kode, ket, tipe, nilai, min }) => ({ kode, ket, tipe, nilai, min })));

  if (p === '/api/stats' && m === 'GET') { // dashboard publik: hanya agregat
    const ok = db.orders.filter(o => o.status !== 'Batal');
    const perProduk = {}, perHari = {}, perMetode = {};
    ok.forEach(o => {
      o.items.forEach(i => perProduk[i.nama] = (perProduk[i.nama] || 0) + i.qty);
      const d = o.tanggal.slice(0, 10); perHari[d] = (perHari[d] || 0) + o.total;
      perMetode[o.metode] = (perMetode[o.metode] || 0) + 1;
    });
    return json(res, 200, { pesanan: ok.length, omzet: ok.reduce((s, o) => s + o.total, 0), selesai: ok.filter(o => o.status === 'Selesai').length, perProduk, perHari, perMetode, feedback: db.feedback.length });
  }

  if (p === '/api/orders' && m === 'POST') {
    const b = await body(req);
    const nama = clean(b.nama, 80), wa = clean(b.wa, 20).replace(/\D/g, ''), alamat = clean(b.alamat, 300);
    if (nama.length < 2) return json(res, 400, { error: 'Nama wajib diisi' });
    if (!/^(62|0)8\d{7,12}$/.test(wa)) return json(res, 400, { error: 'Nomor WhatsApp tidak valid (contoh 08123456789)' });
    if (alamat.length < 10) return json(res, 400, { error: 'Alamat terlalu singkat' });
    if (!METODE.includes(b.metode)) return json(res, 400, { error: 'Metode bayar tidak valid' });
    if (!(b.kurir in KURIR)) return json(res, 400, { error: 'Kurir tidak valid' });
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 20) return json(res, 400, { error: 'Keranjang kosong' });
    const items = [];
    for (const it of b.items) {
      const pr = db.products.find(x => x.id === it.id), qty = parseInt(it.qty, 10);
      if (!pr || !(qty > 0)) return json(res, 400, { error: 'Item tidak valid' });
      if (qty > pr.stok) return json(res, 409, { error: `Stok ${pr.nama} tersisa ${pr.stok}` });
      items.push({ id: pr.id, nama: pr.nama + (pr.ukuran ? ' (' + pr.ukuran + ')' : ''), harga: pr.harga, hpp: pr.hpp, qty });
    }
    const subtotal = items.reduce((s, i) => s + i.harga * i.qty, 0);
    const cp = hitungCoupon(b.kupon, subtotal); if (cp.error) return json(res, 400, { error: cp.error });
    const ongkir = KURIR[b.kurir], total = subtotal - cp.diskon + ongkir;
    items.forEach(i => { db.products.find(x => x.id === i.id).stok -= i.qty; });
    db.seq++;
    const now = new Date(), ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
    const o = { no: `TO-${ymd}-${String(db.seq).padStart(3, '0')}`, tanggal: now.toISOString(), nama, wa, alamat, catatan: clean(b.catatan, 200), metode: b.metode, kurir: b.kurir, items, subtotal, diskon: cp.diskon, kupon: cp.kode || '', ongkir, total, status: 'Baru' };
    db.orders.push(o); save();
    return json(res, 201, { no: o.no, total, status: o.status });
  }

  if (p === '/api/orders/track' && m === 'GET') {
    const no = clean(url.searchParams.get('no'), 30).toUpperCase(), wa = clean(url.searchParams.get('wa'), 20).replace(/\D/g, '');
    const o = db.orders.find(x => x.no === no);
    if (!o || wa.length < 4 || !o.wa.endsWith(wa.slice(-4))) return json(res, 404, { error: 'Pesanan tidak ditemukan. Periksa nomor pesanan dan 4 digit akhir WhatsApp.' });
    return json(res, 200, { no: o.no, tanggal: o.tanggal, status: o.status, total: o.total, metode: o.metode, kurir: o.kurir, items: o.items.map(({ nama, qty, harga }) => ({ nama, qty, harga })), feedbackDiberikan: db.feedback.some(f => f.no === o.no) });
  }

  if (p === '/api/feedback' && m === 'POST') {
    const b = await body(req); const no = clean(b.no, 30).toUpperCase(), wa = clean(b.wa, 20).replace(/\D/g, '');
    const o = db.orders.find(x => x.no === no);
    if (!o || !o.wa.endsWith(wa.slice(-4))) return json(res, 404, { error: 'Pesanan tidak ditemukan' });
    if (o.status !== 'Selesai') return json(res, 400, { error: 'Umpan balik dibuka setelah pesanan berstatus Selesai' });
    if (db.feedback.some(f => f.no === no)) return json(res, 400, { error: 'Umpan balik sudah dikirim' });
    const rating = Math.min(5, Math.max(1, parseInt(b.rating, 10) || 5));
    db.feedback.push({ no, nama: o.nama, rating, komentar: clean(b.komentar, 500), tanggal: new Date().toISOString() }); save();
    return json(res, 201, { ok: true });
  }

  if (p === '/api/login' && m === 'POST') {
    const b = await body(req);
    if (safeEq(b.password || '', ADMIN_PW)) return json(res, 200, { token: makeToken('editor'), role: 'editor' });
    if (safeEq(b.password || '', VIEWER_PW)) return json(res, 200, { token: makeToken('viewer'), role: 'viewer' });
    return json(res, 401, { error: 'Kata sandi salah' });
  }

  // ----- area admin (editor = anggota kelompok, viewer = dosen) -----
  if (p.startsWith('/api/admin/')) {
    if (!role) return json(res, 401, { error: 'Silakan masuk' });
    const write = role === 'editor';
    if (m !== 'GET' && !write) return json(res, 403, { error: 'Akses penampil: hanya bisa melihat' });

    if (p === '/api/admin/sheet' && m === 'GET') return json(res, 200, { role, produk: db.products.map(withMargin), kupon: db.coupons, pesanan: [...db.orders].reverse(), feedback: [...db.feedback].reverse() });

    if (p === '/api/admin/product' && m === 'POST') { // tambah / ubah baris sheet Produk
      const b = await body(req);
      const num = v => Math.max(0, Math.round(Number(v)));
      const nama = clean(b.nama, 80), kategori = clean(b.kategori, 30);
      if (!nama || !kategori) return json(res, 400, { error: 'Nama dan kategori wajib' });
      const hpp = num(b.hpp), harga = num(b.harga), stok = num(b.stok);
      if ([hpp, harga, stok].some(Number.isNaN)) return json(res, 400, { error: 'HPP, harga, stok harus angka' });
      if (harga < hpp) return json(res, 400, { error: 'Harga tidak boleh di bawah HPP' });
      let pr = db.products.find(x => x.id === b.id);
      if (!pr) { // ID otomatis
        const n = db.products.reduce((m2, x) => Math.max(m2, parseInt(x.id.slice(1), 10)), 0) + 1;
        pr = { id: 'P' + String(n).padStart(3, '0'), grup: clean(b.grup, 30) || 'g' + n, warnaNama: clean(b.warnaNama, 30), foto: '', ikon: clean(b.ikon, 4) || '🛒', warna: /^#[0-9a-f]{6}$/i.test(b.warna) ? b.warna : '#4f8a8b', deskripsi: '' };
        db.products.push(pr);
      }
      Object.assign(pr, { nama, kategori, ukuran: clean(b.ukuran, 10), hpp, harga, stok, deskripsi: clean(b.deskripsi, 400) });
      save(); return json(res, 200, withMargin(pr));
    }
    if (p === '/api/admin/product/delete' && m === 'POST') {
      const b = await body(req); db.products = db.products.filter(x => x.id !== b.id); save(); return json(res, 200, { ok: true });
    }
    if (p === '/api/admin/order-status' && m === 'POST') {
      const b = await body(req); const o = db.orders.find(x => x.no === b.no);
      if (!o) return json(res, 404, { error: 'Pesanan tidak ada' });
      if (!STATUS.includes(b.status)) return json(res, 400, { error: 'Status tidak valid' });
      if (b.status === 'Batal' && o.status !== 'Batal') o.items.forEach(i => { const pr = db.products.find(x => x.id === i.id); if (pr) pr.stok += i.qty; });
      if (o.status === 'Batal' && b.status !== 'Batal') {
        if (o.items.some(i => (db.products.find(x => x.id === i.id)?.stok ?? 0) < i.qty)) return json(res, 409, { error: 'Stok tidak cukup untuk mengaktifkan kembali' });
        o.items.forEach(i => { db.products.find(x => x.id === i.id).stok -= i.qty; });
      }
      o.status = b.status; save(); return json(res, 200, o);
    }
    if (p === '/api/admin/coupon' && m === 'POST') {
      const b = await body(req); const kode = clean(b.kode, 20).toUpperCase().replace(/\s/g, '');
      if (!kode) return json(res, 400, { error: 'Kode wajib' });
      let c = db.coupons.find(x => x.kode === kode); if (!c) { c = { kode }; db.coupons.push(c); }
      Object.assign(c, { tipe: b.tipe === 'nominal' ? 'nominal' : 'persen', nilai: Math.max(0, Number(b.nilai) || 0), min: Math.max(0, Number(b.min) || 0), aktif: !!b.aktif, ket: clean(b.ket, 120) });
      save(); return json(res, 200, c);
    }
    if (p === '/api/admin/backup' && m === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="backup-toko-${new Date().toISOString().slice(0, 10)}.json"` });
      return res.end(JSON.stringify(db, null, 2));
    }
    if (p === '/api/admin/gemini' && m === 'POST') // placeholder: diisi di pertemuan 3
      return json(res, 501, { error: 'Fitur Gemini ditambahkan di pertemuan 3. Sampai saat itu menu hanya tampil dan belum bisa dijalankan.' });
  }
  return json(res, 404, { error: 'Tidak ditemukan' });
}

// ---------- Static ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
function send(req, res, type, buf, cache) {
  const h = { 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
  if (/text|javascript|json|svg/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '') && buf.length > 800) { h['Content-Encoding'] = 'gzip'; h['Vary'] = 'Accept-Encoding'; buf = zlib.gzipSync(buf); }
  res.writeHead(200, h); res.end(buf);
}
function indexHtml() {
  const ga = CFG.ga ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${CFG.ga}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${CFG.ga.replace(/[^\w-]/g, '')}');</script>` : '<!-- GA4 belum dipasang: isi GA_ID di environment Render -->';
  return fs.readFileSync(path.join(PUB, 'index.html'), 'utf8').replace('<!--GA4-->', ga).replace(/__TOKO__/g, CFG.nama);
}
function serve(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p.startsWith('/img/') && p.endsWith('.svg')) { // foto produk ringan (SVG)
    const pr = db.products.find(x => x.id === p.slice(5, -4));
    const [ikon, warna] = pr ? [pr.ikon, pr.warna] : ['🛒', '#999'];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${warna}"/><stop offset="1" stop-color="${warna}" stop-opacity=".55"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><text x="200" y="185" font-size="130" text-anchor="middle">${ikon}</text></svg>`;
    return send(req, res, MIME['.svg'], Buffer.from(svg), 'public, max-age=3600');
  }
  if (p === '/' || !path.extname(p)) return send(req, res, MIME['.html'], Buffer.from(indexHtml()), 'no-cache');
  const f = path.normalize(path.join(PUB, p));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('404'); }
  const ext = path.extname(f), buf = fs.readFileSync(f), etag = '"' + crypto.createHash('md5').update(buf).digest('hex') + '"';
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag }); return res.end(); }
  res.setHeader('ETag', etag);
  send(req, res, MIME[ext] || 'application/octet-stream', buf, ['.js', '.css', '.html'].includes(ext) ? 'no-cache' : 'public, max-age=86400');
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/healthz') return json(res, 200, { ok: true });
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    serve(req, res, url);
  } catch (e) { json(res, 400, { error: e.message || 'Kesalahan' }); }
}).listen(PORT, () => console.log(`${CFG.nama} berjalan di http://localhost:${PORT}  (editor: ${process.env.ADMIN_PASSWORD ? '***' : 'admin123'}, penampil: ${process.env.VIEWER_PASSWORD ? '***' : 'dosen123'})`));
