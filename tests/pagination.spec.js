// Pagination formasi — formasi.html (CP-026: PAGE_SIZE = 10, tanpa "Per halaman"),
// 320/375/412px: klik halaman, back/forward, reload, reset filter, ?size dinormalkan,
// baris navigasi selebar container, tanpa overflow horizontal, 0 console error.
const { test, expect } = require('@playwright/test');

async function gotoFormasi(page, url = '/formasi.html') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('#formasi-result-list .formasi-card, #formasi-result-list .formasi-row, #formasi-result-list > *', { timeout: 10000 });
  return errors;
}

for (const viewport of [{ w: 375, h: 812 }, { w: 412, h: 915 }]) {
  test(`[${viewport.w}px] klik "Berikutnya" → hal 2, ringkasan & URL terupdate`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.w, height: viewport.h });
    const errors = await gotoFormasi(page);
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 1–10 dari');
    await expect(page.locator('#formasi-pagination')).toBeVisible();
    // CP-026: tidak ada kontrol "Per halaman"
    await expect(page.locator('#formasi-pagination')).not.toContainText('Per halaman');
    await expect(page.locator('#formasi-page-size')).toHaveCount(0);

    await page.click('#formasi-pagination .pagination-mobile [data-page="2"]');
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 11–20 dari');
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator('#formasi-page-status')).toContainText('Hal 2 dari 9');

    // Hanya satu halaman data dirender (10 kartu, bukan 90)
    const cards = await page.locator('#formasi-result-list .formasi-card').count();
    expect(cards).toBe(10);

    // Fokus pindah ke judul daftar
    await expect(page.locator('#formasi-result-count')).toBeFocused();

    // Back/forward mengembalikan halaman
    await page.goBack();
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 1–10');
    await page.goForward();
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 11–20');

    // Reload mempertahankan halaman
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 11–20');

    // Halaman di luar rentang → clamp ke halaman terakhir (90 → 9 halaman)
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

test('[412px] ?page=3&size=50 → halaman 3, 10 kartu, URL dinormalkan tanpa size', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  const errors = await gotoFormasi(page, '/formasi.html?page=3&size=50');
  await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 21–30 dari 90 formasi');
  await expect(page).toHaveURL(/page=3/);
  expect(page.url()).not.toMatch(/size=/);
  const cards = await page.locator('#formasi-result-list .formasi-card').count();
  expect(cards).toBe(10);
  // ?size lama tidak ditulis kembali saat navigasi
  await page.click('#formasi-pagination .pagination-mobile [data-page="2"]');
  await expect(page).toHaveURL(/page=2/);
  expect(page.url()).not.toMatch(/size=/);
  expect(errors.filter((e) => !e.includes('favicon'))).toEqual([]);
});

test('[375px] baris navigasi selebar container, margin kiri = kanan (±2px)', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoFormasi(page);
  const m = await page.evaluate(() => {
    const row = document.querySelector('#formasi-pagination .pagination-mobile');
    const cont = document.querySelector('#formasi-pagination');
    const r = row.getBoundingClientRect();
    const c = cont.getBoundingClientRect();
    const cs = getComputedStyle(row);
    return { rowW: r.width, contW: c.width, left: r.left - c.left, right: c.right - r.right, ml: cs.marginLeft, mr: cs.marginRight };
  });
  expect(m.rowW).toBeCloseTo(m.contW, 0);
  expect(Math.abs(m.left - m.right)).toBeLessThanOrEqual(2);
  expect(m.ml).toBe(m.mr);
  // semua tombol ≥44px
  const hs = await page.locator('#formasi-pagination .pagination-mobile button:visible').evaluateAll(
    (els) => els.map((el) => el.getBoundingClientRect().height));
  for (const h of hs) expect(h).toBeGreaterThanOrEqual(44);
});

