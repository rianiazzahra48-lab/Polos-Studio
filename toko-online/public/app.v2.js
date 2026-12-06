'use strict';
// ---------- util ----------
const $ = s => document.querySelector(s), app = $('#app');
const rp = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  kids.flat(9).forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800); }
async function api(path, opt = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const tk = sget('token'); if (tk) headers.Authorization = 'Bearer ' + tk;
  const r = await fetch('/api' + path, { ...opt, headers, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || 'Terjadi kesalahan'); e.status = r.status; throw e; }
  return d;
}
const sget = k => { try { return sessionStorage.getItem(k); } catch { return null; } };
const sset = (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch {} };
let cart = (() => { try { return JSON.parse(localStorage.getItem('cart') || '[]'); } catch { return []; } })();
const saveCart = () => { try { localStorage.setItem('cart', JSON.stringify(cart)); } catch {} $('#cartN').textContent = cart.reduce((s, i) => s + i.qty, 0); };

let CFG = {}, PRODUCTS = [];
const loadProducts = async () => PRODUCTS = await api('/products');
const waLink = (txt, no) => `https://wa.me/${no || CFG.wa}?text=${encodeURIComponent(txt)}`;
const prodImg = p => h('img', { src: p.foto || `/img/${p.id}.svg`, alt: p.nama, loading: 'lazy', width: 400, height: 400 });
const groups = () => { const m = new Map(); PRODUCTS.forEach(p => { if (!m.has(p.grup)) m.set(p.grup, []); m.get(p.grup).push(p); }); return [...m.values()]; };
const totalStok = g => g.reduce((s, p) => s + p.stok, 0);
function track(name, params) { if (window.gtag) gtag('event', name, params || {}); }

// ---------- komponen ----------
function productCard(g) {
  const first = g[0]; let sel = g.find(p => p.stok > 0) || first;
  const chips = h('div', { class: 'sizes' });
  const price = h('span', { class: 'price' }), btn = h('button', { class: 'btn sm', onclick: () => addCart(sel.id) }, '+ Keranjang');
  const draw = () => { price.textContent = rp(sel.harga); btn.disabled = sel.stok < 1;
    chips.replaceChildren(...g.map(p => h('button', { type: 'button', class: 'chip' + (p === sel ? ' on' : ''), disabled: p.stok < 1, title: p.stok < 1 ? 'Habis' : 'Stok ' + p.stok, onclick: () => { sel = p; draw(); } }, p.ukuran || 'Std'))); };
  draw();
  return h('article', { class: 'card prod' },
    h('a', { href: `#/produk/${first.id}` }, prodImg(first)),
    h('div', { class: 'pad' },
      h('span', { class: 'tag' }, first.warnaNama || first.kategori),
      h('h3', {}, h('a', { href: `#/produk/${first.id}`, style: 'text-decoration:none;color:inherit' }, first.nama)),
      h('div', { class: 'row sp' }, price, totalStok(g) > 0 ? h('small', { class: 'muted' }, 'Stok ' + totalStok(g)) : h('span', { class: 'tag bad' }, 'Habis')),
      chips, h('div', { style: 'margin-top:10px' }, btn)));
}
function addCart(id, n = 1) {
  const p = PRODUCTS.find(x => x.id === id), it = cart.find(x => x.id === id);
  const q = (it ? it.qty : 0) + n; if (q > p.stok) return toast('Stok tidak mencukupi');
  it ? it.qty = q : cart.push({ id, qty: n }); saveCart(); toast(p.nama + (p.ukuran ? ' (' + p.ukuran + ')' : '') + ' masuk keranjang'); track('add_to_cart', { item_id: id });
}

