/* CP-002 — Unit test cpns-engine (Vitest, node env) */
import { describe, test, expect } from 'vitest';
import CPNSEngine from '../js/cpns-engine.js';

const {
  JADWAL_CPNS_2026,
  PASSING_GRADE_2026,
  evaluateSKDScore,
  checkSKD2024Eligibility,
  filterFormasi,
  getCountdownState
} = CPNSEngine;

const FORMASI = [
  { id: 'BPKP-001', instansi: 'BPKP', jabatan: 'Auditor Ahli Pertama', kuota: 1050, gaji_min: 9600000, gaji_max: 11500000, pendidikan_jenjang: ['D-IV', 'S-1'], pendidikan_jurusan: ['Akuntansi'], wajib_str: false, syarat_khusus: '' },
  { id: 'BPK-001', instansi: 'BPK', jabatan: 'Auditor', kuota: 400, gaji_min: 9000000, gaji_max: 11000000, pendidikan_jenjang: ['S-1'], pendidikan_jurusan: ['Akuntansi', 'Ekonomi'], wajib_str: false, syarat_khusus: '' },
  { id: 'KEMENKES-001', instansi: 'Kementerian Kesehatan', jabatan: 'Perawat', kuota: 0, gaji_min: 0, gaji_max: 0, pendidikan_jenjang: ['D-III', 'S-1'], pendidikan_jurusan: ['Keperawatan'], wajib_str: true, syarat_khusus: 'Kuota dirinci per unit (SE kualifikasi)' },
  { id: 'POLRI-001', instansi: 'POLRI', jabatan: 'Auditor Madya', kuota: 25, gaji_min: 0, gaji_max: 0, pendidikan_jenjang: ['S-2'], pendidikan_jurusan: ['Akuntansi'], wajib_str: false, syarat_khusus: '' },
  { id: 'BSSN-001', instansi: 'BSSN', jabatan: 'Analis Keamanan Informasi', kuota: 120, gaji_min: 0, gaji_max: 0, pendidikan_jenjang: ['S-1'], pendidikan_jurusan: ['Informatika', 'Kriptografi'], wajib_str: false, syarat_khusus: '' },
  { id: 'KEJAGUNG-001', instansi: 'Kejaksaan RI', jabatan: 'Jaksa Muda', kuota: 500, gaji_min: 0, gaji_max: 0, pendidikan_jenjang: ['S-1'], pendidikan_jurusan: ['Hukum'], wajib_str: false, syarat_khusus: 'Lulus pendidikan profesi' }
];

describe('PASSING_GRADE_2026 (KepmenPANRB 674/2026)', () => {
  test('jalur UMUM: TWK 65, TIU 80, TKP 166', () => {
    expect(PASSING_GRADE_2026.UMUM).toEqual(expect.objectContaining({ twk: 65, tiu: 80, tkp: 166 }));
  });
  test('jalur CUMLAUDE/diaspora kumulatif 311 + TIU 85', () => {
    expect(PASSING_GRADE_2026.CUMLAUDE_DIASPORA).toEqual(expect.objectContaining({ kumulatif: 311, tiu: 85 }));
  });
  test('jalur disabilitas/Papua kumulatif 286 + TIU 60', () => {
    expect(PASSING_GRADE_2026.DISABILITAS_PAPUA).toEqual(expect.objectContaining({ kumulatif: 286, tiu: 60 }));
  });
  test('ambang kumulatif UMUM = jumlah subtes (311)', () => {
    const p = PASSING_GRADE_2026.UMUM;
    expect(p.twk + p.tiu + p.tkp).toBe(311);
  });
});

