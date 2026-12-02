// CP-009: Smoke test produksi live (https://cpns.cvkita.id & https://api.cvkita.id/api/cp/*)
// Viewport acuan DS: 375x812. 0 KV write (hanya GET/status read-only).
const { test, expect } = require('@playwright/test');

const PROD = 'https://cpns.cvkita.id';
const API = 'https://api.cvkita.id';
const PAGES = [
  'index.html',
  'formasi.html',
  'checklist.html',
  'tryout.html',
  'audit-berkas.html',
  'privacy.html',
  'terms.html',
  'disclaimer.html',
];

PAGES.forEach((path) => {
    test(`200 + SSL + bersih 375x812: ${path}`, async ({ page }) => {
      const errors = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(String(e)));
      const resp = await page.goto(`${PROD}/${path}?z=${Date.now()}`, {
        waitUntil: 'domcontentloaded',
      });
      expect(resp.status()).toBe(200);
      expect(page.url()).toMatch(/^https:\/\//);
      // Zero horizontal overflow
      const overflow = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        cw: document.documentElement.clientWidth,
      }));
      expect(overflow.sw).toBeLessThanOrEqual(overflow.cw);
      // .money-value tetap 1 baris (jika ada yang tampak)
      const money = await page.evaluate(() => {
        const out = [];
        document.querySelectorAll('.money-value').forEach((el) => {
          if (el.offsetParent !== null) {
            const fs = parseFloat(getComputedStyle(el).fontSize) || 16;
            out.push({ h: el.getBoundingClientRect().height, fs });
          }
        });
        return out;
      });
      money.forEach((m) => expect(m.h).toBeLessThanOrEqual(m.fs * 1.6));
      expect(errors).toEqual([]);
    });
  });

test('Merek "CPNS Kita" tampil di beranda', async ({ page }) => {
    await page.goto(`${PROD}/index.html?z=${Date.now()}`, { waitUntil: 'domcontentloaded' });
    const body = await page.evaluate(() => document.body.innerText);
    expect(body).toContain('CPNS Kita');
    expect(body).not.toContain('CPNSCVKita');
  });

test('OPTIONS /api/cp/preview-audit -> 204 + CORS origin', async ({ request }) => {
    const resp = await request.fetch(`${API}/api/cp/preview-audit`, {
      method: 'OPTIONS',
      headers: {
        Origin: PROD,
        'Access-Control-Request-Method': 'POST',
      },
    });
    expect(resp.status()).toBe(204);
    expect(resp.headers()['access-control-allow-origin']).toBe(PROD);
  });

test('GET license-status kode tidak ada -> 404 JSON valid', async ({ request }) => {
    const resp = await request.fetch(
      `${API}/api/cp/license-status?code=CP-TEST-0000&z=${Date.now()}`
    );
    expect(resp.status()).toBe(404);
    const json = await resp.json();
    expect(json).toEqual({ ok: false, valid: false, quota: 0 });
  });