// ---------- halaman ----------
const pages = {};
pages[''] = async () => {
  await loadProducts();
  return h('div', {},
    h('section', { class: 'hero' },
      h('div', { style: 'position:relative;z-index:1' }, h('h1', {}, 'Kaos Boxy Lengan Panjang untuk Gaya Harian'),
        h('p', {}, `${CFG.nama} menghadirkan kaos polos potongan boxy dalam empat warna: hitam, putih, abu charcoal, dan krem. Pilih ukuran, isi form pesanan, lalu konfirmasi lewat WhatsApp.`),
        h('div', { class: 'row' }, h('a', { class: 'btn alt', href: '#/katalog' }, 'Belanja sekarang'), h('a', { class: 'btn ghost', href: '#/cara-pesan' }, 'Cara pesan')),
        h('div', { class: 'badges' }, ['4 pilihan warna', 'Ukuran M & L', 'Konfirmasi via WhatsApp'].map(t => h('span', {}, t)))),
      h('div', { class: 'stage' }, h('div', { class: 'ring' }, groups().map((g, i, a) => h('figure', { style: `transform:rotateY(${i * 360 / a.length}deg) translateZ(150px)` }, h('img', { src: g[0].foto || `/img/${g[0].id}.svg`, alt: g[0].nama }), h('figcaption', {}, g[0].warnaNama)))))),
    h('div', { class: 'fitur' }, [['🚚', 'Pengiriman', 'JNE, J&T, atau kurir toko'], ['💳', 'Bayar fleksibel', 'Transfer, QRIS, atau COD'], ['🏷️', 'Promo', 'Kupon diskon aktif'], ['💬', 'Respon cepat', 'Konfirmasi lewat WhatsApp']].map(([i, t, d]) => h('div', { class: 'card' }, h('b', {}, i), h('h3', {}, t), h('small', { class: 'muted' }, d)))),
    h('h2', {}, 'Produk unggulan'), h('div', { class: 'grid' }, groups().slice(0, 4).map(productCard)),
    h('h2', {}, 'Peta situs'),
    h('div', { class: 'sitemap' }, [['#/', 'Beranda', 'Halaman utama'], ['#/katalog', 'Katalog', 'Kartu produk dan harga'], ['#/produk/' + (PRODUCTS[0]?.id || 'P001'), 'Detail Produk', 'Foto, deskripsi, tombol pesan'],
      ['#/cara-pesan', 'Cara Pesan', 'Langkah dan metode bayar'], ['#/promo', 'Promo', 'Kupon yang sedang aktif'], ['#/syarat', 'Syarat dan Ketentuan', 'Bayar, kirim, retur'],
      ['#/kontak', 'Kontak', 'WhatsApp dan alamat'], ['#/dashboard', 'Dashboard', 'Laporan penjualan']].map(([a, t, s]) => h('a', { href: a }, h('b', {}, t), h('small', {}, s)))));
};

pages.katalog = async () => {
  await loadProducts();
  const cats = ['Semua', ...new Set(PRODUCTS.map(p => p.warnaNama || p.kategori))];
  let cat = 'Semua', q = '';
  const list = h('div', { class: 'grid' });
  const draw = () => { const r = groups().filter(g => (cat === 'Semua' || (g[0].warnaNama || g[0].kategori) === cat) && g[0].nama.toLowerCase().includes(q.toLowerCase())); list.replaceChildren(...(r.length ? r.map(productCard) : [h('p', { class: 'muted' }, 'Produk tidak ditemukan.')])); };
  const tabs = h('div', { class: 'tabs' }, cats.map(c => h('button', { class: c === cat ? 'on' : '', onclick: e => { cat = c; tabs.querySelectorAll('button').forEach(b => b.classList.remove('on')); e.target.classList.add('on'); draw(); } }, c)));
  draw();
  return h('div', {}, h('h1', {}, 'Katalog'), h('input', { type: 'search', placeholder: 'Cari produk…', 'aria-label': 'Cari produk', oninput: e => { q = e.target.value; draw(); } }), h('p', { class: 'muted' }, 'Filter warna:'), tabs, list);
};

pages.produk = async id => {
  await loadProducts(); const p0 = PRODUCTS.find(x => x.id === id);
  if (!p0) return h('p', {}, 'Produk tidak ditemukan. ', h('a', { href: '#/katalog' }, 'Kembali ke katalog'));
  const g = PRODUCTS.filter(x => x.grup === p0.grup); let sel = g.find(p => p.stok > 0) || g[0], qty = 1;
  document.title = `${p0.nama} - ${CFG.nama}`;
  const qn = h('span', {}, '1'), chips = h('div', { class: 'sizes' }), price = h('div', { class: 'price', style: 'font-size:1.6rem' }), stok = h('p', { class: 'muted' }), b1 = h('button', { class: 'btn' }, '+ Keranjang'), b2 = h('button', { class: 'btn alt' }, 'Pesan sekarang');
  const draw = () => { price.textContent = rp(sel.harga); stok.textContent = sel.stok > 0 ? `Ukuran ${sel.ukuran}: stok ${sel.stok}` : 'Stok habis'; b1.disabled = b2.disabled = sel.stok < 1; qn.textContent = qty;
    chips.replaceChildren(...g.map(p => h('button', { type: 'button', class: 'chip' + (p === sel ? ' on' : ''), disabled: p.stok < 1, onclick: () => { sel = p; qty = Math.min(qty, Math.max(1, p.stok)); draw(); } }, p.ukuran || 'Std'))); };
  b1.onclick = () => addCart(sel.id, qty); b2.onclick = () => { addCart(sel.id, qty); location.hash = '#/keranjang'; }; draw();
  return h('div', { class: 'two' }, h('div', { class: 'card' }, prodImg(p0)),
    h('div', {}, h('span', { class: 'tag' }, p0.warnaNama || p0.kategori), h('h1', {}, p0.nama), price,
      h('p', {}, p0.deskripsi || `Kaos lengan panjang potongan boxy, model polos warna ${p0.warnaNama}. Mudah dipadukan untuk gaya harian.`),
      h('label', {}, 'Pilih ukuran'), chips, stok,
      h('div', { class: 'row' }, h('div', { class: 'qty' }, h('button', { onclick: () => { qty = Math.max(1, qty - 1); draw(); } }, '−'), qn, h('button', { onclick: () => { qty = Math.min(sel.stok, qty + 1); draw(); } }, '+')), b1, b2),
      h('p', {}, h('a', { href: waLink(`Halo ${CFG.nama}, saya mau tanya ${p0.nama}`), target: '_blank', rel: 'noopener' }, '💬 Tanya lewat WhatsApp'))));
};

