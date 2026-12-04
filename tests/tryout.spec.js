// CP-004 — Playwright E2E tryout.html sesuai kolom H (viewport 375x812 & 1280x800).
const { test, expect } = require('@playwright/test');
test.setTimeout(120000); // alur multi-soal (30/110 klik) butuh waktu lebih dari default 15s

const REQUIRED_IDS = [
  'tab-mode-cat', 'tab-mode-calc',
  'btn-start-cat', 'cat-exam-panel', 'cat-timer',
  'cat-question-counter', 'cat-question-card', 'cat-options-list',
  'btn-prev-q', 'btn-flag-q', 'btn-next-q', 'btn-finish-cat', 'exam-sheet-grid', 'exam-status',
  'cat-result-card', 'btn-retry-cat',
  'calc-skd-panel', 'select-skd-jalur', 'input-score-twk', 'input-score-tiu',
  'input-score-tkp', 'skd-pg-result', 'skd-2024-check',
];

async function startExam(page) {
  await page.goto('tryout.html', { waitUntil: 'load' });
  await page.click('#btn-start-cat');
  await expect(page.locator('#cat-exam-panel')).toBeVisible();
}

// CP-010: #btn-finish-cat disembunyikan di focus mode — selesai via sheet → dialog.
async function finishViaSheet(page) {
  await page.click('#exam-sheet-open');
  await expect(page.locator('#exam-sheet')).toBeVisible();
  await page.click('#exam-finish-btn');
  if (await page.locator('#exam-confirm').isVisible()) {
    await page.click('#exam-confirm-yes');
  }
}

async function answerAllCorrectly(page) {
  const keys = await page.evaluate(async () => {
    const d = await (await fetch('data/skd-mini-bank.json')).json();
    return d.soal.map((q) => {
      const best = q.options.reduce((a, b) => (b.score > a.score ? b : a));
      return { id: q.id, key: best.key };
    });
  });
  // opsi dirender per soal aktif: navigasi lewat sheet daftar soal lalu pilih
  const ids = keys.map((k) => k.id);
  for (let i = 0; i < ids.length; i++) {
    await page.click('#exam-sheet-open');
    await page.click(`#exam-sheet-grid .sheet-num[data-idx="${i}"]`);
    await page.check(`#opt-${ids[i]}-${keys[i].key}`);
  }
  await finishViaSheet(page);
  await expect(page.locator('#cat-result-card')).toBeVisible();
}

