// CP-004 — Unit test bank soal & scoring tryout (Vitest).
import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import CPNSEngine from '../js/cpns-engine.js';
import CPNSTryout from '../js/tryout-5.js';

const bank = JSON.parse(readFileSync(new URL('../data/skd-mini-bank.json', import.meta.url), 'utf-8'));
const soal = bank.soal;
const engine = CPNSEngine;

describe('skd-mini-bank.json — struktur', () => {
  test('tepat 30 soal', () => expect(soal.length).toBe(30));
  test('proporsi 9 TWK / 10 TIU / 11 TKP', () => {
    const c = { TWK: 0, TIU: 0, TKP: 0 };
    soal.forEach((q) => { c[q.subtest]++; });
    expect(c).toEqual({ TWK: 9, TIU: 10, TKP: 11 });
  });
  test('id unik 1..30', () => {
    const ids = soal.map((q) => q.id);
    expect(new Set(ids).size).toBe(30);
    expect(Math.min(...ids)).toBe(1);
    expect(Math.max(...ids)).toBe(30);
  });
  test('tiap soal punya 5 opsi A-E + explanation', () => {
    for (const q of soal) {
      expect(q.options.length).toBe(5);
      expect([...q.options.map((o) => o.key)].sort()).toEqual(['A', 'B', 'C', 'D', 'E']);
      expect(typeof q.explanation).toBe('string');
      expect(q.explanation.length).toBeGreaterThan(10);
      expect(typeof q.question).toBe('string');
    }
  });
  test('TWK/TIU tepat 1 opsi skor 5, lainnya 0', () => {
    for (const q of soal.filter((x) => x.subtest !== 'TKP')) {
      const scores = q.options.map((o) => o.score).sort();
      expect(scores).toEqual([0, 0, 0, 0, 5]);
    }
  });
  test('TKP semua opsi skor unik 1..5', () => {
    for (const q of soal.filter((x) => x.subtest === 'TKP')) {
      expect(q.options.map((o) => o.score).sort()).toEqual([1, 2, 3, 4, 5]);
    }
  });
});

describe('skd-mini-bank.json — keamanan konten', () => {
  const raw = JSON.stringify(bank);
  test('tanpa jejak /tmp (sumber scanbook)', () => expect(raw.includes('/tmp/')).toBe(false));
  test('meta lisensi menyatakan orisinal', () =>
    expect(bank._meta.lisensi).toMatch(/orisinal/i));
});

describe('CPNSTryout.scoreExam — skor proporsional skala penuh', () => {
  const keyOf = (q) => q.options.filter((o) => o.score === 5)[0].key;
  const allCorrect = Object.fromEntries(soal.map((q) => [q.id, keyOf(q)]));

  test('jawaban benar semua = 150/175/225 (total 550)', () => {
    const s = CPNSTryout.scoreExam(soal, allCorrect);
    expect(s).toEqual({ TWK: 150, TIU: 175, TKP: 225, total: 550 });
  });
  test('tidak menjawab apa pun = 0', () => {
    const s = CPNSTryout.scoreExam(soal, {});
    expect(s.total).toBe(0);
  });
  test('benar 5 TWK proporsional ke 83', () => {
    const answers = {};
    soal.filter((q) => q.subtest === 'TWK').slice(0, 5).forEach((q) => { answers[q.id] = keyOf(q); });
    const s = CPNSTryout.scoreExam(soal, answers);
    expect(s.TWK).toBe(83); // round(5/9*150)
    expect(s.TIU).toBe(0);
    expect(s.TKP).toBe(0);
  });
  test('TKP skor campuran memakai bobot 1..5', () => {
    const answers = {};
    const first = soal.filter((q) => q.subtest === 'TKP');
    // pilih opsi skor 5 di soal pertama, skor 1 di soal kedua
    answers[first[0].id] = first[0].options.filter((o) => o.score === 5)[0].key;
    answers[first[1].id] = first[1].options.filter((o) => o.score === 1)[0].key;
    const s = CPNSTryout.scoreExam(soal, answers);
    // total poin 6 dari max 55 → round(6/55*225)=25
    expect(s.TKP).toBe(25);
  });
});