pages['cara-pesan'] = async () => h('div', {}, h('h1', {}, 'Cara Pesan'),
  h('ol', { class: 'steps' }, ['Pembeli melihat katalog', 'Pembeli mengisi Form pesanan', 'Pembeli membayar (transfer, QRIS, COD)', 'Penjual mengonfirmasi lewat WhatsApp', 'Pesanan dikirim', 'Status selesai dan umpan balik'].map(s => h('li', {}, s))),
  h('h2', {}, 'Metode pembayaran'),
  h('div', { class: 'grid' }, [['🏦 Transfer', 'Transfer ke ' + CFG.rekening + '. Kirim bukti lewat WhatsApp.'], ['📱 QRIS', 'Pindai QRIS yang dikirim penjual setelah pesanan masuk.'], ['💵 COD', 'Bayar tunai saat barang tiba (wilayah Kurir Toko).']].map(([t, d]) => h('div', { class: 'card pad' }, h('h3', {}, t), h('p', { class: 'muted' }, d)))),
  h('p', {}, h('a', { class: 'btn', href: '#/katalog' }, 'Mulai belanja'), ' ', h('a', { class: 'btn ghost', href: '#/lacak' }, 'Lacak pesanan')));

pages.promo = async () => {
  const cs = await api('/coupons');
  return h('div', {}, h('h1', {}, 'Promo'), cs.length ? h('div', { class: 'grid' }, cs.map(c => h('div', { class: 'card pad' }, h('span', { class: 'tag warn' }, 'KUPON'), h('h2', { style: 'margin:.3em 0' }, c.kode), h('p', {}, c.ket), h('button', { class: 'btn sm ghost', onclick: () => { navigator.clipboard?.writeText(c.kode); toast('Kode disalin'); } }, 'Salin kode')))) : h('p', { class: 'muted' }, 'Belum ada promo aktif.'));
};

pages.syarat = async () => h('div', {}, h('h1', {}, 'Syarat dan Ketentuan'),
  h('h2', {}, 'Pembayaran'), h('ul', {}, h('li', {}, 'Pesanan diproses setelah pembayaran dikonfirmasi (kecuali COD).'), h('li', {}, 'Harga sudah termasuk pajak; ongkos kirim dihitung terpisah.')),
  h('h2', {}, 'Pengiriman'), h('ul', {}, h('li', {}, 'Pesanan dikirim 1–2 hari kerja setelah dikonfirmasi.'), h('li', {}, 'Kurir: JNE Reguler, J&T Express, dan Kurir Toko (Bandung). COD hanya wilayah Kurir Toko.')),
  h('h2', {}, 'Retur'), h('ul', {}, h('li', {}, 'Laporkan kerusakan maksimal 2×24 jam setelah barang diterima, sertakan foto/video unboxing.'), h('li', {}, 'Barang yang sudah dibuka dan tidak rusak tidak dapat dikembalikan.'), h('li', {}, 'Pesanan dibatalkan otomatis mengembalikan stok.')));

pages.kontak = async () => h('div', {}, h('h1', {}, 'Kontak'),
  h('div', { class: 'card pad' }, h('p', {}, '📍 ', CFG.alamat), h('p', {}, '💬 WhatsApp: +', CFG.wa), h('a', { class: 'btn alt', target: '_blank', rel: 'noopener', href: waLink(`Halo ${CFG.nama}, saya ingin bertanya.`) }, 'Chat WhatsApp')));

