/* FC-001 — Unit test kartu formasi ringkas (Vitest, node env) */
import { describe, test, expect } from 'vitest';
import CPNSAppMod from '../js/app.js';

const CPNSApp = CPNSAppMod || global.window?.CPNSApp;
const { formatSalaryJt, formatIdNumber, formatSumberLabel, splitSyarat } = CPNSApp;

describe('formatSalaryJt (gaji disingkat jt, 1 desimal, id-ID)', () => {
  test('9600000–11500000 → "Rp 9,6–11,5 jt"', () => {
    expect(formatSalaryJt(9600000, 11500000)).toBe('Rp 9,6–11,5 jt');
  });
  test('min=max → satu angka', () => {
    expect(formatSalaryJt(5000000, 5000000)).toBe('Rp 5 jt');
  });
  test('tanpa data → null (chip gaji disembunyikan)', () => {
    expect(formatSalaryJt(0, 0)).toBeNull();
    expect(formatSalaryJt(null, undefined)).toBeNull();
  });
  test('pembulatan aman: 4250000 → "Rp 4,3 jt"', () => {
    expect(formatSalaryJt(4250000, 4250000)).toBe('Rp 4,3 jt');
  });
});

describe('formatIdNumber (kuota, id-ID)', () => {
  test('1050 → "1.050"', () => {
    expect(formatIdNumber(1050)).toBe('1.050');
  });
  test('154052 → "154.052"', () => {
    expect(formatIdNumber(154052)).toBe('154.052');
  });
});

describe('formatSumberLabel', () => {
  test('pola Lampiran → "Sumber: Pengumuman Seleksi CPNS BPKP TA 2026 (27 Nov 2026), Lampiran I dan II"', () => {
    const f = { kode_instansi: 'BPKP', sumber_dokumen: '2026 (27 Nov 2026) Lampiran I dan II rincian jabatan' };
    expect(formatSumberLabel(f)).toBe('Pengumuman Seleksi CPNS BPKP TA 2026 (27 Nov 2026), Lampiran I dan II');
  });
  test('bukan pola lampiran → nama dokumen tanpa .txt dan tanpa underscore', () => {
    const f = { kode_instansi: 'X', sumber_dokumen: '2026_BPKP_RINCIAN_JABATAN.txt' };
    expect(formatSumberLabel(f)).toBe('2026 BPKP RINCIAN JABATAN');
  });
  test('kosong → fallback', () => {
    expect(formatSumberLabel({})).toBe('Dokumen resmi instansi 2026');
  });
});

describe('splitSyarat (satu item per baris)', () => {
  test('pisah titik-koma, buang kosong', () => {
    expect(splitSyarat('IPK minimal 3,00; Akreditasi A; Ikatan dinas 5 tahun')).toEqual([
      'IPK minimal 3,00', 'Akreditasi A', 'Ikatan dinas 5 tahun'
    ]);
  });
  test('kosong → array kosong', () => {
    expect(splitSyarat('')).toEqual([]);
    expect(splitSyarat(null)).toEqual([]);
  });
});
