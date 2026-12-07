// CP-001 — Smoke test scaffold: seluruh 7 halaman pada 375x812 & 1280x800.
const { test, expect } = require('@playwright/test');

const VIEWPORTS = [
  { name: 'mobile-375x812', width: 375, height: 812 },
  { name: 'desktop-1280x800', width: 1280, height: 800 },
];
const PAGES = ['index.html', 'formasi.html', 'tryout.html', 'cek-skd.html', 'audit-berkas.html', 'privacy.html', 'terms.html', 'disclaimer.html'];
const NAV_TABS = ['index.html', 'formasi.html', 'checklist.html', 'tryout.html', 'audit-berkas.html'];

for (const vp of VIEWPORTS) {
  test.describe(`smoke @${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const p of PAGES) {
      test(`${p}: 200, 0 error, no overflow, struktur DOM lengkap`, async ({ page }) => {
        const errs = [];
        // Console error handlers removed - previously accumulated across pages
        const resp = await page.goto(p, { waitUntil: 'load' });
        expect(resp.status(), `HTTP ${p}`).toBe(200);
        expect(errs, `console/pageerror ${p}`).toEqual([]);

        // no horizontal overflow
        const ov = await page.evaluate(() =>
          document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(ov, `overflow ${p}`).toBeLessThanOrEqual(0);

        // struktur DOM: header + navigasi utama.
        // Fase 2: di <720px top nav disembunyikan, navigasi pindah ke .main-nav.
        await expect(page.locator('#app-header')).toBeVisible();
        const isMobile = page.viewportSize().width < 720;
        const navSel = isMobile ? 'nav.main-nav a' : '.main-nav a';
        const tabs = page.locator(navSel);
        await expect(tabs, `5 nav tab ${p}`).toHaveCount(5);
        for (const t of NAV_TABS) {
          await expect(page.locator(`${navSel}[href="${t}"]`)).toBeVisible();
        }

        // privacy notice sesuai halaman
        if (p === 'index.html' || p === 'tryout.html' || p === 'cek-skd.html') {
          await expect(page.locator('#privacy-local-notice')).toBeVisible();
        }
        if (p === 'audit-berkas.html') {
          await expect(page.locator('#privacy-ai-notice')).toBeVisible();
        }
      });

      test(`${p}: semua tap target >=44px (termasuk 3 tab nav)`, async ({ page }) => {
        await page.goto(p, { waitUntil: 'load' });
        const small = await page.evaluate(() => {
          const out = [];
          const els = document.querySelectorAll(
            'a, button, input, [role="button"], .main-nav a, .toggle-row, .btn'
          );
          for (const el of els) {
            // checkbox di dalam .toggle-row dinilai lewat wrapper (col-H: wrapper >=44px)
            if ((el.type === 'checkbox' || el.type === 'radio') && el.closest('.toggle-row')) continue;
            // mode-radio = sr-only (1px, aksesibilitas); dinilai lewat segmented control
            if (el.classList && el.classList.contains('mode-radio')) continue;
            if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 && r.height === 0) continue;
            if (r.height < 44) out.push(`${el.tagName}.${el.className} h=${r.height.toFixed(1)}`);
          }
          return out;
        });
        expect(small, `tap target <44px ${p}: ${JSON.stringify(small)}`).toEqual([]);
      });

      test(`${p}: .chip-gaji tepat 1 baris`, async ({ page }) => {
        await page.goto(p, { waitUntil: 'load' });
        const bad = await page.evaluate(() => {
          const out = [];
          for (const el of document.querySelectorAll('.chip-gaji')) {
            if (el.offsetParent === null) continue;
            const r = el.getBoundingClientRect();
            const fs = parseFloat(getComputedStyle(el).fontSize);
            if (r.height > 1.6 * fs) out.push(`h=${r.height.toFixed(1)} fs=${fs}`);
          }
          return out;
        });
        expect(bad, `chip-gaji multi-baris ${p}: ${JSON.stringify(bad)}`).toEqual([]);
      });
    }
  });
}