pages.keranjang = async () => {
  await loadProducts(); cart = cart.filter(i => PRODUCTS.find(p => p.id === i.id)); saveCart();
  if (!cart.length) return h('div', {}, h('h1', {}, 'Keranjang'), h('p', { class: 'muted' }, 'Keranjang masih kosong. ', h('a', { href: '#/katalog' }, 'Lihat katalog')));
  const box = h('div', {}), draw = () => { box.replaceChildren(cartView(draw)); }; draw(); return h('div', {}, h('h1', {}, 'Keranjang & Form Pesanan'), box);
};
function cartView(redraw) {
  const ks = h('input', { id: 'kupon', placeholder: 'Kode kupon (opsional)', style: 'text-transform:uppercase' });
  const info = h('div', { id: 'sum' });
  const get = id => PRODUCTS.find(p => p.id === id);
  const sub = cart.reduce((s, i) => s + get(i.id).harga * i.qty, 0);
  const f = h('form', { novalidate: true },
    h('label', { for: 'nama' }, 'Nama lengkap'), h('input', { id: 'nama', required: true, autocomplete: 'name', maxlength: 80 }),
    h('label', { for: 'wa' }, 'Nomor WhatsApp'), h('input', { id: 'wa', type: 'tel', inputmode: 'tel', required: true, placeholder: '08123456789', autocomplete: 'tel' }),
    h('label', { for: 'alamat' }, 'Alamat lengkap'), h('textarea', { id: 'alamat', rows: 3, required: true, maxlength: 300, autocomplete: 'street-address' }),
    h('label', { for: 'kurir' }, 'Kurir'), h('select', { id: 'kurir' }, Object.entries(CFG.kurir).map(([k, v]) => h('option', { value: k }, `${k} (${rp(v)})`))),
    h('label', { for: 'metode' }, 'Metode pembayaran'), h('select', { id: 'metode' }, CFG.metode.map(m => h('option', {}, m))),
    h('label', { for: 'kupon' }, 'Kupon'), ks,
    h('label', { for: 'catatan' }, 'Catatan'), h('input', { id: 'catatan', maxlength: 200 }),
    h('div', { class: 'alert', id: 'err', hidden: true }), info,
    h('button', { class: 'btn alt', style: 'width:100%;margin-top:10px;padding:13px', type: 'submit' }, 'Kirim pesanan'));
  const upd = () => { const ongkir = CFG.kurir[$('#kurir').value]; info.replaceChildren(h('p', {}, `Subtotal ${rp(sub)} + ongkir ${rp(ongkir)} = `, h('b', {}, rp(sub + ongkir)), ' (sebelum kupon)')); };
  setTimeout(() => { $('#kurir').onchange = upd; upd(); });
  f.onsubmit = async e => {
    e.preventDefault(); const err = $('#err'); err.hidden = true; const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      const r = await api('/orders', { method: 'POST', body: { nama: $('#nama').value, wa: $('#wa').value, alamat: $('#alamat').value, kurir: $('#kurir').value, metode: $('#metode').value, kupon: ks.value.trim(), catatan: $('#catatan').value, items: cart } });
      track('purchase', { transaction_id: r.no, value: r.total, currency: 'IDR' });
      const nama = $('#nama').value, metode = $('#metode').value; cart = []; saveCart();
      app.replaceChildren(h('div', { class: 'card pad' }, h('h1', {}, '✅ Pesanan diterima'), h('p', {}, 'Nomor pesanan: ', h('b', {}, r.no)), h('p', {}, 'Total bayar: ', h('b', {}, rp(r.total))),
        h('p', {}, metode === 'Transfer' ? 'Transfer ke ' + CFG.rekening + '.' : metode === 'QRIS' ? 'Penjual akan mengirim QRIS lewat WhatsApp.' : 'Siapkan uang tunai saat barang tiba.'),
        h('p', {}, 'Langkah berikutnya: konfirmasi lewat WhatsApp agar pesanan segera diproses. Simpan nomor pesanan untuk melacak status.'),
        h('div', { class: 'row' }, h('a', { class: 'btn alt', target: '_blank', rel: 'noopener', href: waLink(`Halo ${CFG.nama}, saya ${nama} sudah memesan.\nNo. pesanan: ${r.no}\nTotal: ${rp(r.total)}\nMetode: ${metode}`) }, '💬 Konfirmasi via WhatsApp'), h('a', { class: 'btn ghost', href: '#/lacak' }, 'Lacak pesanan'))));
      scrollTo(0, 0);
    } catch (x) { err.textContent = x.message; err.className = 'alert bad'; err.hidden = false; btn.disabled = false; if (x.status === 409) { await loadProducts(); redraw(); } }
  };
  const lines = cart.map(i => { const p = get(i.id); return h('tr', {}, h('td', {}, p.nama + (p.ukuran ? ' (' + p.ukuran + ')' : '')), h('td', { class: 'n' }, rp(p.harga)),
    h('td', {}, h('div', { class: 'qty' }, h('button', { onclick: () => { i.qty--; if (i.qty < 1) cart = cart.filter(x => x !== i); saveCart(); cart.length ? redraw() : location.reload(); } }, '−'), h('span', {}, i.qty), h('button', { onclick: () => { if (i.qty < p.stok) { i.qty++; saveCart(); redraw(); } else toast('Stok tidak mencukupi'); } }, '+'))),
    h('td', { class: 'n' }, rp(p.harga * i.qty))); });
  return h('div', { class: 'two' }, h('div', {}, h('div', { class: 'tblwrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Produk', 'Harga', 'Jumlah', 'Total'].map(t => h('th', {}, t)))), h('tbody', {}, lines))), h('p', {}, h('a', { href: '#/katalog' }, '← Tambah produk lain'))), h('div', { class: 'card pad' }, f));
}

