import { describe, it, expect } from 'vitest';

// js/app.js adalah IIFE yang menempel ke window (atau module.exports fallback).
// Muat via jsdom-ish global agar bisa dijalankan di node murni.
global.window = global.window || global;
global.document = { getElementById: () => null, addEventListener: () => {} };
const CPNSApp = (await import('../js/app.js')).default || global.window.CPNSApp;

describe('getPageWindow', () => {
  it('total 1 → hanya [1]', () => {
    expect(CPNSApp.getPageWindow(1, 1)).toEqual([1]);
  });
  it('total 5 → semua nomor (tanpa elipsis)', () => {
    expect(CPNSApp.getPageWindow(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });
  it('total 7, di awal → [1,2,3,4,5,6,…,7]? siblings 1 → 1..5 + 7', () => {
    // total 7 > siblings*2+5 (=7)? tidak → semua
    expect(CPNSApp.getPageWindow(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it('total 42, tengah (6) → 1 … 4 5 6 7 8 … 42', () => {
    expect(CPNSApp.getPageWindow(6, 42)).toEqual([1, '…', 4, 5, 6, 7, 8, '…', 42]);
  });
  it('total 42, di awal (1) → tanpa elipsis kiri', () => {
    expect(CPNSApp.getPageWindow(1, 42)).toEqual([1, 2, 3, 4, 5, 6, '…', 42]);
  });
  it('total 42, di akhir (42) → tanpa elipsis kanan', () => {
    expect(CPNSApp.getPageWindow(42, 42)).toEqual([1, '…', 37, 38, 39, 40, 41, 42]);
  });
  it('current di luar rentang → di-clamp', () => {
    expect(CPNSApp.getPageWindow(999, 42)[0]).toEqual(1);
    expect(CPNSApp.getPageWindow(999, 42)).toEqual(CPNSApp.getPageWindow(42, 42));
    expect(CPNSApp.getPageWindow(-5, 42)).toEqual(CPNSApp.getPageWindow(1, 42));
  });
});

describe('clampPage', () => {
  it('clamp bawah', () => { expect(CPNSApp.clampPage(0, 10)).toBe(1); expect(CPNSApp.clampPage(-3, 10)).toBe(1); });
  it('clamp atas', () => { expect(CPNSApp.clampPage(99, 10)).toBe(10); });
  it('total 0 → 1', () => { expect(CPNSApp.clampPage(5, 0)).toBe(1); });
  it('normal', () => { expect(CPNSApp.clampPage(4, 10)).toBe(4); });
});

describe('pageCount & PAGE_SIZE (CP-026: PAGE_SIZE = 10, satu-satunya sumber)', () => {
  it('PAGE_SIZE = 10', () => { expect(CPNSApp.PAGE_SIZE).toBe(10); });
  it('N = 0 → 1 halaman (tanpa pagination)', () => { expect(CPNSApp.pageCount(0)).toBe(1); });
  it('N = 1 → 1 halaman', () => { expect(CPNSApp.pageCount(1)).toBe(1); });
  it('N = 10 → 1 halaman (tanpa pagination)', () => { expect(CPNSApp.pageCount(10)).toBe(1); });
  it('N = 11 → 2 halaman', () => { expect(CPNSApp.pageCount(11)).toBe(2); });
  it('N = 90 → 9 halaman', () => { expect(CPNSApp.pageCount(90)).toBe(9); });
  it('N = 91 → 10 halaman', () => { expect(CPNSApp.pageCount(91)).toBe(10); });
});

describe('parseFormasiUrl (?size diabaikan)', () => {
  it('?page=3&size=50 → page 3, tanpa size', () => {
    const s = CPNSApp.parseFormasiUrl('?page=3&size=50');
    expect(s.page).toBe(3);
    expect(s.hasSize).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(s, 'size')).toBe(false);
  });
  it('?size=20 → diabaikan', () => {
    expect(CPNSApp.parseFormasiUrl('?size=20').page).toBe(1);
  });
  it('tanpa size → normal', () => {
    const s = CPNSApp.parseFormasiUrl('?page=2');
    expect(s.page).toBe(2);
    expect(s.hasSize).toBe(false);
  });
  it('page di luar rentang → clamp ≥1', () => {
    expect(CPNSApp.parseFormasiUrl('?page=-5').page).toBe(1);
  });
});

describe('formatPageRange (format id-ID)', () => {
  it('halaman 2 ukuran 10 dari 1234 → 11–20', () => {
    expect(CPNSApp.formatPageRange(2, 10, 1234)).toBe('Menampilkan 11–20 dari 1.234 formasi');
  });
  it('halaman 1 ukuran 10 dari 1234 → 1–10', () => {
    expect(CPNSApp.formatPageRange(1, 10, 1234)).toBe('Menampilkan 1–10 dari 1.234 formasi');
  });
  it('halaman 9 dari 90 → 81–90', () => {
    expect(CPNSApp.formatPageRange(9, 10, 90)).toBe('Menampilkan 81–90 dari 90 formasi');
  });
  it('halaman terakhir → potong di total', () => {
    expect(CPNSApp.formatPageRange(124, 10, 1234)).toBe('Menampilkan 1.231–1.234 dari 1.234 formasi');
  });
  it('0 hasil', () => {
    expect(CPNSApp.formatPageRange(1, 10, 0)).toBe('Menampilkan 0 dari 0 formasi');
  });
});

describe('formatIdNumber', () => {
  it('pemisah ribuan titik', () => {
    expect(CPNSApp.formatIdNumber(1234)).toBe('1.234');
    expect(CPNSApp.formatIdNumber(42)).toBe('42');
  });
});
