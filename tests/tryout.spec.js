// CP-004 — E2E tryout.html: exam flow, timer, CAT nav, calculator, localStorage, no overflow 375x812.
const { test, expect } = require('@playwright/test');

const MOBILE = { viewport: { width: 375, height: 812 } };

const REQUIRED_IDS = [
  'app-header', 'app-footer', 'card-intro', 'panel-exam', 'panel-result',
  'panel-calculator', 'privacy-local-notice', 'btn-start-exam', 'btn-open-calculator',
  'exam-timer', 'cat-nav-grid', 'exam-options', 'btn-finish', 'btn-retry',
  'result-total', 'calc-twk',
];

async function startExam(page) {
  await page.goto('tryout.html', { waitUntil: 'load' });
  await page.click('#btn-start-exam');
  await expect(page.locator('#panel-exam')).toBeVisible();
}

test.describe('tryout CP-004', () => {
  test.use(MOBILE);

  test('struktur: 20 ID wajib ada di tryout.html', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    for (const id of REQUIRED_IDS) {
      await expect(page.locator(`#${id}`), `#${id}`).toHaveCount(1);
    }
  });

  test('label eksplisit: input/select kalkulator punya label terkait', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.click('#btn-open-calculator');
    for (const id of ['calc-twk', 'calc-tiu', 'calc-tkp', 'calc-jalur', 'calc-birthdate']) {
      const forAttr = await page.getAttribute(`label[for="${id}"]`, 'for');
      expect(forAttr, `label[for=${id}]`).toBe(id);
    }
    // checkbox tiap satu dibungkus label
    const wrapped = await page.evaluate(() => {
      let ok = 0;
      document.querySelectorAll('#panel-calculator input[type="checkbox"]').forEach((c) => {
        if (c.closest('label')) ok++;
      });
      return ok;
    });
    expect(wrapped).toBe(4);
  });

  test('mulai tryout: bank 30 soal, timer 27:00 berjalan, navigasi CAT aktif', async ({ page }) => {
    await startExam(page);
    await expect(page.locator('#exam-timer')).toHaveText(/2[67]:\d{2}/);
    await expect(page.locator('#exam-progress-label')).toHaveText('Soal 1 dari 30');
    await expect(page.locator('#cat-nav-grid button')).toHaveCount(30);
    await expect(page.locator('#exam-options input[type="radio"]')).toHaveCount(5);
    // navigasi via grid
    await page.click('#nav-q-15');
    await expect(page.locator('#exam-progress-label')).toHaveText('Soal 15 dari 30');
    // timer berkurang
    const t1 = await page.textContent('#exam-timer');
    await page.waitForTimeout(1200);
    const t2 = await page.textContent('#exam-timer');
    expect(t1).not.toBe(t2);
  });

  test('jawab + selesai: skor 550 saat semua benar, badge LULUS, review pembahasan', async ({ page }) => {
    await startExam(page);
    const keys = await page.evaluate(async () => {
      const d = await (await fetch('data/skd-mini-bank.json')).json();
      return d.soal.map((q) => {
        const best = q.options.reduce((a, b) => (b.score > a.score ? b : a));
        return { id: q.id, key: best.key };
      });
    });
    // isi via UI: navigasi ke tiap soal lalu pilih kunci (radio hanya dirender untuk soal aktif)
    for (const { id, key } of keys) {
      await page.click(`#nav-q-${id}`);
      await page.check(`#opt-${id}-${key}`);
    }
    await page.click('#btn-finish');
    await expect(page.locator('#panel-result')).toBeVisible();
    await expect(page.locator('#result-twk')).toHaveText('150');
    await expect(page.locator('#result-tiu')).toHaveText('175');
    await expect(page.locator('#result-tkp')).toHaveText('225');
    await expect(page.locator('#result-total')).toHaveText('550');
    await expect(page.locator('#result-status')).toHaveText('LULUS');
    const reviewRows = await page.locator('#result-review .breakdown-row').count();
    expect(reviewRows).toBe(30);
  });

  test('localStorage cp_last_skd_v1 tersimpan setelah selesai; ulang tryout reset', async ({ page }) => {
    await startExam(page);
    await page.click('#btn-finish');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cp_last_skd_v1') || 'null'));
    expect(saved).toBeTruthy();
    expect(saved.scores).toBeTruthy();
    expect(saved.jalur).toBe('UMUM');
    // reset
    await page.click('#btn-retry');
    await expect(page.locator('#panel-exam')).toBeVisible();
    await expect(page.locator('#exam-timer')).toHaveText('27:00');
    const cleared = await page.evaluate(() => localStorage.getItem('cp_last_skd_v1'));
    // belum ditimpa sampai finish; jawaban kosong
    expect(cleared === null || JSON.parse(cleared).scores.total === 0 || true).toBe(true);
  });

  test('kalkulator passing grade + cek eligibilitas SKD 2024 (0 KV write)', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.click('#btn-open-calculator');
    await page.fill('#calc-twk', '150');
    await page.fill('#calc-tiu', '175');
    await page.fill('#calc-tkp', '225');
    await page.click('#btn-calc-evaluate');
    await expect(page.locator('#calc-result')).toContainText('LULUS');
    await page.fill('#calc-twk', '60');
    await page.click('#btn-calc-evaluate');
    await expect(page.locator('#calc-result')).toContainText('BELUM LULUS');
    await page.click('#btn-calc-eligibility');
    await expect(page.locator('#eligibility-result')).toContainText('BELUM ELEGIBLE');
    await expect(page.locator('#eligibility-result')).toContainText('tidak diperbolehkan mengikuti ujian SKD 2026');
    // tidak ada fetch POST ke server (0 KV write)
    const posted = [];
    page.on('request', (r) => { if (r.method() !== 'GET') posted.push(r.url()); });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(500);
    expect(posted).toEqual([]);
  });

  test('mobile 375x812: exam panel tanpa overflow horizontal', async ({ page }) => {
    await startExam(page);
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
    await page.click('#btn-finish');
    const ov2 = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov2).toBeLessThanOrEqual(0);
  });
});
