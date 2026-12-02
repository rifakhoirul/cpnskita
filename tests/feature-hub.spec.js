// Feature Hub (Menu Fitur) beranda — CP-012 lanjutan permintaan pengguna
// Verifikasi: section + 4 kartu, href benar, tap target >=44px,
// tanpa overflow/overlap, 0 console error (375x812 & 1280x800).
import { test, expect } from '@playwright/test';

const CARDS = [
  { id: 'feat-card-formasi', href: 'formasi.html', title: 'Pencari Formasi' },
  { id: 'feat-card-checklist', href: 'checklist.html', title: 'Checklist Anti-TMS (Tidak Memenuhi Syarat)' },
  { id: 'feat-card-tryout', href: 'tryout.html', title: 'Tryout CAT SKD' },
  { id: 'feat-card-audit', href: 'audit-berkas.html', title: 'AI Audit Berkas' },
];

for (const viewport of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
  test(`feature hub @${viewport.width}x${viewport.height}: 4 kartu tampil bersih, tanpa overflow`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

    await page.setViewportSize(viewport);
    await page.goto('/index.html', { waitUntil: 'networkidle' });

    const menu = page.locator('#home-feature-menu');
    await expect(menu).toBeVisible();

    for (const c of CARDS) {
      const card = page.locator(`#${c.id}`);
      await expect(card, `kartu ${c.id}`).toBeVisible();
      await expect(card).toHaveAttribute('href', c.href);
      await expect(card.locator('h3')).toHaveText(c.title);
      // tap target >= 44px
      const box = await card.boundingBox();
      expect(box.width, `${c.id} width`).toBeGreaterThanOrEqual(44);
      expect(box.height, `${c.id} height`).toBeGreaterThanOrEqual(44);
    }

    // badge Gratis/AI
    await expect(page.locator('#feat-card-formasi .feature-badge')).toHaveText('Gratis');
    await expect(page.locator('#feat-card-checklist .feature-badge')).toHaveText('Gratis');
    await expect(page.locator('#feat-card-tryout .feature-badge')).toHaveText('1 set gratis');
    await expect(page.locator('#feat-card-audit .feature-badge')).toHaveText('Gratis dengan kuota');

    // tanpa scroll horizontal
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    // kartu tidak saling tumpang tindih
    const overlaps = await page.evaluate(() => {
      const els = ['feat-card-formasi', 'feat-card-checklist', 'feat-card-tryout', 'feat-card-audit'].map((id) => document.getElementById(id).getBoundingClientRect());
      for (let i = 0; i < els.length; i++) {
        for (let j = i + 1; j < els.length; j++) {
          const a = els[i], b = els[j];
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) return `${i}-${j}`;
        }
      }
      return null;
    });
    expect(overlaps).toBeNull();

    // kartu jadwal di bawahnya tetap ada
    await expect(page.locator('#countdown-banner')).toBeVisible();
    expect(errors, 'console/page error').toEqual([]);
  });
}

test('feature hub: klik kartu formasi & checklist menuju halaman fiturnya', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/index.html', { waitUntil: 'networkidle' });
  await page.locator('#feat-card-formasi').click();
  await expect(page).toHaveURL(/formasi\.html/);
  await page.goto('/index.html', { waitUntil: 'networkidle' });
  await page.locator('#feat-card-checklist').click();
  await expect(page).toHaveURL(/checklist\.html/);
});
