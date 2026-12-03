// CP-011 — pencari formasi mobile-first: search bar sticky, bottom sheet filter,
// chip aktif, saran cepat, ringkasan hasil, tanpa overflow, 0 console error.
const { test, expect } = require('@playwright/test');

async function gotoBeranda(page, url = 'formasi.html') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('#formasi-result-list > *', { timeout: 10000 });
  return errors;
}

test.describe('[375px] CP-011 pencari formasi mobile-first', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
  });

  test('search bar sticky + Cari (Enter) menjalankan pencarian & fokus pindah ke ringkasan', async ({ page }) => {
    const errors = await gotoBeranda(page);
    await expect(page.locator('#formasi-sticky')).toBeVisible();
    // Scroll jauh ke bawah — bar tetap terlihat (sticky)
    await page.evaluate(() => window.scrollTo(0, 1200));
    await expect(page.locator('#formasi-sticky')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));

    await page.fill('#input-search-formasi', 'bpkp');
    await page.press('#input-search-formasi', 'Enter');
    await expect(page.locator('#formasi-result-count')).toContainText(/dari 10 formasi/i);
    await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.id))
      .toBe('formasi-result-count');

    // Tombol Cari submit juga
    await page.fill('#input-search-formasi', 'auditor');
    await page.click('#btn-search-formasi');
    await expect(page.locator('#formasi-result-count')).toContainText(/dari 6 formasi/);
    await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.id))
      .toBe('formasi-result-count');
    expect(errors.filter((e) => !e.includes('favicon'))).toEqual([]);
  });

  test('debounce mengetik tidak mereset halaman & fokus tetap di input', async ({ page }) => {
    const errors = await gotoBeranda(page, 'formasi.html?page=2');
    await expect(page).toHaveURL(/page=2/);
    // Ketik per karakter — debounce tidak boleh reset URL page
    await page.press('#input-search-formasi', 'a');
    await page.waitForTimeout(150);
    await page.press('#input-search-formasi', 'u');
    await expect(page.locator('#input-search-formasi')).toBeFocused();
    await expect(page).toHaveURL(/page=2/);
    await page.waitForTimeout(500); // debounce selesai
    // Hasil diperbarui tanpa reset halaman (mengetik = keep page)
    await expect(page.locator('#formasi-result-count')).toContainText(/Menampilkan/i);
    expect(errors.filter((e) => !e.includes('favicon'))).toEqual([]);
  });

  test('sheet filter: badge, chip, tombol Terapkan, tutup via backdrop/Esc, fokus ter-trap', async ({ page }) => {
    const errors = await gotoBeranda(page);
    await expect(page.locator('#formasi-filter-badge')).toBeHidden();

    await page.click('#btn-filter-formasi');
    await expect(page.locator('#formasi-filter-sheet')).toBeVisible();
    await expect(page.locator('#btn-filter-formasi')).toHaveAttribute('aria-expanded', 'true');
    // Fokus pindah ke elemen pertama di sheet
    const focusedTag = await page.evaluate(() => document.activeElement.id || document.activeElement.className);
    expect(String(focusedTag)).toMatch(/formasi-(jenjang-chips|filter-sheet|sheet)/);

    // Pilih jenjang S-1 → tombol Terapkan menampilkan jumlah
    await page.click('#formasi-jenjang-chips button:has-text("S-1")');
    await expect(page.locator('#formasi-sheet-apply')).toContainText(/Tampilkan \d+ formasi/);
    await page.click('#formasi-sheet-apply');
    await expect(page.locator('#formasi-filter-sheet')).toBeHidden();
    // Badge jumlah filter aktif + chip aktif muncul
    await expect(page.locator('#formasi-filter-badge')).toContainText('1');
    await expect(page.locator('#formasi-filter-badge')).toHaveAttribute('aria-label', /1 filter aktif/);
    await expect(page.locator('#formasi-active-chips')).toBeVisible();
    const chip = page.locator('#formasi-active-chips .formasi-chip');
    await expect(chip.first()).toContainText('S-1');
    await expect(chip.first()).toHaveAttribute('aria-label', /Hapus filter/);

    // Klik chip aktif → filter hilang
    await chip.first().click();
    await expect(page.locator('#formasi-filter-badge')).toBeHidden();

    // Reset via sheet + Esc menutup tanpa menerapkan
    await page.click('#btn-filter-formasi');
    await page.click('#formasi-str-chips button:has-text("Wajib STR")');
    await expect(page.locator('#formasi-filter-badge')).toBeHidden(); // draft belum diterapkan
    await page.keyboard.press('Escape');
    await expect(page.locator('#formasi-filter-sheet')).toBeHidden();
    await expect(page.locator('#formasi-result-count')).toContainText(/dari 90 formasi/);

    // Backdrop menutup
    await page.click('#btn-filter-formasi');
    await page.click('#formasi-sheet-backdrop', { position: { x: 10, y: 10 } });
    await expect(page.locator('#formasi-filter-sheet')).toBeHidden();
    expect(errors.filter((e) => !e.includes('favicon'))).toEqual([]);
  });

  test('saran populer muncul & chip saran menjalankan pencarian', async ({ page }) => {
    const errors = await gotoBeranda(page);
    const sug = page.locator('#formasi-suggestions .formasi-suggestion');
    await expect(sug).toHaveCount(5);
    const firstText = await sug.first().innerText();
    await sug.first().click();
    await expect(page.locator('#input-search-formasi')).toHaveValue(firstText);
    await expect(page.locator('#formasi-active-chips')).toBeVisible();
    expect(errors.filter((e) => !e.includes('favicon'))).toEqual([]);
  });

  test('ringkasan hasil: jumlah entri/instansi dari data + tanggal diupdate', async ({ page }) => {
    await gotoBeranda(page);
    await expect(page.locator('#formasi-sample-stats')).toHaveText(/\(90 entri dari 10 instansi\)/);
    await expect(page.locator('#formasi-updated')).toContainText(/1 Des 2026/);
    await page.click('.privacy-details summary');
    await expect(page.locator('.privacy-detail-panel')).toBeVisible();
  });

  test('state URL terjaga: reload ?q&jenjang&instansi&str&sort memulihkan chip aktif', async ({ page }) => {
    await gotoBeranda(page, 'formasi.html?q=auditor&jenjang=S-1&sort=instansi_asc');
    await expect(page.locator('#input-search-formasi')).toHaveValue('auditor');
    await expect(page.locator('#formasi-active-chips .formasi-chip')).toHaveCount(3);
    await expect(page.locator('#select-sort-formasi')).toHaveValue('instansi_asc');
  });

  test('empty state menawarkan hapus filter + link SSCASN', async ({ page }) => {
    await gotoBeranda(page);
    await page.fill('#input-search-formasi', 'zzz-tidak-ada-xyz');
    await page.press('#input-search-formasi', 'Enter');
    await expect(page.locator('#formasi-result-list')).toContainText('Tidak ada formasi yang cocok');
    await expect(page.locator('.formasi-empty-link a')).toHaveAttribute('href', 'https://sscasn.bkn.go.id');
    await page.click('#btn-empty-clear-filter');
    await expect(page.locator('#formasi-result-count')).toContainText(/dari 90 formasi/);
  });

  test('tanpa horizontal overflow & kontrol lama masih ada', async ({ page }) => {
    const errors = await gotoBeranda(page);
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    // Kontrol legacy tetap ada di DOM
    await expect(page.locator('#select-jenjang')).toBeAttached();
    await expect(page.locator('#select-instansi')).toBeAttached();
    await expect(page.locator('#select-wajib-str')).toBeAttached();
    await expect(page.locator('#btn-reset-filter')).toBeAttached();
    await expect(page.locator('#formasi-pagination')).toBeVisible();
    expect(errors.filter((e) => !e.includes('favicon'))).toEqual([]);
  });
});
