/* CPNS Kita — Cek PG & SKD 2024 (client-side, 0 KV write).
 * CP-032: kalkulator passing grade & cek kelayakan SKD 2024 dipindah dari
 * tab tryout.html ke halaman cek-skd.html. Rumus tidak berubah — sumber skor:
 * js/cpns-engine.js (evaluateSKDScore / checkSKD2024Eligibility).
 * Input skor terakhir juga dibaca/ditulis ke localStorage cp_last_skd_v1.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CPNSCekSKD = factory();
    if (typeof document !== 'undefined' && document.getElementById('calc-skd-panel')) {
      document.addEventListener('DOMContentLoaded', function () { root.CPNSCekSKD.init(root.CPNSEngine); });
    }
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LS_KEY = 'cp_last_skd_v1';

  function $(id) { return document.getElementById(id); }

  function clampInt(v, min, max) {
    var n = parseInt(String(v == null ? 0 : v).replace(/[^\d-]/g, ''), 10);
    if (isNaN(n)) n = 0;
    return Math.min(max, Math.max(min, n));
  }

  function readScores() {
    return {
      twk: clampInt($('input-score-twk').value, 0, 150),
      tiu: clampInt($('input-score-tiu').value, 0, 175),
      tkp: clampInt($('input-score-tkp').value, 0, 225),
      jalur: $('select-skd-jalur').value
    };
  }

  function runCalculator(engine) {
    var s = readScores();
    var res = engine.evaluateSKDScore(s);
    var gaps = res.gaps || {};
    var gapTxt = '';
    ['twk', 'tiu', 'tkp'].forEach(function (k) {
      if (gaps[k] < 0) gapTxt += ' · ' + k.toUpperCase() + ' kurang ' + Math.abs(gaps[k]) + ' poin';
    });
    var out = $('skd-pg-result');
    out.innerHTML = '<span class="badge ' + (res.passed ? 'badge-success' : 'badge-danger') + '">' +
      (res.passed ? 'LULUS' : 'TIDAK LULUS') + '</span> ' + (res.summaryText || '') + gapTxt;
    return res;
  }

  function runEligibility(engine) {
    var s = readScores();
    var r = engine.checkSKD2024Eligibility({
      sameNik: $('chk-same-nik').checked,
      sameEducationLevel: $('chk-same-edu').checked,
      passedAdmin2026: $('chk-passed-admin').checked,
      twk2024: s.twk,
      tiu2024: s.tiu,
      tkp2024: s.tkp,
      jalur: s.jalur
    });
    var out = $('skd-2024-result');
    var badge = r.eligible
      ? '<span class="badge badge-success">ELIGIBLE</span> '
      : '<span class="badge badge-danger">BELUM ELIGIBLE</span> ';
    var reasons = (r.reasons || []).join('; ');
    out.innerHTML = badge + (reasons ? reasons + ' ' : '') + (r.warning || '');
    return r;
  }

  function saveLastInput(s) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        twk: s.twk, tiu: s.tiu, tkp: s.tkp, jalur: s.jalur, savedAt: Date.now()
      }));
    } catch (e) { /* penyimpanan lokal penuh / dinonaktifkan — abaikan */ }
  }

  function init(engine) {
    if (!engine || !$('calc-skd-panel')) return;
    $('btn-evaluate-pg').addEventListener('click', function () {
      runCalculator(engine);
      saveLastInput(readScores());
    });
    $('btn-check-2024').addEventListener('click', function () {
      runEligibility(engine);
      saveLastInput(readScores());
    });
  }

  return {
    init: init, runCalculator: runCalculator, runEligibility: runEligibility, LS_KEY: LS_KEY
  };
});