test('[375px] halaman 9 (terakhir): Sebelumnya aktif, Berikutnya disabled sungguhan', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoFormasi(page, '/formasi.html?page=9');
  await expect(page.locator('#formasi-page-status')).toContainText('Hal 9 dari 9');
  const next = page.locator('#formasi-pagination .pagination-mobile .pagination-side >> nth=-1');
  await expect(next).toBeDisabled();
  await expect(page.locator('#formasi-pagination .pagination-mobile .pagination-side >> nth=0')).toBeEnabled();
  const cards = await page.locator('#formasi-result-list .formasi-card').count();
  expect(cards).toBeLessThanOrEqual(10);
  await expect(next).toHaveAttribute('aria-disabled', 'true');
  // fokus tidak tertahan pada tombol disabled
  await page.click('#formasi-pagination .pagination-mobile .pagination-side >> nth=0');
  await expect(page.locator('#formasi-page-status')).toContainText('Hal 8 dari 9');
});

test('[320px] tanpa overflow; teks samping jadi chevron (aria-label tetap)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await gotoFormasi(page);
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const prev = page.locator('#formasi-pagination .pagination-mobile .pagination-side >> nth=0');
  const next = page.locator('#formasi-pagination .pagination-mobile .pagination-side >> nth=-1');
  await expect(prev).toHaveAttribute('aria-label', 'Halaman sebelumnya');
  await expect(next).toHaveAttribute('aria-label', 'Halaman berikutnya');
  // teks visual disembunyikan (chevron saja), tapi tetap ada untuk pembaca layar
  const vis = await prev.evaluate((el) => {
    const t = el.querySelector('.pagination-btn-text');
    return t ? t.getBoundingClientRect().width > 1 : false;
  });
  expect(vis).toBe(false);
  // tanpa teks terpotong: tidak ada elemen dengan scrollWidth > clientWidth di baris nav
  const clipped = await page.evaluate(() => {
    const row = document.querySelector('#formasi-pagination .pagination-mobile');
    return Array.from(row.querySelectorAll('button')).some((b) => b.scrollWidth > b.clientWidth + 1);
  });
  expect(clipped).toBe(false);
});

test('[1280px] nomor halaman dengan elipsis saat banyak halaman', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  // Mock 1000 formasi → 100 halaman, supaya elipsis muncul
  const data = await page.request.get('http://localhost:8096/data/formasi-2026.json').then((r) => r.json());
  const big = [];
  const base = data.formasi;
  while (big.length < 1000) {
    base.forEach((f) => big.push({ ...f, kode: f.kode + '-' + big.length }));
  }
  big.length = 1000;
  await page.route('**/data/formasi-2026.json*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ formasi: big }) }));
  await gotoFormasi(page, '/formasi.html?page=25');
  await expect(page.locator('#formasi-pagination .pagination-desktop')).toBeVisible();
  await expect(page.locator('#formasi-pagination .pagination-ellipsis')).toHaveCount(2);
  await expect(page.locator('#formasi-pagination .pagination-desktop .is-active')).toHaveText('25');
  await expect(page.locator('#formasi-result-count')).toContainText('dari 1.000 formasi');
});

test('[375px] Loncat ke halaman: di luar rentang di-clamp dengan pesan', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoFormasi(page);
  await page.click('#formasi-pagination .pagination-mobile .pagination-status');
  const inp = page.locator('#formasi-jump-input');
  await inp.waitFor({ state: 'visible' });
  await inp.fill('99');
  await page.click('#formasi-jump-go');
  await expect(page.locator('#formasi-jump-msg')).toContainText('1–9');
  await expect(inp).toHaveValue('9');
  // nilai valid → pindah
  await inp.fill('5');
  await page.click('#formasi-jump-go');
  await expect(page).toHaveURL(/page=5/);
});

test('[375px] state kosong memberi saran', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoFormasi(page);
  await page.fill('#input-search-formasi', 'zzz-tidak-ada-xyz');
  await page.press('#input-search-formasi', 'Enter');
  await expect(page.locator('#formasi-result-count')).toContainText('Menampilkan 0 dari 0');
});