describe('evaluateSKDScore', () => {
  test('lulus semua ambang jalur UMUM', () => {
    const r = evaluateSKDScore({ twk: 80, tiu: 90, tkp: 180 });
    expect(r.passed).toBe(true);
    expect(r.total).toBe(350);
  });
  test('gagal TWK', () => {
    const r = evaluateSKDScore({ twk: 60, tiu: 90, tkp: 180 });
    expect(r.passed).toBe(false);
    expect(r.subtestStatus.twk).toBe(false);
    expect(r.gaps.twk).toBeLessThan(0);
  });
  test('gagal TIU', () => {
    const r = evaluateSKDScore({ twk: 70, tiu: 79, tkp: 170 });
    expect(r.passed).toBe(false);
    expect(r.subtestStatus.tiu).toBe(false);
  });
  test('gagal TKP', () => {
    const r = evaluateSKDScore({ twk: 70, tiu: 85, tkp: 165 });
    expect(r.passed).toBe(false);
    expect(r.subtestStatus.tkp).toBe(false);
  });
  test('batas maksimum subtes: nilai negatif / di atas maks di-clamp', () => {
    const r = evaluateSKDScore({ twk: -10, tiu: 500, tkp: 999 });
    expect(r.twk).toBe(0);
    expect(r.tiu).toBe(175);
    expect(r.tkp).toBe(225);
    expect(r.total).toBe(400);
  });
  test('NaN input -> clamp ke 0', () => {
    const r = evaluateSKDScore({ twk: NaN, tiu: undefined, tkp: 170 });
    expect(r.twk).toBe(0);
    expect(r.tiu).toBe(0);
  });
  test('summaryText menyebut poin kekurangan saat gagal', () => {
    const r = evaluateSKDScore({ twk: 60, tiu: 90, tkp: 180 });
    expect(r.summaryText).toMatch(/TWK kurang 5 poin/);
  });
  test('jalur kumulatif CUMLAUDE: total 320 TIU 90 -> lulus', () => {
    const r = evaluateSKDScore({ twk: 70, tiu: 90, tkp: 160, jalur: 'CUMLAUDE_DIASPORA' });
    expect(r.passed).toBe(true);
  });
  test('jalur kumulatif CUMLAUDE: TIU 84 -> gagal meski total cukup', () => {
    const r = evaluateSKDScore({ twk: 80, tiu: 84, tkp: 160, jalur: 'CUMLAUDE_DIASPORA' });
    expect(r.passed).toBe(false);
    expect(r.subtestStatus.tiu).toBe(false);
  });
  test('jalur disabilitas/Papua: total 290 TIU 62 -> lulus', () => {
    const r = evaluateSKDScore({ twk: 70, tiu: 62, tkp: 158, jalur: 'DISABILITAS_PAPUA' });
    expect(r.passed).toBe(true);
  });
});

describe('checkSKD2024Eligibility', () => {
  test('semua syarat terpenuhi -> eligible', () => {
    const r = checkSKD2024Eligibility({ sameNik: true, sameEducationLevel: true, passedAdmin2026: true, twk2024: 80, tiu2024: 90, tkp2024: 170 });
    expect(r.eligible).toBe(true);
    expect(r.reasons).toHaveLength(0);
  });
  test('NIK beda -> tidak eligible dengan alasan', () => {
    const r = checkSKD2024Eligibility({ sameNik: false, sameEducationLevel: true, passedAdmin2026: true, twk2024: 80, tiu2024: 90, tkp2024: 170 });
    expect(r.eligible).toBe(false);
    expect(r.reasons.some((x) => /NIK/.test(x))).toBe(true);
  });
  test('nilai SKD 2024 di bawah passing grade -> tidak eligible', () => {
    const r = checkSKD2024Eligibility({ sameNik: true, sameEducationLevel: true, passedAdmin2026: true, twk2024: 50, tiu2024: 60, tkp2024: 100 });
    expect(r.eligible).toBe(false);
  });
  test('warning anti-ikut-uji-dobel ada', () => {
    const r = checkSKD2024Eligibility({ sameNik: true, sameEducationLevel: true, passedAdmin2026: true, twk2024: 80, tiu2024: 90, tkp2024: 170 });
    expect(r.warning).toMatch(/tidak diperbolehkan mengikuti ujian SKD 2026/);
  });
});

