/* CPNS Kita — Pure Engine SKD 2026 & Formasi (CP-002)
   UMD + CommonJS: root = typeof window !== "undefined" ? window : globalThis
   Passing grade: KepmenPANRB No. 674 Tahun 2026 (ditetapkan 20 Nov 2026; SKD 110 soal:
   TWK 30, TIU 35, TKP 45). Angka 65/80/166 di bawah = VERIFIKASI: perlu dicek ulang ke
   teks resmi. JANGAN pakai angka KepmenPANRB 406/2026 — itu khusus sekolah kedinasan
   (TKP 156), bukan jalur CPNS reguler. Tampilkan angka bersama link sumber di UI.
   Jadwal: hanya tanggal yang terverifikasi. Tanggal belum pasti = null → UI
   menampilkan "Menunggu pengumuman resmi" + link sumber (lihat data/jadwal.json).
   100% client-side; teks berkas tidak pernah disimpan. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.CPNSEngine = factory();
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // Hanya tanggal TERVERIFIKASI yang diisi. Tanggal belum diumumkan = null
  // + terverifikasi:false + catatan. Jangan menampilkan angka tebakan.
  var JADWAL_CPNS_2026 = [
    { tahap: 'pengumuman', mulai: '2026-11-25', selesai: null, terverifikasi: false, catatan: 'Siaran pers BKN 25 Nov 2026; rentang lengkap menunggu pengumuman resmi.' },
    { tahap: 'pendaftaran', mulai: '2026-11-27', selesai: null, terverifikasi: false, catatan: 'Dibuka 27 Nov 2026; sumber resmi menyebut sampai awal Desember 2026 (tanggal pasti belum diumumkan).' },
    { tahap: 'administrasi', mulai: null, selesai: null, terverifikasi: false, catatan: 'Dijadwalkan minggu pertama Desember 2026.' },
    { tahap: 'skd', mulai: null, selesai: null, terverifikasi: false, catatan: 'Dijadwalkan Januari–Maret 2027.' }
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

  // getCountdownState(nowDate, jadwalOverride)
  // jadwalOverride (opsional): { pendaftaranMulai, pendaftaranClose, skdStart }
  // — tanggal ISO atau null. null = tanggal belum diumumkan resmi → hari = null,
  // UI menampilkan "Menunggu pengumuman resmi" + link sumber (data/jadwal.json).
  function getCountdownState(nowDate, jadwalOverride) {
    var o = jadwalOverride || {};
    var now = toWIB(nowDate || new Date());
    var pendaftaranMulai = wibDate(o.pendaftaranMulai || '2026-11-27', false);
    var pendaftaranClose = o.pendaftaranClose ? wibDate(o.pendaftaranClose, true) : null;
    var skdStart = o.skdStart ? wibDate(o.skdStart, false) : null;
    var dayMs = 86400000;

    function daysTo(target) {
      if (target === null) return null;
      if (isNaN(now.getTime())) return 0;
      var diff = target.getTime() - now.getTime();
      return Math.max(0, Math.ceil(diff / dayMs));
    }

    var activeStage = null, nextStage = null;
    // Tahap berjadwal = yang punya mulai. Tahap tanpa selesai eksplisit berakhir
    // saat tahap berjadwal berikutnya dimulai (mis. pengumuman berakhir saat
    // pendaftaran dibuka).
    var scheduled = JADWAL_CPNS_2026.filter(function (s) { return s.mulai !== null; });
    if (!isNaN(now.getTime())) {
      for (var i = 0; i < scheduled.length; i++) {
        var s = scheduled[i];
        var mulai = wibDate(s.mulai, false);
        var selesai = s.selesai ? wibDate(s.selesai, true) : null;
        var nextMulai = i + 1 < scheduled.length ? wibDate(scheduled[i + 1].mulai, false) : null;
        var masihAktif = selesai !== null ? (now <= selesai) : (nextMulai === null || now < nextMulai);
        if (now >= mulai && masihAktif) { activeStage = s; break; }
        if (now < mulai) { nextStage = s; break; }
      }
    }

    return {
      nowWIB: isNaN(now.getTime()) ? null : now,
      daysToPendaftaranClose: daysTo(pendaftaranClose),
      daysToSKDStart: daysTo(skdStart),
      pendaftaranCloseTerverifikasi: pendaftaranClose !== null,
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
