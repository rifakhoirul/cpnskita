// CP-010 — Vitest unit: helper focus mode Mini CAT (mirror state & ambang timer).
import { describe, test, expect } from 'vitest';
import FM from '../js/focus-mode.js';

describe('CP-010 focus-mode helpers', () => {
  describe('transisi status nomor soal (dari state #cat-nav-grid)', () => {
    const mk = (answered, flagged, current) => ({ answered, flagged, current });

    test('menghitung terjawab / ragu / kosong / aktif', () => {
      const st = FM.gridStats([
        mk(true, false, false),
        mk(true, true, false),
        mk(false, false, true),
        mk(false, false, false),
        mk(true, false, false),
      ]);
      expect(st).toEqual({ answered: 3, flagged: 1, blank: 2, current: 1, total: 5 });
    });

    test('semua kosong → blank = total', () => {
      const st = FM.gridStats([mk(false, false, true), mk(false, false, false)]);
      expect(st.blank).toBe(2);
      expect(st.answered).toBe(0);
    });

    test('kosong dan ragu-ragu tidak saling meniadakan (ragu tetap dihitung kosong)', () => {
      const st = FM.gridStats([mk(false, true, true)]);
      expect(st.flagged).toBe(1);
      expect(st.blank).toBe(1);
      expect(st.answered).toBe(0);
    });

    test('transisi ragu → terjawab memindahkan blank, flagged tetap', () => {
      const before = FM.gridStats([mk(false, true, true)]);
      const after = FM.gridStats([mk(true, true, true)]);
      expect(before.blank).toBe(1);
      expect(after.blank).toBe(0);
      expect(after.answered).toBe(1);
      expect(after.flagged).toBe(1);
    });
  });

  describe('ringkasan sheet "Terjawab X · Ragu-ragu Y · Kosong Z"', () => {
    test('memformat sesuai spesifikasi', () => {
      expect(FM.sheetSummaryText({ answered: 12, flagged: 3, blank: 15 }))
        .toBe('Terjawab 12 · Ragu-ragu 3 · Kosong 15');
    });
  });

  describe('dialog Selesai menyebut jumlah kosong & ragu', () => {
    test('teks konfirmasi sesuai spec', () => {
      expect(FM.confirmText({ blank: 28, flagged: 2 }))
        .toBe('Masih ada 28 soal kosong dan 2 ragu-ragu. Yakin selesai?');
    });
  });

  describe('ambang warna timer', () => {
    test('5:00 → amber, 1:00 → merah, >5:00 → netral', () => {
      expect(FM.timerTone(FM.parseClock('5:00'))).toBe('amber');
      expect(FM.timerTone(FM.parseClock('1:00'))).toBe('red');
      expect(FM.timerTone(FM.parseClock('5:01'))).toBe('neutral');
      expect(FM.timerTone(FM.parseClock('27:00'))).toBe('neutral');
      expect(FM.timerTone(FM.parseClock('0:59'))).toBe('red');
    });

    test('parseClock & nilai tak valid → netral', () => {
      expect(FM.parseClock('27:00')).toBe(1620);
      expect(FM.timerTone(null)).toBe('neutral');
      expect(FM.timerTone(NaN)).toBe('neutral');
    });
  });

  describe('pemilihan nama lengkap subtes', () => {
    test('TWK/TIU/TKP dipetakan lengkap dengan label "KODE · Nama"', () => {
      expect(FM.subtestFullName('TWK')).toBe('TWK · Tes Wawasan Kebangsaan');
      expect(FM.subtestFullName('TIU')).toBe('TIU · Tes Intelegensia Umum');
      expect(FM.subtestFullName('TKP')).toBe('TKP · Tes Karakteristik Pribadi');
    });

    test('huruf kecil/spasi dinormalisasi; kode tak dikenal diteruskan', () => {
      expect(FM.subtestFullName(' twk ')).toBe('TWK · Tes Wawasan Kebangsaan');
      expect(FM.subtestFullName('XYZ')).toBe('XYZ');
    });
  });

  describe('parseCounter "Soal N dari M"', () => {
    test('memparse counter mirror', () => {
      expect(FM.parseCounter('Soal 15 dari 30')).toEqual({ n: 15, total: 30 });
      expect(FM.parseCounter('Soal 1 dari 30')).toEqual({ n: 1, total: 30 });
      expect(FM.parseCounter('kosong')).toBeNull();
    });
  });
});
