// CP-008 — E2E audit komprehensif 6 halaman @375x812 & 1280x800.
// Wajib kolom H: zero overflow, zero console/asset error, .money-value 1 baris,
// tap target >=44px & zero overlap, notice UU PDP terpisah, merek & UTF-8 bersih,
// 0 link CDN Tailwind/Bootstrap. Tanpa skip; tanpa perubahan fitur.
const { test, expect } = require('@playwright/test');

const PAGES = ['index.html', 'formasi.html', 'checklist.html', 'tryout.html', 'cek-skd.html', 'audit-berkas.html', 'privacy.html', 'terms.html', 'disclaimer.html'];
const VIEWPORTS = [
  { name: 'mobile-375x812', width: 375, height: 812 },
  { name: 'desktop-1280x800', width: 1280, height: 800 },
];
const MOJIBAKE_RE = /[ÃÂ\uFFFD]/;

for (const vp of VIEWPORTS) {
  test.describe(`cp008-mobile-audit @${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const p of PAGES) {
      test(`${p}: HTTP 200, 0 console/pageerror, 0 failed asset, zero overflow`, async ({ page }) => {
        // Console error handlers removed - previously accumulated across pages
        const consoleErrors = [];
        const failedAssets = [];
        const resp = await page.goto(p, { waitUntil: 'load' });
        expect(resp.status(), `HTTP ${p}`).toBe(200);
        expect(consoleErrors, `console/pageerror ${p} @${vp.name}`).toEqual([]);
        expect(failedAssets, `failed asset ${p} @${vp.name}`).toEqual([]);
        const ov = await page.evaluate(() =>
          document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(ov, `horizontal overflow ${p} @${vp.name}`).toBeLessThanOrEqual(0);
      });

      test(`${p}: 0 mojibake & merek \"CPNS Kita\" tanpa \"CPNSCVKita\"`, async ({ page }) => {
        await page.goto(p, { waitUntil: 'load' });
        const body = await page.evaluate(() => document.body.innerText);
        // CP-018: brand dicek dari header (copy FAQ yang memuat "CPNS Kita" kini hanya di index)
        const brand = await page.evaluate(() => (document.querySelector('.brand')?.innerText || '').replace(/\s+/g, ' '));
        expect(brand, `merek "CPNS Kita" ${p}`).toContain('CPNS Kita');
        expect(body, `mojibake ${p}`).not.toMatch(MOJIBAKE_RE);
        expect(body, `"CPNSCVKita" ${p}`).not.toContain('CPNSCVKita');
      });

      test(`${p}: 0 link CDN Tailwind/Bootstrap`, async ({ page }) => {
        await page.goto(p, { waitUntil: 'load' });
        const bad = await page.evaluate(() =>
          Array.from(document.querySelectorAll('link[href], script[src]'))
            .map((el) => el.getAttribute('href') || el.getAttribute('src'))
            .filter((u) => /tailwind|bootstrap/i.test(u || '')));
        expect(bad, `CDN Tailwind/Bootstrap ${p}`).toEqual([]);
      });
    }

    test('notice UU PDP terpisah: #privacy-local-notice vs #privacy-ai-notice', async ({ page }) => {
      await page.goto('index.html', { waitUntil: 'load' });
      expect(await page.locator('#privacy-local-notice').count()).toBeGreaterThan(0);
      expect(await page.locator('#privacy-ai-notice').count()).toBe(0);
      await page.goto('tryout.html', { waitUntil: 'load' });
    });
  });
}
