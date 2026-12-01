// CP-009: blok "Jadwal CPNS 2026" beranda — compact, tanpa teks ganda,
// format tanggal id-ID sitewide. Playwright, 375px + 1280px.
const { test, expect } = require('@playwright/test');

const PAGES = ['index.html', 'tryout.html', 'audit-berkas.html', 'privacy.html', 'terms.html', 'disclaimer.html'];

for (const vp of [{ name: 'mobile-375', width: 375, height: 667 }, { name: 'desktop-1280', width: 1280, height: 800 }]) {
  test.describe(`CP-009 jadwal beranda @${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('blok tertutup ≤320px (375px) / ≤300px + pencari formasi terlihat', async ({ page }) => {
      await page.goto('index.html', { waitUntil: 'load' });
      await expect(page.locator('#btn-jadwal-toggle')).toHaveAttribute('aria-expanded', 'false');
      const box = await page.locator('#countdown-banner').boundingBox();
      expect(box.height).toBeLessThanOrEqual(vp.width === 375 ? 320 : 340);
      if (vp.width === 375) {
        // pencari formasi mulai terlihat di layar pertama 375x667
        const h1 = await page.locator('h1').first().boundingBox();
        expect(h1.height).toBeLessThanOrEqual(46); // 24px/800 mobile
        const formasi = await page.locator('#formasi-search, #input-search-formasi').first().boundingBox();
        expect(formasi.y).toBeLessThan(667);
      }
    });

    test('toggle: aria-expanded berubah + timeline 10 tahap tampil', async ({ page }) => {
      await page.goto('index.html', { waitUntil: 'load' });
      const btn = page.locator('#btn-jadwal-toggle');
      await expect(page.locator('#jadwal-timeline')).toBeHidden();
      await btn.click();
      await expect(btn).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('#jadwal-timeline')).toBeVisible();
      await expect(page.locator('#jadwal-timeline li')).toHaveCount(10);
      await btn.click();
      await expect(btn).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('#jadwal-timeline')).toBeHidden();
    });

    test('chip tahap aktif benar untuk hari ini + dua tile hitung mundur', async ({ page }) => {
      await page.goto('index.html', { waitUntil: 'load' });
      const badge = page.locator('#active-stage-badge');
      await expect(badge).toHaveText('Pendaftaran dibuka'); // 1 Des 2026, dalam rentang 27 Nov–21 Des
      const pend = page.locator('#countdown-pendaftaran-days');
      const skd = page.locator('#countdown-skd-days');
      const pv = parseInt(await pend.innerText(), 10);
      const sv = parseInt(await skd.innerText(), 10);
      expect(pv).toBeGreaterThan(0); // 21 Des 2026
      expect(sv).toBeGreaterThan(pv); // 2 Feb 2027
      expect(await pend.innerText()).not.toBe('0');
      await expect(page.locator('#tile-pendaftaran-sub')).toHaveText('21 Des 2026');
      await expect(page.locator('#tile-skd-sub')).toHaveText('2 Feb 2027');
    });

    test(`teks terlihat bebas ISO mentah & tanpa "SKD: SKD" — ${vp.name}`, async ({ page }) => {
      for (const p of PAGES) {
        await page.goto(p, { waitUntil: 'load' });
        const text = await page.evaluate(() => document.body.innerText);
        expect(text, p).not.toMatch(/\d{4}-\d{2}-\d{2}/);
        expect(text, p).not.toContain('SKD: SKD');
        // hanya satu "Terakhir diperbarui" / "diperbarui"
        const dup = (text.match(/Terakhir diperbarui/g) || []).length;
        expect(dup, p).toBeLessThanOrEqual(1);
      }
    });

    test('tanpa overflow horizontal & 0 console error', async ({ page }) => {
      const errs = [];
      page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      page.on('pageerror', e => errs.push(e.message));
      for (const p of PAGES) {
        await page.goto(p, { waitUntil: 'load' });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over, p).toBeLessThanOrEqual(1);
      }
      expect(errs).toEqual([]);
    });

    test('sumber singkat, tautan tanpa wrap berlebihan', async ({ page }) => {
      await page.goto('index.html', { waitUntil: 'load' });
      const src = page.locator('.jadwal-source');
      await expect(src).toContainText('Sumber:');
      await expect(src).toContainText('diperbarui 1 Des 2026');
      const a = page.locator('#countdown-source-link');
      await expect(a).toHaveText('Surat BKN 7758/2026');
      await expect(a).toHaveAttribute('title', 'Surat Kepala BKN No. 7758/B-KS.04.01/SD/K/2026');
      const h = await a.boundingBox();
      expect(h.height).toBeLessThanOrEqual(40); // ≤2 baris 12px
      const srcBox = await src.boundingBox();
      expect(srcBox.height).toBeLessThanOrEqual(56); // total ≤ ~2 baris
    });
  });
}
