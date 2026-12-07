// CP-021 — Multi-paket tryout: pemilih paket, lazy-load bank, timer per paket,
// SVG figural, riwayat skor per paket, hasil PG + submateri, MOBILE_375 checks.
const { test, expect } = require('@playwright/test');
test.setTimeout(180000); // paket 110 soal: ~110 iterasi klik per viewport

const PKG_IDS = ['mini-2026', 'mini-2026-2', 'mini-2026-3', 'fokus-update-2026', 'to-full-1'];

async function answerAllCorrectly(page, bankFile) {
  const keys = await page.evaluate(async (file) => {
    const d = await (await fetch(file)).json();
    return d.soal.map((q) => {
      const best = q.options.reduce((a, b) => (b.score > a.score ? b : a));
      return { id: q.id, key: best.key };
    });
  }, bankFile);
  for (let i = 0; i < keys.length; i++) {
    await page.click('#exam-sheet-open');
    await page.click(`#exam-sheet-grid .sheet-num[data-idx="${i}"]`);
    await page.check(`#opt-${keys[i].id}-${keys[i].key}`);
  }
  await page.click('#exam-sheet-open');
  await expect(page.locator('#exam-sheet')).toBeVisible();
  await page.click('#exam-finish-btn');
  if (await page.locator('#exam-confirm').isVisible()) {
    await page.click('#exam-confirm-yes');
  }
  await expect(page.locator('#cat-result-card')).toBeVisible();
}

