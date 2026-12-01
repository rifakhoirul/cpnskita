/* CP-013 — unit test paket (Vitest, node env): format harga id-ID & teks manfaat dari konfigurasi. */
import { describe, test, expect } from 'vitest';
import Paket from '../js/paket.js';

const { formatPriceIdr, buildBenefitLines, buildQuotaText, buildBuyAriaLabel, PAKET } = Paket;

describe('CP-013 formatPriceIdr (harga id-ID)', () => {
  test('29000 → "Rp 29.000"', () => {
    expect(formatPriceIdr(29000)).toBe('Rp 29.000');
  });
  test('angka lain ikut locale id-ID', () => {
    expect(formatPriceIdr(1250000)).toBe('Rp 1.250.000');
  });
  test('input tidak valid → null', () => {
    expect(formatPriceIdr(null)).toBeNull();
    expect(formatPriceIdr('bukan-angka')).toBeNull();
  });
});

describe('CP-013 teks manfaat dari konfigurasi kuota', () => {
  test('konfigurasi: harga 29000, kuota 5', () => {
    expect(PAKET.price).toBe(29000);
    expect(PAKET.quota).toBe(5);
  });
  test('manfaat menyebut jumlah kuota dari konfigurasi', () => {
    const lines = buildBenefitLines();
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain(String(PAKET.quota));
    expect(lines[1]).toBe('Audit Berkas AI: cek risiko TMS untuk 5 berkas');
  });
  test('teks arti kuota: "1 berkas = 1 kuota, total 5 kuota"', () => {
    expect(buildQuotaText()).toBe('1 berkas = 1 kuota, total 5 kuota');
  });
  test('angka kuota berubah → teks ikut (tidak di-hardcode ganda)', () => {
    expect(buildQuotaText({ quota: 7 })).toContain('7 kuota');
    expect(buildBenefitLines({ quota: 7 })[1]).toContain('7');
  });
});

describe('CP-013 aria-label tombol beli dari konfigurasi harga', () => {
  test('29000 → "Beli Paket Penuh seharga 29 ribu rupiah"', () => {
    expect(buildBuyAriaLabel()).toBe('Beli Paket Penuh seharga 29 ribu rupiah');
  });
});

describe('CP-013 metode bayar & alur (dari kode, tidak mengarang)', () => {
  test('penyedia pembayaran Midtrans; beli & aktivasi ke alur lama audit-berkas.html#paywall-card', () => {
    expect(PAKET.paymentProvider).toBe('Midtrans');
    expect(PAKET.buyHref).toBe('audit-berkas.html#paywall-card');
    expect(PAKET.activateHref).toBe('audit-berkas.html#paywall-card');
  });
});
