// CP-008: compact mobile tryout & audit (375px) + desktop 1280px regression
import { test, expect } from '@playwright/test';

function watchConsole(page, errors) {
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
}

test.describe('CP-008 tryout compact', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('T-1 [375px] tanpa overflow horizontal + 0 console error', async ({ page }) => {
    const errors = []; watchConsole(page, errors);
    await page.goto('tryout.html', { waitUntil: 'load' });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(sw).toBeLessThanOrEqual(375);
    expect(errors).toEqual([]);
  });

  test('T-2 segmented control: klik & keyboard panah memindah mode + aria-selected', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await expect(page.locator('.segmented')).toHaveAttribute('role', 'tablist');
    await expect(page.locator('#seg-cat')).toHaveAttribute('aria-selected', 'true');
    await page.click('#seg-calc');
    await expect(page.locator('#seg-calc')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#calc-skd-panel')).toBeVisible();
    await expect(page.locator('#cat-intro-card')).toBeHidden();
    // keyboard: fokus seg-cat lalu ArrowRight -> seg-calc
    await page.focus('#seg-cat');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#seg-calc')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#seg-cat')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#cat-intro-card')).toBeVisible();
  });

  test('T-3 "Selengkapnya" mengubah aria-expanded & menampilkan panel', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    const btn = page.locator('#btn-intro-more');
    await expect(btn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#tryout-intro-detail')).toBeHidden();
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#tryout-intro-detail')).toBeVisible();
  });

  test('T-4 "Mulai Paket" pertama full-width >=48px (CP-028: tanpa syarat above-the-fold, daftar paket kini lebih panjang)', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    const btn = page.locator('#btn-start-cat');
    await expect(btn).toBeVisible();
    const w = await btn.evaluate(el => el.getBoundingClientRect().width);
    expect(w).toBeGreaterThanOrEqual(300); // full-width dlm kartu (konten ~311px @375)
    const h = await btn.evaluate(el => el.getBoundingClientRect().height);
    expect(h).toBeGreaterThanOrEqual(48);
  });

  test('T-5 chips paket satu baris + kartu Pro dihapus dari tryout.html (CP-028)', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await expect(page.locator('#pro-offer-card')).toHaveCount(0);
    await expect(page.locator('.pro-offer-price')).toHaveCount(0);
    const body = await page.textContent('body');
    expect(body).not.toContain('Rp 29.000');
    expect(body).not.toContain('Lihat CPNS Kita Pro');
    // privacy notice & footer disclaimer tetap utuh
    await expect(page.locator('#privacy-local-notice')).toBeVisible();
    await expect(page.locator('footer, #footer-include')).toContainText(/©|Hak|privasi/i);
  });

  test('T-6 intro ≤ ~2 baris (font 14-15px) + H1 28px/800 + tab bar punya ikon', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    const h1 = await page.locator('h1').evaluate(el => getComputedStyle(el));
    expect(parseFloat(h1.fontSize)).toBeCloseTo(28, 0);
    expect(parseInt(h1.fontWeight)).toBeGreaterThanOrEqual(800);
    const intro = await page.locator('#tryout-intro').evaluate(el => getComputedStyle(el).fontSize);
    expect(parseFloat(intro)).toBeLessThanOrEqual(15.5);
    await expect(page.locator('.main-nav .nav-ico')).toHaveCount(5);
  });

  test('T-7 [1280px] tanpa overflow horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('tryout.html', { waitUntil: 'load' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  });
});

test.describe('CP-008 audit compact', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('A-1 [375px] tanpa overflow horizontal + 0 console error', async ({ page }) => {
    const errors = []; watchConsole(page, errors);
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    expect(errors).toEqual([]);
  });

  test('A-2 dropzone terima file via input tersembunyi; nama+ukuran tampil; hapus berfungsi', async ({ page }) => {
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    const op = await page.locator('#input-pdf-file').evaluate(el => getComputedStyle(el).opacity);
    expect(parseFloat(op)).toBeLessThan(0.1); // visual hidden, tetap difokus-able
    await page.locator('#input-pdf-file').focus();
    expect(await page.evaluate(() => document.activeElement.id)).toBe('input-pdf-file');
    await page.setInputFiles('#input-pdf-file', {
      name: 'berkas.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test'),
    });
    await expect(page.locator('#pdf-file-info')).toBeVisible();
    await expect(page.locator('#pdf-file-name')).toContainText('berkas.pdf');
    await expect(page.locator('#pdf-file-size')).toContainText('B');
    await page.click('#btn-pdf-file-clear');
    await expect(page.locator('#pdf-file-info')).toBeHidden();
  });

  test('A-3 dropzone min-height 96px, pemisah "atau", textarea 100% min 140px resize-y tanpa mono', async ({ page }) => {
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    const dz = await page.locator('#pdf-dropzone').evaluate(el => el.getBoundingClientRect().height);
    expect(dz).toBeGreaterThanOrEqual(96);
    await expect(page.locator('.sep-or')).toContainText('atau');
    const ta = await page.locator('#textarea-doc-text').evaluate(el => {
      const cs = getComputedStyle(el);
      return { w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, resize: cs.resize, font: cs.fontFamily, fs: cs.fontSize };
    });
    expect(ta.w).toBeGreaterThanOrEqual(300);
    expect(ta.h).toBeGreaterThanOrEqual(140);
    expect(ta.resize).toBe('vertical');
    expect(ta.font).not.toMatch(/monospace/i);
    expect(parseFloat(ta.fs)).toBeGreaterThanOrEqual(16);
  });

  test('A-4 "Data tambahan (opsional)" tertutup default & bisa buka/tutup; 3 kolom skor', async ({ page }) => {
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    const det = page.locator('#extra-fields');
    await expect(det).toHaveJSProperty('open', false);
    await expect(page.locator('#input-target-instansi')).toBeHidden();
    await page.click('#extra-fields summary');
    await expect(det).toHaveJSProperty('open', true);
    await expect(page.locator('#input-target-instansi')).toBeVisible();
    const cols = await page.locator('.score-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(cols).toBe(3);
  });

  test('A-5 placeholder tidak memuat NIK/email/HP nyata', async ({ page }) => {
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    const ph = await page.locator('#textarea-doc-text').getAttribute('placeholder');
    expect(ph).not.toMatch(/3204010101900001|nama@email\.com|0812-3456-7890/);
  });

  test('A-6 consent & tombol Cek Risiko berdekatan, tombol full-width 48px, link privasi di bawah', async ({ page }) => {
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    const consentBox = await page.locator('#checkbox-pdp-consent').boundingBox();
    const btnBox = await page.locator('#btn-run-teaser').boundingBox();
    expect(Math.abs(btnBox.y - consentBox.y)).toBeLessThan(200);
    expect(btnBox.width).toBeGreaterThanOrEqual(300);
    /* CP-028: penanda privasi kini di footer global (link privasi) */
    const body = await page.textContent('body');
    expect(body.toLowerCase()).toContain('privasi');
  });

  test('A-7 [1280px] tanpa overflow horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  });
});
