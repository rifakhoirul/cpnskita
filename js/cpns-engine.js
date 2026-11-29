/* CPNS Kita — Pure Engine SKD 2026 & Formasi (CP-002)
   UMD + CommonJS: root = typeof window !== "undefined" ? window : globalThis
   Sumber: KepmenPANRB No. 674 Tahun 2026 (passing grade SKD),
   Surat BKN 7758/B-KS.04.01/SD/K/2026 tgl 24 Nov 2026 (jadwal).
   100% client-side, 0 KV write. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.CPNSEngine = factory();
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // Jadwal resmi CPNS 2026 — Surat BKN 7758/B-KS.04.01/SD/K/2026 (24 Nov 2026)
  var JADWAL_CPNS_2026 = [
    { tahap: 'pengumuman', mulai: '2026-11-25', selesai: '2026-12-09' },
    { tahap: 'pendaftaran', mulai: '2026-11-27', selesai: '2026-12-21' },
    { tahap: 'administrasi', mulai: '2026-11-27', selesai: '2027-01-04' },
    { tahap: 'pengumuman_adm', mulai: '2027-01-05', selesai: '2027-01-08' },
    { tahap: 'sanggah_adm', mulai: '2027-01-09', selesai: '2027-01-11' },
    { tahap: 'skd', mulai: '2027-02-02', selesai: '2027-02-21' },
    { tahap: 'pengumuman_skd', mulai: '2027-03-01', selesai: '2027-03-07' },
    { tahap: 'skb_cat', mulai: '2027-03-30', selesai: '2027-04-06' },
    { tahap: 'skb_non_cat', mulai: '2027-04-03', selesai: '2027-04-12' },
    { tahap: 'pengumuman_akhir', mulai: '2027-04-15', selesai: '2027-04-20' },
    { tahap: 'drh_nip', mulai: '2027-05-03', selesai: '2027-05-17' }
  ];

  var PASSING_GRADE_2026 = {
    UMUM: { twk: 65, tiu: 80, tkp: 166, maxTotal: 550, twkMax: 150, tiuMax: 175, tkpMax: 225, mode: 'PER_SUBTEST' },
    CUMLAUDE_DIASPORA: { kumulatif: 311, tiu: 85, maxTotal: 550, mode: 'KUMULATIF_PLUS_TIU' },
    DISABILITAS_PAPUA: { kumulatif: 286, tiu: 60, maxTotal: 550, mode: 'KUMULATIF_PLUS_TIU' }
  };

  function clamp(v, lo, hi) {
    if (typeof v !== 'number' || isNaN(v)) return lo;
    return Math.max(lo, Math.min(hi, Math.round(v)));
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function toWIB(date) {
    // Interpretasi tanggal sebagai Waktu Indonesia Barat (UTC+7)
    if (!(date instanceof Date) || isNaN(date.getTime())) return new Date(NaN);
    return new Date(date.getTime() + (date.getTimezoneOffset() * 60000) + (7 * 3600000));
  }

  function wibDate(str, endOfDay) {
    // '2026-12-21' -> Date WIB; endOfDay -> 23:59:59
    var t = endOfDay ? 'T23:59:59' : 'T00:00:00';
    return new Date(str + t + '+07:00');
  }

  function evaluateSKDScore(input) {
    input = input || {};
    var jalur = input.jalur || 'UMUM';
    var pg = PASSING_GRADE_2026[jalur] || PASSING_GRADE_2026.UMUM;
    var maxes = PASSING_GRADE_2026.UMUM;

    var twk = clamp(input.twk, 0, maxes.twkMax);
    var tiu = clamp(input.tiu, 0, maxes.tiuMax);
    var tkp = clamp(input.tkp, 0, maxes.tkpMax);
    var total = twk + tiu + tkp;

    var passed, subtestStatus, gaps, summaryText;
    if (pg.mode === 'PER_SUBTEST') {
      var gT = twk - pg.twk, gI = tiu - pg.tiu, gK = tkp - pg.tkp;
      subtestStatus = { twk: gT >= 0, tiu: gI >= 0, tkp: gK >= 0, kumulatif: total >= pg.maxTotal };
      // UMUM: kumulatif ambang = jumlah passing grade subtes (65+80+166=311); tidak jadi syarat terpisah
      gaps = {
        twk: Math.min(gT, 0),
        tiu: Math.min(gI, 0),
        tkp: Math.min(gK, 0),
        kumulatif: Math.min(total - (pg.twk + pg.tiu + pg.tkp), 0)
      };
      passed = subtestStatus.twk && subtestStatus.tiu && subtestStatus.tkp;
      var gagalSub = [];
      if (!subtestStatus.twk) gagalSub.push('TWK kurang ' + (-gT) + ' poin');
      if (!subtestStatus.tiu) gagalSub.push('TIU kurang ' + (-gI) + ' poin');
      if (!subtestStatus.tkp) gagalSub.push('TKP kurang ' + (-gK) + ' poin');
      summaryText = passed
        ? 'LULUS SKD jalur ' + jalur + ' — total ' + total + '/' + maxes.maxTotal + ', semua ambang subtes terpenuhi.'
        : 'BELUM LULUS SKD jalur ' + jalur + ' — total ' + total + '/' + maxes.maxTotal + '. ' + gagalSub.join('; ') + '.';
    } else {
      var gTot = total - pg.kumulatif, gTiu = tiu - pg.tiu;
      subtestStatus = { twk: true, tiu: gTiu >= 0, tkp: true, kumulatif: gTot >= 0 };
      gaps = { twk: 0, tiu: Math.min(gTiu, 0), tkp: 0, kumulatif: Math.min(gTot, 0) };
      passed = subtestStatus.kumulatif && subtestStatus.tiu;
      var gagal = [];
      if (!subtestStatus.kumulatif) gagal.push('Total kurang ' + (-gTot) + ' poin dari ambang kumulatif ' + pg.kumulatif);
      if (!subtestStatus.tiu) gagal.push('TIU kurang ' + (-gTiu) + ' poin dari ambang ' + pg.tiu);
      summaryText = passed
        ? 'LULUS SKD jalur ' + jalur + ' — total ' + total + '/' + pg.maxTotal + ' (ambang kumulatif ' + pg.kumulatif + ', TIU >= ' + pg.tiu + ').'
        : 'BELUM LULUS SKD jalur ' + jalur + ' — total ' + total + '/' + pg.maxTotal + '. ' + gagal.join('; ') + '.';
    }

    return { jalur: jalur, twk: twk, tiu: tiu, tkp: tkp, total: total, passed: passed, subtestStatus: subtestStatus, gaps: gaps, summaryText: summaryText };
  }

  function checkSKD2024Eligibility(input) {
    input = input || {};
    var reasons = [];
    var ev = evaluateSKDScore({ twk: input.twk2024, tiu: input.tiu2024, tkp: input.tkp2024, jalur: input.jalur });
    if (!input.sameNik) reasons.push('NIK tidak sama dengan pendaftaran SKD 2024');
    if (!input.sameEducationLevel) reasons.push('Jenjang pendidikan berbeda dari SKD 2024');
    if (!input.passedAdmin2026) reasons.push('Tidak lulus administrasi 2026');
    if (!ev.passed) reasons.push('Nilai SKD 2024 tidak memenuhi passing grade jalur ' + (input.jalur || 'UMUM'));
    return {
      eligible: reasons.length === 0,
      reasons: reasons,
      evaluasi: ev,
      warning: 'Jika memilih menggunakan nilai SKD 2024, peserta tidak diperbolehkan mengikuti ujian SKD 2026.'
    };
  }

  function filterFormasi(list, filters) {
    filters = filters || {};
    var query = (filters.query || '').toLowerCase().trim();
    var jenjang = (filters.jenjang || '').toLowerCase().trim();
    var instansi = (filters.instansi || '').toLowerCase().trim();
    var wajibStr = filters.wajibStr || '';
    var sortBy = filters.sortBy || 'kuota_desc';

    var out = (list || []).filter(function (f) {
      if (query) {
        var hay = [f.jabatan || '', f.instansi || '', (f.pendidikan_jurusan || []).join(' ')]
          .join(' ').toLowerCase();
        if (hay.indexOf(query) === -1) return false;
      }
      if (jenjang) {
        var jns = (f.pendidikan_jenjang || []).map(function (x) { return String(x).toLowerCase(); });
        if (jns.indexOf(jenjang) === -1) return false;
      }
      if (instansi) {
        if (String(f.instansi || '').toLowerCase().indexOf(instansi) === -1) return false;
      }
      if (wajibStr) {
        if (String(Boolean(f.wajib_str)).toUpperCase() !== wajibStr.toUpperCase()) return false;
      }
      return true;
    });

    var sorters = {
      kuota_desc: function (a, b) { return (b.kuota || 0) - (a.kuota || 0); },
      gaji_desc: function (a, b) { return (b.gaji_max || 0) - (a.gaji_max || 0); },
      instansi_asc: function (a, b) {
        return String(a.instansi).localeCompare(String(b.instansi), 'id') ||
          String(a.jabatan).localeCompare(String(b.jabatan), 'id');
      }
    };
    if (sorters[sortBy]) out = out.slice().sort(sorters[sortBy]);
    return out;
  }

  function getCountdownState(nowDate) {
    var now = toWIB(nowDate || new Date());
    var pendaftaranClose = wibDate('2026-12-21', true);
    var skdStart = wibDate('2027-02-02', false);
    var dayMs = 86400000;

    function daysTo(target) {
      if (isNaN(now.getTime())) return 0;
      var diff = target.getTime() - now.getTime();
      return Math.max(0, Math.ceil(diff / dayMs));
    }

    var activeStage = null, nextStage = null;
    if (!isNaN(now.getTime())) {
      for (var i = 0; i < JADWAL_CPNS_2026.length; i++) {
        var s = JADWAL_CPNS_2026[i];
        var mulai = wibDate(s.mulai, false), selesai = wibDate(s.selesai, true);
        if (now >= mulai && now <= selesai) { activeStage = s; break; }
        if (now < mulai) { nextStage = s; break; }
      }
      if (!activeStage && !nextStage) nextStage = null;
      if (!activeStage && now > wibDate(JADWAL_CPNS_2026[JADWAL_CPNS_2026.length - 1].selesai, true)) nextStage = null;
    }

    return {
      nowWIB: isNaN(now.getTime()) ? null : now,
      daysToPendaftaranClose: daysTo(pendaftaranClose),
      daysToSKDStart: daysTo(skdStart),
      activeStage: activeStage,
      nextStage: nextStage
    };
  }

  return {
    JADWAL_CPNS_2026: JADWAL_CPNS_2026,
    PASSING_GRADE_2026: PASSING_GRADE_2026,
    evaluateSKDScore: evaluateSKDScore,
    checkSKD2024Eligibility: checkSKD2024Eligibility,
    filterFormasi: filterFormasi,
    getCountdownState: getCountdownState
  };
});
