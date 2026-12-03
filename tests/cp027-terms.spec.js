// CP-027 — terms.html: akurat, mobile-first, klaim konsisten dengan paket.html.
// Satu sumber angka: harga & kuota dibaca dari js/paket.js (CPNSPaket.PAKET), bukan ditulis ganda.
const { test, expect } = require('@playwright/test');
const { chromium } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const FORBIDDEN = ['Tryout penuh', 'CP-XXXX-XXXX', 'Paket Penuh', 'Lisensi PRO'];
const REFUND_TEXT = 'Kode yang tidak bisa dipakai karena kesalahan kami diganti atau direfund penuh — hubungi';

function getExpectedValues() {
  // Baca PAKET langsung dari js/paket.js (CommonJS export) — satu sumber angka.
  const paket = require('../js/paket.js');
  return { price: paket.PAKET.price, quota: paket.PAKET.quota };
}

test.describe('CP-027 terms.html', () => {
  const viewports = [
    { width: 360, height: 640, label: 'mobile-360' },
    { width: 412, height: 915, label: 'mobile-412' },
  ];

  for (const vp of viewports) {
    test(`${vp.label}: tanpa istilah terlarang, tanpa overflow, 0 console error`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('terms.html', { waitUntil: 'networkidle' });

      const body = await page.textContent('body');
      for (const term of FORBIDDEN) {
        expect(body).not.toContain(term);
      }

      // Klaim inti sesuai konfigurasi kode
      const paket = getExpectedValues();
      expect(body).toContain('CPNS Kita Pro');
      expect(body).toContain('Rp 29.000');
      expect(body).toContain(String(paket.quota));

      // Tanpa overflow horizontal & halaman bisa discroll
      const layout = await page.evaluate(() => ({
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        scrollable: document.body.scrollHeight > window.innerHeight,
      }));
      expect(layout.overflowX).toBeLessThanOrEqual(0);
      expect(layout.scrollable).toBe(true);

      // Semua anchor daftar isi menuju bagian yang ada
      const anchorsOk = await page.evaluate(() => {
        const links = [...document.querySelectorAll('.terms-toc a')];
        return links.every((a) => {
          const id = a.getAttribute('href').slice(1);
          return !!document.getElementById(id);
        });
      });
      expect(anchorsOk).toBe(true);

      expect(errors).toEqual([]);
    });
  }

  test('teks refund identik dengan paket.html (kata per kata, tanpa link)', async ({ page }) => {
    const extract = (html) => {
      // Ambil teks refund polos: hilangkan tag, samakan spasi.
      const m = html.match(/>([^<>]*direfund[^<>]*)</);
      return m ? m[1].replace(/\s+/g, ' ').trim() : null;
    };
    const termsHtml = fs.readFileSync(path.join(__dirname, '..', 'terms.html'), 'utf8');
    const paketHtml = fs.readFileSync(path.join(__dirname, '..', 'paket.html'), 'utf8');
    const t = extract(termsHtml);
    const p = extract(paketHtml);
    expect(t).toBeTruthy();
    expect(p).toBeTruthy();
    expect(t).toBe(p);
  });

  test('nilai harga & kuota dirender dari CPNSPaket.PAKET (bukan hardcode ganda)', async ({ page }) => {
    await page.goto('terms.html', { waitUntil: 'networkidle' });
    const rendered = await page.evaluate(() => ({
      price: document.querySelector('[data-pro-price]').textContent,
      quota: document.querySelector('[data-pro-quota]').textContent,
      srcQuota: window.CPNSPaket ? window.CPNSPaket.PAKET.quota : null,
      srcPrice: window.CPNSPaket ? window.CPNSPaket.PAKET.price : null,
    }));
    const paket = getExpectedValues();
    expect(rendered.srcQuota).toBe(paket.quota);
    expect(rendered.srcPrice).toBe(paket.price);
    expect(rendered.quota).toBe(String(paket.quota));
    expect(rendered.price).toContain('29.000');
  });
});