pages.lacak = async () => {
  const out = h('div', {}); const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const f = h('form', { class: 'card pad', onsubmit: async e => {
    e.preventDefault(); out.replaceChildren();
    try { const o = await api(`/orders/track?no=${encodeURIComponent($('#tno').value)}&wa=${encodeURIComponent($('#twa').value)}`); out.replaceChildren(trackView(o, $('#twa').value)); }
    catch (x) { out.replaceChildren(h('div', { class: 'alert bad' }, x.message)); }
  } }, h('label', { for: 'tno' }, 'Nomor pesanan'), h('input', { id: 'tno', required: true, placeholder: 'TO-20260101-001', value: params.get('no') || '' }),
    h('label', { for: 'twa' }, '4 digit terakhir nomor WhatsApp'), h('input', { id: 'twa', required: true, inputmode: 'numeric', maxlength: 4, pattern: '\\d{4}' }), h('p', {}, h('button', { class: 'btn' }, 'Cek status')));
  return h('div', {}, h('h1', {}, 'Lacak Pesanan'), f, out);
};
function trackView(o, wa) {
  const flow = ['Baru', 'Dikonfirmasi', 'Dikirim', 'Selesai']; const idx = flow.indexOf(o.status);
  const box = h('div', { class: 'card pad', style: 'margin-top:14px' }, h('h2', { style: 'margin-top:0' }, o.no), h('p', { class: 'muted' }, new Date(o.tanggal).toLocaleString('id-ID')),
    o.status === 'Batal' ? h('div', { class: 'alert bad' }, 'Pesanan dibatalkan.') : h('div', { class: 'timeline' }, flow.map((s, i) => h('span', { class: i <= idx ? 'done' : '' }, s))),
    h('ul', {}, o.items.map(i => h('li', {}, `${i.nama} × ${i.qty} — ${rp(i.harga * i.qty)}`))), h('p', {}, `Total ${rp(o.total)} · ${o.metode} · ${o.kurir}`));
  if (o.status === 'Selesai' && !o.feedbackDiberikan) {
    const rt = h('select', { id: 'rt' }, [5, 4, 3, 2, 1].map(n => h('option', { value: n }, '★'.repeat(n)))), km = h('textarea', { rows: 3, placeholder: 'Ceritakan pengalaman Anda', maxlength: 500 });
    box.append(h('h3', {}, 'Umpan balik'), rt, km, h('p', {}, h('button', { class: 'btn sm', onclick: async () => { try { await api('/feedback', { method: 'POST', body: { no: o.no, wa, rating: rt.value, komentar: km.value } }); toast('Terima kasih!'); box.querySelector('h3').remove(); rt.remove(); km.remove(); event.target.remove(); } catch (x) { toast(x.message); } } }, 'Kirim')));
  }
  return box;
}

pages.dashboard = async () => {
  const s = await api('/stats'); const max = o => Math.max(1, ...Object.values(o));
  const bars = (o, fmt = x => x) => h('div', { class: 'bars' }, Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => h('div', { class: 'b' }, h('span', {}, k), h('i', { style: `width:${(v / max(o)) * 100}%` }), h('b', {}, fmt(v)))));
  return h('div', {}, h('h1', {}, 'Dashboard Penjualan'), h('p', { class: 'muted' }, 'Ringkasan langsung dari data pesanan (tidak termasuk pesanan batal).'),
    h('div', { class: 'kpi' }, [['Pesanan', s.pesanan], ['Omzet', rp(s.omzet)], ['Selesai', s.selesai], ['Umpan balik', s.feedback]].map(([t, v]) => h('div', { class: 'card' }, h('small', { class: 'muted' }, t), h('b', {}, v)))),
    h('h2', {}, 'Produk terlaris (unit)'), Object.keys(s.perProduk).length ? bars(s.perProduk) : h('p', { class: 'muted' }, 'Belum ada data.'),
    h('h2', {}, 'Omzet per hari'), Object.keys(s.perHari).length ? bars(s.perHari, rp) : h('p', { class: 'muted' }, 'Belum ada data.'),
    h('h2', {}, 'Metode bayar'), Object.keys(s.perMetode).length ? bars(s.perMetode) : h('p', { class: 'muted' }, 'Belum ada data.'));
};

