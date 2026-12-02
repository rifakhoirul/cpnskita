// Pagination formasi — formasi.html (sejak CP-014 pindah dari beranda), 375px & 1280px: klik halaman, back/forward,
// reload, reset filter, tanpa overflow horizontal, 0 console error.
const { test, expect } = require('@playwright/test');

async function gotoBeranda(page, url = '/formasi.html') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url || '/formasi.html', { waitUntil: 'networkidle' });
  await page.waitForSelector('#formasi-result-list .formasi-card, #formasi-result-list .formasi-row, #formasi-result-list > *', { timeout: 10000 });
  return errors;
}

for (const viewport of [{ w: 375, h: 812 }, { w: 1280, h: 800 }]) {
  test(`[${viewport.w}px] klik "Berikutnya" → hal 2, ringkasan & URL terupdate`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.w, height: viewport.h });
    const errors = await gotoBeranda(page);
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 1–20 dari');
    await expect(page.locator('#formasi-pagination')).toBeVisible();

    await page.click(`#formasi-pagination ${viewport.w < 720 ? ".pagination-mobile" : ".pagination-desktop"} [data-page=\"2\"]`);
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 21–40 dari');
    await expect(page).toHaveURL(/page=2/);
    if (viewport.w < 720) {
      await expect(page.locator('#formasi-page-status')).toHaveText('Hal 2 dari 5');
    } else {
      await expect(page.locator('#formasi-pagination .pagination-desktop .is-active')).toHaveText('2');
      await expect(page.locator('#formasi-pagination .pagination-desktop .is-active')).toHaveAttribute('aria-current', 'page');
    }

    // Hanya satu halaman data dirender (20 baris, bukan 100)
    const cards = await page.locator('#formasi-result-list .formasi-card').count();
    expect(cards).toBe(20);

    // Fokus pindah ke judul daftar
    await expect(page.locator('#formasi-result-count')).toBeFocused();

    // Back/forward mengembalikan halaman
    await page.goBack();
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 1–20');
    await page.goForward();
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 21–40');

    // Reload mempertahankan halaman
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 21–40');

    // Halaman di luar rentang → clamp ke halaman valid
    await page.goto('/formasi.html?page=999', { waitUntil: 'networkidle' });
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 81–90');

    // Ganti filter → kembali ke halaman 1
    await page.goto('/formasi.html?page=3', { waitUntil: 'networkidle' });
    await page.fill('#input-search-formasi', 'a');
    await page.press('#input-search-formasi', 'Enter');
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 1–');
    await expect(page).not.toHaveURL(/page=/);

    expect(errors.filter((e) => !e.includes('favicon'))).toEqual([]);
  });
}

test('[375px] tanpa overflow horizontal & tombol ≥44px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoBeranda(page);
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const h = await page.locator('#formasi-pagination button:visible').first().evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeGreaterThanOrEqual(44);
});

test('[1280px] nomor halaman dengan elipsis saat banyak halaman', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  // Mock 1000 formasi → 50 halaman, supaya elipsis muncul
  const data = await page.request.get('http://localhost:8096/data/formasi-2026.json').then((r) => r.json());
  const big = [];
  const base = data.formasi;
  while (big.length < 1000) {
    base.forEach((f) => big.push({ ...f, kode: f.kode + '-' + big.length }));
  }
  big.length = 1000;
  await page.route('**/data/formasi-2026.json*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ formasi: big }) }));
  await gotoBeranda(page, '/formasi.html?page=25');
  await expect(page.locator('#formasi-pagination .pagination-desktop')).toBeVisible();
  await expect(page.locator('#formasi-pagination .pagination-ellipsis')).toHaveCount(2);
  await expect(page.locator('#formasi-pagination .pagination-desktop .is-active')).toHaveText('25');
  await expect(page.locator('#formasi-result-count')).toContainText('dari 1.000 formasi');
});

test('[375px] state kosong memberi saran', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoBeranda(page);
  await page.fill('#input-search-formasi', 'zzz-tidak-ada-xyz');
  await page.press('#input-search-formasi', 'Enter');
  await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 0 dari 0');
});
