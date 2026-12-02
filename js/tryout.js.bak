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
    if (typeof document !== 'undefined' && document.getElementById('cat-exam-panel')) {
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

  function clampInt(v, lo, hi) {
    var n = parseInt(v, 10);
    if (isNaN(n)) return lo;
    return Math.min(hi, Math.max(lo, n));
  }

  function init(engine) {
    var state = { bank: [], answers: {}, idx: 0, timerId: null, remaining: DURATION_S, flagged: {}, startedAt: null };
    var $ = function (id) { return document.getElementById(id); };

    function fetchBank() {
      return fetch('data/skd-mini-bank.json').then(function (r) { return r.json(); });
    }

    function showPanel(id) {
      ['cat-intro-card', 'cat-exam-panel', 'cat-result-card', 'calc-skd-panel'].forEach(function (p) {
        var el = $(p);
        if (el) el.hidden = (p !== id);
      });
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
        b.setAttribute('aria-label', 'Soal nomor ' + (i + 1));
        if (state.answers[q.id] != null) b.classList.add('answered');
        if (state.flagged[q.id]) b.classList.add('flagged');
        if (i === state.idx) b.classList.add('current');
        b.addEventListener('click', function () { state.idx = i; renderQuestion(); });
        grid.appendChild(b);
      });
    }

    function renderQuestion() {
      var q = state.bank[state.idx];
      $('cat-question-counter').textContent = 'Soal ' + (state.idx + 1) + ' dari ' + state.bank.length;
      $('cat-subtest-badge').textContent = q.subtest;
      $('cat-question-text').textContent = q.id + '. ' + q.question;
      var box = $('cat-options-list');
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
      $('btn-flag-q').textContent = state.flagged[q.id] ? 'Ragu-Ragu ✓' : 'Ragu-Ragu';
      $('btn-prev-q').disabled = state.idx === 0;
      $('btn-next-q').disabled = state.idx === state.bank.length - 1;
      renderNav();
    }

    function tick() {
      state.remaining--;
      $('cat-timer').textContent = fmtClock(Math.max(state.remaining, 0));
      if (state.remaining <= 0) finish();
    }

    function start() {
      state.answers = {}; state.flagged = {}; state.idx = 0; state.remaining = DURATION_S;
      state.startedAt = new Date().toISOString();
      showPanel('cat-exam-panel');
      $('cat-timer').textContent = fmtClock(state.remaining);
      if (state.timerId) clearInterval(state.timerId);
      state.timerId = setInterval(tick, 1000);
      renderQuestion();
    }

    function finish() {
      if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
      var scores = scoreExam(state.bank, state.answers);
      var jalur = $('select-skd-jalur') ? $('select-skd-jalur').value : 'UMUM';
      var res = engine.evaluateSKDScore({ twk: scores.TWK, tiu: scores.TIU, tkp: scores.TKP, jalur: jalur });
      res.lulus = res.passed;
      showPanel('cat-result-card');
      $('cat-result-twk').textContent = String(scores.TWK);
      $('cat-result-tiu').textContent = String(scores.TIU);
      $('cat-result-tkp').textContent = String(scores.TKP);
      $('cat-result-total').textContent = String(scores.total);
      $('cat-result-status').textContent = res.lulus ? 'LULUS' : 'BELUM LULUS';
      $('cat-result-status').className = 'badge ' + (res.lulus ? 'badge-success' : 'badge-warning');
      $('cat-result-jalur').textContent = res.jalur;
      $('cat-result-note').textContent = res.summaryText || '';
      var rev = $('cat-result-review');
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
      trackEvent('tryout_finished', { source: 'tryout', total_questions: state.bank.length });
    }

    function runCalculator() {
      var s = {
        twk: clampInt($('input-score-twk').value, 0, 150),
        tiu: clampInt($('input-score-tiu').value, 0, 175),
        tkp: clampInt($('input-score-tkp').value, 0, 225)
      };
      s.jalur = $('select-skd-jalur').value;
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

    function runEligibility() {
      var r = engine.checkSKD2024Eligibility({
        sameNik: $('chk-same-nik').checked,
        sameEducationLevel: $('chk-same-edu').checked,
        passedAdmin2026: $('chk-passed-admin').checked,
        twk2024: clampInt($('input-score-twk').value, 0, 150),
        tiu2024: clampInt($('input-score-tiu').value, 0, 175),
        tkp2024: clampInt($('input-score-tkp').value, 0, 225),
        jalur: $('select-skd-jalur').value
      });
      var out = $('skd-2024-result');
      var badge = r.eligible
        ? '<span class="badge badge-success">ELEGIBLE</span> '
        : '<span class="badge badge-danger">BELUM ELEGIBLE</span> ';
      var reasons = (r.reasons || []).join('; ');
      out.innerHTML = badge + (reasons ? reasons + ' ' : '') + (r.warning || '');
      return r;
    }

    $('btn-start-cat').addEventListener('click', function () {
      fetchBank().then(function (d) { state.bank = d.soal; start(); });
    });
    $('btn-retry-cat').addEventListener('click', start);
    $('tab-mode-cat').addEventListener('change', function () { if (this.checked) showPanel('cat-intro-card'); });
    $('tab-mode-calc').addEventListener('change', function () { if (this.checked) showPanel('calc-skd-panel'); });
    $('btn-prev-q').addEventListener('click', function () { if (state.idx > 0) { state.idx--; renderQuestion(); } });
    $('btn-next-q').addEventListener('click', function () { if (state.idx < state.bank.length - 1) { state.idx++; renderQuestion(); } });
    $('btn-flag-q').addEventListener('click', function () {
      var q = state.bank[state.idx];
      state.flagged[q.id] = !state.flagged[q.id];
      renderQuestion();
    });
    $('btn-finish-cat').addEventListener('click', finish);
    $('btn-evaluate-pg').addEventListener('click', runCalculator);
    $('btn-check-2024').addEventListener('click', runEligibility);
  }

  /* ---- CP-007 trackEvent ringan: whitelist, tanpa PII ---- */
  var TRACK_EVENT_NAMES_TRYOUT = ['tryout_finished'];
  var TRACK_PROP_WHITELIST_TRYOUT = ['source', 'valid', 'total_questions', 'duration_seconds', 'item_count'];
  function trackEvent(name, props) {
    if (TRACK_EVENT_NAMES_TRYOUT.indexOf(name) === -1) return null;
    var clean = {};
    props = props || {};
    Object.keys(props).forEach(function (k) {
      if (TRACK_PROP_WHITELIST_TRYOUT.indexOf(k) === -1) return;
      var v = props[k];
      if (typeof v === 'number' || typeof v === 'boolean') clean[k] = v;
    });
    var evt = { name: name, props: clean, ts: Date.now() };
    if (typeof window !== 'undefined') {
      if (!window.__cpEvents) window.__cpEvents = [];
      window.__cpEvents.push(evt);
      if (typeof window.gtag === 'function') window.gtag('event', name, clean);
    }
    return evt;
  }

  return { init: init, scoreExam: scoreExam, fmtClock: fmtClock, LS_KEY: LS_KEY, DURATION_S: DURATION_S, trackEvent: trackEvent };
});

/* ---- CP-008 additive UI wiring (segmented control + disclosures). Tidak mengubah fungsi existing. ---- */
(function () {
  if (typeof document === 'undefined') return;
  function boot() {
    var segs = [document.getElementById('seg-cat'), document.getElementById('seg-calc')];
    var radios = [document.getElementById('tab-mode-cat'), document.getElementById('tab-mode-calc')];
    function select(i) {
      segs.forEach(function (s, j) {
        if (!s) return;
        s.setAttribute('aria-selected', j === i ? 'true' : 'false');
        s.tabIndex = j === i ? 0 : -1;
      });
      if (radios[i]) { radios[i].checked = true; radios[i].dispatchEvent(new Event('change', { bubbles: true })); }
    }
    segs.forEach(function (s, i) {
      if (!s) return;
      s.addEventListener('click', function () { select(i); });
      s.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          var n = (i + (e.key === 'ArrowRight' ? 1 : segs.length - 1)) % segs.length;
          select(n); segs[n].focus();
        }
      });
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
