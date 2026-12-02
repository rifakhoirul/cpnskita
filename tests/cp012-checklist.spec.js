/* CP-012 — E2E halaman checklist.html + navigasi 4 menu di semua halaman.
 * Viewport bawaan 375x812 (playwright.config); uji juga 360 & 1280.
 */
import { test, expect } from '@playwright/test';

const PAGES = [
  { file: '/index.html', current: 'Home' },
  { file: '/formasi.html', current: 'Formasi' },
  { file: '/checklist.html', current: 'Checklist' },
  { file: '/tryout.html', current: 'Tryout' },
  { file: '/audit-berkas.html', current: 'Audit' },
  { file: '/privacy.html', current: 'Home' },
  { file: '/terms.html', current: 'Home' },
  { file: '/disclaimer.html', current: 'Home' }
];

test.describe('CP-012: tab bar 5 menu di semua halaman', () => {
  for (const p of PAGES) {
    test(`bottom tab bar: 5 item, aria-current di ${p.file}`, async ({ page }) => {
      await page.goto(p.file);
      const tabs = page.locator('.bottom-tab-bar a');
      await expect(tabs).toHaveCount(5);
      await expect(tabs.filter({ hasText: 'Home' })).toHaveCount(1);
      await expect(tabs.filter({ hasText: 'Formasi' })).toHaveCount(1);
      await expect(tabs.filter({ hasText: 'Checklist' })).toHaveCount(1);
      await expect(tabs.filter({ hasText: 'Tryout' })).toHaveCount(1);
      await expect(tabs.filter({ hasText: 'Audit' })).toHaveCount(1);
      // Tap area >= 44px & tidak terpotong
      const heights = await tabs.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
      heights.forEach((h) => expect(h).toBeGreaterThanOrEqual(44));
      // aria-current="page" tepat satu, pada menu halaman ini
      const currents = page.locator('.bottom-tab-bar a[aria-current="page"]');
      await expect(currents).toHaveCount(1);
      await expect(currents).toContainText(p.current);
      // Desktop tab-nav juga 5 item
      await expect(page.locator('nav.tab-nav a')).toHaveCount(5);
      await expect(page.locator('nav.tab-nav a[aria-current="page"]')).toContainText(p.current === 'Audit' ? 'Audit' : p.current);
    });
  }

  test('tidak ada overflow horizontal di 360px dan 375px (checklist)', async ({ page }) => {
    for (const vw of [360, 375]) {
      await page.setViewportSize({ width: vw, height: 640 });
      await page.goto('/checklist.html');
      const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    }
  });
});