test.describe('tryout CP-004 (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('(struktur) 20+ ID wajib ada & mode switcher berfungsi', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    for (const id of REQUIRED_IDS) {
      await expect(page.locator(`#${id}`), `#${id}`).toHaveCount(1);
    }
    await page.check('#tab-mode-calc');
    await expect(page.locator('#calc-skd-panel')).toBeVisible();
    await expect(page.locator('#cat-intro-card')).toBeHidden();
    await page.check('#tab-mode-cat');
    await expect(page.locator('#tryout-package-list')).toBeVisible();
  });

  test('(a) mulai Mini CAT, jawab, ragu-ragu, navigasi nomor, selesai → hasil & pembahasan & cp_last_skd_v1', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push('PAGEERR: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    await page.goto('tryout.html', { waitUntil: 'load' });
    /* CP-029: sebelum ujian panel hasil wajib tersembunyi (tidak boleh tampil kosong) */
    await expect(page.locator('#cat-result-card')).toBeHidden();
    await startExam(page);
    await expect(page.locator('#cat-timer')).toHaveText(/2[67]:\d{2}/);
    await expect(page.locator('#cat-question-counter')).toHaveText('Soal 1 dari 30');
    await expect(page.locator('#cat-options-list input[type="radio"]')).toHaveCount(5);
    // navigasi nomor via sheet
    await page.click('#exam-sheet-open');
    await page.click('#exam-sheet-grid .sheet-num[data-idx="14"]');
    await expect(page.locator('#cat-question-counter')).toHaveText('Soal 15 dari 30');
    // ragu-ragu
    await page.click('#btn-flag-q');
    await page.click('#exam-sheet-open');
    await expect(page.locator('#exam-sheet-grid .sheet-num.flagged')).toHaveCount(1);
    await page.keyboard.press('Escape');
    // jawab 2 soal — kunci diambil dari bank (revisi kunci tidak boleh merusak test)
    const bank = require('../data/skd-mini-bank.json').soal;
    const keyOf = id => bank.find(q => q.id === id).options.find(o => o.score === 5).key;
    await page.check('#opt-15-' + keyOf(15));
    await page.click('#btn-next-q');
    await page.check('#opt-16-' + keyOf(16));
    // selesai (tidak semua dijawab → tetap dihitung)
    await finishViaSheet(page);
    await expect(page.locator('#cat-result-card')).toBeVisible();
    /* CP-029: hasil wajib terisi penuh, tanpa error JS */
    expect(errors, errors.join('\n')).toEqual([]);
    const totalTxt = await page.locator('#cat-result-total').textContent();
    expect(Number(totalTxt)).toBeGreaterThan(0);
    expect(await page.locator('#cat-result-status').textContent()).not.toBe('-');
    expect(await page.locator('#cat-result-jalur').textContent()).not.toBe('-');
    await expect(page.locator('#cat-result-submateri .breakdown-row').first()).toBeVisible();
    await expect(page.locator('#cat-result-review .breakdown-row').first()).toBeVisible();
    await expect(page.locator('#cat-result-total')).toHaveText(/\d+/);
    const rows = await page.locator('#cat-result-review .breakdown-row').count();
    expect(rows).toBe(30);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cp_last_skd_v1') || 'null'));
    expect(saved).toBeTruthy();
    expect(saved.scores).toBeTruthy();
    expect(saved.jalur).toBe('UMUM');
    // retry
    await page.click('#btn-retry-cat');
    await expect(page.locator('#cat-exam-panel')).toBeVisible();
    await expect(page.locator('#cat-timer')).toHaveText('27:00');
  });

  test('(a2) semua benar → skala penuh 550, badge LULUS, timer 27:00', async ({ page }) => {
    await startExam(page);
    await expect(page.locator('#cat-timer')).toHaveText('27:00');
    await answerAllCorrectly(page);
    await expect(page.locator('#exam-bar-twk-val')).toHaveText('150');
    await expect(page.locator('#exam-bar-tiu-val')).toHaveText('175');
    await expect(page.locator('#exam-bar-tkp-val')).toHaveText('225');
    await expect(page.locator('#cat-result-total')).toHaveText('550');
    await expect(page.locator('#cat-result-status')).toHaveText('LULUS');
  });

  test('(b) kalkulator PG: UMUM total 400 TIU 75 → TIDAK LULUS; CUMLAUDE 311 TIU 85 → LULUS', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.check('#tab-mode-calc');
    // UMUM: 100+75+225 = 400, tapi TIU 75 < 80
    await page.fill('#input-score-twk', '100');
    await page.fill('#input-score-tiu', '75');
    await page.fill('#input-score-tkp', '225');
    await page.selectOption('#select-skd-jalur', 'UMUM');
    await page.click('#btn-evaluate-pg');
    await expect(page.locator('#skd-pg-result')).toContainText('TIDAK LULUS');
    await expect(page.locator('#skd-pg-result')).toContainText('TIU kurang 5 poin');
    // CUMLAUDE_DIASPORA: 130+85+96 = 311, TIU 85
    await page.fill('#input-score-twk', '130');
    await page.fill('#input-score-tiu', '85');
    await page.fill('#input-score-tkp', '96');
    await page.selectOption('#select-skd-jalur', 'CUMLAUDE_DIASPORA');
    await page.click('#btn-evaluate-pg');
    await expect(page.locator('#skd-pg-result')).toContainText('LULUS');
    await expect(page.locator('#skd-pg-result')).not.toContainText('TIDAK LULUS');
  });

  test('(c) cek nilai SKD 2024 → peringatan resmi tidak boleh ikut SKD 2026', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.check('#tab-mode-calc');
    await page.fill('#input-score-twk', '130');
    await page.fill('#input-score-tiu', '86');
    await page.fill('#input-score-tkp', '96');
    await page.check('#chk-same-nik');
    await page.check('#chk-same-edu');
    await page.check('#chk-passed-admin');
    await page.click('#btn-check-2024');
    await expect(page.locator('#skd-2024-result')).toContainText('tidak diperbolehkan mengikuti ujian SKD 2026');
  });

  test('(d) elemen interaktif >=44px & tanpa overflow horizontal 375x812', async ({ page }) => {
    await startExam(page);
    const tooSmall = await page.evaluate(() => {
      const bad = [];
      document.querySelectorAll('#cat-options-list label, #exam-sheet-grid button, button').forEach((el) => {
        if (el.offsetParent === null) return;
        const r = el.getBoundingClientRect();
        if (r.height < 44) bad.push((el.id || el.className) + ':' + Math.round(r.height));
      });
      return bad;
    });
    expect(tooSmall).toEqual([]);
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
    await finishViaSheet(page);
    const ov2 = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov2).toBeLessThanOrEqual(0);
  });

  test('0 KV write: tidak ada request non-GET ke origin', async ({ page }) => {
    const nonGet = [];
    page.on('request', (r) => { if (r.method() !== 'GET') nonGet.push(r.url()); });
    await startExam(page);
    await finishViaSheet(page);
    await page.click('#btn-retry-cat');
    await page.check('#tab-mode-calc');
    await page.click('#btn-evaluate-pg');
    await page.click('#btn-check-2024');
    expect(nonGet).toEqual([]);
  });
});

test.describe('tryout CP-004 (1280x800)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('desktop: mulai → jawab semua benar → LULUS 550 tanpa overflow', async ({ page }) => {
    await startExam(page);
    await answerAllCorrectly(page);
    await expect(page.locator('#cat-result-total')).toHaveText('550');
    await expect(page.locator('#cat-result-status')).toHaveText('LULUS');
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
  });

  test('desktop: kalkulator PG jalur DISABILITAS_PAPUA (kumulatif 286 + TIU 60)', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.check('#tab-mode-calc');
    await page.fill('#input-score-twk', '120');
    await page.fill('#input-score-tiu', '60');
    await page.fill('#input-score-tkp', '106');
    await page.selectOption('#select-skd-jalur', 'DISABILITAS_PAPUA');
    await page.click('#btn-evaluate-pg');
    await expect(page.locator('#skd-pg-result')).toContainText('LULUS');
  });
});