// ---------- area pengelola ----------
pages.admin = async () => {
  if (!sget('token')) return loginView();
  let data; try { data = await api('/admin/sheet'); } catch (e) { sset('token', null); return loginView(); }
  const edit = data.role === 'editor'; let tab = 'Produk';
  const body = h('div', {});
  const reload = async () => { data = await api('/admin/sheet'); draw(); };
  const act = async (fn) => { try { await fn(); await reload(); toast('Tersimpan'); } catch (e) { toast(e.message); } };
  const geminiMenu = h('div', { class: 'menu' }, h('button', { class: 'btn ghost sm', onclick: e => { e.stopPropagation(); geminiMenu.classList.toggle('open'); } }, 'Toko Online ▾'),
    h('div', { class: 'dd' }, [['Buat deskripsi produk (Gemini)', 'buatDeskripsiProduk'], ['Ringkas umpan balik (Gemini)', 'ringkasUmpanBalik']].map(([t, fn]) => h('button', { onclick: async () => { geminiMenu.classList.remove('open'); try { await api('/admin/gemini', { method: 'POST', body: { fn } }); } catch (e) { toast(e.message); } } }, t))));
  document.addEventListener('click', () => geminiMenu.classList.remove('open'), { once: false });

  function produkTab() {
    const cols = ['ID', 'Nama', 'Ukuran', 'Kategori', 'HPP', 'Harga', 'Stok', 'Margin', 'Margin %', 'Deskripsi'];
    const rows = data.produk.map(p => {
      const i = { nama: h('input', { value: p.nama }), kat: h('input', { value: p.kategori, size: 9 }), uk: h('input', { value: p.ukuran || '', size: 3 }), hpp: h('input', { type: 'number', min: 0, value: p.hpp }), harga: h('input', { type: 'number', min: 0, value: p.harga }), stok: h('input', { type: 'number', min: 0, value: p.stok }), des: h('input', { value: p.deskripsi, placeholder: 'diisi Gemini di pertemuan 3' }) };
      Object.values(i).forEach(x => x.disabled = !edit);
      return h('tr', {}, h('td', {}, p.id), h('td', {}, i.nama), h('td', {}, i.uk), h('td', {}, i.kat), h('td', {}, i.hpp), h('td', {}, i.harga), h('td', {}, i.stok),
        h('td', { class: 'n lock', title: '=Harga−HPP (terkunci)' }, '🔒 ' + rp(p.margin)), h('td', { class: 'n lock', title: '=Margin/Harga (terkunci)' }, '🔒 ' + String(p.marginPct).replace('.', ',') + '%'), h('td', {}, i.des),
        edit && h('td', {}, h('button', { class: 'btn sm', onclick: () => act(() => api('/admin/product', { method: 'POST', body: { id: p.id, nama: i.nama.value, kategori: i.kat.value, ukuran: i.uk.value, hpp: i.hpp.value, harga: i.harga.value, stok: i.stok.value, deskripsi: i.des.value } })) }, 'Simpan'), ' ',
          h('button', { class: 'btn sm bad', onclick: () => confirm('Hapus ' + p.nama + '?') && act(() => api('/admin/product/delete', { method: 'POST', body: { id: p.id } })) }, '✕')));
    });
    const n = { nama: h('input', { placeholder: 'Nama produk' }), uk: h('input', { placeholder: 'Ukuran', size: 5 }), kat: h('input', { placeholder: 'Kategori' }), hpp: h('input', { type: 'number', placeholder: 'HPP' }), harga: h('input', { type: 'number', placeholder: 'Harga' }), stok: h('input', { type: 'number', placeholder: 'Stok' }), ikon: h('input', { placeholder: 'Emoji', maxlength: 2, size: 3 }) };
    return h('div', {}, h('p', { class: 'muted' }, `Sheet Produk · ${data.produk.length} baris (target minimal 8). Kolom Margin dan Margin % adalah rumus dan terkunci. `, !edit && 'Anda masuk sebagai penampil (hanya lihat).'),
      data.produk.length < 8 && h('div', { class: 'alert' }, 'Tugas: lengkapi sheet Produk menjadi minimal 8 baris.'),
      h('div', { class: 'tblwrap' }, h('table', {}, h('thead', {}, h('tr', {}, cols.map(c => h('th', {}, c)), edit && h('th', {}, 'Aksi'))), h('tbody', {}, rows))),
      edit && h('div', { class: 'card pad', style: 'margin-top:14px' }, h('h3', {}, 'Tambah produk'), h('div', { class: 'row' }, Object.values(n), h('button', { class: 'btn', onclick: () => act(() => api('/admin/product', { method: 'POST', body: { nama: n.nama.value, kategori: n.kat.value, ukuran: n.uk.value, hpp: n.hpp.value, harga: n.harga.value, stok: n.stok.value, ikon: n.ikon.value } })) }, 'Tambah'))));
  }
  function pesananTab() {
    return h('div', { class: 'tblwrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['No', 'Tanggal', 'Pembeli', 'Item', 'Metode', 'Total', 'Status', 'WA'].map(c => h('th', {}, c)))),
      h('tbody', {}, data.pesanan.length ? data.pesanan.map(o => h('tr', {}, h('td', {}, o.no), h('td', {}, new Date(o.tanggal).toLocaleDateString('id-ID')), h('td', {}, o.nama), h('td', {}, o.items.map(i => `${i.nama}×${i.qty}`).join(', ')), h('td', {}, o.metode), h('td', { class: 'n' }, rp(o.total)),
        h('td', {}, h('select', { disabled: !edit, onchange: e => act(() => api('/admin/order-status', { method: 'POST', body: { no: o.no, status: e.target.value } })) }, CFG.status.map(s => h('option', { selected: s === o.status }, s)))),
        h('td', {}, h('a', { target: '_blank', rel: 'noopener', href: waLink(`Halo ${o.nama}, pesanan ${o.no} (${rp(o.total)}) sudah kami terima. Status: ${o.status}.`, o.wa.replace(/^0/, '62')) }, 'Chat')))) : [h('tr', {}, h('td', { colspan: 8, class: 'muted' }, 'Belum ada pesanan.'))])));
  }
  function kuponTab() {
    const f = { kode: h('input', { placeholder: 'KODE' }), tipe: h('select', {}, h('option', { value: 'persen' }, 'Persen'), h('option', { value: 'nominal' }, 'Nominal')), nilai: h('input', { type: 'number', placeholder: 'Nilai' }), min: h('input', { type: 'number', placeholder: 'Min. belanja' }), ket: h('input', { placeholder: 'Keterangan' }) };
    return h('div', {}, h('div', { class: 'tblwrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Kode', 'Jenis', 'Nilai', 'Min', 'Keterangan', 'Aktif'].map(c => h('th', {}, c)))),
      h('tbody', {}, data.kupon.map(c => h('tr', {}, h('td', {}, c.kode), h('td', {}, c.tipe), h('td', {}, c.tipe === 'persen' ? c.nilai + '%' : rp(c.nilai)), h('td', {}, rp(c.min)), h('td', {}, c.ket), h('td', {}, h('input', { type: 'checkbox', checked: c.aktif, disabled: !edit, style: 'width:auto', onchange: e => act(() => api('/admin/coupon', { method: 'POST', body: { ...c, aktif: e.target.checked } })) }))))))),
      edit && h('div', { class: 'card pad', style: 'margin-top:14px' }, h('h3', {}, 'Kupon baru'), h('div', { class: 'row' }, Object.values(f), h('button', { class: 'btn', onclick: () => act(() => api('/admin/coupon', { method: 'POST', body: { kode: f.kode.value, tipe: f.tipe.value, nilai: f.nilai.value, min: f.min.value, ket: f.ket.value, aktif: true } })) }, 'Simpan'))));
  }
  function fbTab() { return data.feedback.length ? h('div', { class: 'grid' }, data.feedback.map(f => h('div', { class: 'card pad' }, h('b', {}, f.nama), ' ', '★'.repeat(f.rating), h('p', {}, f.komentar || '—'), h('small', { class: 'muted' }, f.no)))) : h('p', { class: 'muted' }, 'Belum ada umpan balik.'); }
  function infraTab() {
    const rows = [['Domain', 'Alamat onrender.com atau domain kustom', 'Pilih nama layanan (atau sambungkan domain di Settings → Custom Domains)'], ['Hosting', 'Dikelola Render (web service Node)', 'Pilih region dan paket'], ['HTTPS', 'Otomatis (sertifikat TLS Render)', 'Tidak ada'], ['CDN', 'Dikelola Render; file statis di-cache & gzip', 'Tidak ada'], ['Analitik', 'Google Analytics 4', 'Isi env GA_ID dengan ID pengukuran (G-XXXXXXX)'], ['Backup', 'Unduh JSON data toko; Render menyediakan deploy riwayat', 'Unduh backup berkala (paket gratis: disk sementara)']];
    return h('div', {}, h('div', { class: 'tblwrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Komponen', 'Cara kerjanya', 'Yang perlu diatur'].map(c => h('th', {}, c)))), h('tbody', {}, rows.map(r => h('tr', {}, r.map(c => h('td', { style: 'white-space:normal' }, c))))))),
      h('p', {}, h('a', { class: 'btn', href: 'https://pagespeed.web.dev/analysis?url=' + encodeURIComponent(location.origin), target: '_blank', rel: 'noopener' }, 'Jalankan PageSpeed Insights'), ' ', edit && h('button', { class: 'btn ghost', onclick: async () => { const r = await fetch('/api/admin/backup', { headers: { Authorization: 'Bearer ' + sget('token') } }); const b = await r.blob(); const a = h('a', { href: URL.createObjectURL(b), download: 'backup-toko.json' }); a.click(); } }, '⬇ Unduh backup')),
      h('h2', {}, 'Hak akses'), h('ul', {}, h('li', {}, 'Editor (anggota kelompok): ubah produk, kupon, dan status pesanan.'), h('li', {}, 'Penampil (dosen): hanya melihat.'), h('li', {}, 'Kolom Margin dan Margin % terkunci (rumus); harga di bawah HPP ditolak; status dan metode bayar berupa dropdown (validasi data).'), h('li', {}, 'Uji ponsel: buka situs di layar kecil — tata letak responsif.')));
  }
  function draw() {
    const T = { Produk: produkTab, Pesanan: pesananTab, Kupon: kuponTab, 'Umpan balik': fbTab, Infrastruktur: infraTab };
    body.replaceChildren(h('div', { class: 'tabs' }, Object.keys(T).map(t => h('button', { class: t === tab ? 'on' : '', onclick: () => { tab = t; draw(); } }, t))), T[tab]());
  }
  draw();
  return h('div', {}, h('div', { class: 'row sp' }, h('h1', {}, 'Area Pengelola ', h('span', { class: 'tag ' + (edit ? 'ok' : 'warn') }, edit ? 'Editor' : 'Penampil')), h('div', { class: 'row' }, geminiMenu, h('button', { class: 'btn ghost sm', onclick: () => { sset('token', null); route(); } }, 'Keluar'))), body);
};
function loginView() {
  const err = h('div', { class: 'alert bad', hidden: true });
  return h('form', { class: 'card pad', style: 'max-width:380px;margin:30px auto', onsubmit: async e => { e.preventDefault(); try { const r = await api('/login', { method: 'POST', body: { password: $('#pw').value } }); sset('token', r.token); route(); } catch (x) { err.textContent = x.message; err.hidden = false; } } },
    h('h1', {}, 'Masuk pengelola'), h('label', { for: 'pw' }, 'Kata sandi'), h('input', { id: 'pw', type: 'password', required: true, autocomplete: 'current-password' }), err, h('p', {}, h('button', { class: 'btn' }, 'Masuk')),
    h('small', { class: 'muted' }, 'Editor: anggota kelompok. Penampil: dosen.'));
}

