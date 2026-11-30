// CP-005 — Vitest unit maskBasicPII + validasi regex lisensi (>=8 test).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const analyzer = require('../js/analyzer.js');

const { maskBasicPII, LICENSE_RE, MAX_PDF_BYTES } = analyzer;

describe('maskBasicPII', () => {
  it('menyamarkan NIK 16 digit', () => {
    expect(maskBasicPII('NIK saya 3204010101900001 tercantum.')).toBe('NIK saya [NIK_DISAMARKAN] tercantum.');
  });

  it('menyamarkan email', () => {
    expect(maskBasicPII('kirim ke budi.santoso@gmail.com ya')).toBe('kirim ke [EMAIL_DISAMARKAN] ya');
  });

  it('menyamarkan nomor HP 08xx', () => {
    expect(maskBasicPII('hubungi 081234567890 segera')).toBe('hubungi [HP_DISAMARKAN] segera');
  });

  it('menyamarkan nomor HP +62 dan 628 tanpa spasi/strip', () => {
    expect(maskBasicPII('WA +6281234567890 atau 6281234567890')).toBe('WA [HP_DISAMARKAN] atau [HP_DISAMARKAN]');
  });

  it('menyamarkan nomor HP dengan strip', () => {
    expect(maskBasicPII('telp 0812-3456-7890')).toBe('telp [HP_DISAMARKAN]');
  });

  it('menyamarkan NPWP bertitik dan strip', () => {
    expect(maskBasicPII('NPWP 01.234.567.8-123.456 terdaftar')).toBe('NPWP [NPWP_DISAMARKAN] terdaftar');
  });

  it('menyamarkan teks campuran (NIK + email + HP + NPWP)', () => {
    const input = 'NIK 3204010101900001, email a@b.co, HP 081234567890, NPWP 01.234.567.8-123.456';
    const out = maskBasicPII(input);
    expect(out).not.toContain('3204010101900001');
    expect(out).not.toContain('a@b.co');
    expect(out).not.toContain('081234567890');
    expect(out).not.toContain('01.234.567.8-123.456');
    expect(out).toContain('[NIK_DISAMARKAN]');
    expect(out).toContain('[EMAIL_DISAMARKAN]');
    expect(out).toContain('[HP_DISAMARKAN]');
    expect(out).toContain('[NPWP_DISAMARKAN]');
  });

  it('input kosong / null mengembalikan string kosong', () => {
    expect(maskBasicPII('')).toBe('');
    expect(maskBasicPII(null)).toBe('');
  });

  it('LICENSE_RE menerima format CP-XXXX-XXXX valid', () => {
    expect(LICENSE_RE.test('CP-AB12-CD34')).toBe(true);
    expect(LICENSE_RE.test('CP-9ZZZ-0001')).toBe(true);
  });

  it('LICENSE_RE menolak format invalid', () => {
    expect(LICENSE_RE.test('CP-AB1-CD34')).toBe(false);
    expect(LICENSE_RE.test('CP-AB12-CD3')).toBe(false);
    expect(LICENSE_RE.test('XXXX-XXXX')).toBe(false);
    expect(LICENSE_RE.test('')).toBe(false);
  });

  it('MAX_PDF_BYTES = 5 MB', () => {
    expect(MAX_PDF_BYTES).toBe(5 * 1024 * 1024);
  });
});
