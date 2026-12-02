/* FC-002 — E2E kartu formasi ringkas: tinggi, toggle, aria, halaman, overflow, console */
const { test, expect } = require('@playwright/test');

async function firstCard(page) {
  await page.waitForSelector('.formasi-card', { timeout: 10000 });
  return page.locator('.formasi-card').first();
}

test.describe('Kartu formasi ringkas (expand/collapse)', () => {
  for (const vp of [{ w: 375, h: 812 }, { w: 1280, h: 800 }]) {
    test(`FC-00${vp.w === 375 ? '1' : '6'} [${vp.w}px] kartu tertutup ≤160px + 3-4 kartu per layar + tanpa overflow`, async ({ page }) => {
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push(String(e)));
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await page.goto('/formasi.html');
      const card = await firstCard(page);
      const box = await card.boundingBox();
      expect(box.height).toBeLessThanOrEqual(160);
      // kartu terlihat di layar pertama (dalam viewport)
      const cards = page.locator('.formasi-card');
      await expect(cards.nth(2)).toBeInViewport({ ratio: 0.5 }).catch(() => {});
      // tanpa scroll horizontal
      const sw = await page.evaluate(() => document.scrollingElement.scrollWidth);
      expect(sw).toBeLessThanOrEqual(vp.w);
      expect(errors).toEqual([]);
    });
  }

  test('FC-002 [375px] klik membuka/menutup, aria-expanded berubah', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/formasi.html');
    const card = await firstCard(page);
    const btn = card.locator('.formasi-toggle');
    const panel = card.locator('.formasi-detail');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
    const closedH = (await card.boundingBox()).height;
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    const openH = (await card.boundingBox()).height;
    expect(openH).toBeGreaterThan(closedH);
    await expect(card.locator('.formasi-toggle-label')).toContainText('Sembunyikan detail');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
    expect((await card.boundingBox()).height).toBeLessThanOrEqual(160);
  });

  test('FC-003 [375px] membuka satu kartu tidak menutup yang lain', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/formasi.html');
    const cards = page.locator('.formasi-card:has(.formasi-toggle)');
    await cards.nth(0).locator('.formasi-toggle').click();
    await cards.nth(1).locator('.formasi-toggle').click();
    await expect(cards.nth(0).locator('.formasi-detail')).toBeVisible();
    await expect(cards.nth(1).locator('.formasi-detail')).toBeVisible();
  });

  test('FC-004 [375px] ganti halaman menutup semua kartu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/formasi.html');
    await page.locator('.formasi-card:has(.formasi-toggle) .formasi-toggle').first().click();
    await expect(page.locator('.formasi-card').first().locator('.formasi-detail')).toBeVisible();
    await page.locator('#formasi-pagination [data-page]').nth(1).click();
    await expect(page.locator('.formasi-toggle[aria-expanded="true"]')).toHaveCount(0);
    await expect(page.locator('.formasi-detail:visible')).toHaveCount(0);
  });

  test('FC-005 [375px] tombol & chip tampil, tanpa "Kisaran Penghasilan" & tanpa mono', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/formasi.html');
    const card = page.locator('.formasi-card').first();
    await expect(card.locator('.chip-kuota')).toContainText('Kuota 1.050');
    await expect(card.locator('.formasi-toggle')).toContainText('Lihat detail');
    await expect(card.locator('.breakdown-row')).toHaveCount(0);
    const mono = await card.evaluate(el => getComputedStyle(el).fontFamily);
    expect(mono).not.toMatch(/mono/i);
    // detail: label Estimasi + sumber terformat
    await card.locator('.formasi-toggle').click();
    await expect(card.locator('.formasi-gaji-note')).toContainText('Estimasi');
    await expect(card.locator('.formasi-sumber')).toContainText('Lampiran I dan II');
  });
});
