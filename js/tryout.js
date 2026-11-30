/* CPNS Kita — CP-004 Mini TryOut CAT SKD (client-side, 0 KV write).
 * Sumber skor: Passing Grade KepmenPANRB 674/2026 via js/cpns-engine.js.
 * Bank soal: data/skd-mini-bank.json (30 soal orisinal, 9 TWK / 10 TIU / 11 TKP).
 * UMD-ish: global window.CPNSTryout; CommonJS utk Node/vitest.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CPNSTryout = factory();
    if (typeof document !== 'undefined' && document.getElementById('panel-exam')) {
      document.addEventListener('DOMContentLoaded', function () { root.CPNSTryout.init(root.CPNSEngine); });
    }
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LS_KEY = 'cp_last_skd_v1';
  var DURATION_S = 27 * 60; // 27:00

  function scaleSubtest(subtest, correct, total) {
    // Skala penuh: TWK 150, TIU 175, TKP 225 (proporsional banyak soal)
    var max = { TWK: 150, TIU: 175, TKP: 225 }[subtest];
    return Math.round((correct / total) * max);
  }

  function scoreExam(bank, answers) {
    var agg = { TWK: { correct: 0, total: 0, tkpSum: 0, tkpMax: 0 } };
    bank.forEach(function (q) {
      var a = answers[q.id];
      agg[q.subtest] = agg[q.subtest] || { correct: 0, total: 0, tkpSum: 0, tkpMax: 0 };
      agg[q.subtest].total++;
      if (q.subtest === 'TKP') agg.TKP.tkpMax += 5;
      if (!a) return;
      if (q.subtest === 'TKP') {
        var opt = q.options.filter(function (o) { return o.key === a; })[0];
        if (opt) { agg.TKP.tkpSum += opt.score; }
      } else if (a === q.options.filter(function (o) { return o.score === 5; })[0].key) {
        agg[q.subtest].correct++;
      }
    });
    var twk = scaleSubtest('TWK', agg.TWK.correct, agg.TWK.total);
    var tiu = scaleSubtest('TIU', agg.TIU.correct, agg.TIU.total);
    var tkp = agg.TKP.tkpMax ? Math.round((agg.TKP.tkpSum / agg.TKP.tkpMax) * 225) : 0;
    return { TWK: twk, TIU: tiu, TKP: tkp, total: twk + tiu + tkp };
  }

  function fmtClock(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function init(engine) {
    var state = { bank: [], answers: {}, idx: 0, timerId: null, remaining: DURATION_S, flagged: {}, startedAt: null };
    var $ = function (id) { return document.getElementById(id); };

    function fetchBank() {
      return fetch('data/skd-mini-bank.json').then(function (r) { return r.json(); });
    }

    function renderNav() {
      var grid = $('cat-nav-grid');
      grid.innerHTML = '';
      state.bank.forEach(function (q, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.id = 'nav-q-' + q.id;
        b.className = 'cat-nav-btn';
        b.textContent = String(i + 1);
        if (state.answers[q.id] != null) b.classList.add('answered');
        if (state.flagged[q.id]) b.classList.add('flagged');
        if (i === state.idx) b.classList.add('current');
        b.addEventListener('click', function () { state.idx = i; renderQuestion(); });
        grid.appendChild(b);
      });
    }

    function renderQuestion() {
      var q = state.bank[state.idx];
      $('exam-progress-label').textContent = 'Soal ' + (state.idx + 1) + ' dari ' + state.bank.length;
      $('exam-subtest').textContent = q.subtest;
      $('exam-question-text').textContent = q.id + '. ' + q.question;
      var box = $('exam-options');
      box.innerHTML = '';
      q.options.forEach(function (o) {
        var label = document.createElement('label');
        label.className = 'exam-option';
        var input = document.createElement('input');
        input.type = 'radio';
        input.name = 'opt-q' + q.id;
        input.id = 'opt-' + q.id + '-' + o.key;
        input.value = o.key;
        input.checked = state.answers[q.id] === o.key;
        input.addEventListener('change', function () { state.answers[q.id] = o.key; renderNav(); });
        label.appendChild(input);
        label.appendChild(document.createTextNode(' ' + o.key + '. ' + o.text));
        box.appendChild(label);
      });
      renderNav();
    }

    function tick() {
      state.remaining--;
      $('exam-timer').textContent = fmtClock(Math.max(state.remaining, 0));
      if (state.remaining <= 0) finish();
    }

    function start() {
      state.answers = {}; state.flagged = {}; state.idx = 0; state.remaining = DURATION_S;
      state.startedAt = new Date().toISOString();
      $('card-intro').hidden = true;
      $('panel-result').hidden = true;
      $('panel-exam').hidden = false;
      $('exam-timer').textContent = fmtClock(state.remaining);
      if (state.timerId) clearInterval(state.timerId);
      state.timerId = setInterval(tick, 1000);
      renderQuestion();
    }

    function finish() {
      if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
      var scores = scoreExam(state.bank, state.answers);
      var jalur = $('calc-jalur') ? $('calc-jalur').value : 'UMUM';
      var res = engine.evaluateSKDScore({ twk: scores.TWK, tiu: scores.TIU, tkp: scores.TKP, jalur: jalur });
      res.lulus = res.passed;
      res.gaps = res.summaryText.match(/kurang [^.;]+/g) || [];
      $('panel-exam').hidden = true;
      $('panel-result').hidden = false;
      $('result-twk').textContent = String(scores.TWK);
      $('result-tiu').textContent = String(scores.TIU);
      $('result-tkp').textContent = String(scores.TKP);
      $('result-total').textContent = String(scores.total);
      $('result-status').textContent = res.lulus ? 'LULUS' : 'BELUM LULUS';
      $('result-status').className = 'badge ' + (res.lulus ? 'badge-success' : 'badge-warning');
      $('result-jalur').textContent = res.jalur;
      $('result-gap').textContent = res.gaps.length
        ? 'Belum lolos: ' + res.gaps.join(', ')
        : 'Semua batas Passing Grade terpenuhi.';
      var rev = $('result-review');
      rev.innerHTML = '';
      state.bank.forEach(function (q, i) {
        var a = state.answers[q.id] || '-';
        var right = q.options.filter(function (o) { return o.score === 5; })[0].key;
        var row = document.createElement('div');
        row.className = 'breakdown-row';
        var sp = document.createElement('span');
        sp.textContent = 'Soal ' + (i + 1) + ' (' + q.subtest + ') jawabanmu: ' + a + ' · kunci: ' + right;
        var badge = document.createElement('span');
        badge.className = 'badge ' + (a === right ? 'badge-success' : 'badge-warning');
        badge.textContent = a === right ? 'Benar' : 'Salah/Kosong';
        row.appendChild(sp); row.appendChild(badge);
        rev.appendChild(row);
        var ex = document.createElement('p');
        ex.textContent = q.explanation;
        rev.appendChild(ex);
      });
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({
          finishedAt: new Date().toISOString(), startedAt: state.startedAt,
          scores: scores, lulus: res.lulus, jalur: res.jalur, answers: state.answers
        }));
      } catch (e) { /* localStorage tidak tersedia: tetap lanjut, 0 KV write */ }
    }

    function runCalculator() {
      var s = {
        TWK: Math.max(0, Math.min(150, Number($('calc-twk').value) || 0)),
        TIU: Math.max(0, Math.min(175, Number($('calc-tiu').value) || 0)),
        TKP: Math.max(0, Math.min(225, Number($('calc-tkp').value) || 0))
      };
      s.total = s.TWK + s.TIU + s.TKP;
      s.jalur = $('calc-jalur').value;
      var res = engine.evaluateSKDScore(s);
      $('calc-result').textContent = res.summaryText;
    }

    function runEligibility() {
      var bd = $('calc-birthdate').value;
      var ageOk = false;
      if (bd) {
        var b = new Date(bd);
        var cutoff = new Date('2026-12-01');
        var age = cutoff.getFullYear() - b.getFullYear();
        var mm = cutoff.getMonth() - b.getMonth();
        if (mm < 0 || (mm === 0 && cutoff.getDate() < b.getDate())) age--;
        ageOk = age >= 16;
      }
      var problems = [];
      if (!ageOk) problems.push('usia belum 16 tahun per 1 Desember 2026');
      var r = engine.checkSKD2024Eligibility({
        sameNik: $('calc-tick-nik').checked,
        sameEducationLevel: $('calc-tick-jenjang').checked,
        passedAdmin2026: $('calc-tick-administrasi').checked && $('calc-tick-skdbelum').checked,
        jalur: $('calc-jalur').value
      });
      problems = problems.concat(r.reasons);
      var line = 'Eligibilitas SKD 2024: ' + (problems.length === 0 ? 'ELEGIBLE' : 'BELUM ELEGIBLE — ' + problems.join('; '));
      line += ' ' + r.warning;
      $('eligibility-result').textContent = line;
    }

    $('btn-start-exam').addEventListener('click', function () {
      fetchBank().then(function (d) { state.bank = d.soal; start(); });
    });
    $('btn-retry').addEventListener('click', start);
    $('btn-open-calculator').addEventListener('click', function () { $('panel-calculator').hidden = false; });
    $('btn-prev').addEventListener('click', function () { if (state.idx > 0) { state.idx--; renderQuestion(); } });
    $('btn-next').addEventListener('click', function () { if (state.idx < state.bank.length - 1) { state.idx++; renderQuestion(); } });
    $('btn-flag').addEventListener('click', function () {
      var q = state.bank[state.idx];
      state.flagged[q.id] = !state.flagged[q.id];
      renderNav();
    });
    $('btn-finish').addEventListener('click', finish);
    $('btn-calc-evaluate').addEventListener('click', runCalculator);
    $('btn-calc-eligibility').addEventListener('click', runEligibility);
  }

  return { init: init, scoreExam: scoreExam, fmtClock: fmtClock, LS_KEY: LS_KEY, DURATION_S: DURATION_S };
});