describe('CPNSTryout utilitas', () => {
  test('fmtClock 1620 detik = 27:00', () => expect(CPNSTryout.fmtClock(1620)).toBe('27:00'));
  test('fmtClock 65 detik = 1:05', () => expect(CPNSTryout.fmtClock(65)).toBe('1:05'));
  test('LS_KEY cp_last_skd_v1', () => expect(CPNSTryout.LS_KEY).toBe('cp_last_skd_v1'));
  test('DURATION_S 27 menit', () => expect(CPNSTryout.DURATION_S).toBe(1620));
});

describe('integrasi engine (tanpa mengubah cpns-engine.js)', () => {
  test('skor full mark lulus jalur UMUM', () => {
    const r = engine.evaluateSKDScore({ twk: 150, tiu: 175, tkp: 225, jalur: 'UMUM' });
    expect(r.passed).toBe(true);
  });
  test('skor nol tidak lulus', () => {
    const r = engine.evaluateSKDScore({ twk: 0, tiu: 0, tkp: 0, jalur: 'UMUM' });
    expect(r.passed).toBe(false);
    expect(r.summaryText).toMatch(/BELUM LULUS/);
  });
  test('jalur CUMLAUDE_DIASPORA pakai ambang kumulatif 311 + TIU 85', () => {
    const r = engine.evaluateSKDScore({ twk: 130, tiu: 86, tkp: 96, jalur: 'CUMLAUDE_DIASPORA' });
    expect(r.passed).toBe(true);
    const r2 = engine.evaluateSKDScore({ twk: 130, tiu: 84, tkp: 98, jalur: 'CUMLAUDE_DIASPORA' });
    expect(r2.passed).toBe(false);
  });
  test('checkSKD2024Eligibility menyertakan warning anti-ikut-uji-dobel', () => {
    const r = engine.checkSKD2024Eligibility({
      sameNik: true, sameEducationLevel: true, passedAdmin2026: true,
      twk2024: 150, tiu2024: 175, tkp2024: 225, jalur: 'UMUM'
    });
    expect(r.eligible).toBe(true);
    expect(r.warning).toMatch(/tidak diperbolehkan mengikuti ujian SKD 2026/i);
  });
});

/* ---------------- Multi-paket: manifest & bank soal baru ---------------- */

const manifest = JSON.parse(readFileSync(new URL('../data/skd-packages.json', import.meta.url), 'utf-8'));
const SUBMATERI = manifest._meta.submateri;
const fullBank = JSON.parse(readFileSync(new URL('../data/skd-to-1.json', import.meta.url), 'utf-8'));
const updateBank = JSON.parse(readFileSync(new URL('../data/skd-update-2026.json', import.meta.url), 'utf-8'));
const mini2Bank = JSON.parse(readFileSync(new URL('../data/skd-mini-2.json', import.meta.url), 'utf-8'));
const mini3Bank = JSON.parse(readFileSync(new URL('../data/skd-mini-3.json', import.meta.url), 'utf-8'));
const bankById = { 'mini-2026': bank, 'to-full-1': fullBank, 'fokus-update-2026': updateBank, 'mini-2026-2': mini2Bank, 'mini-2026-3': mini3Bank };
const allBanks = manifest.packages.map((pkg) => ({ pkg, bank: bankById[pkg.id] }));

describe('skd-packages.json — manifest multi-paket', () => {
  test('tepat 5 paket dengan id/jumlah/durasi/file sesuai spesifikasi (total 230 soal)', () => {
    expect(manifest.packages.map((p) => p.id)).toEqual([
      'mini-2026', 'mini-2026-2', 'mini-2026-3', 'fokus-update-2026', 'to-full-1',
    ]);
    expect(manifest.packages.map((p) => p.questions)).toEqual([30, 30, 30, 30, 110]);
    expect(manifest.packages.map((p) => p.durationMin)).toEqual([27, 27, 27, 27, 100]);
    expect(manifest.packages.reduce((a, p) => a + p.questions, 0)).toBe(230);
    manifest.packages.forEach((p) => expect(p.file).toMatch(/^data\/skd-.*\.json$/));
    expect(manifest.packages[0].title).toBe('Mini Tryout SKD 2026 #1');
    expect(manifest.packages[1].title).toBe('Mini Tryout SKD 2026 #2');
    expect(manifest.packages[2].title).toBe('Mini Tryout SKD 2026 #3');
    expect(manifest.packages[1].badge).toMatch(/Gratis/);
    expect(manifest.packages[2].badge).toMatch(/Gratis/);
  });
  test('nomenklatur submateri sesuai kisi-kisi KepmenPANRB 674/2026', () => {
    expect(SUBMATERI.TWK).toEqual(expect.arrayContaining([
      'Nasionalisme', 'Integritas', 'Bela Negara', 'Empat Konsensus Kebangsaan', 'Bahasa Indonesia',
    ]));
    expect(SUBMATERI.TKP).toEqual(expect.arrayContaining([
      'Pelayanan Publik', 'Jejaring Kerja', 'Sosial Budaya', 'Adaptasi Perkembangan TIK',
      'Profesionalisme', 'Anti Radikalisme',
    ]));
    expect(SUBMATERI.TIU).toEqual(expect.arrayContaining([
      'Penalaran Induktif', 'Silogisme', 'Penalaran Analitis', 'Berhitung', 'Deret Angka',
      'Perbandingan Kuantitatif', 'Soal Cerita', 'Figural Serial', 'Analogi Gambar', 'Penalaran Matriks',
    ]));
  });
});

