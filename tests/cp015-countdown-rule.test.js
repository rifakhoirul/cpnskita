// CP-015 Bagian 4: aturan hitung mundur = selisih tanggal kalender di zona
// Asia/Jakarta — hasil harus SAMA di perangkat dengan zona waktu berbeda.
// Jalankan dengan TZ berbeda: TZ=UTC / TZ=America/Los_Angeles / Asia/Jakarta.
import { describe, test, expect } from 'vitest';

const ENGINE_PATH = '../js/cpns-engine.js';
const CPNSEngine = (await import(ENGINE_PATH)).default ?? (await import(ENGINE_PATH));

function wib(dateIso, hhmm) {
  return new Date(dateIso + 'T' + (hhmm || '12:00') + ':00+07:00');
}

describe('daysUntilWIB: hasil identik di semua TZ host (contoh spesifikasi CP-015)', () => {
  test('3 Des 2026 → tutup 18, SKD 61 (jam bebas)', () => {
    // instan yang di semua TZ masih "3 Des 2026" di WIB: pukul 10.00 WIB
    expect(CPNSEngine.daysUntilWIB('2026-12-21', wib('2026-12-03', '10:00'))).toBe(18);
    expect(CPNSEngine.daysUntilWIB('2027-02-02', wib('2026-12-03', '10:00'))).toBe(61);
  });
  test('CP-016: 3 Des 2026 → 18 & 61 pada jam 00:05, 08:58, 23:59 WIB', () => {
    for (const hhmm of ['00:05', '08:58', '23:59']) {
      expect(CPNSEngine.daysUntilWIB('2026-12-21', wib('2026-12-03', hhmm))).toBe(18);
      expect(CPNSEngine.daysUntilWIB('2027-02-02', wib('2026-12-03', hhmm))).toBe(61);
    }
  });
  test('20 Des → 1; 21 Des jam bebas → 0', () => {
    expect(CPNSEngine.daysUntilWIB('2026-12-21', wib('2026-12-20', '12:00'))).toBe(1);
    expect(CPNSEngine.daysUntilWIB('2026-12-21', wib('2026-12-21', '00:00'))).toBe(0);
    expect(CPNSEngine.daysUntilWIB('2026-12-21', wib('2026-12-21', '23:59'))).toBe(0);
  });
  test('22 Des → sudah lewat (−1)', () => {
    expect(CPNSEngine.daysUntilWIB('2026-12-21', wib('2026-12-22', '12:00'))).toBe(-1);
  });
  test('1 Feb 2027 → SKD 1; 2 Feb → 0', () => {
    expect(CPNSEngine.daysUntilWIB('2027-02-02', wib('2027-02-01', '18:00'))).toBe(1);
    expect(CPNSEngine.daysUntilWIB('2027-02-02', wib('2027-02-02', '09:00'))).toBe(0);
  });
  test('getCountdownState: 0 hari → status, tidak pernah "0 hari lagi" / negatif di UI', () => {
    const r = CPNSEngine.getCountdownState(wib('2026-12-21', '10:00'), { pendaftaranClose: '2026-12-21', skdStart: '2027-02-02' });
    expect(r.daysToPendaftaranClose).toBe(0);
    expect(r.pendaftaranClosed).toBe(false);
    const r2 = CPNSEngine.getCountdownState(wib('2027-02-02', '10:00'), { pendaftaranClose: '2026-12-21', skdStart: '2027-02-02' });
    expect(r2.daysToSKDStart).toBe(0);
    expect(r2.skdOngoing).toBe(true);
  });
});
