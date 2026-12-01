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
    'Transkrip nilai siap diunggah (2026: cukup transkrip, tanpa ijazah — siaran pers BKN)',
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
    var byId = {};
    (jadwal.jadwal || []).forEach(function (j) { byId[j.id] = j; });
    var stages = jadwal.jadwal || [];
    var engine = (typeof window !== 'undefined' && window.CPNSEngine) || null;
    var tutup = byId['tutup_pendaftaran'] || {};
    var skd = byId['skd'] || {};

    // Tile 1: hitung mundur ke akhir hari tutup pendaftaran (aturan CP-009:
    // selisih ke 23:59:59 WIB dibulatkan ke atas; hari-H = "Hari terakhir").
    var elPend = document.getElementById('countdown-pendaftaran-days');
    var elSkd = document.getElementById('countdown-skd-days');
    var elBadge = document.getElementById('active-stage-badge');
    var elNote = document.getElementById('countdown-note');
    var elSrc = document.getElementById('countdown-source-link');
    var elSubPend = document.getElementById('tile-pendaftaran-sub');
    var elSubSkd = document.getElementById('tile-skd-sub');
    var banner = document.getElementById('countdown-banner');

    var hariPend = engine ? engine.daysUntilWIB(tutup.tanggal) : null;
    var hariSkd = engine ? engine.daysUntilWIB(skd.tanggal) : null;
    if (elPend) {
      elPend.textContent = (hariPend === null) ? '—' : (hariPend <= 0 ? 'Hari terakhir' : String(hariPend));
      if (banner) banner.setAttribute('data-urgent-pend', hariPend !== null && hariPend <= 7 ? 'true' : 'false');
    }
    if (elSkd) {
      elSkd.textContent = (hariSkd === null) ? '—' : (hariSkd <= 0 ? 'Hari terakhir' : String(hariSkd));
      if (banner) banner.setAttribute('data-urgent-skd', hariSkd !== null && hariSkd <= 7 ? 'true' : 'false');
    }
    if (elSubPend) elSubPend.textContent = engine ? engine.fmtTanggalID(tutup.tanggal) : '';
    if (elSubSkd) elSubSkd.textContent = engine ? engine.fmtTanggalID(skd.tanggal) : '';

    // Chip utama: prioritas eksplisit di data (prioritas_chip), tahap paralel
    // bukan chip. Fallback "Jadwal berikutnya segera diumumkan" bila kosong.
    if (elBadge && engine) {
      var chip = engine.pickMainChip(stages, new Date());
      if (chip.label) elBadge.textContent = chip.label;
      else elBadge.textContent = 'Memuat jadwal…';
    }
    // Satu baris catatan instansi — tanpa duplikasi tanggal (tanggal sudah
    // ada di tile & timeline).
    if (elNote) {
      elNote.textContent = 'Jam penutupan dan ketentuan bisa berbeda per instansi — ikuti pengumuman instansi yang kamu lamar.';
    }

    // Timeline 10 tahap: nama + rentang id-ID; tahap berjalan disorot,
    // tahap lewat dicentang + diredam; tahap paralel diberi teks kecil.
    var elTimeline = document.getElementById('jadwal-timeline');
    if (elTimeline && engine) {
      var now = new Date();
      var chipNow = engine.pickMainChip(stages, now);
      var sorted = stages.slice().sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; });
      var html = sorted.map(function (s) {
        var mulai = new Date(s.tanggal + 'T00:00:00+07:00');
        var selesai = s.tanggal_selesai ? new Date(s.tanggal_selesai + 'T23:59:59+07:00') : null;
        var berjalan = now >= mulai && (!selesai || now <= selesai);
        // lewat hanya bila ada tanggal_selesai yang sudah terlewati
        var lewat = !!s.tanggal_selesai && now > selesai;
        var kelas = lewat ? 'tl-done' : (berjalan ? 'tl-active' : '');
        var tgl = engine.fmtRangeID(s.tanggal, s.tanggal_selesai);
        var paralel = s.parallel && berjalan ? ' <span class="tl-parallel">· berjalan (paralel)</span>' : '';
        var centang = lewat ? '<span class="tl-check" aria-hidden="true">✓</span> ' : '';
        return '<li class="' + kelas + '"><span class="tl-nama">' + centang + esc(s.label) + paralel +
          '</span><span class="tl-tgl">' + esc(tgl) + '</span></li>';
      }).join('');
      elTimeline.innerHTML = html;
      // Penanda tahap aktif pada chip dipakai untuk sorot timeline:
      elTimeline.setAttribute('data-active-chip', chipNow.label || '');
    }

    // Sumber + satu "diperbarui" (dari jadwal.json, diformat id-ID).
    if (elSrc && jadwal.sumber_utama_url) {
      elSrc.href = jadwal.sumber_utama_url;
      elSrc.textContent = 'Surat BKN 7758/2026';
    }
    var elUpdated = document.getElementById('countdown-updated');
    if (elUpdated && engine) elUpdated.textContent = engine.fmtTanggalID(jadwal.terakhir_diperbarui);

    // Tombol "Lihat jadwal lengkap ▾"
    var btn = document.getElementById('btn-jadwal-toggle');
    if (btn && !btn.__cp009) {
      btn.__cp009 = true;
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', String(!open));
        if (elTimeline) elTimeline.hidden = open;
        btn.textContent = open ? 'Lihat jadwal lengkap ▾' : 'Tutup jadwal ▴';
      });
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

  /* ---- Kartu formasi ringkas (expand/collapse) ---- */
  var openFormasiCards = {};   /* id -> true; dibersihkan saat ganti halaman/filter */
  var GAJI_ESTIMASI_BASIS = 'Estimasi: gaji pokok PNS golongan III/I + tunjangan kinerja ' +
    '(kelas jabatan) — angka tidak dirinci dalam dokumen instansi. Bandingkan di sscasn.bkn.go.id.';

  function formatSalaryJt(min, max) {
    function jt(n) {
      var v = Math.round(n / 100000) / 10; /* 1 desimal, tanpa float-drift */
      return String(v).replace('.', ',');
    }
    if (min > 0 && max > 0 && min !== max) return 'Rp ' + jt(min) + '\u2013' + jt(max) + ' jt';
    if (max > 0) return 'Rp ' + jt(max) + ' jt';
    return null;
  }

  function formatSumberLabel(f) {
    var s = String(f.sumber_dokumen || '').trim();
    var m = s.match(/^(20\d\d)\s*\(([^)]+)\)\s*Lampiran\s*(I|II|I dan II)/i);
    if (m) {
      var nama = (f.kode_instansi && f.kode_instansi.length <= 12 && f.kode_instansi.indexOf(' ') === -1)
        ? f.kode_instansi : 'Instansi';
      return 'Pengumuman Seleksi CPNS ' + nama + ' TA 2026 (' + m[2] + '), Lampiran I dan II';
    }
    return s.replace(/\.txt$/i, '').replace(/_/g, ' ') || 'Dokumen resmi instansi 2026';
  }

  function splitSyarat(s) {
    return String(s || '').split(/;\s*/).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function renderFormasiList(items) {
    var listEl = document.getElementById('formasi-result-list');
    if (!listEl) return;
    if (!items.length) {
      listEl.innerHTML = '<p class="empty-state">Tidak ada formasi yang cocok dengan filtermu. Coba kurangi filter atau longgarkan kata kunci pencarian.</p>';
      bindFormasiToggle(listEl);
      return;
    }
    var html = [];
    for (var i = 0; i < items.length; i++) {
      var f = items[i];
      var fid = String(f.id || ('F' + i));
      var gaji = formatSalaryJt(f.gaji_min, f.gaji_max);
      var kuota = (f.kuota || 0) > 0
        ? '<span class="chip chip-kuota">Kuota ' + formatIdNumber(f.kuota) + '</span>'
        : '<span class="chip chip-kuota">Kuota lihat pengumuman</span>';
      var jns = (f.pendidikan_jenjang || []).join(', ');
      var chips = kuota +
        (jns ? '<span class="chip">' + esc(jns) + '</span>' : '') +
        (gaji ? '<span class="chip chip-gaji">' + esc(gaji) + '</span>' : '') +
        (f.wajib_str ? '<span class="chip chip-str">Wajib STR</span>' : '');
      var jur = f.pendidikan_jurusan || [];
      var syarat = splitSyarat(f.syarat_khusus);
      var hasDetail = jur.length > 0 || syarat.length > 0;
      var isOpen = !!openFormasiCards[fid];
      var jurChips = jur.map(function (j) { return '<span class="chip chip-jurusan">' + esc(j) + '</span>'; }).join('');
      var syaratItems = syarat.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
      var detail =
        (jur.length ? '<h4>Jurusan</h4><div class="formasi-jurusan-wrap">' + jurChips + '</div>' : '') +
        (syarat.length ? '<h4>Persyaratan</h4><ul class="formasi-syarat-list">' + syaratItems + '</ul>' : '') +
        (gaji ? '<p class="formasi-gaji-note"><strong>' + esc(gaji) + '</strong> \u2014 ' + esc(GAJI_ESTIMASI_BASIS) + '</p>' : '') +
        '<p class="formasi-sumber">Sumber: ' + esc(formatSumberLabel(f)) + '</p>';
      html.push(
        '<article class="formasi-card card' + (isOpen ? ' open' : '') + '" data-formasi-id="' + esc(fid) + '">' +
          '<div class="formasi-main">' +
            '<h3 class="formasi-jabatan">' + esc(f.jabatan) + '</h3>' +
            '<p class="formasi-instansi">' + esc(f.instansi) + '</p>' +
            '<div class="formasi-chips">' + chips + '</div>' +
          '</div>' +
          (hasDetail
            ? '<button type="button" class="formasi-toggle" aria-expanded="' + (isOpen ? 'true' : 'false') + '" aria-controls="formasi-detail-' + esc(fid) + '">' +
                '<span class="formasi-toggle-label">' + (isOpen ? 'Sembunyikan detail \u25B4' : 'Lihat detail \u25BE') + '</span>' +
              '</button>'
            : '') +
          (hasDetail ? '<div class="formasi-detail" id="formasi-detail-' + esc(fid) + '"' + (isOpen ? '' : ' hidden') + '>' + detail + '</div>' : '') +
        '</article>'
      );
    }
    listEl.innerHTML = html.join('');
    bindFormasiToggle(listEl);
  }

  /* Delegasi klik tombol "Lihat detail" — dipasang sekali di container. */
  function bindFormasiToggle(listEl) {
    if (!listEl || listEl.__formasiToggleBound) return;
    listEl.__formasiToggleBound = true;
    listEl.addEventListener('click', function (ev) {
      var btn = ev.target.closest('.formasi-toggle');
      if (!btn) return;
      var card = btn.closest('.formasi-card');
      var panel = card ? card.querySelector('.formasi-detail') : null;
      if (!panel) return;
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', open ? 'false' : 'true');
      btn.querySelector('.formasi-toggle-label').textContent = open
        ? 'Lihat detail \u25BE'
        : 'Sembunyikan detail \u25B4';
      var id = card.getAttribute('data-formasi-id');
      if (open) { delete openFormasiCards[id]; } else { openFormasiCards[id] = true; }
      panel.hidden = open;
      card.classList.toggle('open', !open);
    });
  }

  /* ---- Pagination formasi (murni, tanpa DOM — bisa dites) ---- */
  function clampPage(page, total) {
    var t = Math.max(1, total || 1);
    var p = Math.floor(Number(page) || 1);
    if (p < 1) p = 1;
    if (p > t) p = t;
    return p;
  }

  function getPageWindow(current, total, siblings) {
    siblings = siblings === undefined ? 1 : siblings;
    var t = Math.max(1, total || 1);
    var cur = clampPage(current, t);
    if (t <= siblings * 2 + 5) {
      var all = [];
      for (var i = 1; i <= t; i++) all.push(i);
      return all;
    }
    var pages = [1];
    var w = siblings * 2 + 3;
    var lo = Math.max(2, cur - siblings - 1);
    var hi = Math.min(t - 1, cur + siblings + 1);
    if (hi - lo + 1 < w) {
      if (cur - lo <= hi - cur) hi = Math.min(t - 1, lo + w - 1);
      else lo = Math.max(2, hi - w + 1);
    }
    if (lo > 2) pages.push('…');
    for (var i = lo; i <= hi; i++) pages.push(i);
    if (hi < t - 1) pages.push('…');
    pages.push(t);
    return pages;
  }

  function formatIdNumber(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  /* "Menampilkan 21–40 dari 1.234 formasi" */
  function formatPageRange(page, size, total) {
    var t = Math.max(0, total || 0);
    if (!t) return 'Menampilkan 0 dari 0 formasi';
    var start = (clampPage(page, Math.max(1, Math.ceil(t / (size || 20)))) - 1) * (size || 20) + 1;
    var end = Math.min(t, start + (size || 20) - 1);
    return 'Menampilkan ' + formatIdNumber(start) + '–' + formatIdNumber(end) +
      ' dari ' + formatIdNumber(t) + ' formasi';
  }

  /* ---- Pagination formasi (state + render + URL) ---- */
  var PAGE_SIZES = [20, 50];
  var formasiPage = { page: 1, size: 20 };

  function readFormasiUrlState() {
    try {
      var q = new URLSearchParams(location.search);
      return {
        page: clampPage(parseInt(q.get('page'), 10) || 1, 1e9),
        size: (parseInt(q.get('size'), 10) === 50) ? 50 : 20,
        q: q.get('q') || '',
        jenjang: q.get('jenjang') || '',
        instansi: q.get('instansi') || '',
        str: q.get('str') || '',
        sort: q.get('sort') || ''
      };
    } catch (e) { return { page: 1, size: 20 }; }
  }

  function writeFormasiUrl(filters, page, size, replace) {
    try {
      var q = new URLSearchParams();
      if (filters.query) q.set('q', filters.query);
      if (filters.jenjang) q.set('jenjang', filters.jenjang);
      if (filters.instansi) q.set('instansi', filters.instansi);
      if (filters.wajibStr) q.set('str', filters.wajibStr);
      if (filters.sortBy && filters.sortBy !== 'kuota_desc') q.set('sort', filters.sortBy);
      if (page > 1) q.set('page', String(page));
      if (size !== 20) q.set('size', String(size));
      var url = location.pathname + (q.toString() ? '?' + q.toString() : '');
      if (replace) history.replaceState(null, '', url);
      else history.pushState(null, '', url);
    } catch (e) {}
  }

  function formasiFocusListTop() {
    var countEl = document.getElementById('formasi-result-count');
    var anchor = document.getElementById('nav-formasi');
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (anchor && anchor.scrollIntoView) {
      anchor.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
    if (countEl) countEl.focus({ preventScroll: true });
  }

  function renderPaginationNav(totalPages, page) {
    var nav = document.getElementById('formasi-pagination');
    if (!nav) return;
    if (totalPages <= 1) { nav.hidden = true; nav.innerHTML = ''; return; }
    nav.hidden = false;
    var window_ = getPageWindow(page, totalPages, 1);
    var btn = function (label, targetPage, opts) {
      opts = opts || {};
      var cls = 'pagination-btn' + (opts.active ? ' is-active' : '') + (opts.num ? ' pagination-num' : '');
      var aria = opts.active ? ' aria-current="page"' : '';
      var dis = opts.disabled ? ' disabled aria-disabled="true"' : '';
      var lab = opts.aria || ('Ke halaman ' + targetPage);
      return '<button type="button" class="' + cls + '" data-page="' + targetPage + '"' +
        aria + dis + ' aria-label="' + esc(lab) + '">' + esc(label) + '</button>';
    };
    var html = [];
    html.push('<div class="pagination-size">' +
      '<label class="pagination-size-label" for="formasi-page-size">Per halaman</label>' +
      '<select id="formasi-page-size">' +
      '<option value="20"' + (formasiPage.size === 20 ? ' selected' : '') + '>20</option>' +
      '<option value="50"' + (formasiPage.size === 50 ? ' selected' : '') + '>50</option>' +
      '</select></div>');
    html.push('<div class="pagination-mobile">');
    html.push(btn('‹ Sebelumnya', page - 1, { disabled: page <= 1, aria: 'Halaman sebelumnya' }));
    html.push('<button type="button" class="pagination-status" id="formasi-page-status"' +
      ' aria-label="Loncat ke halaman" aria-expanded="false">Hal ' + page + ' dari ' + totalPages + '</button>');
    html.push(btn('Berikutnya ›', page + 1, { disabled: page >= totalPages, aria: 'Halaman berikutnya' }));
    html.push('<span class="pagination-jump" id="formasi-jump-wrap" hidden>' +
      '<label for="formasi-jump-input" class="visually-hidden">Loncat ke halaman</label>' +
      '<input type="number" id="formasi-jump-input" min="1" max="' + totalPages + '" inputmode="numeric" placeholder="Halaman">' +
      '<button type="button" class="pagination-btn" id="formasi-jump-go">Go</button>' +
      '</span>');
    html.push('</div>');
    html.push('<div class="pagination-desktop" role="group" aria-label="Pilih halaman">');
    for (var i = 0; i < window_.length; i++) {
      var p = window_[i];
      if (p === '…' || p === '…' || p === '…') { html.push('<span class="pagination-ellipsis" aria-hidden="true">…</span>'); continue; }
      html.push(btn(String(p), p, { active: p === page, num: true }));
    }
    html.push('</div>');
    nav.innerHTML = html.join('');
  }

  function renderFormasiPage(allItems, page, size) {
    openFormasiCards = {}; /* ganti halaman/filter menutup semua kartu */
    var totalPages = Math.max(1, Math.ceil(allItems.length / size));
    formasiPage.page = clampPage(page, totalPages);
    var start = (formasiPage.page - 1) * size;
    var slice = allItems.slice(start, start + size);
    var countEl = document.getElementById('formasi-result-count');
    if (countEl) countEl.textContent = formatPageRange(formasiPage.page, size, allItems.length);
    renderFormasiList(slice);
    renderPaginationNav(totalPages, formasiPage.page);
    window.__CPNS_TOTAL_FORMASI__ = (window.__CPNS_ALL_FORMASI__ || allItems).length;
  }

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
  var FORMASI_DATA_REF = null;

  function applyFilters(data, engine, keepPage) {
    var get = function (id) { return document.getElementById(id); };
    var filters = {
      query: get('input-search-formasi') ? get('input-search-formasi').value : '',
      jenjang: get('select-jenjang') ? get('select-jenjang').value : '',
      instansi: get('select-instansi') ? get('select-instansi').value : '',
      wajibStr: get('select-wajib-str') ? get('select-wajib-str').value : '',
      sortBy: get('select-sort-formasi') ? get('select-sort-formasi').value : 'kuota_desc'
    };
    var out = engine.filterFormasi(data.formasi, filters);
    FORMASI_DATA_REF = data;
    window.__CPNS_FILTERED_FORMASI__ = out;
    if (!keepPage) formasiPage.page = 1;
    writeFormasiUrl(filters, formasiPage.page, formasiPage.size, true);
    renderFormasiPage(out, formasiPage.page, formasiPage.size);
    /* CP-007: event formasi_searched hanya saat user benar-benar mencari/memfilter */
    var sig = [filters.query, filters.instansi, filters.jenjang, filters.wajibStr].join('|');
    if ((filters.query.trim() || filters.instansi || filters.jenjang || filters.wajibStr) && sig !== LAST_SEARCH_SIG) {
      LAST_SEARCH_SIG = sig;
      trackEvent('formasi_searched', { source: 'index', item_count: out.length });
    }
  }

  function renderFormasiError() {
    var listEl = document.getElementById('formasi-result-list');
    var countEl = document.getElementById('formasi-result-count');
    if (countEl) countEl.textContent = 'Gagal memuat formasi';
    if (listEl) {
      listEl.innerHTML = '<div class="formasi-error"><p>Maaf, daftar formasi tidak bisa dimuat. Periksa koneksi internetmu, lalu coba lagi.</p>' +
        '<button type="button" class="btn" id="formasi-retry">Coba lagi</button></div>';
      var btn = document.getElementById('formasi-retry');
      if (btn) btn.addEventListener('click', function () {
        btn.disabled = true;
        btn.textContent = 'Memuat…';
        var eng = window.CPNSEngine;
        loadFormasiData(eng).then(function (d) { applyFilters(d, eng); }).catch(function () {
          btn.disabled = false;
          btn.textContent = 'Coba lagi';
          renderFormasiError();
        });
      });
    }
    var nav = document.getElementById('formasi-pagination');
    if (nav) { nav.hidden = true; nav.innerHTML = ''; }
  }

  function renderFormasiSkeleton() {
    var listEl = document.getElementById('formasi-result-list');
    if (!listEl) return;
    var rows = [];
    for (var i = 0; i < 3; i++) {
      rows.push('<div class="formasi-skeleton" aria-hidden="true">' +
        '<span class="sk sk-line sk-w60"></span><span class="sk sk-line sk-w40"></span>' +
        '<span class="sk sk-line sk-w80"></span></div>');
    }
    listEl.innerHTML = rows.join('');
  }

  function loadFormasiData(engine) {
    renderFormasiSkeleton();
    return fetch('./data/formasi-2026.json?v=1')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        window.__CPNS_ALL_FORMASI__ = data.formasi || [];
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
        return data;
      });
  }

  function initPaginationNav(engine, data) {
    var nav = document.getElementById('formasi-pagination');
    if (!nav) return;
    function currentFilters() {
      var get = function (id) { return document.getElementById(id); };
      return {
        query: get('input-search-formasi') ? get('input-search-formasi').value : '',
        jenjang: get('select-jenjang') ? get('select-jenjang').value : '',
        instansi: get('select-instansi') ? get('select-instansi').value : '',
        wajibStr: get('select-wajib-str') ? get('select-wajib-str').value : '',
        sortBy: get('select-sort-formasi') ? get('select-sort-formasi').value : 'kuota_desc'
      };
    }
    function gotoPage(p) {
      formasiPage.page = clampPage(p, 1e9);
      writeFormasiUrl(currentFilters(), formasiPage.page, formasiPage.size, false);
      renderFormasiPage(window.__CPNS_FILTERED_FORMASI__ || [], formasiPage.page, formasiPage.size);
      formasiFocusListTop();
    }
    function doJump() {
      var inp = document.getElementById('formasi-jump-input');
      if (!inp || !inp.value) return;
      gotoPage(parseInt(inp.value, 10));
      var jump = document.getElementById('formasi-jump-wrap');
      if (jump) jump.hidden = true;
      var status = document.getElementById('formasi-page-status');
      if (status) status.setAttribute('aria-expanded', 'false');
    }
    nav.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      if (t.id === 'formasi-page-status') {
        var jump = document.getElementById('formasi-jump-wrap');
        if (jump.hidden) {
          jump.hidden = false;
          t.setAttribute('aria-expanded', 'true');
          var inp = document.getElementById('formasi-jump-input');
          if (inp) inp.focus();
        } else {
          jump.hidden = true;
          t.setAttribute('aria-expanded', 'false');
        }
        return;
      }
      if (t.id === 'formasi-jump-go') { doJump(); return; }
      var btnEl = t.closest('[data-page]');
      if (btnEl && !btnEl.disabled) gotoPage(parseInt(btnEl.getAttribute('data-page'), 10));
    });
    nav.addEventListener('keydown', function (ev) {
      if (ev.target && ev.target.id === 'formasi-jump-input' && ev.key === 'Enter') {
        ev.preventDefault();
        doJump();
      }
    });
    nav.addEventListener('change', function (ev) {
      if (ev.target && ev.target.id === 'formasi-page-size') {
        formasiPage.size = (parseInt(ev.target.value, 10) === 50) ? 50 : 20;
        formasiPage.page = 1;
        applyFilters(FORMASI_DATA_REF || data, engine, true);
      }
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

    /* Pagination: restore filter + halaman dari URL sebelum fetch pertama */
    var urlState = readFormasiUrlState();
    formasiPage.page = urlState.page;
    formasiPage.size = urlState.size;
    var setVal = function (id, v) { var el = document.getElementById(id); if (el && v) el.value = v; };
    setVal('input-search-formasi', urlState.q);
    setVal('select-jenjang', urlState.jenjang);
    setVal('select-instansi', urlState.instansi);
    setVal('select-wajib-str', urlState.str);
    setVal('select-sort-formasi', urlState.sort);

    var dataPromise = loadFormasiData(engine);
    dataPromise.then(function (d) {
      applyFilters(d, engine, true);
      initPaginationNav(engine, d);
    }).catch(function () { renderFormasiError(); });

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
    /* Back/forward browser: restore halaman & filter dari URL */
    window.addEventListener('popstate', function () {
      var st = readFormasiUrlState();
      formasiPage.page = st.page;
      formasiPage.size = st.size;
      setVal('input-search-formasi', st.q);
      setVal('select-jenjang', st.jenjang);
      setVal('select-instansi', st.instansi);
      setVal('select-wajib-str', st.str);
      setVal('select-sort-formasi', st.sort);
      dataPromise.then(function (d) { applyFilters(d, engine, true); });
    });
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
    formatSalaryJt: formatSalaryJt,
    formatSumberLabel: formatSumberLabel,
    splitSyarat: splitSyarat,
    loadFormasiData: loadFormasiData,
    initChecklist: initChecklist,
    updateChecklistProgress: updateChecklistProgress,
    clampPage: clampPage,
    getPageWindow: getPageWindow,
    formatIdNumber: formatIdNumber,
    formatPageRange: formatPageRange,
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