describe('revisi audit kualitas — distribusi kunci & konten tetap', () => {
  const fiveKey = (q) => q.options.filter((o) => o.score === 5)[0].key;
  test('distribusi opsi skor 5 tiap paket menjangkau A-E & tidak ada huruf > 40%', () => {
    for (const { pkg, bank } of allBanks) {
      const cnt = {};
      'ABCDE'.split('').forEach((k) => { cnt[k] = 0; });
      bank.soal.forEach((q) => { cnt[fiveKey(q)]++; });
      'ABCDE'.split('').forEach((k) => expect(cnt[k]).toBeGreaterThan(0));
      expect(Math.max(...Object.values(cnt))).toBeLessThanOrEqual(Math.ceil(pkg.questions * 0.4));
    }
  });
  test('kunci tetap: #139 = B, #162 = "3 titik", #163 = "Ke kanan", mini #3 = "sepertiga"', () => {
    const q139 = fullBank.soal.find((q) => q.id === 139);
    expect(q139.options.find((o) => o.score === 5).text).toBe('B');
    expect(q139.explanation).toContain('tertinggi kedua adalah B');
    const q162 = fullBank.soal.find((q) => q.id === 162);
    expect(q162.options.find((o) => o.score === 5).text).toContain('3 titik');
    expect(q162.options.find((o) => o.score === 5).text).not.toContain('4 titik');
    const q163 = fullBank.soal.find((q) => q.id === 163);
    expect(q163.options.find((o) => o.score === 5).text).toContain('Ke kanan');
    const q3 = bank.soal.find((q) => q.id === 3);
    expect(JSON.stringify(q3.options)).toContain('sepertiga');
    expect(q3.explanation).toContain('sepertiga');
    expect(JSON.stringify(q3)).not.toContain('seperempat');
    expect(bank.soal.find((q) => q.id === 16).submateri).toBe('Penalaran Induktif');
    const q309 = updateBank.soal.find((q) => q.id === 309);
    expect(q309.question).not.toContain('rencana kerja');
    const q315 = updateBank.soal.find((q) => q.id === 315);
    expect(q315.options.find((o) => o.score === 5).text).toContain('6 titik');
  });
  test('SVG tidak membocorkan jawaban (#156 & mini #10 pakai tanda "?")', () => {
    const q156 = fullBank.soal.find((q) => q.id === 156);
    expect(q156.svg).toContain('?');
    const q10 = bank.soal.find((q) => q.id === 10);
    expect(q10.svg).toContain('?');
    const q316 = updateBank.soal.find((q) => q.id === 316);
    expect(q316.options.find((o) => o.score === 5).text).toContain('Heksagon');
    const q317 = updateBank.soal.find((q) => q.id === 317);
    expect(q317.options.find((o) => o.score === 5).text).toContain('Kotak hitam penuh');
  });
  test('tidak ada opsi TKP skor 4 yang berisi pelanggaran integritas/etika', () => {
    const deny = ['suap', 'phishing', 'membentak', 'hasutan', 'melanggar prosedur',
      'menyalahkan', 'akun pribadi', 'istirahat saat', 'mengisi data karena',
      'memihak yang paling banyak', 'menolak mentah', 'tanda tangan dokumen',
      'menandatangani karena atasan'];
    for (const { bank } of allBanks) {
      for (const q of bank.soal.filter((x) => x.subtest === 'TKP')) {
        for (const o of q.options.filter((x) => x.score === 4)) {
          for (const d of deny) {
            expect(o.text.toLowerCase(), `#${q.id} skor4: ${o.text}`).not.toContain(d);
          }
        }
      }
    }
  });
  test('tanpa typo yang sudah direvisi', () => {
    const blob = JSON.stringify([bank, fullBank, updateBank]);
    ['samedan', 'pasafian', 'formil', 'kuasahi', 'akantor', 'Bhineka', 'penyatukan'].forEach((t) => {
      expect(blob).not.toContain(t);
    });
  });
});

