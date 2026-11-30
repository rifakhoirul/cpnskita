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
    var btnPro = $('btn-run-pro');

    function gate() {
      var ok = consent.checked && textarea.value.trim().length >= 30;
      btnTeaser.disabled = !ok;
      btnPro.disabled = !ok;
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

    $('btn-mask-pii').addEventListener('click', function () {
      textarea.value = maskBasicPII(textarea.value);
      gate();
    });

    $('btn-run-teaser').addEventListener('click', runFreeTeaser);
    $('btn-run-pro').addEventListener('click', runProAnalysis);
    $('btn-activate-license').addEventListener('click', function () {
      var code = ($('input-license-code').value || '').trim().toUpperCase();
      if (!LICENSE_RE.test(code)) {
        $('license-quota-badge').textContent = 'Format kode tidak valid (CP-XXXX-XXXX)';
        $('license-quota-badge').className = 'badge badge-danger';
        return;
      }
      try { localStorage.setItem(LICENSE_STORAGE_KEY, code); } catch (e) { /* noop */ }
      $('license-quota-badge').textContent = 'Kuota: 5 audit tersisa';
      $('license-quota-badge').className = 'badge badge-success';
    });
    $('btn-buy-pro').addEventListener('click', function () {
      alert('Pembayaran Pro (Rp 29.000) akan dibuka via Midtrans — fitur ini menyusul di integrasi paywall.');
    });

    /* state awal lisensi */
    try {
      var saved = localStorage.getItem(LICENSE_STORAGE_KEY);
      if (saved && LICENSE_RE.test(saved)) {
        $('input-license-code').value = saved;
        $('license-quota-badge').textContent = 'Kuota: 5 audit tersisa';
      }
    } catch (e) { /* noop */ }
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
    var code = ($('input-license-code').value || '').trim().toUpperCase() || saved || '';
    if (!LICENSE_RE.test(code)) {
      alert('Kode lisensi belum ada / format tidak valid (contoh: CP-AB12-CD34). Aktifkan dulu di kartu CPNS Kita Pro.');
      $('paywall-card').scrollIntoView({ behavior: 'smooth' });
      $('input-license-code').focus();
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
        var card = $('pro-result-card');
        card.hidden = false;
        $('pro-result-body').innerHTML = '<p>' + String(d.message || 'Audit penuh diterima. Hasil lengkap menyusul setelah pemrosesan.') + '</p>';
        return d;
      })
      .catch(function () {
        var card = $('pro-result-card');
        card.hidden = false;
        $('pro-result-body').innerHTML = '<p>Layanan Pro belum live / jaringan bermasalah. Coba lagi nanti ya.</p>';
        return null;
      });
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
    init: init
  };
});