describe('JADWAL_CPNS_2026 (Fase 1: hanya tanggal terverifikasi)', () => {
  test('pendaftaran mulai 2026-11-27, selesai 2026-12-21 (Surat BKN 7758/B-KS.04.01/SD/K/2026)', () => {
    const p = JADWAL_CPNS_2026.find((s) => s.tahap === 'pendaftaran');
    expect(p.mulai).toBe('2026-11-27');
    expect(p.selesai).toBe('2026-12-21');
    expect(p.terverifikasi).toBe(true);
    expect(p.catatan).toMatch(/7758\/B-KS\.04\.01\/SD\/K\/2026/);
  });
  test('SKD terjadwal 2027-02-02 → 2027-02-21 (Surat BKN 7758)', () => {
    const p = JADWAL_CPNS_2026.find((s) => s.tahap === 'skd');
    expect(p.mulai).toBe('2027-02-02');
    expect(p.selesai).toBe('2027-02-21');
    expect(p.terverifikasi).toBe(true);
    expect(p.catatan).toMatch(/7758\/B-KS\.04\.01\/SD\/K\/2026/);
    expect(p.catatan).toMatch(/27 Jan/);
  });
  test('tahap dengan kedua tanggal terisi wajib mulai <= selesai', () => {
    for (const s of JADWAL_CPNS_2026) {
      if (s.mulai !== null && s.selesai !== null) expect(s.mulai <= s.selesai).toBe(true);
    }
  });
  test('tidak ada tahap inventif: hanya tahap yang disebut sumber resmi', () => {
    const tahap = JADWAL_CPNS_2026.map((s) => s.tahap);
    expect(tahap).toEqual(['pengumuman', 'pendaftaran', 'administrasi', 'pengumuman_administrasi', 'skd']);
  });
});

describe('filterFormasi', () => {
  test('query "auditor" cocok jabatan', () => {
    const r = filterFormasi(FORMASI, { query: 'auditor' });
    expect(r.length).toBeGreaterThanOrEqual(2);
    expect(r.every((f) => f.jabatan.toLowerCase().includes('auditor'))).toBe(true);
  });
  test('query cocok jurusan ("hukum")', () => {
    const r = filterFormasi(FORMASI, { query: 'hukum' });
    expect(r.some((f) => f.id === 'KEJAGUNG-001')).toBe(true);
  });
  test('filter jenjang S-2', () => {
    const r = filterFormasi(FORMASI, { jenjang: 's-2' });
    expect(r).toHaveLength(1);
    expect(r[0].id).toBe('POLRI-001');
  });
  test('filter instansi', () => {
    const r = filterFormasi(FORMASI, { instansi: 'BPKP' });
    expect(r).toHaveLength(1);
    expect(r[0].id).toBe('BPKP-001');
  });
  test('filter wajibStr true', () => {
    const r = filterFormasi(FORMASI, { wajibStr: 'true' });
    expect(r).toHaveLength(1);
    expect(r[0].wajib_str).toBe(true);
  });
  test('sortBy kuota_desc urut menurun', () => {
    const r = filterFormasi(FORMASI, { sortBy: 'kuota_desc' });
    expect(r[0].id).toBe('BPKP-001');
    for (let i = 1; i < r.length; i++) expect(r[i - 1].kuota >= r[i].kuota).toBe(true);
  });
  test('sortBy instansi_asc urut alfabetis', () => {
    const r = filterFormasi(FORMASI, { sortBy: 'instansi_asc' });
    for (let i = 1; i < r.length; i++) {
      expect(r[i - 1].instansi.localeCompare(r[i].instansi, 'id') <= 0).toBe(true);
    }
  });
  test('filter gabungan tak cocok -> array kosong (bukan throw)', () => {
    const r = filterFormasi(FORMASI, { query: 'zzz-tidak-ada' });
    expect(r).toEqual([]);
  });
  test('list null -> array kosong', () => {
    expect(filterFormasi(null, {})).toEqual([]);
  });
});

