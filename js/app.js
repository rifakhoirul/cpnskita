/* CPNS Kita — js/app.js (CP-003)
   UI Pencari Formasi 2026, Countdown BKN & Checklist Anti-TMS.
   100% client-side, 0 KV write. Browser global: window.CPNSApp. UMD. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.CPNSApp = factory();
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var CHECKLIST_STORAGE_KEY = 'cp_checklist_v1';
  // 8 item checklist Anti-TMS SSCASN 2026 — disesuaikan Fase 1: dokumen
  // pendaftaran 2026 disederhanakan (BKN: cukup transkrip nilai, pasfoto tidak
  // wajib). Catatan instansi ditampilkan di kartu checklist (index.html).
  var CHECKLIST_ITEMS = [
    'NIK & No. KK sinkron dengan data Dukcapil',
    'Swafoto Liveness di SSCASN berhasil terverifikasi',
    'MFA (Multi-Factor Authentication) akun SSCASN sudah diaktifkan',
    'Nama & tanggal lahir pada KTP konsisten dengan transkrip nilai',
    'e-Meterai Rp\u00A010.000 terpasang di Surat Lamaran & Surat Pernyataan',
    'Format & ukuran berkas PDF/JPG sesuai batas SSCASN',
    'Transkrip nilai siap diunggah (2026: pengganti ijazah terpisah)',
    'STR aktif untuk pelamar Tenaga Kesehatan (Nakes)'
  ];

  function formatMoney(n) {
    if (!n || n <= 0) return null;
    var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return 'Rp\u00A0' + s;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Fase 1: countdown WAJIB membaca data/jadwal.json (sumber tunggal tanggal).
  // Tanggal belum diumumkan resmi (null) → tampilkan "Menunggu pengumuman resmi"
  // + link sumber. Dilarang menampilkan angka tebakan.
  function loadJadwalConfig() {
    // GitHub Pages memaksa Cache-Control max-age=600 (tanpa dukungan _headers),
    // jadi fetch selalu dibust agar jadwal.json (sumber tunggal tanggal) segar.
    return fetch('./data/jadwal.json?cb=' + Date.now())
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }

  function fmtTanggalID(iso) {
    if (!iso) return '';
    var bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
    var p = String(iso).split('-');
    return p.length === 3 ? (parseInt(p[2], 10) + ' ' + bulan[parseInt(p[1], 10) - 1] + ' ' + p[0]) : iso;
  }

  function renderJadwal(jadwal) {
    var st = window.CPNSEngine.getCountdownState(new Date(), {
      pendaftaranMulai: '2026-11-27',
      pendaftaranClose: null,
      skdStart: null
    });
    var byId = {};
    (jadwal.jadwal || []).forEach(function (j) { byId[j.id] = j; });
    var elPend = document.getElementById('countdown-pendaftaran-days');
    var elSkd = document.getElementById('countdown-skd-days');
    var elBadge = document.getElementById('active-stage-badge');
    var elNote = document.getElementById('countdown-note');
    var elSrc = document.getElementById('countdown-source-link');
    var tutup = byId['tutup_pendaftaran'] || {};
    var skd = byId['skd'] || {};

    if (elPend) {
      if (tutup.tanggal) {
        elPend.textContent = String(st.daysToPendaftaranClose);
      } else {
        // Tanggal tutup belum diumumkan → jangan tampilkan angka tebakan
        elPend.textContent = '—';
      }
    }
    if (elSkd) elSkd.textContent = skd.tanggal ? String(st.daysToSKDStart) : '—';
    if (elBadge) {
      var stage = st.activeStage || st.nextStage;
      var label = tutup.tanggal
        ? (stage ? ((st.activeStage ? 'Tahap aktif: ' : 'Tahap berikutnya: ') + stage.tahap) : 'Seleksi 2026 telah selesai')
        : 'Pendaftaran berlangsung — ditutup awal Desember 2026';
      elBadge.textContent = label;
    }
    // Warna = informasi: amber saat tenggat ≤7 hari, hijau saat belum mendesak
    var banner = document.getElementById('countdown-banner');
    if (banner) {
      var urgent = tutup.tanggal && st.daysToPendaftaranClose !== null && st.daysToPendaftaranClose <= 7;
      banner.setAttribute('data-urgent', urgent ? 'true' : 'false');
    }
    if (elNote) {
      var buka = byId['buka_pendaftaran'] || {};
      var parts = [];
      if (buka.tanggal) parts.push('Pendaftaran dibuka ' + fmtTanggalID(buka.tanggal));
      parts.push(tutup.tanggal ? 'ditutup ' + fmtTanggalID(tutup.tanggal) : (tutup.catatan || 'ditutup awal Desember 2026 — cek sscasn.bkn.go.id'));
      parts.push(skd.catatan ? 'SKD: ' + skd.catatan : '');
      parts.push('Terakhir diperbarui: ' + (jadwal.terakhir_diperbarui || '-'));
      elNote.textContent = parts.filter(Boolean).join(' · ');
    }
    if (elSrc && jadwal.sumber_utama_url) {
      elSrc.href = jadwal.sumber_utama_url;
      elSrc.textContent = jadwal.sumber_utama_label || 'Sumber resmi';
    }
  }

  function renderCountdown(engine) {
    // Kompatibilitas: tetap tersedia untuk caller lama/test; UI nyata memakai
    // renderJadwal() hasil fetch data/jadwal.json di init().
    var st = engine.getCountdownState();
    var elPend = document.getElementById('countdown-pendaftaran-days');
    var elSkd = document.getElementById('countdown-skd-days');
    var elBadge = document.getElementById('active-stage-badge');
    if (elPend && st.daysToPendaftaranClose !== null) elPend.textContent = String(st.daysToPendaftaranClose);
    if (elSkd && st.daysToSKDStart !== null) elSkd.textContent = String(st.daysToSKDStart);
    if (elBadge) {
      var stage = st.activeStage || st.nextStage;
      var label = stage
        ? ((st.activeStage ? 'Tahap aktif: ' : 'Tahap berikutnya: ') + stage.tahap)
        : 'Seleksi 2026 telah selesai';
      elBadge.textContent = label;
    }
  }

  function renderFormasiList(items) {
    var listEl = document.getElementById('formasi-result-list');
    var countEl = document.getElementById('formasi-result-count');
    if (!listEl) return;
    if (countEl) {
      var total = (window.__CPNS_TOTAL_FORMASI__ || 0);
      countEl.textContent = 'Menampilkan ' + items.length + ' dari ' + total + ' formasi 2026';
    }
    if (!items.length) {
      listEl.innerHTML = '<p class="empty-state">Tidak ada formasi yang cocok dengan filtermu. Coba longgarkan filter.</p>';
      return;
    }
    var html = [];
    for (var i = 0; i < items.length; i++) {
      var f = items[i];
      var money;
      if (f.gaji_min > 0 && f.gaji_max > 0) {
        money = '<span class="money-value">' + esc(formatMoney(f.gaji_min)) + ' \u2013 ' + esc(formatMoney(f.gaji_max)) + '</span>';
      } else if (f.gaji_max > 0) {
        money = '<span class="money-value">' + esc(formatMoney(f.gaji_max)) + '</span>';
      } else {
        money = '<span class="money-value money-na">Tidak dirinci di dokumen</span>';
      }
      var kuota = (f.kuota || 0) > 0
        ? '<span class="badge badge-success">Kuota ' + f.kuota + '</span>'
        : '<span class="badge badge-muted">Lihat Pengumuman</span>';
      var jur = (f.pendidikan_jurusan || []).slice(0, 6).map(esc).join(', ');
      var jns = (f.pendidikan_jenjang || []).map(esc).join(', ');
      var strTag = f.wajib_str ? '<span class="tag-str">Wajib STR</span>' : '';
      var syarat = f.syarat_khusus ? '<p class="formasi-syarat">' + esc(f.syarat_khusus) + '</p>' : '';
      html.push(
        '<article class="formasi-card card">' +
          '<div class="formasi-head"><h3 class="formasi-jabatan">' + esc(f.jabatan) + '</h3>' + kuota + '</div>' +
          '<p class="formasi-instansi">' + esc(f.instansi) + '</p>' +
          '<div class="breakdown-row"><span class="label">Kisaran Penghasilan</span>' + money + '</div>' +
          '<p class="formasi-pendidikan"><strong>Jenjang:</strong> ' + (jns || '\u2014') + '<br>' +
          '<strong>Jurusan:</strong> ' + (jur || '\u2014') + '</p>' +
          strTag + syarat +
          '<p class="formasi-sumber">Sumber: ' + esc(f.sumber_dokumen || 'Dokumen resmi instansi 2026') + '</p>' +
        '</article>'
      );
    }
    listEl.innerHTML = html.join('');
  }

  /* ---- CP-007 trackEvent ringan: whitelist, tanpa PII, 0 network wajib ---- */
  var TRACK_EVENT_NAMES_APP = ['formasi_searched', 'checklist_completed'];
  var TRACK_PROP_WHITELIST_APP = ['source', 'valid', 'total_questions', 'duration_seconds', 'item_count'];
  var PII_EMAIL_RE_APP = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  var PII_NIK_RE_APP = /\b\d{16}\b/;
  function trackEvent(name, props) {
    if (TRACK_EVENT_NAMES_APP.indexOf(name) === -1) return null;
    var clean = {};
    props = props || {};
    Object.keys(props).forEach(function (k) {
      if (TRACK_PROP_WHITELIST_APP.indexOf(k) === -1) return;
      var v = props[k];
      if (v == null) return;
      if (typeof v === 'number' || typeof v === 'boolean') { clean[k] = v; return; }
      if (typeof v === 'string' && v.length <= 64 && !PII_EMAIL_RE_APP.test(v) && !PII_NIK_RE_APP.test(v)) clean[k] = v;
    });
    var evt = { name: name, props: clean, ts: Date.now() };
    if (typeof window !== 'undefined') {
      if (!window.__cpEvents) window.__cpEvents = [];
      window.__cpEvents.push(evt);
      if (typeof window.gtag === 'function') window.gtag('event', name, clean);
    }
    return evt;
  }
  var LAST_SEARCH_SIG = '';

  function applyFilters(data, engine) {
    var get = function (id) { return document.getElementById(id); };
    var filters = {
      query: get('input-search-formasi') ? get('input-search-formasi').value : '',
      jenjang: get('select-jenjang') ? get('select-jenjang').value : '',
      instansi: get('select-instansi') ? get('select-instansi').value : '',
      wajibStr: get('select-wajib-str') ? get('select-wajib-str').value : '',
      sortBy: get('select-sort-formasi') ? get('select-sort-formasi').value : 'kuota_desc'
    };
    var out = engine.filterFormasi(data.formasi, filters);
    renderFormasiList(out);
    /* CP-007: event formasi_searched hanya saat user benar-benar mencari/memfilter */
    var sig = [filters.query, filters.instansi, filters.jenjang, filters.wajibStr].join('|');
    if ((filters.query.trim() || filters.instansi || filters.jenjang || filters.wajibStr) && sig !== LAST_SEARCH_SIG) {
      LAST_SEARCH_SIG = sig;
      trackEvent('formasi_searched', { source: 'index', item_count: out.length });
    }
  }

  function loadFormasiData(engine) {
    return fetch('./data/formasi-2026.json?v=1')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        window.__CPNS_TOTAL_FORMASI__ = (data.formasi || []).length;
        var sel = document.getElementById('select-instansi');
        if (sel) {
          var insts = {};
          (data.formasi || []).forEach(function (f) { insts[f.instansi] = true; });
          var opts = ['<option value="">Semua instansi</option>'];
          Object.keys(insts).sort().forEach(function (n) {
            opts.push('<option value="' + esc(n) + '">' + esc(n) + '</option>');
          });
          sel.innerHTML = opts.join('');
        }
        applyFilters(data, engine);
        return data;
      });
  }

  function readChecklistState() {
    try {
      var raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }

  function updateChecklistProgress() {
    var state = readChecklistState();
    var done = CHECKLIST_ITEMS.filter(function (_, i) { return state[i]; }).length;
    var pct = Math.round((done / CHECKLIST_ITEMS.length) * 100);
    var bar = document.getElementById('checklist-progress-bar');
    var txt = document.getElementById('checklist-progress-text');
    if (bar) bar.style.width = pct + '%';
    if (txt) txt.textContent = done + '/8 siap (' + pct + '%)';
    return { done: done, pct: pct };
  }

  function initChecklist() {
    var wrap = document.getElementById('checklist-items-list');
    if (!wrap) return;
    var state = readChecklistState();
    var html = [];
    for (var i = 0; i < CHECKLIST_ITEMS.length; i++) {
      html.push(
        '<label class="toggle-row">' +
          '<input type="checkbox" data-checklist-index="' + i + '"' + (state[i] ? ' checked' : '') + '>' +
          '<span>' + esc(CHECKLIST_ITEMS[i]) + '</span>' +
        '</label>'
      );
    }
    wrap.innerHTML = html.join('');
    updateChecklistProgress();

    wrap.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!t || !t.getAttribute || t.getAttribute('data-checklist-index') === null) return;
      var idx = t.getAttribute('data-checklist-index');
      var st = readChecklistState();
      if (t.checked) st[idx] = true; else delete st[idx];
      try { localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(st)); } catch (e) {}
      var prog = updateChecklistProgress();
      if (prog.pct === 100 && typeof window.trackEvent === 'function') {
        window.trackEvent('checklist_completed', {});
      }
    });

    var btnCopy = document.getElementById('btn-copy-checklist');
    if (btnCopy) {
      btnCopy.addEventListener('click', function () {
        var st = readChecklistState();
        var lines = ['Progres Checklist Anti-TMS CPNS 2026:'];
        CHECKLIST_ITEMS.forEach(function (item, i) {
          lines.push((st[i] ? '[x]' : '[ ]') + ' ' + item);
        });
        var prog = updateChecklistProgress();
        lines.push('Total: ' + prog.done + '/8 siap (' + prog.pct + '%)');
        var text = lines.join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text);
        }
      });
    }
    var btnReset = document.getElementById('btn-reset-checklist');
    if (btnReset) {
      btnReset.addEventListener('click', function () {
        try { localStorage.removeItem(CHECKLIST_STORAGE_KEY); } catch (e) {}
        var boxes = wrap.querySelectorAll('input[type="checkbox"]');
        for (var i = 0; i < boxes.length; i++) boxes[i].checked = false;
        updateChecklistProgress();
      });
    }
  }

  function init(engine) {
    engine = engine || (typeof window !== 'undefined' ? window.CPNSEngine : null);
    if (!engine) return;
    // Fase 1: countdown dari data/jadwal.json; fallback ke engine bila fetch gagal
    loadJadwalConfig()
      .then(function (j) { renderJadwal(j); })
      .catch(function () { renderCountdown(engine); });
    initChecklist();
    var dataPromise = loadFormasiData(engine);

    var ids = ['input-search-formasi', 'select-jenjang', 'select-instansi',
      'select-wajib-str', 'select-sort-formasi'];
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', function () {
        dataPromise.then(function (d) { applyFilters(d, engine); });
      });
    });
    var btnReset = document.getElementById('btn-reset-filter');
    if (btnReset) {
      btnReset.addEventListener('click', function () {
        ids.forEach(function (id) {
          var el = document.getElementById(id);
          if (el) el.value = '';
        });
        dataPromise.then(function (d) { applyFilters(d, engine); });
      });
    }
  }

  return {
    CHECKLIST_STORAGE_KEY: CHECKLIST_STORAGE_KEY,
    CHECKLIST_ITEMS: CHECKLIST_ITEMS,
    trackEvent: trackEvent,
    formatMoney: formatMoney,
    renderCountdown: renderCountdown,
    renderJadwal: renderJadwal,
    loadJadwalConfig: loadJadwalConfig,
    renderFormasiList: renderFormasiList,
    loadFormasiData: loadFormasiData,
    initChecklist: initChecklist,
    updateChecklistProgress: updateChecklistProgress,
    init: init
  };
});

if (typeof document !== 'undefined') {
  var __cpnsBoot = function () {
    if (window.CPNSApp && window.CPNSEngine) window.CPNSApp.init(window.CPNSEngine);
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', __cpnsBoot);
  } else {
    __cpnsBoot();
  }
}
