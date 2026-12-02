/* CPNS Kita — Pure Engine SKD 2026 & Formasi (CP-002)
   UMD + CommonJS: root = typeof window !== "undefined" ? window : globalThis
   Passing grade: KepmenPANRB No. 674 Tahun 2026 (ditetapkan 20 Nov 2026; SKD 110 soal:
   TWK 30, TIU 35, TKP 45). Angka di bawah TERVERIFIKASI ke teks resmi PDF
   data-jdih.menpan.go.id/dokumen/2026kepmenpanrb674.pdf: umum 65/80/166; cum laude &
   diaspora kumulatif 311 + TIU 85; disabilitas & Papua kumulatif 286 + TIU 60 (Lampiran
   II, hlm. 23-24); maksimal 150/175/225 kumulatif 550 (Lampiran I, hlm. 19). Olahragawan
   berprestasi = nilai terendah pelamar kelompok tsb (Lampiran II). JANGAN pakai angka
   KepmenPANRB 406/2026 — itu khusus sekolah kedinasan (TKP 156), bukan jalur CPNS
   reguler. Tampilkan angka bersama link sumber di UI.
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
    { tahap: 'pengumuman', mulai: '2026-11-25', selesai: '2026-12-09', terverifikasi: true, catatan: 'Pengumuman lowongan 25 Nov – 9 Des 2026 (Surat Kepala BKN No. 7758/B-KS.04.01/SD/K/2026).' },
    { tahap: 'pendaftaran', mulai: '2026-11-27', selesai: '2026-12-21', terverifikasi: true, catatan: 'Dibuka 27 Nov 2026, ditutup 21 Des 2026 (Surat Kepala BKN No. 7758/B-KS.04.01/SD/K/2026, 24 Nov 2026).' },
    { tahap: 'administrasi', mulai: '2026-11-27', selesai: '2027-01-04', terverifikasi: true, catatan: 'Seleksi administrasi 27 Nov 2026 – 4 Jan 2027; pengumuman hasil 5–8 Jan 2027 (Surat BKN 7758/B-KS.04.01/SD/K/2026).' },
    { tahap: 'pengumuman_administrasi', mulai: '2027-01-05', selesai: '2027-01-08', terverifikasi: true, catatan: 'Pengumuman hasil administrasi 5–8 Jan 2027 (Surat BKN 7758/B-KS.04.01/SD/K/2026).' },
    { tahap: 'skd', mulai: '2027-02-02', selesai: '2027-02-21', terverifikasi: true, catatan: 'SKD 2–21 Feb 2027; jadwal dan lokasi diumumkan 27 Jan – 1 Feb 2027 lewat SSCASN (Surat BKN 7758/B-KS.04.01/SD/K/2026).' }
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
  /* ---- CP-009: util jadwal terstruktur (murni, tanpa DOM) ---- */

  // Format tanggal id-ID ringkas: '2026-12-01' -> '1 Des 2026'.
  function fmtTanggalID(iso) {
    if (!iso) return '';
    var bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
    var p = String(iso).split('-');
    return p.length === 3 ? (parseInt(p[2], 10) + ' ' + bulan[parseInt(p[1], 10) - 1] + ' ' + p[0]) : iso;
  }

  // Rentang id-ID: ('2027-02-02','2027-02-21') -> '2–21 Feb 2027';
  // beda bulan '27 Jan – 1 Feb 2027'; beda tahun '27 Des 2026 – 2 Jan 2027'.
  function fmtRangeID(mulai, selesai) {
    if (!mulai && !selesai) return '';
    if (!selesai) return fmtTanggalID(mulai);
    var a = String(mulai || '').split('-'), b = String(selesai).split('-');
    if (a.length !== 3 || b.length !== 3) return fmtTanggalID(mulai || selesai);
    var bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
    var d1 = parseInt(a[2], 10), d2 = parseInt(b[2], 10);
    if (a[0] === b[0] && a[1] === b[1]) return d1 + '–' + d2 + ' ' + bulan[parseInt(a[1], 10) - 1] + ' ' + a[0];
    if (a[0] === b[0]) return d1 + ' ' + bulan[parseInt(a[1], 10) - 1] + ' – ' + d2 + ' ' + bulan[parseInt(b[1], 10) - 1] + ' ' + a[0];
    return fmtTanggalID(mulai) + ' – ' + fmtTanggalID(selesai);
  }

  // Aturan hitung mundur CP-015 (menggantikan aturan "akhir hari dibulatkan
  // ke atas"): hari = selisih TANGGAL kalender di zona Asia/Jakarta (tanggal
  // target − tanggal hari ini), tanpa pembulatan jam. Gunakan
  // Intl.DateTimeFormat dengan timeZone "Asia/Jakarta" agar hasil sama di
  // perangkat dengan zona waktu lain.
  // 0 hari  → tile tutup: "Hari terakhir"; tile SKD: "Dimulai hari ini".
  // Setelah lewat: "Pendaftaran sudah ditutup" / "SKD sedang berlangsung"
  // (2–21 Feb 2027) / "SKD sudah selesai". Tidak pernah "0 hari lagi"
  // atau angka negatif.
  function wibTodayISO(nowDate) {
    var now = nowDate || new Date();
    if (isNaN(now.getTime())) return null;
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
    } catch (e) {
      // fallback: geser manual ke WIB (UTC+7), ambil bagian tanggal UTC
      return new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10);
    }
  }

  function calDaysTo(targetIso, nowDate) {
    if (!targetIso) return null;
    var today = wibTodayISO(nowDate);
    if (!today) return null;
    var t = String(targetIso).slice(0, 10).split('-');
    var d = today.split('-');
    if (t.length !== 3 || d.length !== 3) return null;
    var tMs = Date.UTC(parseInt(t[0], 10), parseInt(t[1], 10) - 1, parseInt(t[2], 10));
    var dMs = Date.UTC(parseInt(d[0], 10), parseInt(d[1], 10) - 1, parseInt(d[2], 10));
    return Math.round((tMs - dMs) / 86400000);
  }

  function daysUntilWIB(endIso, nowDate) {
    return calDaysTo(endIso, nowDate);
  }

  // Pemilihan chip utama (CP-009):
  // 1. Kandidat = tahap yang rentangnya (tanggal..chip_selesai/tanggal_selesai;
  //    tahap satu tanggal = aktif hanya pada hari itu) memuat `now` (instan absolut).
  // 2. Prioritas ditentukan field `prioritas_chip` di data (angka kecil =
  //    lebih tinggi), BUKAN urutan array.
  // 3. Pilih kandidat non-paralel (parallel !== true) prioritas terbaik
  //    — tahap paralel tampil sebagai teks kecil di timeline, bukan chip.
  // 4. Bila hanya ada kandidat paralel → pakai kandidat paralel itu.
  // 5. Bila tidak ada kandidat → fallback: tahap terdekat berikutnya
  //    (return {fallback:true, label}); tanpa kandidat sama sekali →
  //    {label:'Jadwal berikutnya segera diumumkan', fallback:true}.
  function pickMainChip(stages, nowDate) {
    // `now` instan absolut — dibandingkan langsung dengan instan mulai/selesai
    // tahap (wibDate), tanpa konversi zona ganda.
    var now = nowDate || new Date();
    var list = (stages || []).filter(function (s) { return s.tanggal; });
    if (isNaN(now.getTime())) return { label: null, fallback: true };
    var sorted = list.slice().sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; });
    function effEnd(i, s) {
      // Akhir rentang chip: field chip_selesai (eksplisit di data, mis.
      // buka_pendaftaran sampai 21 Des) > tanggal_selesai > HANYA hari
      // tanggnya sendiri (tahap satu tanggal = milestone 1 hari, tidak
      // diperpanjang sampai tahap berikutnya mulai).
      if (s.chip_selesai) return wibDate(s.chip_selesai, true);
      if (s.tanggal_selesai) return wibDate(s.tanggal_selesai, true);
      return wibDate(s.tanggal, true);
    }
    function pri(s) { return typeof s.prioritas_chip === 'number' ? s.prioritas_chip : 99; }
    var aktif = [];
    for (var i = 0; i < sorted.length; i++) {
      var s = sorted[i];
      var mulai = wibDate(s.tanggal, false);
      var selesai = effEnd(i, s);
      if (now >= mulai && (selesai === null || now <= selesai)) aktif.push(s);
    }
    var kandidat = aktif.filter(function (s) { return s.parallel !== true; });
    if (!kandidat.length) kandidat = aktif;
    if (kandidat.length) {
      kandidat.sort(function (a, b) { return pri(a) - pri(b); });
      // chip_label (opsional di data) menimpa label tahap utk tampilan chip
      var s0 = kandidat[0];
      return { stage: s0, label: s0.chip_label || s0.label, fallback: false };
    }
    var upcoming = sorted.filter(function (s) { return wibDate(s.tanggal, false) > now; });
    if (upcoming.length) return { stage: upcoming[0], label: upcoming[0].label, fallback: true };
    return { label: 'Jadwal berikutnya segera diumumkan', fallback: true };
  }

  function toISODate(d) {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function getCountdownState(nowDate, jadwalOverride) {
    var o = jadwalOverride || {};
    var now = toWIB(nowDate || new Date());
    var pendaftaranMulai = wibDate(o.pendaftaranMulai || '2026-11-27', false);
    var pendaftaranClose = o.pendaftaranClose ? wibDate(o.pendaftaranClose, true) : null;
    var skdStart = o.skdStart ? wibDate(o.skdStart, false) : null;

    // CP-015: selisih tanggal kalender (bisa negatif bila target sudah lewat)
    var dPend = calDaysTo(o.pendaftaranClose, nowDate);
    var dSkd = calDaysTo(o.skdStart, nowDate);
    var dSkdEnd = calDaysTo(o.skdSelesai || '2027-02-21', nowDate);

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
      daysToPendaftaranClose: dPend,
      daysToSKDStart: dSkd,
      pendaftaranClosed: dPend !== null && dPend < 0,
      skdOngoing: dSkd !== null && dSkd <= 0 && dSkdEnd !== null && dSkdEnd >= 0,
      skdDone: dSkdEnd !== null && dSkdEnd < 0,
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
    getCountdownState: getCountdownState,
    fmtTanggalID: fmtTanggalID,
    fmtRangeID: fmtRangeID,
    daysUntilWIB: daysUntilWIB,
    pickMainChip: pickMainChip
  };
});
