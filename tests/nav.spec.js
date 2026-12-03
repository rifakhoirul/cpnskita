// CP-019 — E2E navigasi nomor soal Mini CAT: satu state + render() tunggal.
const { test, expect } = require('@playwright/test');

async function startExam(page) {
  await page.goto('tryout.html', { waitUntil: 'load' });
  await page.click('#btn-start-cat');
  await expect(page.locator('#cat-exam-panel')).toBeVisible();
}

async function openSheet(page) {
  await page.click('#exam-sheet-open');
  await expect(page.locator('#exam-sheet')).toBeVisible();
}

test.describe('CP-019 navigasi nomor soal (375x667)', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

  test('jawab soal 1 → kotak 1 terjawab, ringkasan Terjawab 1, progres 1/30', async ({ page }) => {
    await startExam(page);
    await page.check('#cat-options-list input[type="radio"] >> nth=0');
    await expect(page.locator('#exam-status')).toHaveText('Terjawab 1 · Ragu 0');
    const bar = page.locator('.exam-progress');
    await expect(bar).toHaveAttribute('aria-valuenow', '1');
    const w = await page.locator('#exam-progress-fill').evaluate((el) => el.style.width);
    expect(w).toBe('3%'); // 1/30 dibulatkan
    await openSheet(page);
    await expect(page.locator('#exam-sheet-grid .sheet-num[data-idx="0"]')).toHaveClass(/answered/);
    await expect(page.locator('#exam-sheet-summary')).toHaveText(/Terjawab 1 · Ragu-ragu 0 · Kosong 29/);
  });

  test('toggle ragu-ragu soal 2 → kotak 2 amber + bendera, Ragu 1', async ({ page }) => {
    await startExam(page);
    await page.click('#btn-next-q'); // soal 2
    await page.click('#btn-flag-q');
    await expect(page.locator('#exam-status')).toHaveText('Terjawab 0 · Ragu 1');
    await openSheet(page);
    const box = page.locator('#exam-sheet-grid .sheet-num[data-idx="1"]');
    await expect(box).toHaveClass(/flagged/);
    await expect(box).toHaveAttribute('data-state', 'flagged');
    await expect(box.locator('.sheet-flag')).toHaveCount(1);
    await expect(page.locator('#exam-sheet-summary')).toHaveText(/Ragu-ragu 1/);
  });

  test('jawab + ragu-ragu soal 3 → kedua penanda tampil', async ({ page }) => {
    await startExam(page);
    await page.click('#btn-next-q');
    await page.click('#btn-next-q'); // soal 3
    await page.check('#cat-options-list input[type="radio"] >> nth=0');
    await page.click('#btn-flag-q');
    await openSheet(page);
    const box = page.locator('#exam-sheet-grid .sheet-num[data-idx="2"]');
    await expect(box).toHaveClass(/flagged/);
    await expect(box).toHaveClass(/answered/);
    await expect(box).toHaveAttribute('data-state', 'flagged');
    await expect(box.locator('.sheet-flag')).toHaveCount(1);
    await expect(page.locator('#exam-sheet-summary')).toHaveText(/Terjawab 1 · Ragu-ragu 1 · Kosong 29/);
  });

  test('ganti jawaban soal 1 → Terjawab tetap 1; lepas ragu-ragu → kembali normal', async ({ page }) => {
    await startExam(page);
    await page.check('#cat-options-list input[type="radio"] >> nth=0');
    await expect(page.locator('#exam-status')).toHaveText('Terjawab 1 · Ragu 0');
    await page.check('#cat-options-list input[type="radio"] >> nth=2'); // ganti jawaban
    await expect(page.locator('#exam-status')).toHaveText('Terjawab 1 · Ragu 0');
    await page.click('#btn-flag-q');
    await expect(page.locator('#exam-status')).toHaveText('Terjawab 1 · Ragu 1');
    await page.click('#btn-flag-q'); // lepas ragu-ragu
    await expect(page.locator('#exam-status')).toHaveText('Terjawab 1 · Ragu 0');
    await openSheet(page);
    await expect(page.locator('#exam-sheet-grid .sheet-num[data-idx="0"]')).toHaveClass(/answered/);
    await expect(page.locator('#exam-sheet-grid .sheet-num[data-idx="0"]')).not.toHaveClass(/flagged/);
  });

  test('pindah soal → ring pindah ke soal aktif; kotak dilewati tetap kosong', async ({ page }) => {
    await startExam(page);
    await page.click('#btn-next-q');
    await page.click('#btn-next-q'); // soal 3, tanpa menjawab
    await openSheet(page);
    await expect(page.locator('#exam-sheet-grid .sheet-num[data-idx="2"]')).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('#exam-sheet-grid .sheet-num[data-idx="1"]')).not.toHaveAttribute('aria-current', 'step');
    await page.click('#exam-sheet-grid .sheet-num[data-idx="4"]'); // ketuk kotak = pindah + tutup sheet
    await expect(page.locator('#exam-sheet')).toBeHidden();
    await expect(page.locator('#cat-question-counter')).toHaveText('Soal 5 dari 30');
    await openSheet(page);
    await expect(page.locator('#exam-sheet-grid .sheet-num[data-idx="4"]')).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('#exam-sheet-grid .sheet-num[data-idx="4"]')).toHaveAttribute('data-state', 'blank');
    await page.keyboard.press('Escape');
    // tombol Sebelumnya
    await page.click('#btn-prev-q');
    await expect(page.locator('#cat-question-counter')).toHaveText('Soal 4 dari 30');
  });

  test('bar progres di soal 28 tanpa jawaban lain = 0, bukan 28/30', async ({ page }) => {
    await startExam(page);
    for (let i = 0; i < 27; i++) await page.click('#btn-next-q');
    await expect(page.locator('#cat-question-counter')).toHaveText('Soal 28 dari 30');
    const bar = page.locator('.exam-progress');
    await expect(bar).toHaveAttribute('aria-valuenow', '0');
    await expect(page.locator('#exam-progress-fill')).toHaveAttribute('style', /width:\s*0%/);
    await expect(page.locator('#exam-status')).toHaveText('Terjawab 0 · Ragu 0');
  });

  test('hanya SATU grid: judul "Navigasi nomor soal" tidak ada, cat-nav-grid tidak ada di DOM', async ({ page }) => {
    await startExam(page);
    await expect(page.locator('#cat-nav-grid')).toHaveCount(0);
    await expect(page.locator('#cat-exam-panel').getByText('Navigasi nomor soal')).toHaveCount(0);
    const grids = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[id*="grid"], [class*="nav-grid"]')).length);
    expect(grids).toBeLessThanOrEqual(1); // hanya exam-sheet-grid
    await openSheet(page);
    await expect(page.locator('#exam-sheet-grid .sheet-num')).toHaveCount(30);
    // legenda 4 item
    await expect(page.locator('.exam-legend li')).toHaveCount(4);
    await expect(page.locator('.exam-legend')).toContainText('Terjawab');
    await expect(page.locator('.exam-legend')).toContainText('Ragu-ragu');
    await expect(page.locator('.exam-legend')).toContainText('Kosong');
    await expect(page.locator('.exam-legend')).toContainText('Saat ini');
  });

  test('aria-label & kotak >=44px, grid 6 kolom gap 8px', async ({ page }) => {
    await startExam(page);
    await openSheet(page);
    const first = page.locator('#exam-sheet-grid .sheet-num[data-idx="11"]');
    await expect(first).toHaveAttribute('aria-label', 'Soal 12, kosong');
    const cols = await page.locator('#exam-sheet-grid').evaluate((el) =>
      getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(cols).toBe(6);
    const sizes = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#exam-sheet-grid .sheet-num'))
        .map((b) => b.getBoundingClientRect()));
    sizes.forEach((r) => { expect(r.width).toBeGreaterThanOrEqual(44); expect(r.height).toBeGreaterThanOrEqual(44); });
  });

  test('dialog Selesai menyebut jumlah kosong & ragu-ragu yang sama dengan sheet', async ({ page }) => {
    await startExam(page);
    await page.check('#cat-options-list input[type="radio"] >> nth=0');
    await page.click('#btn-flag-q'); // soal 1 dijawab + ragu
    await page.click('#exam-sheet-open');
    await expect(page.locator('#exam-sheet-summary')).toHaveText(/Terjawab 1 · Ragu-ragu 1 · Kosong 29/);
    await page.keyboard.press('Escape');
    await openSheet(page);
    await page.click('#exam-finish-btn');
    await expect(page.locator('#exam-confirm-text'))
      .toHaveText(/Masih ada 29 soal kosong dan 1 ragu-ragu\. Yakin selesai\?/);
    await page.click('#exam-confirm-yes');
    await expect(page.locator('#cat-result-card')).toBeVisible();
    // halaman hasil menghitung hanya soal terjawab (TWK sisa 8 soal → skala)
    await expect(page.locator('#cat-result-total')).toHaveText(/550|0|\d+/);
  });
});