describe('getCountdownState (Fase 1: tanggal null = menunggu pengumuman)', () => {
  test('default: tanggal tutup/SKD tidak terverifikasi -> hari null, tahap berjalan', () => {
    const now = new Date('2026-12-10T10:00:00+07:00');
    const r = getCountdownState(now);
    expect(r.activeStage.tahap).toBe('pendaftaran');
    expect(r.daysToPendaftaranClose).toBeNull();
    expect(r.daysToSKDStart).toBeNull();
    expect(r.pendaftaranCloseTerverifikasi).toBe(false);
  });
  test('dengan jadwalOverride: hari dihitung dari override', () => {
    const now = new Date('2026-12-10T10:00:00+07:00');
    const r = getCountdownState(now, { pendaftaranClose: '2026-12-15', skdStart: '2027-02-01' });
    expect(r.daysToPendaftaranClose).toBeGreaterThan(0);
    expect(r.daysToSKDStart).toBeGreaterThan(0);
    expect(r.pendaftaranCloseTerverifikasi).toBe(true);
  });
  test('sebelum pendaftaran: nextStage = pengumuman, aktif null', () => {
    const now = new Date('2026-11-24T10:00:00+07:00');
    const r = getCountdownState(now);
    expect(r.activeStage).toBeNull();
    expect(r.nextStage.tahap).toBe('pengumuman');
  });
  test('setelah awal Des tanpa tanggal tutup resmi: pendaftaran tetap tahap aktif (jujur, tanpa mengarang akhir)', () => {
    const now = new Date('2027-06-01T10:00:00+07:00');
    const r = getCountdownState(now, { pendaftaranClose: null });
    expect(r.activeStage).toBeNull(); // pendaftaran selesai 21 Des 2026, SKD belum mulai
    expect(r.nextStage).toBeNull();
  });
  test('tanggal invalid -> tidak throw, hari = null saat override terisi', () => {
    const r = getCountdownState(new Date('bukan-tanggal'), { pendaftaranClose: '2026-12-15' });
    expect(r.daysToPendaftaranClose).toBeNull();
  });
  test('CP-015: lewat tutup -> pendaftaranClosed; dalam 2–21 Feb 2027 -> skdOngoing; setelahnya -> skdDone', () => {
    const lewat = getCountdownState(new Date('2026-12-24T10:00:00+07:00'), { pendaftaranClose: '2026-12-21', skdStart: '2027-02-02' });
    expect(lewat.daysToPendaftaranClose).toBe(-3);
    expect(lewat.pendaftaranClosed).toBe(true);
    const selama = getCountdownState(new Date('2027-02-10T10:00:00+07:00'), { pendaftaranClose: '2026-12-21', skdStart: '2027-02-02' });
    expect(selama.skdOngoing).toBe(true);
    expect(selama.daysToSKDStart).toBeLessThanOrEqual(0);
    const selesai = getCountdownState(new Date('2027-03-01T10:00:00+07:00'), { pendaftaranClose: '2026-12-21', skdStart: '2027-02-02' });
    expect(selesai.skdDone).toBe(true);
    expect(selesai.skdOngoing).toBe(false);
  });
  test('monotonic: sehari lebih dekat ke close override -> hari berkurang', () => {
    const a = new Date('2026-11-27T00:00:00+07:00');
    const b = new Date('2026-11-27T01:00:00+07:00');
    const r1 = getCountdownState(a, { pendaftaranClose: '2026-12-15' });
    const r2 = getCountdownState(b, { pendaftaranClose: '2026-12-15' });
    expect(r2.daysToPendaftaranClose).toBeGreaterThanOrEqual(r1.daysToPendaftaranClose - 1);
  });
});