test.describe('tryout multi-paket (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('(paket) kartu paket dirender: judul, jumlah soal, durasi, riwayat awal', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    const list = page.locator('#tryout-package-list');
    await expect(list).toBeVisible();
    for (const id of PKG_IDS) {
      const card = page.locator(`#pkg-card-${id}`);
      await expect(card).toBeVisible();
      await expect(card.locator('.pkg-history')).toContainText('Belum pernah dikerjakan');
    }
    await expect(page.locator('#pkg-card-to-full-1')).toContainText('110 soal');
    await expect(page.locator('#pkg-card-to-full-1')).toContainText('100 menit');
    await expect(page.locator('#pkg-card-to-full-1')).toContainText('Standar BKN 2026');
    await expect(page.locator('#pkg-card-mini-2026')).toContainText('Mini Tryout SKD 2026 #1');
    await expect(page.locator('#pkg-card-mini-2026-2')).toContainText('Mini Tryout SKD 2026 #2');
    await expect(page.locator('#pkg-card-mini-2026-3')).toContainText('Mini Tryout SKD 2026 #3');
    await expect(page.locator('#pkg-card-mini-2026-2')).toContainText('30 soal');
    await expect(page.locator('#pkg-card-mini-2026-3')).toContainText('27 menit');
    // 5 kartu paket rapi tanpa overflow di 375x812
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
  });

  test('(paket baru) Mini #2 & #3 bisa dimulai & menghasilkan skor > 0', async ({ page }) => {
    for (const id of ['mini-2026-2', 'mini-2026-3']) {
      const file = id === 'mini-2026-2' ? 'data/skd-mini-2.json' : 'data/skd-mini-3.json';
      await page.goto('tryout.html', { waitUntil: 'load' });
      await page.click(`#pkg-card-${id} .pkg-start-btn`);
      await expect(page.locator('#cat-exam-panel')).toBeVisible();
      await expect(page.locator('#cat-timer')).toHaveText('27:00');
      await expect(page.locator('#cat-question-counter')).toHaveText('Soal 1 dari 30');
      // jawab soal pertama dengan kunci benar lalu selesaikan
      const best = await page.evaluate(async (f) => {
        const d = await (await fetch(f)).json();
        const q = d.soal[0];
        return q.options.reduce((a, b) => (b.score > a.score ? b : a)).key;
      }, file);
      await page.check(`#opt-${await page.evaluate(async (f) => (await (await fetch(f)).json()).soal[0].id, file)}-${best}`);
      await page.click('#exam-sheet-open');
      await expect(page.locator('#exam-sheet')).toBeVisible();
      await page.click('#exam-finish-btn');
      if (await page.locator('#exam-confirm').isVisible()) await page.click('#exam-confirm-yes');
      await expect(page.locator('#cat-result-card')).toBeVisible();
      const total = await page.locator('#cat-result-total').textContent();
      expect(Number(total)).toBeGreaterThan(0);
      const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('cp_tryout_history_v1') || '{}'));
      expect(hist[id].scores.total).toBe(Number(total));
    }
  });

  test('(full) mulai paket 110 soal: timer 100:00, 110 nomor, SVG figural render', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.click('#pkg-card-to-full-1 .pkg-start-btn');
    await expect(page.locator('#cat-exam-panel')).toBeVisible();
    await expect(page.locator('#cat-timer')).toHaveText('100:00');
    await expect(page.locator('#cat-question-counter')).toHaveText('Soal 1 dari 110');
    await expect(page.locator('#exam-sheet-grid .sheet-num')).toHaveCount(110);
    // render SVG figural: navigasi ke soal figural pertama
    await page.evaluate(async () => {
      const d = await (await fetch('data/skd-to-1.json')).json();
      const i = d.soal.findIndex((q) => q.svg);
      window.__figIdx = i;
    });
    const figIdx = await page.evaluate(() => window.__figIdx);
    if (figIdx >= 0) {
      await page.click('#exam-sheet-open');
      await page.click(`#exam-sheet-grid .sheet-num[data-idx="${figIdx}"]`);
      await expect(page.locator('#cat-question-figure')).toBeVisible();
      const svgOk = await page.evaluate(() => {
        const svg = document.querySelector('#cat-question-figure svg');
        if (!svg) return false;
        const r = svg.getBoundingClientRect();
        return r.width <= 375 && r.height > 0;
      });
      expect(svgOk).toBe(true);
    }
    // jawab 1 soal lalu keluar tanpa menyelesaikan
    await page.check('#opt-101-A');
    await page.click('#exam-sheet-open');
    await page.click('#exam-sheet-close');
    await page.check('#tab-mode-calc');
    await expect(page.locator('#calc-skd-panel')).toBeVisible();
  });

  test('(hasil) selesaikan mini → riwayat per paket + breakdown PG & submateri', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push('PAGEERR: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    await page.goto('tryout.html', { waitUntil: 'load' });
    /* CP-029: panel hasil tersembunyi sebelum ujian dimulai */
    await expect(page.locator('#cat-result-card')).toBeHidden();
    await page.click('#pkg-card-mini-2026 .pkg-start-btn');
    await expect(page.locator('#cat-timer')).toHaveText('27:00');
    await answerAllCorrectly(page, 'data/skd-mini-bank.json');
    /* CP-029: hasil terisi penuh tanpa error JS */
    expect(errors, errors.join('\n')).toEqual([]);
    await expect(page.locator('#cat-result-total')).toHaveText('550');
    await expect(page.locator('#cat-result-status')).toHaveText('LULUS');
    expect(await page.locator('#cat-result-jalur').textContent()).not.toBe('-');
    await expect(page.locator('#cat-result-pg .breakdown-row')).toHaveCount(3);
    await expect(page.locator('#cat-result-submateri .breakdown-row').first()).toBeVisible();
    await expect(page.locator('#cat-result-review .breakdown-row').first()).toBeVisible();
    const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('cp_tryout_history_v1') || '{}'));
    expect(hist['mini-2026']).toBeTruthy();
    expect(hist['mini-2026'].lulus).toBe(true);
    expect(hist['mini-2026'].scores.total).toBe(550);
    const last = await page.evaluate(() => JSON.parse(localStorage.getItem('cp_last_skd_v1') || 'null'));
    expect(last.packageId).toBe('mini-2026');
    // kembali ke intro: kartu paket mini kini menampilkan skor terakhir & LULUS
    await page.click('#btn-retry-cat');
    await page.check('#tab-mode-cat');
    await expect(page.locator('#pkg-card-mini-2026 .pkg-history')).toContainText('LULUS');
    await expect(page.locator('#pkg-card-mini-2026 .pkg-history')).toContainText('550');
  });

  test('(mobile) tanpa overflow horizontal & tombol >=44px saat ujian 110 soal', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.click('#pkg-card-to-full-1 .pkg-start-btn');
    await expect(page.locator('#cat-exam-panel')).toBeVisible();
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
    await page.click('#exam-sheet-open');
    const ov2 = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov2).toBeLessThanOrEqual(0);
    const tooSmall = await page.evaluate(() => {
      const bad = [];
      document.querySelectorAll('#exam-sheet-grid button, .pkg-start-btn, #cat-options-list label').forEach((el) => {
        if (el.offsetParent === null) return;
        const r = el.getBoundingClientRect();
        if (r.height < 44) bad.push((el.id || el.className) + ':' + Math.round(r.height));
      });
      return bad;
    });
    expect(tooSmall).toEqual([]);
  });

  test('0 KV write: tidak ada request non-GET saat paket dipilih', async ({ page }) => {
    const nonGet = [];
    page.on('request', (r) => { if (r.method() !== 'GET') nonGet.push(r.url()); });
    await page.goto('tryout.html', { waitUntil: 'load' });
    await page.click('#pkg-card-fokus-update-2026 .pkg-start-btn');
    await expect(page.locator('#cat-exam-panel')).toBeVisible();
    await expect(page.locator('#cat-timer')).toHaveText('27:00');
    await expect(page.locator('#cat-question-counter')).toHaveText('Soal 1 dari 30');
    expect(nonGet).toEqual([]);
  });
});

test.describe('tryout multi-paket (1280x800)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('desktop: full 110 jawab semua benar → LULUS 550, komposisi hasil benar', async ({ page }) => {
    await page.goto('tryout.html', { waitUntil: 'load' });
    // 5 kartu paket tampil rapi tanpa overflow di 1280x800
    for (const id of PKG_IDS) await expect(page.locator(`#pkg-card-${id}`)).toBeVisible();
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
    await page.click('#pkg-card-to-full-1 .pkg-start-btn');
    await answerAllCorrectly(page, 'data/skd-to-1.json');
    await expect(page.locator('#exam-bar-twk-val')).toHaveText('150');
    await expect(page.locator('#exam-bar-tiu-val')).toHaveText('175');
    await expect(page.locator('#exam-bar-tkp-val')).toHaveText('225');
    await expect(page.locator('#cat-result-total')).toHaveText('550');
    await expect(page.locator('#cat-result-status')).toHaveText('LULUS');
    await expect(page.locator('#cat-result-review .breakdown-row')).toHaveCount(110);
  });
});