describe('validasi lintas 3 paket (struktur umum)', () => {
  test('semua paket: jumlah soal = manifest, komposisi TWK/TIU/TKP valid', () => {
    for (const { pkg, bank } of allBanks) {
      expect(bank.soal.length).toBe(pkg.questions);
      const c = { TWK: 0, TIU: 0, TKP: 0 };
      bank.soal.forEach((q) => { c[q.subtest]++; });
      expect(Object.values(c).reduce((a, b) => a + b, 0)).toBe(pkg.questions);
    }
  });
  test('paket full 110: tepat 30 TWK / 35 TIU / 45 TKP', () => {
    const c = { TWK: 0, TIU: 0, TKP: 0 };
    fullBank.soal.forEach((q) => { c[q.subtest]++; });
    expect(c).toEqual({ TWK: 30, TIU: 35, TKP: 45 });
  });
  test('paket fokus-update-2026: 9 TWK / 10 TIU / 11 TKP', () => {
    const c = { TWK: 0, TIU: 0, TKP: 0 };
    updateBank.soal.forEach((q) => { c[q.subtest]++; });
    expect(c).toEqual({ TWK: 9, TIU: 10, TKP: 11 });
  });
  test('paket mini-2026-2 & mini-2026-3: 9 TWK / 10 TIU / 11 TKP, id unik & tanpa /tmp', () => {
    for (const id of ['mini-2026-2', 'mini-2026-3']) {
      const b = bankById[id];
      const c = { TWK: 0, TIU: 0, TKP: 0 };
      b.soal.forEach((q) => { c[q.subtest]++; });
      expect(c).toEqual({ TWK: 9, TIU: 10, TKP: 11 });
      expect(new Set(b.soal.map((q) => q.id)).size).toBe(30);
      expect(JSON.stringify(b)).not.toContain('/tmp/');
      expect(JSON.stringify(b)).not.toContain('scanbook');
      expect(b._meta.durationMin).toBe(27);
    }
  });
  test('tidak ada id maupun teks pertanyaan duplikat antar-paket', () => {
    const ids = new Set();
    const texts = new Set();
    for (const { bank } of allBanks) {
      for (const q of bank.soal) {
        expect(ids.has(q.id)).toBe(false);
        ids.add(q.id);
        expect(texts.has(q.question)).toBe(false);
        texts.add(q.question);
      }
    }
  });
  test('setiap soal punya submateri sesuai nomenklatur kisi-kisi 2026', () => {
    for (const { bank } of allBanks) {
      for (const q of bank.soal) {
        expect(SUBMATERI[q.subtest]).toContain(q.submateri);
      }
    }
  });
  test('semua opsi TKP berbobot unik 1..5 & TWK/TIU tepat satu kunci', () => {
    for (const { bank } of allBanks) {
      for (const q of bank.soal) {
        expect(q.options.length).toBe(5);
        if (q.subtest === 'TKP') {
          expect(q.options.map((o) => o.score).sort()).toEqual([1, 2, 3, 4, 5]);
        } else {
          expect(q.options.map((o) => o.score).sort()).toEqual([0, 0, 0, 0, 5]);
        }
      }
    }
  });
  test('soal figural (Figural Serial, Analogi Gambar, Penalaran Matriks) punya SVG valid & bersih', () => {
    const figural = ['Figural Serial', 'Analogi Gambar', 'Penalaran Matriks'];
    for (const { bank } of allBanks) {
      for (const q of bank.soal.filter((x) => figural.includes(x.submateri))) {
        expect(q.svg).toBeTruthy();
        expect(q.svg).toMatch(/viewBox/);
        expect(q.svg).not.toMatch(/<script|onload|onclick|href|foreignObject/i);
      }
    }
  });
});
