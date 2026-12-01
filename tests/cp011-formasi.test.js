// CP-011 unit tests: pencarian mencakup instansi, saran populer, info stats,
// hitungan sheet, jumlah filter aktif.
import { describe, it, expect } from 'vitest';
import dataFormasi from '../data/formasi-2026.json';

global.window = global.window || global;
global.document = { getElementById: () => null, addEventListener: () => {} };
const CPNSApp = (await import('../js/app.js')).default || global.window.CPNSApp;
const Engine = (await import('../js/cpns-engine.js')).default || global.window.CPNSEngine;

const FORMASI = dataFormasi.formasi;

describe('CP-011 engine: query mencakup nama instansi', () => {
  it('query "kesehatan" menemukan formasi Kementerian Kesehatan', () => {
    const r = Engine.filterFormasi(FORMASI, { query: 'kesehatan' });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((f) => String(f.instansi).toLowerCase().includes('kesehatan') ||
      String(f.jabatan).toLowerCase().includes('kesehatan') ||
      (f.pendidikan_jurusan || []).join(' ').toLowerCase().includes('kesehatan'))).toBe(true);
  });

  it('query "bpkp" (nama instansi, bukan jabatan/jurusan) tetap cocok', () => {
    const r = Engine.filterFormasi(FORMASI, { query: 'bpkp' });
    const expected = FORMASI.filter((f) => String(f.instansi).toLowerCase().includes('bpkp')).length;
    expect(r.length).toBe(expected);
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((f) => String(f.instansi).toLowerCase().includes('pengawasan keuangan'))).toBe(true);
  });

  it('perilaku lama tidak berubah: query jabatan & kosong', () => {
    expect(Engine.filterFormasi(FORMASI, { query: 'auditor' }).length).toBeGreaterThan(0);
    expect(Engine.filterFormasi(FORMASI, {}).length).toBe(FORMASI.length);
  });
});

describe('CP-011 computeFormasiStats dari data/formasi-2026.json', () => {
  const stats = CPNSApp.computeFormasiStats(dataFormasi);
  const instansiSet = new Set(FORMASI.map((f) => f.instansi));

  it('jumlah entri dihitung dari data (bukan hardcode _meta.jumlah_entri=100)', () => {
    expect(stats.entries).toBe(FORMASI.length); // 90
    expect(stats.entries).not.toBe(dataFormasi._meta.jumlah_entri); // 100 vs 90
  });
  it('jumlah instansi = set unik instansi', () => {
    expect(stats.instansiCount).toBe(instansiSet.size); // 10
  });
  it('formatFormasiInfoText menyinkronkan hitungan', () => {
    expect(CPNSApp.formatFormasiInfoText(stats)).toBe('90 entri dari 10 instansi');
  });
  it('tanggal _meta diformat id-ID', () => {
    expect(stats.dateText).toBe('1 Des 2026');
  });
});

describe('CP-011 getPopularSuggestions', () => {
  const sug = CPNSApp.getPopularSuggestions(dataFormasi, 5);
  it('mengembalikan 5 kata kunci', () => {
    expect(sug).toHaveLength(5);
  });
  it('setiap saran >= 4 karakter & muncul di jabatan/jurusan', () => {
    const hay = FORMASI.map((f) => (f.jabatan || '') + ' ' + (f.pendidikan_jurusan || []).join(' ')).join(' ').toLowerCase();
    sug.forEach((s) => {
      expect(s.length).toBeGreaterThanOrEqual(4);
      expect(hay.includes(s)).toBe(true);
    });
  });
  it('diurutkan menurun berdasarkan frekuensi', () => {
    const count = (t) => FORMASI.filter((f) =>
      ((f.jabatan || '') + ' ' + (f.pendidikan_jurusan || []).join(' ')).toLowerCase().includes(t)).length;
    for (let i = 1; i < sug.length; i++) expect(count(sug[i - 1])).toBeGreaterThanOrEqual(count(sug[i]));
  });
  it('limit dapat diatur', () => {
    expect(CPNSApp.getPopularSuggestions(dataFormasi, 3)).toHaveLength(3);
  });
});

describe('CP-011 helper filter', () => {
  it('activeFilterCount menghitung filter aktif', () => {
    expect(CPNSApp.activeFilterCount({ query: '', jenjang: '', instansi: '', wajibStr: '' })).toBe(0);
    expect(CPNSApp.activeFilterCount({ query: 'auditor', jenjang: 'S-1', instansi: '', wajibStr: '' })).toBe(2);
    expect(CPNSApp.activeFilterCount({ query: '  ', jenjang: '', instansi: 'BPKP', wajibStr: 'TRUE' })).toBe(2);
    expect(CPNSApp.activeFilterCount({ query: 'a', jenjang: 'S-1', instansi: 'BPKP', wajibStr: 'TRUE' })).toBe(4);
  });
  it('buildSheetFilters menormalkan draft', () => {
    expect(CPNSApp.buildSheetFilters({ jenjang: 'S-1' })).toEqual({
      query: '', jenjang: 'S-1', instansi: '', wajibStr: '', sortBy: 'kuota_desc'
    });
    expect(CPNSApp.buildSheetFilters({ query: 'auditor', sortBy: 'gaji_desc' }).sortBy).toBe('gaji_desc');
  });
  it('buildSheetFilters + filterFormasi konsisten dengan select legacy', () => {
    const draft = CPNSApp.buildSheetFilters({ jenjang: 'S-1', wajibStr: 'TRUE' });
    expect(Engine.filterFormasi(FORMASI, draft).length)
      .toBe(Engine.filterFormasi(FORMASI, { jenjang: 'S-1', wajibStr: 'TRUE' }).length);
  });
});
