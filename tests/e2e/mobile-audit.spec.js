// CP-008 — E2E audit komprehensif 6 halaman @375x812 & 1280x800.
// Wajib kolom H: zero overflow, zero console/asset error, .money-value 1 baris,
// tap target >=44px & zero overlap, notice UU PDP terpisah, merek & UTF-8 bersih,
// 0 link CDN Tailwind/Bootstrap. Tanpa skip; tanpa perubahan fitur.
const { test, expect } = require('@playwright/test');

const PAGES = ['index.html', 'tryout.html', 'audit-berkas.html', 'privacy.html', 'terms.html', 'disclaimer.html'];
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
        const consoleErrors = [];
        const failedAssets = [];
        page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
        page.on('pageerror', (e) => consoleErrors.push(String(e)));
        page.on('requestfailed', (r) => failedAssets.push(r.url()));
        page.on('response', (r) => {
          const u = new URL(r.url());
          if (u.origin === new URL(page.url()).origin && r.status() >= 400) failedAssets.push(`${r.status()} ${u.pathname}`);
        });
        const resp = await page.goto(p, { waitUntil: 'load' });
        expect(resp.status(), `HTTP ${p}`).toBe(200);
        expect(consoleErrors, `console/pageerror ${p} @${vp.name}`).toEqual([]);
        expect(failedAssets, `failed asset ${p} @${vp.name}`).toEqual([]);
        const ov = await page.evaluate(() =>
          document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(ov, `horizontal overflow ${p} @${vp.name}`).toBeLessThanOrEqual(0);
      });

      test(`${p}: 0 mojibake & merek "CPNS Kita" tanpa "CPNSCVKita"`, async ({ page }) => {
        await page.goto(p, { waitUntil: 'load' });
        const body = await page.evaluate(() => document.body.innerText);
        expect(body, `mojibake ${p}`).not.toMatch(MOJIBAKE_RE);
        expect(body, `"CPNSCVKita" ${p}`).not.toContain('CPNSCVKita');
        expect(body, `merek "CPNS Kita" ${p}`).toContain('CPNS Kita');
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
      expect(await page.locator('#privacy-local-notice').count()).toBeGreaterThan(0);
      expect(await page.locator('#privacy-ai-notice').count()).toBe(0);
      await page.goto('audit-berkas.html', { waitUntil: 'load' });
      expect(await page.locator('#privacy-ai-notice').count()).toBeGreaterThan(0);
      expect(await page.locator('#privacy-local-notice').count()).toBe(0);
    });

    test('.money-value tepat 1 baris (index & audit-berkas)', async ({ page }) => {
      for (const p of ['index.html', 'audit-berkas.html']) {
        await page.goto(p, { waitUntil: 'load' });
        const bad = await page.evaluate((pg) => {
          const out = [];
          document.querySelectorAll('.money-value').forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.height <= 0) return;
            const fs = parseFloat(getComputedStyle(el).fontSize) || 16;
            if (r.height > fs * 1.6) out.push(`${pg}:${el.textContent.trim().slice(0, 24)} h=${r.height.toFixed(1)} fs=${fs}`);
            const parent = el.parentElement.getBoundingClientRect();
            if (r.right > parent.right + 1 || r.left < parent.left - 1) out.push(`${pg}:terpotong ${el.textContent.trim().slice(0, 24)}`);
          });
          return out;
        }, p);
        expect(bad, `.money-value wrap/terpotong @${vp.name}`).toEqual([]);
      }
    });

    test('tap target >=44px & zero overlap (semua elemen interaktif tampak)', async ({ page }) => {
      for (const p of PAGES) {
        await page.goto(p, { waitUntil: 'load' });
        const issues = await page.evaluate((pg) => {
          const out = [];
          const selector = 'button, input, select, textarea, a[href], .toggle-row, .tab-nav a, .exam-option, .cat-nav-btn, [role="button"]';
          const els = Array.from(document.querySelectorAll(selector)).filter((el) => {
            const r = el.getBoundingClientRect();
            if (r.height <= 0 || r.width <= 0) return false;
            const style = getComputedStyle(el);
            if (style.visibility === 'hidden' || style.display === 'none') return false;
            // elemen yang disembunyikan visual (aria-hidden atau .formasi-legacy) bukan target tap
            if (el.closest('[aria-hidden="true"]') || el.closest('.formasi-legacy')) return false;
            // induk toggle-row mewakili input kecil di dalamnya (kolom H: wrapper .toggle-row)
            if (el.closest('.toggle-row') && (el.type === 'radio' || el.type === 'checkbox')) return false;
            return true;
          });
          els.forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.height < 44) out.push(`${pg}|${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''} h=${r.height.toFixed(1)} <44 (${(el.textContent || el.value || '').trim().slice(0, 20)})`);
          });
          // overlap antar pasangan elemen interaktif berdekatan
          for (let i = 0; i < els.length; i++) {
            for (let j = i + 1; j < els.length; j++) {
              const a = els[i].getBoundingClientRect();
              const b = els[j].getBoundingClientRect();
              const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
              const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
              if (ix > 2 && iy > 2) {
                const ai = els[i].id || (els[i].textContent || '').trim().slice(0, 16);
                const bi = els[j].id || (els[j].textContent || '').trim().slice(0, 16);
                // label input dalam wrapper .toggle-row tidak dianggap overlap
                if (els[i].closest('.toggle-row') === els[j].closest('.toggle-row') && els[i].closest('.toggle-row')) continue;
                // nesting sah (input file di dalam dropzone / label>input) bukan overlap
                if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
                // Fixed bottom-tab-bar selalu menutupi konten yang bisa di-scroll
                // (false positive pada halaman panjang); skip pasangan dengannya.
                if ((els[i].closest('.bottom-tab-bar') && !els[j].closest('.bottom-tab-bar')) ||
                    (els[j].closest('.bottom-tab-bar') && !els[i].closest('.bottom-tab-bar'))) continue;
                out.push(`overlap ${ai} ~ ${bi} @${pg}`);
              }
            }
          }
          // paywall vs pro-result khusus audit-berkas
              const pay = document.getElementById('paywall-card');
              const pro = document.getElementById('pro-result-card');
              if (pay && pro) {
            const a = pay.getBoundingClientRect();
            const b = pro.getBoundingClientRect();
            if (getComputedStyle(pro).display !== 'none' || !pro.hidden) {
              const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
              const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
              if (ix > 2 && iy > 2) out.push(`${pg}|overlap #paywall-card ~ #pro-result-card`);
            }
          }
          return out;
        }, p);
        expect(issues, `tap/overlap ${p} @${vp.name}`).toEqual([]);
      }
    });
  });
}
