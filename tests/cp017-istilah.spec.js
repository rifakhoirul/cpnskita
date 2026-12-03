// CP-017: bagian "Istilah penting" — satu pengungkap native details + tautan footer
const { test, expect } = require('@playwright/test');

const PAGES = ['index', 'formasi', 'checklist', 'tryout', 'audit-berkas', 'paket', 'privacy', 'terms', 'disclaimer'];
const VIEWPORTS = [
  { width: 375, height: 667 },
  { width: 360, height: 640 },
  { width: 412, height: 915 },
];

for (const vp of VIEWPORTS) {
  test(`cp017-istilah @${vp.width}x${vp.height} › index: ketuk buka/tutup, isi >=16 entri, Enter/Space`, async ({ page, browser }) => {
    const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    const errors = [];
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto('/index.html');

    const detailsOpen = p.locator('#istilah details[open]');
    const summary = p.locator('#istilah summary');
    await expect(detailsOpen).toHaveCount(0); // tertutup default

    // ketuk tunggal membuka & tetap terbuka setelah 500 ms (toggle ganda)
    await summary.scrollIntoViewIfNeeded();
    await summary.tap();
    await p.waitForTimeout(500);
    await expect(detailsOpen).toHaveCount(1);
    const entries = p.locator('#istilah .istilah-entry');
    await expect(entries).toHaveCount(16);
    const box = await p.locator('#istilah .istilah-dl').boundingBox();
    expect(box.height).toBeGreaterThan(0);
    const sb = await summary.boundingBox();
    expect(sb.height).toBeGreaterThanOrEqual(48);

    // ketuk kedua menutup
    await summary.tap();
    await p.waitForTimeout(100);
    await expect(detailsOpen).toHaveCount(0);

    // Enter dan Space
    await summary.focus();
    await p.keyboard.press('Enter');
    await expect(detailsOpen).toHaveCount(1);
    await p.keyboard.press('Space');
    await expect(detailsOpen).toHaveCount(0);

    // footer tautan Istilah → membuka dan terlihat
    await p.locator('#app-footer').locator('a', { hasText: 'Istilah' }).scrollIntoViewIfNeeded();
    await p.locator('#app-footer').locator('a', { hasText: 'Istilah' }).tap();
    await p.waitForTimeout(400);
    await expect(detailsOpen).toHaveCount(1);

    // tidak ada overflow horizontal
    expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

    expect(errors).toEqual([]);
    await ctx.close();
  });

  test(`cp017-istilah @${vp.width}x${vp.height} › halaman lain: tautan footer membuka #istilah`, async ({ page, browser }) => {
    const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    const errors = [];
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    p.on('pageerror', (e) => errors.push(String(e)));
    for (const pg of PAGES.filter((x) => x !== 'index')) {
      await p.goto('/' + pg + '.html');
      const link = p.locator('#app-footer').locator('a', { hasText: 'Istilah' });
      await expect(link).toHaveCount(1);
      await link.scrollIntoViewIfNeeded();
      await link.tap();
      await p.waitForURL(/index\.html#istilah/);
      await p.waitForTimeout(400);
      await expect(p.locator('#istilah details[open]')).toHaveCount(1);
      const inView = await p.evaluate(() => {
        const r = document.getElementById('istilah').getBoundingClientRect();
        return r.top < window.innerHeight && r.bottom > 0;
      });
      expect(inView, pg + ': #istilah terlihat di viewport').toBe(true);
      expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
    await ctx.close();
  });

  test(`cp017-istilah @${vp.width}x${vp.height} › formasi: hasil tetap di atas, kolom cari terbaca penuh, halaman bisa di-scroll`, async ({ page, browser }) => {
    const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    const errors = [];
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto('/formasi.html');

    // bagian istilah sudah tidak ada di formasi
    await expect(p.locator('#istilah')).toHaveCount(0);
    await expect(p.locator('.istilah-btn')).toHaveCount(0);

    // daftar hasil tetap di atas footer/istilah
    const first = p.locator('.formasi-item, [data-testid="formasi-row"], #formasi-list > *').first();
    if (await first.count()) {
      const fb = await first.boundingBox();
      expect(fb.y).toBeLessThan(vp.height);
    }

    // placeholder terbaca penuh di 360px
    const inp = p.locator('#input-search-formasi');
    await expect(inp).toHaveAttribute('placeholder', 'Cari jabatan, jurusan, instansi');
    await expect(inp).toHaveCSS('font-size', '16px');

    // halaman tetap bisa di-scroll
    await p.mouse.move(vp.width / 2, vp.height / 2);
    await p.mouse.wheel(0, 400);
    const scrollable = await p.evaluate(() => document.scrollingElement.scrollHeight > document.scrollingElement.clientHeight);
    if (scrollable) await expect.poll(async () => p.evaluate(() => scrollY)).toBeGreaterThan(0);

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
