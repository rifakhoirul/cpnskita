/* CPNS Kita — Mini Tryout CAT SKD (client-side, 0 KV write).
 * Sumber skor: Passing Grade KepmenPANRB 674/2026 via js/cpns-engine.js.
 * Bank soal: data/skd-mini-bank.json (30 soal orisinal, 9 TWK / 10 TIU / 11 TKP).
 * Arsitektur UI: SATU state (answers/flags/current) + render() tunggal.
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
  var LS_DONE_KEY = 'cp_tryout_done_v1'; // CP-020: penanda boolean "pernah menyelesaikan 1 set"
  var LS_HISTORY_KEY = 'cp_tryout_history_v1'; // Multi-paket: skor terakhir per paket {pkgId: {scores, lulus, finishedAt}}
  var LS_LICENSE_KEY = 'cp_license_code_v1';
  var LIC_RE = /^CP-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
  var DURATION_S = 27 * 60; // 27:00 (durasi paket mini; paket lain mengikuti manifest)
  var DEFAULT_PACKAGE_ID = 'mini-2026';
  var PASSING_UMUM = { TWK: 65, TIU: 80, TKP: 166 }; // KepmenPANRB 674/2026 jalur umum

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

  var SUBTEST_FULL = {
    TWK: 'Tes Wawasan Kebangsaan',
    TIU: 'Tes Intelegensia Umum',
    TKP: 'Tes Karakteristik Pribadi'
  };

  // Ringkasan status dari state — SATU rumus, dipakai top bar, sheet, dan dialog Selesai.
  function summarize(bank, answers, flags) {
    var st = { answered: 0, flagged: 0, blank: 0, total: bank.length };
    bank.forEach(function (q) {
      var a = answers[q.id];
      if (a != null) st.answered++; else st.blank++;
      if (flags[q.id]) st.flagged++;
    });
    return st;
  }

  function init(engine) {
    var state = { bank: [], answers: {}, flags: {}, idx: 0, timerId: null, remaining: DURATION_S, startedAt: null, finished: false, packages: [], pkg: null };
    var $ = function (id) { return document.getElementById(id); };

    fetchManifest().then(function (m) {
      state.packages = (m && m.packages) || [];
      renderPackages();
    }).catch(function () { /* manifest gagal: kartu intro default tetap ada */ });

    function fetchBank(file) {
      return fetch(file).then(function (r) { return r.json(); });
    }

    /* ---------------- Multi-paket: manifest, riwayat, kartu paket ---------------- */

    function readHistory() {
      try { return JSON.parse(localStorage.getItem(LS_HISTORY_KEY) || '{}') || {}; }
      catch (e) { return {}; }
    }

    function saveHistory(pkgId, scores, lulus) {
      try {
        var h = readHistory();
        h[pkgId] = { scores: scores, lulus: lulus, finishedAt: new Date().toISOString() };
        localStorage.setItem(LS_HISTORY_KEY, JSON.stringify(h));
      } catch (e) { /* storage tidak tersedia: riwayat dilewati */ }
    }

    function fetchManifest() {
      return fetch('data/skd-packages.json').then(function (r) { return r.json(); });
    }

    function renderPackages() {
      var list = $('tryout-package-list');
      if (!list) return;
      list.innerHTML = '';
      var history = readHistory();
      state.packages.forEach(function (pkg, i) {
        var card = document.createElement('div');
        card.className = 'card pkg-card';
        card.id = 'pkg-card-' + pkg.id;
        var h = document.createElement('h3');
        h.textContent = pkg.title;
        card.appendChild(h);
        var chips = document.createElement('div');
        chips.className = 'chips';
        [['questions', pkg.questions + ' soal'], ['durationMin', pkg.durationMin + ' menit']].forEach(function (p) {
          var c = document.createElement('span');
          c.className = 'chip';
          c.textContent = p[1];
          chips.appendChild(c);
        });
        if (pkg.badge) {
          var b = document.createElement('span');
          b.className = 'badge badge-warning';
          b.textContent = pkg.badge;
          chips.appendChild(b);
        }
        card.appendChild(chips);
        var sum = document.createElement('p');
        sum.className = 'pkg-summary';
        sum.textContent = pkg.summary;
        card.appendChild(sum);
        var his = history[pkg.id];
        var histRow = document.createElement('div');
        histRow.className = 'pkg-history';
        if (his && his.scores) {
          histRow.innerHTML = '<span class="label">Skor terakhir: ' + his.scores.total + '/550</span> <span class="badge ' +
            (his.lulus ? 'badge-success' : 'badge-warning') + '">' + (his.lulus ? 'LULUS' : 'BELUM LULUS') + '</span>';
        } else {
          histRow.innerHTML = '<span class="label">Belum pernah dikerjakan</span>';
        }
        card.appendChild(histRow);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-block pkg-start-btn';
        btn.dataset.pkgId = pkg.id;
        btn.textContent = 'Mulai Paket';
        if (i === 0) btn.id = 'btn-start-cat'; /* kompatibilitas test lama: tombol paket pertama */
        btn.addEventListener('click', function () { startPackage(pkg.id); });
        card.appendChild(btn);
        list.appendChild(card);
      });
    }

    /* Tampilkan layar pemilihan paket: list muncul lagi + riwayat terbaru */
    function showPackageListView() {
      var list = $('tryout-package-list');
      var intro = $('cat-intro-card');
      var pc = $('pro-offer-card'); if (pc) pc.hidden = true;
      if (list) { list.hidden = false; renderPackages(); } /* riwayat skor terbaru */
      if (intro) intro.hidden = false;
      showExamChrome();
      var calc = $('calc-skd-panel'); /* CP-024: pastikan panel kalkulator tersembunyi saat kembali ke tab CAT */
      if (calc) calc.hidden = true;
      showPanel('cat-intro-card'); /* state eksklusif: exam & result panel tersembunyi */
    }

    function startPackage(pkgId) {
      var pkg = null;
      state.packages.forEach(function (p) { if (p.id === pkgId) pkg = p; });
      if (!pkg) pkg = state.packages[0];
      state.pkg = pkg;
      var pc = $('pro-offer-card'); if (pc) pc.hidden = true;
      fetchBank(pkg.file).then(function (d) {
        state.bank = d.soal;
        start();
      }).catch(function () { /* bank gagal dimuat: tetap di layar intro */ });
    }

    function showPanel(id) {
      ['cat-intro-card', 'cat-exam-panel', 'cat-result-card', 'calc-skd-panel'].forEach(function (p) {
        var el = $(p);
        if (el) el.hidden = (p !== id);
      });
    }

    /* CP-020: kartu penawaran Pro — hanya setelah 1 set selesai (flag LS) & belum Pro */
    function renderProOffer() {
      var card = $('pro-offer-card');
      if (!card) return;
      var done = false, lic = null;
      try {
        done = localStorage.getItem(LS_DONE_KEY) === 'true';
        lic = localStorage.getItem(LS_LICENSE_KEY);
      } catch (e) { /* storage tidak tersedia: kartu tetap disembunyikan */ }
      var isPro = !!(lic && LIC_RE.test(lic));
      card.hidden = !(done && !isPro);
      var price = card.querySelector('.pro-offer-price');
      if (price && price.textContent.indexOf('Rp 29.000') === -1) {
        price.insertBefore(document.createTextNode('Rp 29.000 '), price.firstChild);
      }
    }

    /* ---------------- render(): satu fungsi, semua tampilan dari state ---------------- */

    function render() {
      if (!state.bank.length) return;
      renderQuestion();
      renderTopbar();
      renderSheet();
    }

    function renderQuestion() {
      var q = state.bank[state.idx];
      $('cat-question-counter').textContent = 'Soal ' + (state.idx + 1) + ' dari ' + state.bank.length;
      $('cat-subtest-badge').textContent = q.subtest;
      $('cat-question-text').textContent = (state.idx + 1) + '. ' + q.question;
      renderQuestionFigure(q);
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
        input.addEventListener('change', function () {
          state.answers[q.id] = o.key;
          render(); // grid + progres + ringkasan ikut berubah
        });
        label.appendChild(input);
        label.appendChild(document.createTextNode(' ' + o.key + '. ' + o.text));
        box.appendChild(label);
      });
      enhanceOptions(box);
      var flagBtn = $('btn-flag-q');
      flagBtn.setAttribute('aria-pressed', state.flags[q.id] ? 'true' : 'false');
      flagBtn.textContent = state.flags[q.id] ? 'Ragu-Ragu ✓' : 'Ragu-Ragu';
      $('btn-prev-q').disabled = state.idx === 0;
      var next = $('btn-next-q');
      var isLast = state.idx === state.bank.length - 1;
      next.disabled = false; // tombol terakhir = "Selesai" (aktif)
      next.textContent = isLast ? 'Selesai' : 'Berikutnya \u2192';
    }

    /* ---- SVG figural: sanitasi whitelist, responsif (CSS max-width 100%) ---- */
    var SVG_TAGS = ['svg', 'g', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line', 'path', 'text'];
    var SVG_ATTRS = ['viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'points', 'd', 'x', 'y', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'transform', 'opacity', 'font-size', 'text-anchor', 'aria-hidden'];
    function renderQuestionFigure(q) {
      var fig = $('cat-question-figure');
      if (!fig) return;
      fig.innerHTML = '';
      fig.hidden = true;
      if (!q.svg) return;
      try {
        var doc = new DOMParser().parseFromString(q.svg, 'image/svg+xml');
        var root = doc.documentElement;
        if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return;
        var clean = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        if (!root.getAttribute('viewBox')) return;
        clean.setAttribute('viewBox', root.getAttribute('viewBox'));
        clean.setAttribute('role', 'img');
        (function walk(src, dst) {
          Array.prototype.forEach.call(src.childNodes, function (n) {
            if (n.nodeType !== 1) return;
            var tag = n.nodeName.toLowerCase();
            if (SVG_TAGS.indexOf(tag) === -1) return;
            var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
            Array.prototype.forEach.call(n.attributes, function (a) {
              if (SVG_ATTRS.indexOf(a.name) !== -1 && !/^(xlink|href|style|on)/i.test(a.name)) {
                el.setAttribute(a.name, a.value);
              }
            });
            walk(n, el);
            dst.appendChild(el);
          });
        })(root, clean);
        fig.appendChild(clean);
        fig.hidden = false;
      } catch (e) { /* svg tidak valid: soal tetap dikerjakan lewat deskripsi teks */ }
    }

    function renderTopbar() {
      var st = summarize(state.bank, state.answers, state.flags);
      $('exam-counter').textContent = 'Soal ' + (state.idx + 1) + ' dari ' + state.bank.length;
      $('exam-subtest-chip').textContent = subtestFullName(state.bank[state.idx].subtest);
      $('exam-status').textContent = 'Terjawab ' + st.answered + ' · Ragu ' + st.flagged;
      // Bar progres = soal terjawab / jumlah soal (BUKAN posisi soal)
      var pct = st.total ? Math.round((st.answered / st.total) * 100) : 0;
      var bar = document.querySelector('.exam-progress');
      $('exam-progress-fill').style.width = pct + '%';
      if (bar) bar.setAttribute('aria-valuenow', String(st.answered));
      $('exam-sheet-summary').textContent = sheetSummaryText(st);
    }

    function subtestFullName(code) {
      var c = String(code || '').trim().toUpperCase();
      return SUBTEST_FULL[c] ? c + ' · ' + SUBTEST_FULL[c] : String(code || '');
    }

    function sheetSummaryText(st) {
      return 'Terjawab ' + st.answered + ' · Ragu-ragu ' + st.flagged + ' · Kosong ' + st.blank;
    }

    function renderTimer() {
      var txt = fmtClock(Math.max(state.remaining, 0));
      $('cat-timer').textContent = txt;
      var el = $('exam-timer');
      el.textContent = txt;
      var tone = state.remaining <= 60 ? 'red' : (state.remaining <= 300 ? 'amber' : 'neutral');
      el.classList.remove('tone-neutral', 'tone-amber', 'tone-red');
      el.classList.add('tone-' + tone);
      if (state.remaining === 300) $('exam-live').textContent = 'Waktu tersisa 5 menit';
      if (state.remaining === 60) $('exam-live').textContent = 'Waktu tersisa 1 menit';
    }

    /* ---------------- sheet daftar soal (satu-satunya grid) ---------------- */

    function buildSheet() {
      var grid = $('exam-sheet-grid');
      grid.innerHTML = '';
      state.bank.forEach(function (q, i) {
        var answered = state.answers[q.id] != null;
        var flagged = !!state.flags[q.id];
        var current = i === state.idx;
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'sheet-num' + (answered ? ' answered' : ' blank') + (flagged ? ' flagged' : '') + (current ? ' current' : '');
        b.dataset.idx = String(i);
        b.dataset.state = (flagged ? 'flagged' : (answered ? 'answered' : 'blank'));
        b.textContent = String(i + 1);
        var lbl = 'Soal ' + (i + 1) + ', ' + (answered ? 'terjawab' : 'kosong');
        if (flagged) lbl += ', ragu-ragu';
        if (current) b.setAttribute('aria-current', 'step');
        b.setAttribute('aria-label', lbl);
        if (flagged) {
          var flag = document.createElement('span');
          flag.className = 'sheet-flag';
          flag.setAttribute('aria-hidden', 'true');
          flag.textContent = '\u2691';
          b.appendChild(flag);
        }
        b.addEventListener('click', function () {
          state.idx = i;
          closeSheet();
          render();
          var qt = $('cat-question-text');
          qt.setAttribute('tabindex', '-1');
          try { qt.focus({ preventScroll: true }); } catch (e) { /* lama */ }
          window.scrollTo(0, 0);
        });
        grid.appendChild(b);
      });
    }

    function renderSheet() {
      /* CP-023: selalu bangun grid agar nomor soal tersedia meski sheet belum dibuka */
      buildSheet();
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
      if (back) back.focus();
    }

    /* ---------------- timer & alur ujian ---------------- */

    function tick() {
      state.remaining--;
      renderTimer();
      if (state.remaining <= 0) finish(true);
    }

    function start() {
      state.answers = {}; state.flags = {}; state.idx = 0;
      state.remaining = (state.pkg && state.pkg.durationMin ? state.pkg.durationMin : 27) * 60;
      state.finished = false;
      state.startedAt = new Date().toISOString();
      var pc = $('pro-offer-card'); if (pc) pc.hidden = true;
      showPanel('cat-exam-panel');
      var list = $('tryout-package-list');
      if (list) list.hidden = true; /* fokus ujian: sembunyikan daftar paket */
      hideExamChrome();
      document.body.classList.add('exam-focus');
      $('exam-topbar').hidden = false;
      $('exam-timeout-notice').hidden = true;
      renderTimer();
      if (state.timerId) clearInterval(state.timerId);
      state.timerId = setInterval(tick, 1000);
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    /* CP-026: saat ujian berlangsung sembunyikan hero & tab switcher (inline hidden,
       tahan terhadap cache CSS) sehingga kartu soal langsung di bawah topbar */
    function hideExamChrome() {
      ['tryout-intro', 'btn-intro-more', 'tryout-intro-detail'].forEach(function (id) {
        var el = $(id); if (el) el.hidden = true;
      });
      var h1 = document.querySelector('main h1'); if (h1) h1.hidden = true;
      var seg = document.querySelector('.segmented'); if (seg) seg.hidden = true;
      /* CP-026: notice privasi & footer ikut disembunyikan + padding aman
         agar opsi E tidak pernah ketimpa bar bawah (< | Ragu-Ragu | Berikutnya) */
      var pn = $('privacy-local-notice'); if (pn) pn.hidden = true;
      var ft = $('app-footer'); if (ft) ft.hidden = true;
      var ep = $('cat-exam-panel'); if (ep) ep.style.paddingBottom = '96px';
      document.body.style.paddingBottom = '0';
    }
    function showExamChrome() {
      ['tryout-intro', 'btn-intro-more'].forEach(function (id) {
        var el = $(id); if (el) el.hidden = false;
      });
      /* intro-detail default tersembunyi (collapse) */
      var h1 = document.querySelector('main h1'); if (h1) h1.hidden = false;
      var seg = document.querySelector('.segmented'); if (seg) seg.hidden = false;
      /* CP-026: notice privasi & footer tampil utuh kembali di state list/result,
         padding-bottom cukup agar tidak ketimpa bottom nav */
      var pn = $('privacy-local-notice'); if (pn) pn.hidden = false;
      var ft = $('app-footer'); if (ft) ft.hidden = false;
      var ep = $('cat-exam-panel'); if (ep) ep.style.paddingBottom = '';
      document.body.style.paddingBottom = '96px';
    }

    function exitExamView(timeout) {
      document.body.classList.remove('exam-focus');
      showExamChrome();
      closeSheet();
      closeConfirm();
      $('exam-topbar').hidden = true;
      if (timeout) {
        $('exam-timeout-notice').hidden = false;
        try { $('exam-timeout-notice').scrollIntoView({ block: 'center' }); } catch (e) { /* lama */ }
      }
    }

    function finish(timeout) {
      if (state.finished) return;
      state.finished = true;
      if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
      var scores = scoreExam(state.bank, state.answers);
      var jalur = $('select-skd-jalur') ? $('select-skd-jalur').value : 'UMUM';
      var res = engine.evaluateSKDScore({ twk: scores.TWK, tiu: scores.TIU, tkp: scores.TKP, jalur: jalur });
      res.lulus = res.passed;
      exitExamView(!!timeout);
      showPanel('cat-result-card');
      var rt = $('cat-result-title');
      if (rt && state.pkg && (state.pkg.title || state.pkg.name)) rt.textContent = 'Hasil — ' + (state.pkg.title || state.pkg.name);
      $('cat-result-total').textContent = String(scores.total);
      $('cat-result-status').textContent = res.lulus ? 'LULUS' : 'BELUM LULUS';
      $('cat-result-status').className = 'badge ' + (res.lulus ? 'badge-success' : 'badge-warning');
      $('cat-result-jalur').textContent = res.jalur;
      $('cat-result-note').textContent = res.summaryText || '';
      renderResultPG(scores);
      renderResultSubmateri();
      [['twk', 150, scores.TWK], ['tiu', 175, scores.TIU], ['tkp', 225, scores.TKP]].forEach(function (p) {
        var fill = $('exam-bar-' + p[0] + '-fill');
        var val = $('exam-bar-' + p[0] + '-val');
        if (fill) fill.style.width = Math.round((p[2] / p[1]) * 100) + '%';
        if (val) val.textContent = String(p[2]);
      });
      var rev = $('cat-result-review');
      rev.innerHTML = '';
      try { localStorage.setItem(LS_DONE_KEY, 'true'); } catch (e) {}
      renderProOffer();
      /* CP-023: state result eksklusif — daftar paket & panel ujian tetap tersembunyi */
      var list = $('tryout-package-list');
      if (list) list.hidden = true;
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
          scores: scores, lulus: res.lulus, jalur: res.jalur, answers: state.answers,
          packageId: state.pkg ? state.pkg.id : DEFAULT_PACKAGE_ID
        }));
      } catch (e) { /* localStorage tidak tersedia: tetap lanjut, 0 KV write */ }
      saveHistory(state.pkg ? state.pkg.id : DEFAULT_PACKAGE_ID, scores, res.lulus);
      trackEvent('tryout_finished', { source: 'tryout', total_questions: state.bank.length, package_id: state.pkg ? state.pkg.id : DEFAULT_PACKAGE_ID });
      window.scrollTo(0, 0);
    }

    /* ---------------- dialog konfirmasi Selesai ---------------- */

    function renderResultPG(scores) {
      var box = $('cat-result-pg');
      if (!box) return;
      box.innerHTML = '';
      [['TWK', scores.TWK], ['TIU', scores.TIU], ['TKP', scores.TKP]].forEach(function (p) {
        var pg = PASSING_UMUM[p[0]];
        var ok = p[1] >= pg;
        var row = document.createElement('div');
        row.className = 'breakdown-row';
        var sp = document.createElement('span');
        sp.textContent = p[0] + ': ' + p[1] + ' (PG ' + pg + ')';
        sp.className = 'label';
        var badge = document.createElement('span');
        badge.className = 'badge ' + (ok ? 'badge-success' : 'badge-danger');
        badge.textContent = ok ? 'Memenuhi PG' : 'Kurang ' + (pg - p[1]);
        row.appendChild(sp); row.appendChild(badge);
        box.appendChild(row);
      });
    }

    function renderResultSubmateri() {
      var box = $('cat-result-submateri');
      if (!box) return;
      box.innerHTML = '';
      var acc = {};
      state.bank.forEach(function (q) {
        if (!q.submateri) return;
        if (!acc[q.submateri]) acc[q.submateri] = { total: 0, got: 0, max: 0 };
        acc[q.submateri].total += 1;
        var a = state.answers[q.id];
        if (!a) return;
        var chosen = q.options.filter(function (o) { return o.key === a; })[0];
        if (!chosen) return;
        acc[q.submateri].got += chosen.score;
        acc[q.submateri].max += 5;
      });
      Object.keys(acc).forEach(function (sm) {
        var pct = acc[sm].max ? Math.round((acc[sm].got / acc[sm].max) * 100) : 0;
        var row = document.createElement('div');
        row.className = 'breakdown-row';
        var sp = document.createElement('span');
        sp.className = 'label';
        sp.textContent = sm + ': ' + pct + '%';
        var bar = document.createElement('span');
        bar.className = 'pkg-meter';
        var fill = document.createElement('span');
        fill.className = 'pkg-meter-fill';
        fill.style.width = pct + '%';
        bar.appendChild(fill);
        row.appendChild(sp); row.appendChild(bar);
        box.appendChild(row);
      });
    }


    function openConfirm() {
      var st = summarize(state.bank, state.answers, state.flags);
      $('exam-confirm-text').textContent = 'Masih ada ' + st.blank + ' soal kosong dan ' + st.flagged + ' ragu-ragu. Yakin selesai?';
      $('exam-confirm').hidden = false;
      $('exam-confirm-cancel').focus();
    }

    function closeConfirm() {
      if (!$('exam-confirm') || $('exam-confirm').hidden) return;
      $('exam-confirm').hidden = true;
    }

    function requestFinish() {
      if (state.finished) return;
      var st = summarize(state.bank, state.answers, state.flags);
      if (st.blank + st.flagged === 0) { finish(false); return; }
      openConfirm();
    }

    /* ---------------- kalkulator (rumus tidak berubah) ---------------- */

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

    /* ---------------- wiring ---------------- */

    renderProOffer(); // CP-020: pengguna yang sudah pernah selesai 1 set melihat kartu Pro saat kembali ke tab Tryout

    /* btn-start-cat kini dibuat dinamis di renderPackages (tombol paket pertama) */
    $('btn-retry-cat').addEventListener('click', start);
    $('btn-back-to-packages').addEventListener('click', function () {
      if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
      exitExamView(false);
      showPackageListView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    $('tab-mode-cat').addEventListener('change', function () {
      if (this.checked) { exitExamView(false); showPackageListView(); renderProOffer(); }
    });
    /* klik pada tab Tryout yang sudah aktif tetap kembali ke daftar paket (tanpa event change) */
    $('tab-mode-cat').addEventListener('click', function () {
      if (this.checked) { exitExamView(false); showPackageListView(); renderProOffer(); }
    });
    $('tab-mode-calc').addEventListener('change', function () {
      if (this.checked) {
        exitExamView(false);
        showPanel('calc-skd-panel');
        var list = $('tryout-package-list'); /* CP-024: daftar paket tidak ikut tampil di tab Cek Nilai SKD */
        if (list) list.hidden = true;
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
    $('btn-prev-q').addEventListener('click', function () {
      if (state.idx > 0) { state.idx--; render(); }
    });
    $('btn-next-q').addEventListener('click', function () {
      if (state.idx < state.bank.length - 1) { state.idx++; render(); }
      else requestFinish();
    });
    $('btn-flag-q').addEventListener('click', function () {
      var q = state.bank[state.idx];
      state.flags[q.id] = !state.flags[q.id];
      render();
    });
    $('btn-finish-cat').addEventListener('click', requestFinish);
    $('exam-finish-btn').addEventListener('click', function () { closeSheet(); requestFinish(); });
    $('exam-sheet-open').addEventListener('click', openSheet);
    $('exam-sheet-close').addEventListener('click', closeSheet);
    $('exam-sheet').querySelector('.exam-sheet-backdrop').addEventListener('click', closeSheet);
    $('exam-confirm').querySelector('.exam-sheet-backdrop').addEventListener('click', function () {
      closeConfirm(); $('exam-finish-btn').focus();
    });
    $('exam-confirm-cancel').addEventListener('click', function () {
      closeConfirm(); $('exam-finish-btn').focus();
    });
    $('exam-confirm-yes').addEventListener('click', function () { closeConfirm(); finish(false); });
    $('btn-evaluate-pg').addEventListener('click', runCalculator);
    $('btn-check-2024').addEventListener('click', runEligibility);
    // Segmented control: memindah panel lewat radio di atas (sudah tertangani).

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
    trap('exam-confirm', closeConfirm);

    window.addEventListener('beforeunload', function (e) {
      if (!state.finished && $('cat-exam-panel') && !$('cat-exam-panel').hidden) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  /* ---- enhance opsi: lencana huruf + centang (markup, bukan logika) ---- */
  function enhanceOptions(box) {
    Array.prototype.forEach.call(box.querySelectorAll('label.exam-option'), function (label) {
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

  return {
    init: init, scoreExam: scoreExam, fmtClock: fmtClock, LS_KEY: LS_KEY,
    DURATION_S: DURATION_S, trackEvent: trackEvent,
    summarize: summarize, SUBTEST_FULL: SUBTEST_FULL
  };
});

/* ---- CP-008 additive UI wiring (segmented control + disclosures). ---- */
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
