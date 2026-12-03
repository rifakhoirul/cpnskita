/* CP-013 — data & formatter untuk paket.html + kartu harga ringkas beranda.
 * Satu sumber angka: harga & kuota hanya didefinisikan di sini.
 * Verifikasi kode (JANGAN ubah angka tanpa cek ulang):
 *  - Harga Rp 29.000: js/analyzer.js (checkout: "bayar Rp 29.000"), tombol #btn-buy-pro audit-berkas.html.
 *  - Kuota 5: js/analyzer.js ("Sisa kuota Pro: X/5"), copy audit-berkas.html ("5 berkas audit AI").
 *  - Metode bayar aktif: Midtrans Snap (js/analyzer.js startMidtransCheckout + /api/cp/checkout).
 *  - Gratis: formasi, checklist, Mini CAT 30 soal (Mini CAT selalu gratis), teaser audit maks 3 poin
 *    preview (runFreeTeaser → slice(0, 3)). Berbayar: audit penuh + draft surat + strategi SKD,
 *    dikunci kode lisensi CP-XXXX-XXXX.
 */
(function (global) {
  'use strict';

  var PAKET = {
    price: 29000,
    quota: 5,
    paymentProvider: 'Midtrans',
    buyHref: 'paket.html', // CP-020: kartu harga beranda menaut ke halaman CPNS Kita Pro
    activateHref: 'paket.html' // aktivasi kode lisensi kini di paket.html
  };

  /* Format harga id-ID: 29000 → "Rp 29.000" */
  function formatPriceIdr(value) {
    if (value === null || value === undefined || value === '') return null;
    var n = Number(value);
    if (!isFinite(n) || n < 0) return null;
    if (typeof Intl === 'undefined' || !Intl.NumberFormat) {
      return 'Rp ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }
    return new Intl.NumberFormat('id-ID', {
      style: 'currency', currency: 'IDR', maximumFractionDigits: 0
    }).format(n).replace(/\u00a0/g, ' ');
  }

  /* Teks manfaat dibentuk dari PAKET (angka tidak di-hardcode ganda) */
  function buildBenefitLines(cfg) {
    cfg = cfg || PAKET;
    return [
      'Audit Berkas AI: cek kelengkapan & risiko TMS untuk ' + cfg.quota + ' berkas',
      'Draft surat lamaran & surat pernyataan',
      'Strategi SKD berbasis skor opsional (TWK/TIU/TKP)'
    ];
  }

  /* Teks arti kuota dari konfigurasi */
  function buildQuotaText(cfg) {
    cfg = cfg || PAKET;
    return '1 berkas = 1 kuota, total ' + cfg.quota + ' kuota';
  }

  /* aria-label tombol beli dari konfigurasi harga */
  function buildBuyAriaLabel(cfg) {
    cfg = cfg || PAKET;
    var ribu = Math.round(cfg.price / 1000);
    return 'Beli CPNS Kita Pro seharga ' + ribu + ' ribu rupiah';
  }

  function mount(root) {
    var doc = root || document;
    var price = doc.getElementById('paket-price');
    if (price) price.textContent = formatPriceIdr(PAKET.price);
    var sub = doc.getElementById('paket-price-sub');
    if (sub) sub.textContent = 'sekali bayar · bukan langganan';
    var list = doc.getElementById('paket-benefits');
    if (list) {
      list.innerHTML = '';
      buildBenefitLines().forEach(function (t) {
        var li = doc.createElement('li');
        li.textContent = t;
        list.appendChild(li);
      });
    }
    var buy = doc.getElementById('paket-buy');
    if (buy) {
      buy.href = PAKET.buyHref;
      buy.setAttribute('aria-label', 'Beli CPNS Kita Pro seharga ' + Math.round(PAKET.price / 1000) + ' ribu rupiah');
    }
    var stick = doc.getElementById('paket-sticky-buy');
    if (stick && !stick.getAttribute('href')) { /* di paket.html sticky tetap in-page */ stick.href = PAKET.buyHref; }
    var act = doc.getElementById('paket-activate-link');
    if (act) act.href = PAKET.activateHref;
  }

  var mod = {
    PAKET: PAKET,
    formatPriceIdr: formatPriceIdr,
    buildBenefitLines: buildBenefitLines,
    buildQuotaText: buildQuotaText,
    buildBuyAriaLabel: buildBuyAriaLabel,
    mount: mount
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  if (global) global.CPNSPaket = mod;
})(typeof window !== 'undefined' ? window : this);

/* Auto-mount saat dimuat di browser (paket.html). Interaksi (accordion, sticky) di inline script. */
if (typeof document !== 'undefined' && typeof window !== 'undefined' &&
    document.getElementById && document.getElementById('paket-price')) {
  window.CPNSPaket.mount(document);
}
