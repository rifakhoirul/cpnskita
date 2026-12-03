/* CPNS Kita — CP-005 AI Audit Berkas Anti-TMS (client-side).
 * PDF dibaca lokal via PDF.js 3.11.174 (tanpa upload biner), PII disamarkan di browser,
 * gate consent UU PDP, lisensi cp_license_code_v1. 0 penyimpanan teks berkas.
 * UMD-ish: global window.CPNSAnalyzer; CommonJS utk Node/vitest.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CPNSAnalyzer = factory();
    if (typeof document !== 'undefined' && document.getElementById('textarea-doc-text')) {
      document.addEventListener('DOMContentLoaded', function () { root.CPNSAnalyzer.init(); });
    }
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var API_BASE = (typeof window !== 'undefined' && window.__CP_API_BASE) || 'https://api.cvkita.id';
  var LICENSE_STORAGE_KEY = 'cp_license_code_v1';
  var PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB
  var LICENSE_RE = /^CP-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
  var EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

  /* ---- CP-007 trackEvent: whitelist ketat, 0 KV write, 0 network, TANPA PII ---- */
  var TRACK_EVENT_NAMES = ['formasi_searched', 'checklist_completed', 'tryout_finished',
    'teaser_started', 'checkout_clicked', 'license_activated'];
  var TRACK_PROP_WHITELIST = ['source', 'valid', 'total_questions', 'duration_seconds', 'item_count'];
  var PII_EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  var PII_NIK_RE = /\b\d{16}\b/;
  var PII_LICENSE_RE = /CP-[A-Z0-9]{4}-[A-Z0-9]{4}/;

  function trackEvent(name, props) {
    if (TRACK_EVENT_NAMES.indexOf(name) === -1) return null;
    var clean = {};
    props = props || {};
    Object.keys(props).forEach(function (k) {
      if (TRACK_PROP_WHITELIST.indexOf(k) === -1) return;
      var v = props[k];
      if (v == null) return;
      if (typeof v === 'number' || typeof v === 'boolean') { clean[k] = v; return; }
      if (typeof v === 'string') {
        if (v.length > 64) return; // buang teks panjang (potensi isi berkas)
        if (PII_EMAIL_RE.test(v) || PII_NIK_RE.test(v) || PII_LICENSE_RE.test(v)) return;
        clean[k] = v;
      }
    });
    var evt = { name: name, props: clean, ts: Date.now() };
    if (typeof window !== 'undefined') {
      if (!window.__cpEvents) window.__cpEvents = [];
      window.__cpEvents.push(evt);
      if (typeof window.gtag === 'function') window.gtag('event', name, clean);
      if (typeof window.plausible === 'function') window.plausible(name, { props: clean });
    }
    return evt;
  }

  /* ---- maskBasicPII: deterministik, di browser ---- */
  function maskBasicPII(text) {
    if (!text) return '';
    return String(text)
      .replace(/\b\d{16}\b/g, '[NIK_DISAMARKAN]')
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL_DISAMARKAN]')
      .replace(/(?:\+?62|0)8[\s\d-]{8,14}\d/g, '[HP_DISAMARKAN]')
      .replace(/\b\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}\b/g, '[NPWP_DISAMARKAN]');
  }

  /* ---- extractPdfTextClientSide: PDF.js lokal, maks 5 MB ---- */
  function extractPdfTextClientSide(file) {
    if (!file) return Promise.reject(new Error('Tidak ada file yang dipilih.'));
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name || '')) {
      return Promise.reject(new Error('File harus berformat PDF.'));
    }
    if (file.size > MAX_PDF_BYTES) {
      return Promise.reject(new Error('Ukuran PDF melebihi 5 MB. Silakan kompres atau pisahkan berkas terlebih dahulu.'));
    }
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = PDFJS_URL;
      s.onload = function () {
        var pdfjs = window.pdfjsLib;
        pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
        var reader = new FileReader();
        reader.onload = function () {
          pdfjs.getDocument({ data: new Uint8Array(reader.result) }).promise
            .then(function (pdf) {
              var pages = [];
              for (var i = 1; i <= pdf.numPages; i++) pages.push(i);
              return Promise.all(pages.map(function (n) {
                return pdf.getPage(n).then(function (p) {
                  return p.getTextContent().then(function (tc) {
                    return tc.items.map(function (it) { return it.str; }).join(' ');
                  });
                });
              }));
            })
            .then(function (texts) { resolve(texts.join('\n\n')); })
            .catch(reject);
        };
        reader.onerror = function () { reject(new Error('Gagal membaca file PDF.')); };
        reader.readAsArrayBuffer(file);
      };
      s.onerror = function () { reject(new Error('Gagal memuat PDF.js dari CDN.')); };
      document.head.appendChild(s);
    });
  }

  /* ---- init: wiring UI ---- */
  function init() {
    var $ = function (id) { return document.getElementById(id); };
    var dropzone = $('pdf-dropzone');
    var fileInput = $('input-pdf-file');
    var textarea = $('textarea-doc-text');
    var consent = $('checkbox-pdp-consent');
    var btnTeaser = $('btn-run-teaser');

    function gate() {
      var ok = consent.checked && textarea.value.trim().length >= 30;
      btnTeaser.disabled = !ok;
      /* CP-020: tombol Pro dirender dinamis (hanya utk pengguna Pro) */
      var btnPro = $('btn-run-pro');
      if (btnPro) btnPro.disabled = !ok;
      return ok;
    }
    consent.addEventListener('change', gate);
    textarea.addEventListener('input', gate);
    gate();

    dropzone.addEventListener('click', function () { fileInput.click(); });
    dropzone.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') fileInput.click(); });
    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      extractPdfTextClientSide(f)
        .then(function (t) { textarea.value = t; gate(); })
        .catch(function (err) { alert(err.message || 'Gagal membaca PDF.'); });
    });
    ['dragover', 'drop'].forEach(function (ev) {
      dropzone.addEventListener(ev, function (e) {
        e.preventDefault();
        if (ev === 'drop' && e.dataTransfer.files.length) {
          fileInput.files = e.dataTransfer.files;
          fileInput.dispatchEvent(new Event('change'));
        }
      });
    });

    const _el1 = $('btn-mask-pii'); if (_el1) _el1.addEventListener('click', function () {
      textarea.value = maskBasicPII(textarea.value);
      gate();
    });

    const _el2 = $('btn-run-teaser'); if (_el2) _el2.addEventListener('click', runFreeTeaser);
    const _el3 = $('btn-run-pro'); if (_el3) _el3.addEventListener('click', runProAnalysis);
    const _el4 = $('btn-activate-license'); if (_el4) _el4.addEventListener('click', function () {
      activateLicenseCode($('input-license-code').value);
    });
    const _el5 = $('btn-buy-pro'); if (_el5) _el5.addEventListener('click', function () { startMidtransCheckout(); });

    /* CP-007: auto-sync kuota saat halaman dimuat & kode lisensi sudah tersimpan */
    try {
      var saved = localStorage.getItem(LICENSE_STORAGE_KEY);
      if (saved && LICENSE_RE.test(saved) && $('input-license-code')) {
        $('input-license-code').value = saved;
        activateLicenseCode(saved);
      }
    } catch (e) { /* noop */ }
    /* CP-020: render aksi Pro di audit-berkas.html hanya jika lisensi valid */
    renderProAction();
  }

  /* CP-020: non-Pro -> slot kosong (tombol tidak ada di DOM); Pro -> tombol + chip kuota */
  function renderProAction() {
    var slot = byId('pro-action-slot');
    if (!slot) return;
    var saved = null;
    try { saved = localStorage.getItem(LICENSE_STORAGE_KEY); } catch (e) { /* noop */ }
    if (!saved || !LICENSE_RE.test(saved)) return;
    fetch(API_BASE + '/api/cp/license-status?code=' + encodeURIComponent(saved))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.valid) return;
        var chip = document.createElement('span');
        chip.id = 'pro-quota-chip';
        chip.className = 'badge badge-success';
        chip.textContent = 'Pro · sisa ' + d.quota + ' kuota';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btn-run-pro';
        btn.className = 'btn';
        btn.textContent = 'Audit Penuh';
        var note = document.createElement('p');
        note.className = 'pro-note';
        note.innerHTML = 'Termasuk draft surat dan strategi SKD (Seleksi Kompetensi Dasar). ' +
          '<span class="sub-label">Hasil dikirim setelah persetujuanmu — lihat <a href="privacy.html">Kebijakan Privasi</a>.</span>';
        slot.appendChild(chip);
        slot.appendChild(btn);
        slot.appendChild(note);
        btn.addEventListener('click', runProAnalysis);
        var consent = byId('checkbox-pdp-consent');
        var ta = byId('textarea-doc-text');
        btn.disabled = !(consent && consent.checked && ta && ta.value.trim().length >= 30);
      })
      .catch(function () { /* noop: slot tetap kosong tanpa tombol */ });
  }

  function collectPayload() {
    var $ = function (id) { return document.getElementById(id); };
    function optNum(id) {
      var v = parseInt(($(id) && $(id).value) || '', 10);
      return isNaN(v) ? null : v;
    }
    return {
      text: $('textarea-doc-text').value,
      targetInstansi: ($('input-target-instansi').value || '').trim(),
      skdScores: {
        twk: optNum('input-opt-twk'),
        tiu: optNum('input-opt-tiu'),
        tkp: optNum('input-opt-tkp')
      }
    };
  }

  /* ---- runFreeTeaser: maks 3 poin preview ---- */
  function runFreeTeaser() {
    var $ = function (id) { return document.getElementById(id); };
    var consent = $('checkbox-pdp-consent');
    var text = $('textarea-doc-text').value;
    if (!consent.checked) { alert('Centang persetujuan UU PDP terlebih dahulu.'); return Promise.resolve(null); }
    if (text.trim().length < 30) { alert('Isi berkas minimal 30 karakter.'); return Promise.resolve(null); }
    trackEvent('teaser_started', { source: 'audit-berkas' });
    var p = collectPayload();
    return fetch(API_BASE + '/api/cp/preview-audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: p.text, targetInstansi: p.targetInstansi })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var card = $('teaser-result-card');
        card.hidden = false;
        $('teaser-score').textContent = String(typeof d.score === 'number' ? d.score : (d.readinessScore != null ? d.readinessScore : '-'));
        var risks = (d.tmsRisksPreview || d.risks || []).slice(0, 3);
        var box = $('teaser-risks');
        box.innerHTML = '';
        if (!risks.length) {
          var p0 = document.createElement('p');
          p0.textContent = 'Belum ada endpoint risiko yang tersedia — coba lagi nanti.';
          box.appendChild(p0);
        }
        risks.forEach(function (r) {
          var row = document.createElement('div');
          row.className = 'breakdown-row';
          var sp = document.createElement('span');
          sp.textContent = typeof r === 'string' ? r : (r.title || r.message || JSON.stringify(r));
          row.appendChild(sp);
          box.appendChild(row);
        });
        return d;
      })
      .catch(function () {
        var card = $('teaser-result-card');
        card.hidden = false;
        $('teaser-score').textContent = '-';
        $('teaser-risks').innerHTML = '<p>Layanan audit belum live / jaringan bermasalah. Coba lagi nanti ya.</p>';
        return null;
      });
  }

  /* ---- runProAnalysis: gate lisensi CP-XXXX-XXXX ---- */
  function runProAnalysis() {
    var $ = function (id) { return document.getElementById(id); };
    var consent = $('checkbox-pdp-consent');
    var text = $('textarea-doc-text').value;
    if (!consent.checked) { alert('Centang persetujuan UU PDP terlebih dahulu.'); return Promise.resolve(null); }
    if (text.trim().length < 30) { alert('Isi berkas minimal 30 karakter.'); return Promise.resolve(null); }
    var saved = null;
    try { saved = localStorage.getItem(LICENSE_STORAGE_KEY); } catch (e) { /* noop */ }
    var code = saved || '';
    if (!LICENSE_RE.test(code)) {
      alert('Kode lisensi belum ada / format tidak valid (contoh: CP-AB12-CD34). Aktifkan dulu di halaman CPNS Kita Pro.');
      window.location.href = 'paket.html';
      return Promise.resolve(null);
    }
    try { localStorage.setItem(LICENSE_STORAGE_KEY, code); } catch (e) { /* noop */ }
    var p = collectPayload();
    return fetch(API_BASE + '/api/cp/analyze-audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-License-Code': code },
      body: JSON.stringify({
        text: p.text,
        licenseCode: code,
        targetInstansi: p.targetInstansi,
        skdScores: p.skdScores
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.ok === false) throw new Error('analyze-gagal');
        renderProReport(d);
        return d;
      })
      .catch(function () {
        var card = $('pro-result-card');
        card.hidden = false;
        $('pro-result-body').innerHTML = '<p>Layanan Pro belum live / jaringan bermasalah. Coba lagi nanti ya.</p>';
        return null;
      });
  }

  /* ---- CP-007: startMidtransCheckout (Midtrans Snap) ---- */
  function byId(id) { return (typeof document !== 'undefined' && document.getElementById(id)) || null; }

  function setCheckoutStatus(text, cls) {
    var el = byId('checkout-status');
    if (!el) return;
    if (!text) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false; el.textContent = text; el.className = cls || '';
  }

  function startMidtransCheckout(emailOverride) {
    var emailEl = byId('input-buyer-email');
    var email = String(emailOverride || ((emailEl && emailEl.value) || '')).trim();
    if (!EMAIL_RE.test(email)) {
      setCheckoutStatus('Format email belum valid. Isi email yang benar untuk menerima kode Pro.', 'badge badge-danger');
      return Promise.resolve(false);
    }
    trackEvent('checkout_clicked', { source: 'paywall' });
    setCheckoutStatus('Membuka pembayaran Midtrans…', 'badge');
    return fetch(API_BASE + '/api/cp/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email })
    })
      .then(function (r) { if (!r.ok) throw new Error('checkout-http-' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || !d.ok || (!d.snapToken && !d.redirectUrl)) throw new Error('checkout-invalid');
        setCheckoutStatus('Halaman pembayaran dibuka di tab/jendela Snap. Selesaikan bayar Rp 29.000, kode Pro dikirim ke emailmu.', 'badge badge-success');
        if (typeof window !== 'undefined' && window.snap && typeof window.snap.pay === 'function' && d.snapToken) {
          window.snap.pay(d.snapToken);
        } else if (typeof window !== 'undefined' && d.redirectUrl) {
          window.location.href = d.redirectUrl;
        }
        return true;
      })
      .catch(function () {
        setCheckoutStatus('Maaf, pembayaran Pro sementara gagal dibuka. Coba lagi beberapa saat ya.', 'badge badge-danger');
        return false;
      });
  }

  /* ---- CP-007: activateLicenseCode (validasi server, kuota real) ---- */
  function updateQuotaBadge(quota) {
    var b = byId('license-quota-badge');
    if (!b) return;
    b.textContent = 'Sisa kuota Pro: ' + (quota == null ? 0 : quota) + '/5';
    b.className = 'badge badge-success';
  }

  function activateLicenseCode(code) {
    code = String(code || '').trim().toUpperCase();
    if (!LICENSE_RE.test(code)) {
      var b = byId('license-quota-badge');
      if (b) { b.textContent = 'Format kode tidak valid (CP-XXXX-XXXX)'; b.className = 'badge badge-danger'; }
      return Promise.resolve({ valid: false, quota: 0 });
    }
    return fetch(API_BASE + '/api/cp/license-status?code=' + encodeURIComponent(code))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.valid) {
          try { localStorage.setItem(LICENSE_STORAGE_KEY, code); } catch (e) { /* noop */ }
          updateQuotaBadge(d.quota);
          /* CP-020: di paket.html — tampilkan status Pro aktif + tombol ke Audit */
          var act = byId('pro-active-line');
          if (act) {
            act.textContent = 'Pro aktif · sisa ' + d.quota + ' dari 5 kuota';
            act.hidden = false;
            var open = byId('pro-open-audit');
            if (open) open.hidden = false;
          }
          trackEvent('license_activated', { valid: true });
          return { valid: true, quota: d.quota };
        }
        var b = byId('license-quota-badge');
        if (b) { b.textContent = 'Kode lisensi tidak ditemukan / tidak aktif.'; b.className = 'badge badge-danger'; }
        return { valid: false, quota: 0 };
      })
      .catch(function () {
        var b = byId('license-quota-badge');
        if (b) { b.textContent = 'Gagal memeriksa kode lisensi (jaringan). Coba lagi ya.'; b.className = 'badge badge-danger'; }
        return { valid: false, quota: 0 };
      });
  }

  /* ---- CP-007: buildProReportHtml (pure, dapat diuji unit) ---- */
  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  var CP_DISCLAIMER_TEXT = 'Disclaimer: CPNS Kita independen, bukan bagian dari BKN/SSCASN/KemenPANRB. Hasil analisis AI bersifat edukatif, bukan keputusan resmi seleksi CPNS.';

  function buildProReportHtml(data) {
    data = data || {};
    var a = data.analysis || data; // dukung field di root (fallback)
    var out = [];
    out.push('<div class="breakdown-row"><span class="label">Skor Kesiapan Berkas</span><span class="badge badge-success">' + escHtml(a.readinessScore != null ? a.readinessScore : '-') + '</span></div>');
    out.push('<div class="breakdown-row"><span class="label">Tingkat Risiko TMS</span><span class="badge badge-warning">' + escHtml(a.riskLevel || '-') + '</span></div>');
    if (a.summary) out.push('<p>' + escHtml(a.summary) + '</p>');
    if (a.message) out.push('<p class="pro-message">' + escHtml(a.message) + '</p>');
    var flags = a.tmsRedFlags || [];
    if (flags.length) {
      out.push('<h3>Red Flag TMS</h3><ul class="pro-benefits">');
      flags.forEach(function (f) {
        var t = typeof f === 'string' ? f : [f.title, f.detail].filter(Boolean).join(' — ');
        out.push('<li>' + escHtml(t) + '</li>');
      });
      out.push('</ul>');
    }
    var drafts = a.letterDrafts || {};
    out.push('<h3>Draft Surat Lamaran</h3><pre id="draft-surat-lamaran">' + escHtml(drafts.suratLamaran || '') + '</pre>');
    out.push('<button class="btn btn-ghost" type="button" id="btn-copy-surat-lamaran">Salin Draft Surat Lamaran</button>');
    out.push('<h3>Draft Surat Pernyataan</h3><pre id="draft-surat-pernyataan">' + escHtml(drafts.suratPernyataan || '') + '</pre>');
    out.push('<button class="btn btn-ghost" type="button" id="btn-copy-surat-pernyataan">Salin Draft Surat Pernyataan</button>');
    var st = a.skdStrategy || {};
    var focus = st.focusSubtests || [];
    if (focus.length) {
      out.push('<h3>Strategi SKD — Fokus</h3><ul class="pro-benefits">');
      focus.forEach(function (f) { out.push('<li>' + escHtml(typeof f === 'string' ? f : (f.subtest || '') + ': ' + (f.note || '')) + '</li>'); });
      out.push('</ul>');
    }
    var plan = st.weeklyPlan || [];
    if (plan.length) {
      out.push('<h3>Rencana Belajar Mingguan</h3><ul class="pro-benefits">');
      plan.forEach(function (w) { out.push('<li>' + escHtml(typeof w === 'string' ? w : 'Minggu ' + (w.week || '-') + ': ' + (w.focus || w.plan || '')) + '</li>'); });
      out.push('</ul>');
    }
    if (st.passingGradeNotes) out.push('<p><strong>Catatan passing grade:</strong> ' + escHtml(st.passingGradeNotes) + '</p>');
    var cl = a.preSubmitChecklist || [];
    if (cl.length) {
      out.push('<h3>Checklist Pra-Submit</h3><ul class="pro-benefits">');
      cl.forEach(function (c) { out.push('<li>' + escHtml(typeof c === 'string' ? c : (c.label || c.item || '')) + '</li>'); });
      out.push('</ul>');
    }
    out.push('<p class="notice">' + escHtml(data.disclaimer || CP_DISCLAIMER_TEXT) + '</p>');
    out.push('<button class="btn" type="button" id="btn-print-report">Cetak Laporan Pro</button>');
    return out.join('');
  }

  function copyElementText(id) {
    var el = byId(id);
    if (!el) return;
    var text = el.textContent || '';
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).catch(function () { /* noop */ });
    }
  }

  function printProReport() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') window.print();
  }

  function renderProReport(data) {
    var card = byId('pro-result-card');
    var body = byId('pro-result-body');
    if (!card || !body) return null;
    card.hidden = false;
    body.innerHTML = buildProReportHtml(data);
    if (data && typeof data.quotaRemaining === 'number') {
      updateQuotaBadge(data.quotaRemaining);
      /* CP-020: chip kuota di audit-berkas.html ikut berkurang */
      var chip = byId('pro-quota-chip');
      if (chip) chip.textContent = 'Pro · sisa ' + data.quotaRemaining + ' kuota';
    }
    var wiring = [['btn-copy-surat-lamaran', 'draft-surat-lamaran'], ['btn-copy-surat-pernyataan', 'draft-surat-pernyataan']];
    wiring.forEach(function (w) {
      var btn = byId(w[0]);
      if (btn) btn.addEventListener('click', function () { copyElementText(w[1]); });
    });
    var btnPrint = byId('btn-print-report');
    if (btnPrint) btnPrint.addEventListener('click', printProReport);
    return data;
  }

  return {
    API_BASE: API_BASE,
    LICENSE_STORAGE_KEY: LICENSE_STORAGE_KEY,
    LICENSE_RE: LICENSE_RE,
    MAX_PDF_BYTES: MAX_PDF_BYTES,
    maskBasicPII: maskBasicPII,
    extractPdfTextClientSide: extractPdfTextClientSide,
    runFreeTeaser: runFreeTeaser,
    runProAnalysis: runProAnalysis,
    trackEvent: trackEvent,
    TRACK_EVENT_NAMES: TRACK_EVENT_NAMES,
    TRACK_PROP_WHITELIST: TRACK_PROP_WHITELIST,
    EMAIL_RE: EMAIL_RE,
    startMidtransCheckout: startMidtransCheckout,
    activateLicenseCode: activateLicenseCode,
    buildProReportHtml: buildProReportHtml,
    renderProReport: renderProReport,
    printProReport: printProReport,
    init: init
  };
});

/* ---- CP-008 additive UI wiring (file info + disclosures). Tidak mengubah fungsi existing. ---- */
(function () {
  if (typeof document === 'undefined') return;
  function fmtSize(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function boot() {
    var input = document.getElementById('input-pdf-file');
    var info = document.getElementById('pdf-file-info');
    var name = document.getElementById('pdf-file-name');
    var size = document.getElementById('pdf-file-size');
    var clear = document.getElementById('btn-pdf-file-clear');
    if (input && info) {
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        if (!f) { info.hidden = true; return; }
        name.textContent = f.name;
        size.textContent = fmtSize(f.size);
        info.hidden = false;
      });
    }
    if (clear) clear.addEventListener('click', function () {
      input.value = '';
      info.hidden = true;
    });
    document.querySelectorAll('.disc-btn[data-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var panel = document.getElementById(btn.getAttribute('data-target'));
        if (!panel) return;
        var open = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', open ? 'false' : 'true');
        panel.hidden = open;
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