// ---------- router ----------
async function route() {
  const [, name = '', arg] = (location.hash.split('?')[0] || '#/').match(/^#\/([^/]*)\/?(.*)$/) || [];
  const fn = pages[name]; document.title = `${name ? name[0].toUpperCase() + name.slice(1).replace('-', ' ') + ' - ' : ''}${CFG.nama || 'Toko Online'}`;
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#/' + name));
  $('#nav').classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false');
  app.replaceChildren(h('p', { class: 'muted' }, 'Memuat…'));
  try { const v = fn ? await (arg ? fn(arg) : fn()) : h('p', {}, 'Halaman tidak ditemukan. ', h('a', { href: '#/' }, 'Ke beranda')); app.replaceChildren(v); }
  catch (e) { app.replaceChildren(h('div', { class: 'alert bad' }, e.message)); }
  if (!/lacak|admin/.test(name)) scrollTo(0, 0); track('page_view', { page_path: location.hash });
}
$('#burger').onclick = () => { const o = $('#nav').classList.toggle('open'); $('#burger').setAttribute('aria-expanded', o); };
addEventListener('hashchange', route);
(async () => {
  try { CFG = await api('/config'); } catch { CFG = { nama: 'Toko', kurir: {}, metode: [], status: [] }; }
  $('#brand span').textContent = CFG.nama; $('#foot').textContent = `© ${new Date().getFullYear()} ${CFG.nama} · ${CFG.alamat}`;
  saveCart(); route();
})();

// ---------- efek 3D: kartu produk miring mengikuti kursor ----------
if (matchMedia('(hover:hover)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
  document.addEventListener('mousemove', e => {
    const c = e.target.closest && e.target.closest('.prod'); if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    c.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateY(-6px)`;
  });
  document.addEventListener('mouseout', e => { const c = e.target.closest && e.target.closest('.prod'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; });
}