/* CPNS Kita — js/checklist.js (CP-012)
   Halaman checklist.html + kartu ringkas beranda. Membaca/MENULIS key
   localStorage yang SAMA dengan checklist beranda lama (cp_checklist_v1 —
   dideklarasikan di js/app.js); format data tidak berubah. 100% client-side. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./app.js'), globalThis);
  } else {
    root.CPNSChecklist = factory(root.CPNSApp, root);
  }
})(typeof window !== 'undefined' ? window : globalThis, function (app, root) {
  'use strict';

  /* Key & item diambil dari app.js — TIDAK diduplikasi agar tak pernah beda. */
  var STORAGE_KEY = app.CHECKLIST_STORAGE_KEY;      /* 'cp_checklist_v1' */
  var ITEMS = app.CHECKLIST_ITEMS;                  /* 8 item, teks asli */

  /* CP-012: pemetaan kelompok (indeks item asli, urutan asli dipertahankan).
     Isi item TIDAK diubah — hanya dikelompokkan untuk halaman baru. */
  var GROUPS = [
    { title: 'Data diri', items: [0, 3] },
    { title: 'Akun & verifikasi SSCASN', items: [1, 2] },
    { title: 'Dokumen unggahan', items: [4, 5, 6] },
    { title: 'Profesi Tenaga Kesehatan (Nakes)', items: [7] }
  ];

  /* CP-012 bagian E — audit sumber per item. Hanya item dengan sumber yang
     bisa dipertanggungjawabkan mendapat penjelasan + tautan; sisanya diberi
     label "Saran umum — bukan syarat resmi". Teks item tidak diubah. */
  var BKN_URL = 'https://www.bkn.go.id/dimulai-27-november-bkn-siapkan-proses-pendaftaran-casn-2026-2027-yang-lebih-sederhana-mudah-dan-transparan/';
  var ITEM_NOTES = {
    4: { type: 'source', text: 'Siaran pers BKN menegaskan pendaftaran tetap memakai meterai (kertas maupun elektronik) beserta tanda tangan sesuai aturan yang berlaku. Nominal Rp10.000 mengikuti ketentuan meterai elektronik nasional.', source: 'Siaran pers BKN, 27 Nov 2026', url: BKN_URL },
    6: { type: 'source', text: 'Dokumen akademik 2026 disederhanakan: cukup unggah transkrip nilai — ijazah dan pasfoto tidak lagi wajib diunggah.', source: 'Siaran pers BKN, 27 Nov 2026', url: BKN_URL },
    7: { type: 'note', text: 'STR disyaratkan pada formasi profesi tertentu (mis. dokter, apoteker). Rincian tiap jabatan ada di pengumuman instansi yang kamu lamar.' }
  };
  var GENERAL_ADVICE_LABEL = 'Saran umum — bukan syarat resmi';
  /* Item yang ditandai saran umum (tanpa sumber resmi yang bisa ditautkan):
     0 NIK/KK Dukcapil, 1 Liveness, 2 MFA, 3 nama/tgl lahir, 5 format berkas */
  var GENERAL_ADVICE = { 0: 1, 1: 1, 2: 1, 3: 1, 5: 1 };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function readState() {
    try {
      var raw = root.localStorage ? root.localStorage.getItem(STORAGE_KEY) : null;
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }

  function writeState(state) {
    try { root.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function resetState() {
    try { root.localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  }

  /* state boleh objek asli atau stub untuk tes; index = key numerik string */
  function countDone(state) {
    var n = 0;
    for (var i = 0; i < ITEMS.length; i++) if (state[i]) n++;
    return n;
  }

  function pct(state) {
    return Math.round((countDone(state) / ITEMS.length) * 100);
  }

  /* Teks progres halaman checklist: "N dari 8 siap" */
  function progressText(state) {
    return countDone(state) + ' dari ' + ITEMS.length + ' siap';
  }

  /* Teks kartu ringkas beranda */
  function cardStatusText(state) {
    return countDone(state) === 0 ? 'Belum dimulai' : progressText(state);
  }

  /* ================= Render halaman checklist.html ================= */

  function itemNoteHtml(i) {
    var note = ITEM_NOTES[i];
    var out = '';
    if (GENERAL_ADVICE[i]) {
      out += '<p class="chk-advice-label">' + esc(GENERAL_ADVICE_LABEL) + '</p>';
    }
    if (note) {
      out += '<button type="button" class="chk-info-toggle" aria-expanded="false" aria-controls="chk-info-' + i + '" data-chk-info="' + i + '">Kenapa &amp; cara cek &#9662;</button>' +
        '<div class="chk-info-panel" id="chk-info-' + i + '" hidden>' +
        '<p>' + esc(note.text) + '</p>' +
        (note.url ? '<p><a href="' + esc(note.url) + '" rel="noopener" target="_blank">' + esc(note.source) + '</a></p>' : '') +
        '</div>';
    }
    return out;
  }

  function renderGroups(wrap, state) {
    var html = [];
    for (var g = 0; g < GROUPS.length; g++) {
      var grp = GROUPS[g];
      html.push('<section class="chk-group"><h2 class="chk-group-title">' + esc(grp.title) + '</h2>');
      for (var k = 0; k < grp.items.length; k++) {
        var i = grp.items[k];
        var checked = !!state[i];
        html.push(
          '<div class="chk-row' + (checked ? ' done' : '') + '">' +
            '<label class="chk-item">' +
              '<input type="checkbox" data-checklist-index="' + i + '"' + (checked ? ' checked' : '') + '>' +
              '<span class="chk-check" aria-hidden="true">&#10003;</span>' +
              '<span class="chk-text">' + esc(ITEMS[i]) + '</span>' +
            '</label>' +
            itemNoteHtml(i) +
          '</div>'
        );
      }
      html.push('</section>');
    }
    wrap.innerHTML = html.join('');
  }

  function updateProgressUI(state) {
    var done = countDone(state);
    var p = pct(state);
    var panel = document.getElementById('checklist-progress');
    var bar = document.getElementById('checklist-progress-bar');
    var txt = document.getElementById('checklist-progress-text');
    if (bar) bar.style.width = p + '%';
    if (txt) txt.textContent = progressText(state);
    if (panel) {
      panel.setAttribute('aria-valuenow', String(done));
      panel.setAttribute('aria-valuemax', String(ITEMS.length));
      panel.classList.toggle('all-done', done === ITEMS.length);
    }
    var doneCard = document.getElementById('chk-done-card');
    if (doneCard) doneCard.hidden = done !== ITEMS.length;
    return { done: done, pct: p };
  }

  function syncRowsFromState(state) {
    var boxes = document.querySelectorAll('#checklist-items-list input[type="checkbox"]');
    for (var i = 0; i < boxes.length; i++) {
      var idx = boxes[i].getAttribute('data-checklist-index');
      boxes[i].checked = !!state[idx];
      var row = boxes[i].closest('.chk-row');
      if (row) row.classList.toggle('done', !!state[idx]);
    }
  }

  function initPage() {
    var wrap = document.getElementById('checklist-items-list');
    if (!wrap) return;
    var state = readState();
    renderGroups(wrap, state);
    updateProgressUI(state);

    wrap.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!t || !t.getAttribute || t.getAttribute('data-checklist-index') === null) return;
      var idx = t.getAttribute('data-checklist-index');
      var st = readState();
      if (t.checked) st[idx] = true; else delete st[idx];
      writeState(st);
      var row = t.closest('.chk-row');
      if (row) row.classList.toggle('done', t.checked);
      var prog = updateProgressUI(st);
      if (prog.pct === 100 && root.CPNSApp && typeof root.CPNSApp.trackEvent === 'function') {
        root.CPNSApp.trackEvent('checklist_completed', { source: 'checklist' });
      }
    });

    /* CP-012: toggle intro "Selengkapnya" (pola .disc-btn di tryout.js) */
    var introBtn = document.getElementById('btn-intro-more');
    if (introBtn) {
      var introPanel = document.getElementById(introBtn.getAttribute('data-target'));
      introBtn.addEventListener('click', function () {
        var open = introBtn.getAttribute('aria-expanded') === 'true';
        introBtn.setAttribute('aria-expanded', String(!open));
        if (introPanel) introPanel.hidden = open;
      });
    }

    /* Info toggle per item (delegasi) */
    wrap.addEventListener('click', function (ev) {
      var btn = ev.target.closest && ev.target.closest('[data-chk-info]');
      if (!btn) return;
      var panel = document.getElementById('chk-info-' + btn.getAttribute('data-chk-info'));
      if (!panel) return;
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      panel.hidden = open;
    });

    /* Reset: dialog konfirmasi — progres tidak dihapus tanpa konfirmasi */
    var btnReset = document.getElementById('btn-reset-checklist');
    var dlg = document.getElementById('chk-reset-dialog');
    if (btnReset && dlg) {
      btnReset.addEventListener('click', function () {
        if (typeof dlg.showModal === 'function') dlg.showModal();
        else dlg.setAttribute('open', '');
      });
      var confirmBtn = dlg.querySelector('#btn-reset-confirm');
      var cancelBtn = dlg.querySelector('#btn-reset-cancel');
      if (cancelBtn) cancelBtn.addEventListener('click', function () {
        if (typeof dlg.close === 'function') dlg.close();
        else dlg.removeAttribute('open');
      });
      if (confirmBtn) confirmBtn.addEventListener('click', function () {
        resetState();
        if (typeof dlg.close === 'function') dlg.close();
        else dlg.removeAttribute('open');
        syncRowsFromState({});
        updateProgressUI({});
      });
    }

    /* Sinkron antar-tab (mis. centang di beranda kartu ringkas) */
    if (typeof root.addEventListener === 'function') {
      root.addEventListener('storage', function () {
        var st = readState();
        syncRowsFromState(st);
        updateProgressUI(st);
      });
    }
  }

  /* ================= Kartu ringkas beranda (index.html) ================= */

  function updateHomeCard() {
    var status = document.getElementById('checklist-card-status');
    if (status) {
      var state0 = readState();
      status.textContent = cardStatusText(state0);
      var bar = document.getElementById('checklist-card-bar');
      if (bar) bar.style.width = pct(state0) + '%';
      var btn = document.getElementById('btn-checklist-open');
      if (btn) btn.textContent = countDone(state0) === 0 ? 'Mulai' : 'Lanjutkan';
    }
    /* CP-015: deskripsi baris menu beranda ("3 dari 8 siap") + bar mini 4px */
    var sub = document.getElementById('feat-sub-checklist');
    if (sub) {
      var state = readState();
      var done = countDone(state);
      if (done > 0) {
        sub.textContent = done + ' dari 8 siap';
        var mini = document.getElementById('feat-checklist-bar');
        var fill = document.getElementById('feat-checklist-fill');
        if (mini) mini.hidden = false;
        if (fill) fill.style.width = pct(state) + '%';
      }
    }
  }

  function initHome() {
    if (!document.getElementById('checklist-card-status') &&
        !document.getElementById('feat-sub-checklist')) return;
    updateHomeCard();
    /* Kompat: tautan lama index.html#checklist → halaman checklist.html */
    if (root.location && root.location.hash === '#checklist' &&
        document.getElementById('checklist-legacy-anchor')) {
      root.location.replace('checklist.html');
    }
    if (typeof root.addEventListener === 'function') {
      root.addEventListener('storage', updateHomeCard);
    }
  }

  function init() {
    initPage();
    initHome();
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    ITEMS: ITEMS,
    GROUPS: GROUPS,
    GENERAL_ADVICE_LABEL: GENERAL_ADVICE_LABEL,
    ITEM_NOTES: ITEM_NOTES,
    GENERAL_ADVICE: GENERAL_ADVICE,
    readState: readState,
    writeState: writeState,
    resetState: resetState,
    countDone: countDone,
    pct: pct,
    progressText: progressText,
    cardStatusText: cardStatusText,
    renderGroups: renderGroups,
    updateProgressUI: updateProgressUI,
    initPage: initPage,
    initHome: initHome,
    init: init
  };
});

if (typeof document !== 'undefined') {
  var __cpnsChkBoot = function () {
    if (window.CPNSChecklist) window.CPNSChecklist.init();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', __cpnsChkBoot);
  } else {
    __cpnsChkBoot();
  }
}