test.describe('CP-012: halaman checklist.html', () => {
  test('8 item berkelompok, tap baris = centang, progres sinkron', async ({ page }) => {
    await page.goto('/checklist.html');
    await expect(page.locator('#checklist-items-list input[type="checkbox"]')).toHaveCount(8);
    await expect(page.locator('.chk-group')).toHaveCount(4);
    await expect(page.locator('.chk-group-title')).toHaveCount(4);
    // Teks item tidak berubah: cocok dengan app.js (tapi urutan mengikuti GROUPS di checklist.js)
    const texts = await page.locator('#checklist-items-list .chk-text').allTextContents();
    const orig = await page.evaluate(() => window.CPNSChecklist.ITEMS);
    // Urutan yang dirender mengikuti GROUPS: [0,3, 1,2, 4,5,6, 7]
    const expectedOrder = [0, 3, 1, 2, 4, 5, 6, 7];
    const expected = expectedOrder.map(i => orig[i]);
    expect(texts).toEqual(expected);

    await page.locator('.chk-text', { hasText: orig[0] }).click();
    await expect(page.locator('#checklist-progress-text')).toHaveText('1 dari 8 siap');
    await expect(page.locator('#checklist-progress')).toHaveAttribute('aria-valuenow', '1');
    await expect(page.locator('#checklist-progress-bar')).toHaveCSS('width', /px/);
    const barPct = await page.locator('#checklist-progress-bar').evaluate(el => el.style.width);
    expect(barPct).toMatch(/^(12\.5|13)(\.\d+)?%$/);
    await page.locator('.chk-text', { hasText: orig[3] }).click();
    await expect(page.locator('#checklist-progress-text')).toHaveText('2 dari 8 siap');
    // Baris tercentang: class done, checkbox checked
    await expect(page.locator('.chk-row.done')).toHaveCount(2);
  });

  test('progres persist setelah reload', async ({ page }) => {
    await page.goto('/checklist.html');
    const orig = await page.evaluate(() => window.CPNSChecklist.ITEMS);
    await page.locator('.chk-text', { hasText: orig[0] }).click();
    await page.reload();
    await expect(page.locator('#checklist-progress-text')).toHaveText('1 dari 8 siap');
  });

  test('reset dengan dialog konfirmasi: batal menyimpan, hapus mengosongkan', async ({ page }) => {
    await page.goto('/checklist.html');
    const boxes = page.locator('#checklist-items-list input[type="checkbox"]');
    await boxes.nth(0).check();
    await page.click('#btn-reset-checklist');
    await expect(page.locator('#chk-reset-dialog')).toBeVisible();
    await expect(page.locator('#chk-reset-text')).toContainText('Hapus semua centang?');
    await page.click('#btn-reset-cancel');
    await expect(page.locator('#chk-reset-dialog')).not.toBeVisible();
    await expect(boxes.nth(0)).toBeChecked();
    await page.click('#btn-reset-checklist');
    await page.click('#btn-reset-confirm');
    await expect(boxes.nth(0)).not.toBeChecked();
    await expect(page.locator('#checklist-progress-text')).toHaveText('0 dari 8 siap');
    expect(await page.evaluate(() => localStorage.getItem('cp_checklist_v1'))).toBeNull();
  });

  test('8/8 → kartu "Semua siap" dengan tombol SSCASN', async ({ page }) => {
    await page.goto('/checklist.html');
    const boxes = page.locator('#checklist-items-list input[type="checkbox"]');
    const n = await boxes.count();
    for (let i = 0; i < n; i++) await boxes.nth(i).check();
    await expect(page.locator('#chk-done-card')).toBeVisible();
    await expect(page.locator('#chk-done-card')).toContainText('Semua siap');
    const sscasn = page.locator('#chk-done-card a', { hasText: 'Daftar di SSCASN' });
    await expect(sscasn).toHaveAttribute('href', 'https://sscasn.bkn.go.id');
    await expect(sscasn).toHaveAttribute('target', '_blank');
    await expect(sscasn).toHaveAttribute('rel', /noopener/);
  });

  test('intro "Selengkapnya" membuka catatan siaran pers BKN', async ({ page }) => {
    await page.goto('/checklist.html');
    const panel = page.locator('#chk-intro-detail');
    await expect(panel).toBeHidden();
    await page.click('#btn-intro-more');
    await expect(page.locator('#btn-intro-more')).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('transkrip');
    await expect(panel).toContainText('pengumuman instansi yang kamu lamar');
    await expect(panel.locator('a')).toHaveAttribute('href', /bkn\.go\.id/);
  });

  test('noscript berisi 8 item statis', async ({ page }) => {
    await page.goto('/checklist.html');
    const html = await page.content();
    const m = html.match(/<noscript[\s\S]*?<\/noscript>/i);
    expect(m).toBeTruthy();
    expect((m[0].match(/<li>/g) || []).length).toBe(8);
  });

  test('progress bar sticky: satu elemen dengan teks di dalamnya, tinggi <= 64px', async ({ page }) => {
    await page.goto('/checklist.html');
    const box = await page.locator('#checklist-progress').boundingBox();
    expect(box.height).toBeLessThanOrEqual(64);
    const text = page.locator('#checklist-progress-text');
    await expect(text).toBeVisible();
  });

  test('desktop 1280px: konten satu kolom maks ~720px', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/checklist.html');
    const w = await page.evaluate(() => document.querySelector('main').getBoundingClientRect().width);
    expect(w).toBeLessThanOrEqual(720 + 34); /* padding 16px x2 + toleransi */
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('0 console error saat memuat checklist', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', (err) => errors.push(String(err)));
    await page.goto('/checklist.html');
    await expect(page.locator('#checklist-items-list .chk-row')).toHaveCount(8);
    expect(errors).toEqual([]);
  });

  test('tautan lama index.html#checklist diarahkan ke checklist.html', async ({ page }) => {
    await page.goto('/index.html#checklist');
    await page.waitForURL(/checklist\.html/);
    expect(page.url()).toContain('checklist.html');
  });

  test('meta: canonical, JSON-LD WebPage, title sesuai spec', async ({ page }) => {
    await page.goto('/checklist.html');
    await expect(page).toHaveTitle(/Checklist Berkas CPNS 2026 \(Anti-TMS\)/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://cpns.cvkita.id/checklist.html');
    const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
    const parsed = JSON.parse(ld);
    expect(parsed['@type']).toBe('WebPage');
    await expect(page.locator('h1')).toHaveText(/Checklist Berkas Anti-TMS/);
  });
});
