// CP-013/CP-020 — E2E paket.html (CPNS Kita Pro) — harga, accordion, aktivasi in-page.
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

    test(`paket @${vp.name}: aktivasi kode ada di halaman (in-page)`, async ({ page }) => {
      await page.goto('/paket.html', { waitUntil: 'networkidle' });
      await expect(page.locator('#paket-activate-card')).toContainText('Punya kode lisensi?');
      await expect(page.locator('#btn-activate-license')).toBeVisible();
      await expect(page.locator('#input-license-code')).toBeVisible();
    });
  }

  test('paket @m375: tombol "Beli CPNS Kita Pro" terlihat tanpa scroll', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/paket.html', { waitUntil: 'networkidle' });
    await expect(page.locator('#btn-buy-pro')).toBeVisible();
    const box = await page.locator('#btn-buy-pro').boundingBox();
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

  test('titik masuk Pro: kartu harga beranda → paket.html; audit-berkas non-Pro tanpa tombol beli', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/index.html', { waitUntil: 'networkidle' });
    // kartu harga beranda (paket.js) menaut ke halaman Pro
    const kartu = page.locator('#app-footer a[href="paket.html"]');
    await expect(kartu).toBeVisible();
    // audit non-Pro: tidak ada tombol beli/kode
    await page.goto('/audit-berkas.html', { waitUntil: 'networkidle' });
    await expect(page.locator('#btn-buy-pro')).toHaveCount(0);
    await expect(page.locator('#btn-run-pro')).toHaveCount(0);
  });

  test('beranda CP-014: Home murni — tanpa kartu harga/checklist, ada link paket di footer', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/index.html', { waitUntil: 'networkidle' });
    await expect(page.locator('#harga-paket')).toHaveCount(0);
    await expect(page.locator('#nav-checklist-card')).toHaveCount(0);
    await expect(page.locator('#home-feature-menu')).toBeVisible();
    await expect(page.locator('#countdown-banner')).toBeVisible();
    await expect(page.locator('#app-footer a[href="paket.html"]')).toBeVisible();
  });
});
