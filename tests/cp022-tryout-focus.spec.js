// CP-022 — UX fokus: kartu paket tunggal, list disembunyikan saat ujian,
// nomor soal urut (bukan ID JSON), kembali ke daftar paket.
const { test, expect } = require('@playwright/test');

test.setTimeout(120000);

async function answerAll(page) {
  // jawab semua soal benar via sheet daftar soal (pola sama dgn tryout.spec)
  const keys = await page.evaluate(async () => {
    const d = await (await fetch('data/skd-mini-bank.json')).json();
    return d.soal.map((q) => {
      const best = q.options.reduce((a, b) => (b.score > a.score ? b : a));
      return { id: q.id, key: best.key };
    });
  });
  for (let i = 0; i < keys.length; i++) {
    await page.click('#exam-sheet-open');
    await page.click(`#exam-sheet-grid .sheet-num[data-idx="${i}"]`);
    await page.check(`#opt-${keys[i].id}-${keys[i].key}`);
  }
  await page.click('#exam-sheet-open');
  await page.click('#exam-finish-btn');
  if (await page.locator('#exam-confirm').isVisible()) {
    await page.click('#exam-confirm-yes');
  }
}

test.describe('tryout UX fokus (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('tidak ada kartu "Mulai Mini CAT" ganda sebelum ujian', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await expect(page.locator('#btn-start-cat')).toHaveCount(1); // hanya tombol paket pertama
    await expect(page.locator('.pkg-start-btn')).toHaveCount(3); // 1 tombol per paket
    await expect(page.locator('#cat-intro-card')).not.toContainText('Mulai Mini CAT');
    await expect(page.locator('#cat-intro-card button')).toHaveCount(0);
    await expect(page.locator('#tryout-package-list')).toBeVisible();
  });

  test('mulai paket: list tersembunyi, panel di atas, nomor soal diawali "1."', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.click('#pkg-card-mini-2026 .pkg-start-btn');
    await expect(page.locator('#cat-exam-panel')).toBeVisible();
    await expect(page.locator('#tryout-package-list')).toBeHidden();
    await expect(page.locator('#cat-intro-card')).toBeHidden();
    const scrollTop = await expect
      .poll(() => page.evaluate(() => window.scrollY), { timeout: 3000 })
      .toBeLessThan(50); // smooth scroll selesai → panel di paling atas
    const qtext = await page.locator('#cat-question-text').textContent();
    expect(qtext.trim().startsWith('1.')).toBe(true);
    expect(qtext.trim().startsWith('101.') || qtext.trim().startsWith('301.')).toBe(false);
  });

  test('CP-023: saat ujian aktif hero & tab switcher tersembunyi, kartu soal langsung di atas', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('.segmented')).toBeVisible();
    await page.click('#pkg-card-mini-2026 .pkg-start-btn');
    await expect(page.locator('#cat-exam-panel')).toBeVisible();
    await expect(page.locator('main h1')).toBeHidden();
    await expect(page.locator('#tryout-intro')).toBeHidden();
    await expect(page.locator('#btn-intro-more')).toBeHidden();
    await expect(page.locator('.segmented')).toBeHidden();
    await expect(page.locator('#tryout-package-list')).toBeHidden();
    await expect(page.locator('#cat-question-text')).toBeVisible();
    // keluar ujian → hero tampil kembali
    await page.click('#exam-sheet-open');
    await page.click('#exam-finish-btn');
    await page.click('#exam-confirm-yes');
    await expect(page.locator('#cat-result-card')).toBeVisible();
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('.segmented')).toBeVisible();
  });

  test('CP-024: tab Cek Nilai SKD menyembunyikan daftar paket; kembali ke Tryout CAT menampilkan daftar lagi', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await expect(page.locator('#tryout-package-list')).toBeVisible();
    await page.click('#seg-calc');
    await expect(page.locator('#calc-skd-panel')).toBeVisible();
    await expect(page.locator('#tryout-package-list')).toBeHidden();
    await expect(page.locator('#cat-exam-panel')).toBeHidden();
    await expect(page.locator('#cat-result-card')).toBeHidden();
    await page.click('#seg-cat');
    await expect(page.locator('#calc-skd-panel')).toBeHidden();
    await expect(page.locator('#tryout-package-list')).toBeVisible();
    await expect(page.locator('#cat-intro-card')).toBeVisible();
  });

  test('tombol "← Pilih Paket Lain" di layar hasil mengembalikan daftar paket + riwayat', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.click('#pkg-card-mini-2026 .pkg-start-btn');
    await expect(page.locator('#cat-exam-panel')).toBeVisible();
    await expect(page.locator('#tryout-package-list')).toBeHidden();
    await answerAll(page);
    await expect(page.locator('#cat-result-card')).toBeVisible();
    // CP-023: state result eksklusif — daftar paket & panel ujian tetap tersembunyi
    await expect(page.locator('#tryout-package-list')).toBeHidden();
    await expect(page.locator('#cat-exam-panel')).toBeHidden();
    await expect(page.locator('#cat-result-title')).toHaveText('Hasil — Mini Tryout SKD 2026');
    const top = await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 3000 }).toBeLessThan(50);
    await page.click('#btn-back-to-packages');
    await expect(page.locator('#tryout-package-list')).toBeVisible();
    await expect(page.locator('#cat-result-card')).toBeHidden();
    await expect(page.locator('#cat-exam-panel')).toBeHidden();
    await expect(page.locator('#pkg-card-mini-2026 .pkg-history')).toContainText('Skor terakhir');
  });
});
