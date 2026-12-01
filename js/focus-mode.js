/* CP-010 — Focus Mode Layar Ujian Mini CAT + mirror state.
 * Kode 100% TAMBAHAN: tidak mengubah js/tryout.js, cpns-engine.js, timer, penilaian,
 * atau ID/fungsi lama. Membaca state dari #cat-nav-grid / #cat-timer / #cat-question-counter
 * / #cat-subtest-badge yang dirender tryout.js, lalu memirror ke elemen CP-010.
 * UMD-ish: global window.CPNSFocusMode; CommonJS untuk Vitest.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CPNSFocusMode = factory();
    if (typeof document !== 'undefined' && document.getElementById('cat-exam-panel')) {
      var boot = function () { root.CPNSFocusMode.boot(root.CPNSFocusMode); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
      else boot();
    }
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Fungsi murni (diuji Vitest) ---------- */

  var SUBTEST_FULL = {
    TWK: 'Tes Wawasan Kebangsaan',
    TIU: 'Tes Intelegensia Umum',
    TKP: 'Tes Karakteristik Pribadi'
  };

  function subtestFullName(code) {
    var c = String(code || '').trim().toUpperCase();
    return SUBTEST_FULL[c] ? c + ' · ' + SUBTEST_FULL[c] : String(code || '');
  }

  // "27:00" / "5:00" / "0:59" -> detik
  function parseClock(text) {
    var m = /^\s*(\d+)\s*:\s*(\d{1,2})\s*$/.exec(String(text || ''));
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }

  // Ambang warna timer CP-010: <=5:00 amber, <=1:00 merah, selainnya netral.
  function timerTone(sec) {
    if (sec == null) return 'neutral';
    if (sec <= 60) return 'red';
    if (sec <= 300) return 'amber';
    return 'neutral';
  }

  // nodes: [{ answered, flagged, current }] (boolean) dari tombol #cat-nav-grid.
  function gridStats(nodes) {
    var st = { answered: 0, flagged: 0, blank: 0, current: 0, total: 0 };
    (nodes || []).forEach(function (n) {
      st.total++;
      if (n.current) st.current++;
      if (n.answered) st.answered++;
      else st.blank++;
      if (n.flagged) st.flagged++;
    });
    return st;
  }

  function sheetSummaryText(st) {
    return 'Terjawab ' + st.answered + ' · Ragu-ragu ' + st.flagged + ' · Kosong ' + st.blank;
  }

  function confirmText(st) {
    return 'Masih ada ' + st.blank + ' soal kosong dan ' + st.flagged + ' ragu-ragu. Yakin selesai?';
  }

  // "Soal 15 dari 30" -> { n: 15, total: 30 }
  function parseCounter(text) {
    var m = /Soal\s+(\d+)\s+dari\s+(\d+)/.exec(String(text || ''));
    if (!m) return null;
    return { n: parseInt(m[1], 10), total: parseInt(m[2], 10) };
  }

  /* ---------- Runtime browser (mirror & interaksi) ---------- */

  function boot(FM) {
    FM = FM || module.exports && {} || {};
    var $ = function (id) { return document.getElementById(id); };
    var state = { active: false, forceFinish: false, announced: {}, lastTone: null, lastQ: null };

    function navButtons() {
      var grid = $('cat-nav-grid');
      return grid ? Array.prototype.slice.call(grid.querySelectorAll('button')) : [];
    }

    function navStats() {
      return gridStats(navButtons().map(function (b) {
        return {
          answered: b.classList.contains('answered'),
          flagged: b.classList.contains('flagged'),
          current: b.classList.contains('current')
        };
      }));
    }

    /* --- enter/exit focus mode --- */
    function enterFocus() {
      if (state.active) return;
      state.active = true;
      state.announced = {};
      document.body.classList.add('exam-focus');
      $('exam-topbar').hidden = false;
      window.scrollTo(0, 0);
      mirror();
    }

    function exitFocus(timeout) {
      if (!state.active) return;
      state.active = false;
      document.body.classList.remove('exam-focus');
      closeSheet();
      closeConfirm();
      $('exam-topbar').hidden = true;
      if (timeout) {
        var n = $('exam-timeout-notice');
        n.hidden = false;
        try { n.scrollIntoView({ block: 'center' }); } catch (e) { /* lama */ }
      }
    }

    /* --- mirror per detik/polling ringan --- */
    function mirror() {
      var counter = $('cat-question-counter');
      var timer = $('cat-timer');
      var badge = $('cat-subtest-badge');
      if (counter) $('exam-counter').textContent = counter.textContent;
      if (timer) {
        var txt = timer.textContent;
        $('exam-timer').textContent = txt;
        var sec = parseClock(txt);
        var tone = timerTone(sec);
        var el = $('exam-timer');
        el.classList.remove('tone-neutral', 'tone-amber', 'tone-red');
        el.classList.add('tone-' + tone);
        // aria-live HANYA di 2 momen: tepat 5:00 dan 1:00
        if (sec === 300 && !state.announced.m5) { state.announced.m5 = true; $('exam-live').textContent = 'Waktu tersisa 5 menit'; }
        if (sec === 60 && !state.announced.m1) { state.announced.m1 = true; $('exam-live').textContent = 'Waktu tersisa 1 menit'; }
      }
      if (badge) $('exam-subtest-chip').textContent = subtestFullName(badge.textContent);
      var st = navStats();
      var c = parseCounter(counter ? counter.textContent : '');
      var total = c ? c.total : st.total;
      var pct = total ? Math.round((st.answered / total) * 100) : 0;
      $('exam-progress-fill').style.width = pct + '%';
      $('exam-progress-fill').setAttribute('aria-valuenow', String(pct));
      // Label "Selesai" pada tombol Berikutnya di soal terakhir (kode BARU; fungsi lama tetap)
      var next = $('btn-next-q');
      if (next && c) {
        var isLast = c.total > 0 && c.n === c.total;
        var want = isLast ? 'Selesai' : 'Berikutnya \u2192';
        if (next.dataset.fmLabel !== want) {
          next.textContent = want;
          next.dataset.fmLabel = want;
          if (isLast) next.removeAttribute('disabled');
        }
        if (isLast && next.disabled) next.removeAttribute('disabled');
      }
      // aria-pressed Ragu-ragu (mirror flag soal aktif)
      var flagBtn = $('btn-flag-q');
      if (flagBtn) {
        var cur = navButtons().filter(function (b) { return b.classList.contains('current'); })[0];
        var pressed = cur ? cur.classList.contains('flagged') : false;
        if (flagBtn.getAttribute('aria-pressed') !== String(pressed)) flagBtn.setAttribute('aria-pressed', String(pressed));
      }
      if (!$('exam-sheet').hidden) syncSheet();
      // Bar hasil full name
      if (!$('cat-result-card').hidden) {
        [['twk', 150], ['tiu', 175], ['tkp', 225]].forEach(function (p) {
          var vEl = $('cat-result-' + p[0]);
          var v = vEl ? parseInt(vEl.textContent, 10) || 0 : 0;
          var fill = $('exam-bar-' + p[0] + '-fill');
          var val = $('exam-bar-' + p[0] + '-val');
          if (fill) fill.style.width = Math.round((v / p[1]) * 100) + '%';
          if (val) val.textContent = String(v);
        });
      }
    }

    /* --- bottom sheet daftar soal --- */
    function buildSheet() {
      var grid = $('exam-sheet-grid');
      grid.innerHTML = '';
      navButtons().forEach(function (b, i) {
        var s = document.createElement('button');
        s.type = 'button';
        s.className = 'sheet-num';
        s.textContent = String(i + 1);
        s.dataset.idx = String(i);
        syncSheetBtn(s, b);
        grid.appendChild(s);
      });
      syncSheet();
    }

    function syncSheetBtn(s, b) {
      s.classList.remove('answered', 'flagged', 'blank', 'current');
      s.classList.add(b.classList.contains('answered') ? 'answered' : 'blank');
      if (b.classList.contains('flagged')) s.classList.add('flagged');
      if (b.classList.contains('current')) s.classList.add('current');
      var lbl = 'Soal nomor ' + s.textContent;
      if (b.classList.contains('flagged')) lbl += ' (ragu-ragu)';
      else if (b.classList.contains('answered')) lbl += ' (terjawab)';
      else lbl += ' (kosong)';
      s.setAttribute('aria-label', lbl);
    }

    function syncSheet() {
      var buttons = navButtons();
      var nums = $('exam-sheet-grid').querySelectorAll('.sheet-num');
      buttons.forEach(function (b, i) { if (nums[i]) syncSheetBtn(nums[i], b); });
      $('exam-sheet-summary').textContent = sheetSummaryText(navStats());
    }

    function openSheet() {
      buildSheet();
      $('exam-sheet').hidden = false;
      $('exam-sheet-close').focus();
    }

    function closeSheet() {
      if ($('exam-sheet').hidden) return;
      $('exam-sheet').hidden = true;
      var back = $('exam-sheet-open');
      if (back && state.active) back.focus();
    }

    // Tap nomor = klik tombol nomor terkait di #cat-nav-grid (delegate)
    $('exam-sheet-grid').addEventListener('click', function (e) {
      var btn = e.target.closest('.sheet-num');
      if (!btn) return;
      var target = navButtons()[parseInt(btn.dataset.idx, 10)];
      if (target) { target.click(); closeSheet(); }
    });

    $('exam-sheet-open').addEventListener('click', openSheet);
    $('exam-sheet-close').addEventListener('click', closeSheet);
    $('exam-sheet').querySelector('.exam-sheet-backdrop').addEventListener('click', closeSheet);
    $('exam-finish-btn').addEventListener('click', function () {
      var f = $('btn-finish-cat');
      if (f) f.click();
    });

    /* --- dialog konfirmasi Selesai: intercept fase capture --- */
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('#btn-finish-cat') : null;
      if (!b || !state.active) return;
      if (state.forceFinish) { state.forceFinish = false; return; } // jalankan aksi asli
      var st = navStats();
      if (st.blank + st.flagged === 0) return; // semua terjawab -> langsung
      e.preventDefault();
      e.stopPropagation();
      $('exam-confirm-text').textContent = confirmText(st);
      $('exam-confirm').hidden = false;
      $('exam-confirm-cancel').focus();
    }, true);

    function closeConfirm() {
      if ($('exam-confirm').hidden) return;
      $('exam-confirm').hidden = true;
    }

    $('exam-confirm-cancel').addEventListener('click', function () {
      closeConfirm();
      var back = $('exam-finish-btn');
      if (back && state.active) back.focus();
    });
    $('exam-confirm-yes').addEventListener('click', function () {
      closeConfirm();
      state.forceFinish = true;
      var f = $('btn-finish-cat');
      if (f) f.click();
    });

    // Selesai di soal terakhir: tombol Berikutnya berlabel "Selesai" memicu alur finish lama
    $('btn-next-q').addEventListener('click', function () {
      var c = parseCounter($('cat-question-counter').textContent);
      if (!c || !state.active) return;
      if (c.n === c.total) {
        var f = $('btn-finish-cat');
        if (f) f.click();
      }
    });

    /* --- deteksi mulai/selesai ujian ---
     * Panel ujian tampil -> fokus mode aktif (bank soal di-fetch async oleh tryout.js) */
    setInterval(function () {
      var exam = $('cat-exam-panel');
      var result = $('cat-result-card');
      if (!state.active && exam && !exam.hidden && result && result.hidden) enterFocus();
      if (state.active && result && !result.hidden) {
        var t = $('cat-timer') ? $('cat-timer').textContent : '';
        exitFocus(parseClock(t) === 0);
      }
    }, 200);

    /* --- Esc + focus trap untuk sheet & dialog --- */
    function trap(containerId, onClose) {
      document.addEventListener('keydown', function (e) {
        var box = $(containerId);
        if (!box || box.hidden) return;
        if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
        if (e.key !== 'Tab') return;
        var f = Array.prototype.filter.call(box.querySelectorAll('button, [href], input, select, textarea'), function (el) {
          return !el.disabled && el.offsetParent !== null;
        });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });
    }
    trap('exam-sheet', closeSheet);
    trap('exam-confirm', function () { $('exam-confirm-cancel').click(); });

    /* --- beforeunload saat ujian berjalan (kode BARU, tanpa penyimpanan baru) --- */
    window.addEventListener('beforeunload', function (e) {
      if (state.active && $('cat-result-card').hidden) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    /* --- enhance opsi: lencana huruf + centang (markup tambahan di atas render lama) --- */
    var optBox = $('cat-options-list');
    optBox.setAttribute('role', 'radiogroup');
    optBox.setAttribute('aria-label', 'Pilihan jawaban');
    function enhanceOptions() {
      Array.prototype.forEach.call(optBox.querySelectorAll('label.exam-option'), function (label) {
        if (label.dataset.fmEnhanced) return;
        label.dataset.fmEnhanced = '1';
        var input = label.querySelector('input[type="radio"]');
        var node = input ? input.nextSibling : label.firstChild;
        if (!node || node.nodeType !== 3) return;
        var m = /^\s*([A-E])\.\s*(.*)$/.exec(node.textContent);
        if (!m) return;
        var badge = document.createElement('span');
        badge.className = 'opt-letter';
        badge.textContent = m[1];
        var txt = document.createElement('span');
        txt.className = 'opt-text';
        txt.textContent = m[2];
        var check = document.createElement('span');
        check.className = 'opt-check';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = '\u2713';
        label.removeChild(node);
        label.appendChild(badge);
        label.appendChild(txt);
        label.appendChild(check);
      });
    }
    var optMo = new MutationObserver(function () {
      optMo.disconnect();
      enhanceOptions();
      optMo.observe(optBox, { childList: true, subtree: false });
    });
    optMo.observe(optBox, { childList: true, subtree: false });
    enhanceOptions();

    /* --- polling ringan mirror (timer tryout.js menulis tiap 1 dtk) --- */
    setInterval(mirror, 250);

    FM.__test = { enterFocus: enterFocus, exitFocus: exitFocus, mirror: mirror, navStats: navStats };
    return FM;
  }

  return {
    SUBTEST_FULL: SUBTEST_FULL,
    subtestFullName: subtestFullName,
    parseClock: parseClock,
    timerTone: timerTone,
    gridStats: gridStats,
    sheetSummaryText: sheetSummaryText,
    confirmText: confirmText,
    parseCounter: parseCounter,
    boot: boot
  };
});
