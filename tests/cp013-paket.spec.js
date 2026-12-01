// CP-013 — E2E paket.html + kartu harga ringkas beranda.
// Viewport: 375x667, 360x640 (spec) + 1280x800 (desktop).
import { test, expect } from '@playwright/test';

const VPS = [
  { name: 'm375', width: 375, height: 667 },
  { name: 'm360', width: 360, height: 640 },
  { name: 'd1280', width: 1280, height: 800 },
];

test.describe(() => {
  for (const vp of VPS) {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test(`paket @${vp.name}: harga tampil sekali (visibel)`, async ({ page }) => {
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto('/paket.html', { waitUntil: 'networkidle' });
      const hits = await page.evaluate(() => {
        const re = /Rp\s?29\.000/;
        const els = [...document.querySelectorAll('body *')].filter(el =>
          re.test(el.textContent || '') &&
          [...el.children].every(c => !re.test(c.textContent || '')));
        return els.filter(el => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
        }).length;
      });
      expect(hits).toBe(1);
      expect(errors).toEqual([]);
    });

    test(`paket @${vp.name}: tanpa overflow horizontal`, async ({ page }) => {
      await page.goto('/paket.html', { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test(`paket @${vp.name}: accordion buka/tutup aria-expanded`, async ({ page }) => {
      await page.goto('/paket.html', { waitUntil: 'networkidle' });
      const btn = page.locator('#paket-detail-btn-kuota');
      const panel = page.locator('#paket-detail-panel-kuota');
      await expect(btn).toHaveAttribute('aria-expanded', 'false');
      await expect(panel).toBeHidden();
      await btn.click();
      await expect(btn).toHaveAttribute('aria-expanded', 'true');
      await expect(panel).toBeVisible();
      await btn.click();
      await expect(btn).toHaveAttribute('aria-expanded', 'false');
      await expect(panel).toBeHidden();
    });

    test(`paket @${vp.name}: link "Sudah punya kode? Aktifkan" ke alur aktivasi lama`, async ({ page }) => {
      await page.goto('/paket.html', { waitUntil: 'networkidle' });
      await expect(page.locator('#paket-activate')).toContainText('Sudah punya kode?');
      await expect(page.locator('#paket-activate-link')).toHaveAttribute('href', /audit-berkas\.html#paywall-card/);
    });
  }

  test('paket @m375: tombol "Beli Paket Penuh" terlihat tanpa scroll', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/paket.html', { waitUntil: 'networkidle' });
    await expect(page.locator('#paket-buy')).toBeVisible();
    const box = await page.locator('#paket-buy').boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(667);
  });

  test('paket @m375: sticky CTA muncul setelah scroll melewati tombol utama', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/paket.html', { waitUntil: 'networkidle' });
    await expect(page.locator('#paket-sticky')).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator('#paket-sticky')).toBeVisible();
  });

  test('paket @d1280: satu kolom tengah maks ~560px', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/paket.html', { waitUntil: 'networkidle' });
    const w = await page.evaluate(() => {
      const m = document.querySelector('main');
      const cs = getComputedStyle(m);
      return Math.min(m.getBoundingClientRect().width, parseFloat(cs.maxWidth) || Infinity);
    });
    expect(w).toBeLessThanOrEqual(576);
  });

  test('semua tombol beli menuju alur sama (paket → audit-berkas.html#paywall-card)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/paket.html', { waitUntil: 'networkidle' });
    await expect(page.locator('#paket-buy')).toHaveAttribute('href', /audit-berkas\.html#paywall-card/);
    await expect(page.locator('#paket-sticky-buy')).toHaveAttribute('href', /audit-berkas\.html#paywall-card/);
    // tryout: Beli akses → paket.html
    await page.goto('/tryout.html', { waitUntil: 'networkidle' });
    const beli = page.locator('#cat-intro-card a', { hasText: 'Beli akses' });
    await expect(beli).toHaveAttribute('href', /paket\.html/);
    // paket → audit-berkas (alur lama tetap ada)
    await page.goto('/audit-berkas.html', { waitUntil: 'networkidle' });
    await expect(page.locator('#btn-buy-pro')).toBeVisible();
  });

  test('beranda: hanya kartu ringkas (tanpa 4 paragraf detail harga)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/index.html', { waitUntil: 'networkidle' });
    const card = page.locator('#harga-paket');
    await expect(card).toContainText('Paket Penuh');
    await expect(card.locator('a', { hasText: 'Lihat paket' })).toHaveAttribute('href', /paket\.html/);
    // kartu ringkas: tinggi wajar (~<=260px), tanpa breakdown-row/refund/metode detail
    const h = (await card.boundingBox()).height;
    expect(h).toBeLessThanOrEqual(260);
    await expect(card.locator('.breakdown-row')).toHaveCount(0);
    await expect(card).not.toContainText('refund');
    // posisi: setelah kartu checklist
    const order = await page.evaluate(() => {
      const ids = ['nav-formasi', 'countdown-banner', 'nav-checklist-card', 'harga-paket'];
      return ids.map(id => document.getElementById(id).getBoundingClientRect().top);
    });
    expect(order[3]).toBeGreaterThan(Math.max(order[0], order[1], order[2]));
  });
});
