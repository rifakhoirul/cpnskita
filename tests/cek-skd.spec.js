// CP-032 — Playwright E2E cek-skd.html (Kalkulator PG & Cek Kelayakan SKD 2024).
const { test, expect } = require('@playwright/test');
test.setTimeout(60000);

const REQUIRED_IDS = [
  'calc-skd-panel', 'input-score-twk', 'input-score-tiu', 'input-score-tkp',
  'select-skd-jalur', 'btn-evaluate-pg', 'skd-pg-result',
  'chk-same-nik', 'chk-same-edu', 'chk-passed-admin',
  'btn-check-2024', 'skd-2024-result', 'privacy-local-notice',
];

test.describe('cek-skd CP-032 (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('(struktur) heading, 13 ID wajib, footer & nav 5 tab', async ({ page }) => {
    await page.goto('cek-skd.html', { waitUntil: 'load' });
    await expect(page.locator('h1')).toHaveText('Cek PG & SKD 2024');
    await expect(page.locator('.intro-short').first()).toContainText('KepmenPANRB 674/2026');
    for (const id of REQUIRED_IDS) {
      await expect(page.locator(`#${id}`), `#${id}`).toHaveCount(1);
    }
    const navLinks = page.locator('nav.main-nav a');
    await expect(navLinks).toHaveCount(5);
    for (const i of [0, 1, 2, 3, 4]) {
      await expect(navLinks.nth(i)).toHaveCSS('min-height', /[0-9]+px/);
    }
    await expect(page.locator('#app-footer')).toBeAttached();
    await expect(page.locator('#calc-skd-panel')).toBeVisible();
  });

  test('(kalkulator) jalur Umum: lulus & tidak lulus + gap poin', async ({ page }) => {
    await page.goto('cek-skd.html', { waitUntil: 'load' });
    await page.fill('#input-score-twk', '80');
    await page.fill('#input-score-tiu', '90');
    await page.fill('#input-score-tkp', '180');
    await page.click('#btn-evaluate-pg');
    await expect(page.locator('#skd-pg-result')).toContainText('LULUS');

    await page.fill('#input-score-twk', '60');
    await page.fill('#input-score-tiu', '70');
    await page.fill('#input-score-tkp', '120');
    await page.click('#btn-evaluate-pg');
    const res = page.locator('#skd-pg-result');
    await expect(res).toContainText('TIDAK LULUS');
    await expect(res).toContainText('kurang');
  });

  test('(kalkulator) jalur Cumlaude/Diaspora & Disabilitas/Papua', async ({ page }) => {
    await page.goto('cek-skd.html', { waitUntil: 'load' });
    // Cumlaude: kumulatif 311 & TIU 85
    await page.selectOption('#select-skd-jalur', 'CUMLAUDE_DIASPORA');
    await page.fill('#input-score-twk', '100');
    await page.fill('#input-score-tiu', '85');
    await page.fill('#input-score-tkp', '130');
    await page.click('#btn-evaluate-pg');
    await expect(page.locator('#skd-pg-result')).toContainText('LULUS');
    // Disabilitas/Papua: kumulatif 286 & TIU 60
    await page.selectOption('#select-skd-jalur', 'DISABILITAS_PAPUA');
    await page.fill('#input-score-twk', '95');
    await page.fill('#input-score-tiu', '60');
    await page.fill('#input-score-tkp', '135');
    await page.click('#btn-evaluate-pg');
    await expect(page.locator('#skd-pg-result')).toContainText('LULUS');
  });

  test('(cek 2024) eligible saat semua syarat + skor di atas ambang', async ({ page }) => {
    await page.goto('cek-skd.html', { waitUntil: 'load' });
    await page.fill('#input-score-twk', '80');
    await page.fill('#input-score-tiu', '90');
    await page.fill('#input-score-tkp', '180');
    await page.check('#chk-same-nik');
    await page.check('#chk-same-edu');
    await page.check('#chk-passed-admin');
    await page.click('#btn-check-2024');
    await expect(page.locator('#skd-2024-result')).toContainText('ELIGIBLE');

    await page.uncheck('#chk-same-nik');
    await page.click('#btn-check-2024');
    await expect(page.locator('#skd-2024-result')).toContainText('BELUM ELIGIBLE');
    await expect(page.locator('#skd-2024-result')).toContainText('NIK');
  });

  test('(localStorage) skor terakhir tersimpan di cp_last_skd_v1', async ({ page }) => {
    await page.goto('cek-skd.html', { waitUntil: 'load' });
    await page.fill('#input-score-twk', '75');
    await page.fill('#input-score-tiu', '85');
    await page.fill('#input-score-tkp', '170');
    await page.click('#btn-evaluate-pg');
    const ls = await page.evaluate(() => localStorage.getItem('cp_last_skd_v1'));
    expect(ls).toBeTruthy();
    const parsed = JSON.parse(ls);
    expect(parsed.twk).toBe(75);
    expect(parsed.tiu).toBe(85);
    expect(parsed.tkp).toBe(170);
    expect(parsed.jalur).toBe('UMUM');
  });

  test('(audit mobile 375x812) overflow=no, overlap=no, tap target >=44px, 0 console error', async ({ page }) => {
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('cek-skd.html', { waitUntil: 'load' });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'overflow horizontal').toBeLessThanOrEqual(0);

    const overlaps = await page.evaluate(() => {
      const els = [...document.querySelectorAll('#calc-skd-panel button, #calc-skd-panel input, #calc-skd-panel select, #calc-skd-panel details summary')];
      const rects = els.filter((e) => e.offsetParent !== null).map((e) => e.getBoundingClientRect());
      let n = 0;
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i], b = rects[j];
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) n++;
        }
      }
      return n;
    });
    expect(overlaps, 'overlap elemen interaktif').toBe(0);

    const tooSmall = await page.evaluate(() => [...document.querySelectorAll('button, a, input, select, .toggle-row label')]
      .filter((e) => e.offsetParent !== null)
      // checkbox mentah dikecualikan; tap target-nya adalah label .toggle-row pembungkusnya
      .filter((e) => !(e.tagName === 'INPUT' && e.type === 'checkbox'))
      .filter((e) => e.getBoundingClientRect().height < 44 && e.getBoundingClientRect().width > 0)
      .map((e) => e.id || e.tagName));
    expect(tooSmall, `tap target <44px: ${tooSmall.join(', ')}`).toEqual([]);

    expect(errors, errors.join('\n')).toEqual([]);
  });
});

test.describe('cek-skd CP-032 (1280x800)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('(audit desktop) 0 console error, tanpa overflow', async ({ page }) => {
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('cek-skd.html', { waitUntil: 'load' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.click('#btn-evaluate-pg');
    await expect(page.locator('#skd-pg-result')).toContainText('TIDAK LULUS');
    expect(errors).toEqual([]);
  });
});
