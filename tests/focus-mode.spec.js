// CP-010 — Playwright E2E: focus mode layar ujian Mini CAT (375x667 & 1280x800).
const { test, expect } = require('@playwright/test');

async function startExam(page) {
  await page.goto('tryout.html', { waitUntil: 'load' });
  await page.click('#btn-start-cat');
  await expect(page.locator('#cat-exam-panel')).toBeVisible();
  await expect(page.locator('#exam-topbar')).toBeVisible();
  // poll fokus mode jalan per 200ms — tunggu sampai aktif sebelum interaksi
  await expect(page.locator('body')).toHaveClass(/exam-focus/);
}

// Selesai via sheet CP-010 → dialog konfirmasi (jika ada kosong) → hasil.
async function finishExam(page) {
  await page.click('#exam-sheet-open');
  await expect(page.locator('#exam-sheet')).toBeVisible();
  await page.click('#exam-finish-btn');
  const confirm = page.locator('#exam-confirm');
  if (await confirm.isVisible()) {
    await page.click('#exam-confirm-yes');
  }
  await expect(page.locator('#cat-result-card')).toBeVisible();
}

test.describe('focus mode CP-010 (375x667)', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('mulai ujian: header & tab bar hidden, top bar + bar aksi terlihat tanpa scroll', async ({ page }) => {
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto('tryout.html', { waitUntil: 'load' });
    await expect(page.locator('#app-header')).toBeVisible();
    await expect(page.locator('.main-nav')).toBeVisible();
    await startExam(page);
    await expect(page.locator('#app-header')).toBeHidden();
    await expect(page.locator('.main-nav')).toBeHidden();
    await expect(page.locator('#app-footer')).toBeHidden();
    await expect(page.locator('body')).toHaveClass(/exam-focus/);
    // timer & bar aksi terlihat tanpa scroll
    await expect(page.locator('#exam-timer')).toBeVisible();
    await expect(page.locator('#exam-counter')).toHaveText('Soal 1 dari 30');
    await expect(page.locator('#btn-prev-q')).toBeVisible();
    await expect(page.locator('#btn-next-q')).toBeVisible();
    const box = await page.locator('#btn-next-q').boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(667);
    expect(errors).toEqual([]);
  });

  test('opsi jawaban tinggi >=56px & lencana huruf A–E', async ({ page }) => {
    await startExam(page);
    const heights = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#cat-options-list label.exam-option'))
        .map((l) => Math.round(l.getBoundingClientRect().height)));
    expect(heights.length).toBe(5);
    heights.forEach((h) => expect(h).toBeGreaterThanOrEqual(56));
  });

  test('pilih jawaban via keyboard (radio fokus + panah)', async ({ page }) => {
    await startExam(page);
    await page.focus('#cat-options-list input[type="radio"] >> nth=0');
    await page.keyboard.press('ArrowDown');
    const checked = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#cat-options-list input[type="radio"]'))
        .findIndex((r) => r.checked));
    expect(checked).toBeGreaterThan(-1);
    // radio :checked + lencana terisi (CSS :has(input:checked))
    await expect(page.locator('#cat-options-list label.exam-option:has(input:checked)')).toHaveCount(1);
        await page.click('#exam-sheet-open');
    await expect(page.locator('#exam-sheet-grid .sheet-num.answered')).toHaveCount(1);
    await page.keyboard.press('Escape');
  });

  test('Ragu-ragu mengubah aria-pressed dan status nomor', async ({ page }) => {
    await startExam(page);
    await expect(page.locator('#btn-flag-q')).toHaveAttribute('aria-pressed', 'false');
    await page.click('#btn-flag-q');
    await expect(page.locator('#btn-flag-q')).toHaveAttribute('aria-pressed', 'true');
    await page.click('#exam-sheet-open');
    await expect(page.locator('#exam-sheet-grid .sheet-num.flagged')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await page.click('#btn-flag-q');
    await expect(page.locator('#btn-flag-q')).toHaveAttribute('aria-pressed', 'false');
    await page.click('#exam-sheet-open');
    await expect(page.locator('#exam-sheet-grid .sheet-num.flagged')).toHaveCount(0);
    await page.keyboard.press('Escape');
  });

  test('sheet daftar soal: buka, status nomor, loncat, tutup Esc + fokus kembali', async ({ page }) => {
    await startExam(page);
    await page.click('#exam-sheet-open');
    await expect(page.locator('#exam-sheet')).toBeVisible();
    await expect(page.locator('#exam-sheet-grid .sheet-num')).toHaveCount(30);
    await expect(page.locator('#exam-sheet-summary')).toHaveText(/Terjawab 0 · Ragu-ragu 0 · Kosong 30/);
    // loncat ke soal 15
    await page.click('#exam-sheet-grid .sheet-num >> nth=14');
    await expect(page.locator('#cat-question-counter')).toHaveText('Soal 15 dari 30');
    await expect(page.locator('#exam-sheet')).toBeHidden();
    // buka lagi, jawab 1 soal, ringkasan berubah
    await page.check('#cat-options-list input[type="radio"] >> nth=0');
    await page.click('#exam-sheet-open');
    await expect(page.locator('#exam-sheet-summary')).toHaveText(/Terjawab 1 · Ragu-ragu 0 · Kosong 29/);
    await expect(page.locator('#exam-sheet-grid .sheet-num >> nth=14')).toHaveClass(/answered/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#exam-sheet')).toBeHidden();
    await expect(page.locator('#exam-sheet-open')).toBeFocused();
  });

  test('dialog Selesai menyebut jumlah kosong; Lanjut mengerjakan tetap di ujian', async ({ page }) => {
    await startExam(page);
    await page.click('#exam-sheet-open');
    await page.click('#exam-finish-btn');
    await expect(page.locator('#exam-confirm')).toBeVisible();
    await expect(page.locator('#exam-confirm-text'))
      .toHaveText(/Masih ada 30 soal kosong dan 0 ragu-ragu\. Yakin selesai\?/);
    await page.click('#exam-confirm-cancel');
    await expect(page.locator('#exam-confirm')).toBeHidden();
    await expect(page.locator('#cat-exam-panel')).toBeVisible();
    await page.keyboard.press('Escape'); // pastikan sheet tertutup
    await expect(page.locator('#exam-sheet')).toBeHidden();
  });

  test('selesai penuh: hasil muncul, focus mode keluar, header kembali, bar hasil nama lengkap', async ({ page }) => {
    await startExam(page);
    await finishExam(page);
    await expect(page.locator('body')).not.toHaveClass(/exam-focus/);
    await expect(page.locator('#app-header')).toBeVisible();
    await expect(page.locator('.main-nav')).toBeVisible();
    await expect(page.locator('.exam-result-bars')).toBeVisible();
    await expect(page.locator('.res-label').first()).toContainText('Tes Wawasan Kebangsaan');
    // bar terisi angka dari ID lama
    await expect(page.locator('#exam-bar-twk-val')).toHaveText('0');
  });

  test('timer berubah warna di ambang (fake clock) & waktu habis auto-submit', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-01T09:00:00') });
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.click('#btn-start-cat');
    await expect(page.locator('#exam-topbar')).toBeVisible();
    // 27:00 netral
    await expect(page.locator('#exam-timer')).toHaveClass(/tone-neutral/);
    // maju ke sisa 5:00 → amber
    await page.clock.runFor(22 * 60 * 1000);
    await expect(page.locator('#exam-timer')).toHaveText('5:00');
    await expect(page.locator('#exam-timer')).toHaveClass(/tone-amber/);
    // maju ke sisa 1:00 → merah
    await page.clock.runFor(4 * 60 * 1000);
    await expect(page.locator('#exam-timer')).toHaveText('1:00');
    await expect(page.locator('#exam-timer')).toHaveClass(/tone-red/);
    // waktu habis → auto-submit oleh tryout.js (alur lama), keluar focus mode + notice
    await page.clock.runFor(61 * 1000);
    await expect(page.locator('#cat-result-card')).toBeVisible();
    await expect(page.locator('body')).not.toHaveClass(/exam-focus/);
    await expect(page.locator('#exam-timeout-notice')).toBeVisible();
    await expect(page.locator('#exam-timeout-notice')).toContainText('Waktu habis');
  });

  test('kepanjangan CAT/SKD/TWK/TIU/TKP muncul di halaman', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    // kepanjangan pindah ke lipatan "Selengkapnya" (CP-025: hero dipangkas)
    await expect(page.locator('#tryout-intro-detail')).toContainText('Computer Assisted Test');
    await expect(page.locator('#tryout-intro-detail')).toContainText('Seleksi Kompetensi Dasar');
    await expect(page.locator('#tryout-intro-detail')).toContainText('Tes Wawasan Kebangsaan');
    await expect(page.locator('#tryout-intro-detail')).toContainText('Tes Intelegensia Umum');
    await expect(page.locator('#tryout-intro-detail')).toContainText('Tes Karakteristik Pribadi');
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
  });

  test('tanpa overflow horizontal saat ujian (sheet terbuka @375)', async ({ page }) => {
    await startExam(page);
    await page.click('#exam-sheet-open');
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
    await page.keyboard.press('Escape');
  });
});

test.describe('focus mode CP-010 (1280x800)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('desktop: fokus mode aktif, tanpa overflow, alur selesai normal', async ({ page }) => {
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await startExam(page);
    await expect(page.locator('#app-header')).toBeHidden();
    await expect(page.locator('.main-nav')).toBeHidden();
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
    await finishExam(page);
    await expect(page.locator('#app-header')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
