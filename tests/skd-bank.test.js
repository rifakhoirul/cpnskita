// CP-004 — Unit test bank soal & scoring tryout (Vitest).
import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import CPNSEngine from '../js/cpns-engine.js';
import CPNSTryout from '../js/tryout.js';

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
