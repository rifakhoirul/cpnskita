// CP-003 — E2E formasi & checklist CPNS Kita
const { test, expect } = require('@playwright/test');

const PAGES = [
  'index.html', 'tryout.html', 'audit-berkas.html',
  'privacy.html', 'terms.html', 'disclaimer.html'
];

test.describe('CP-003: formasi, countdown & checklist', () => {
  // (a) Rebrand: "CPNS Kita" ada & "CPNSCVKita" = 0 di 6 halaman
  for (const page of PAGES) {
    test(`rebrand ${page}: ada "CPNS Kita", 0 "CPNSCVKita"`, async ({ page: p }) => {
      await p.goto('/' + page);
      const body = await p.locator('body').innerText();
      expect(body).not.toContain('CPNSCVKita');
      expect(body).toContain('CPNS Kita');
      const html = await p.content();
      expect(html).toMatch(/css\/styles\.css\?v=/);
    });
  }

  // (b) Countdown & 100 formasi tampil
  test('countdown di index & 90 formasi load di formasi.html', async ({ page }) => {
    await page.goto('/index.html');
    await expect(page.locator('#countdown-banner')).toBeVisible();
    await expect(page.locator('#countdown-pendaftaran-days')).not.toHaveText('–');
    await expect(page.locator('#countdown-skd-days')).not.toHaveText('–');
    await expect(page.locator('#active-stage-badge')).not.toHaveText('Memuat jadwal…');
    await page.goto('/formasi.html');
    await expect(page.locator('#formasi-result-count')).toContainText('dari 90 formasi');
    // Pagination: hanya satu halaman (20 baris) yang dirender ke DOM
    await expect(page.locator('#formasi-result-list .formasi-card')).toHaveCount(20, { timeout: 10000 });
    const opts = await page.locator('#select-instansi option').count();
    expect(opts).toBeGreaterThanOrEqual(11); // "Semua instansi" + 10 instansi
  });

  // (c) Filter kata kunci + instansi + wajib STR + sort gaji_desc
  test('filter & sort formasi bekerja', async ({ page }) => {
    await page.goto('/formasi.html');
    await expect(page.locator('#formasi-result-list .formasi-card').first()).toBeVisible();

    await page.fill('#input-search-formasi', 'Auditor');
    await expect(page.locator('#formasi-result-list .formasi-card').first()).toContainText('Auditor');

    await page.fill('#input-search-formasi', '');
    await page.selectOption('#select-wajib-str', 'TRUE');
    const strCards = page.locator('#formasi-result-list .formasi-card');
    const count = await strCards.count();
    expect(count).toBeGreaterThan(0);
    await expect(page.locator('#formasi-result-list .chip-str').first()).toBeVisible();

    await page.selectOption('#select-wajib-str', '');
    await page.selectOption('#select-sort-formasi', 'gaji_desc');
    const firstGaji = await page.locator('#formasi-result-list .chip-gaji').first().innerText();
    expect(firstGaji).toMatch(/Rp \d/);

    // CP-011: Reset ada di footer bottom sheet — buka sheet dulu
    await page.click('#btn-filter-formasi');
    await page.click('#btn-reset-filter');
    await expect(page.locator('#formasi-result-count')).toContainText('dari 90 formasi');
  });

  // (d) .money-value 1 baris & tidak ada horizontal overflow (375x812 & 1280x800)
  for (const vp of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
    test(`money-value 1 baris & no overflow @${vp.width}x${vp.height}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: vp });
      const page = await ctx.newPage();
      await page.goto('/formasi.html');
      await expect(page.locator('#formasi-result-list .formasi-card').first()).toBeVisible();
      const box = await page.locator('#formasi-result-list .chip-gaji').first().boundingBox();
      if (box) {
        expect(box.height).toBeLessThan(30);
        expect(await page.locator('#formasi-result-list .chip-gaji').first().evaluate(el => getComputedStyle(el).whiteSpace)).toBe('nowrap');
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vp.width);
      await ctx.close();
    });
  }

  // (e) Checklist persist di localStorage cp_checklist_v1 setelah reload + reset
  //     CP-012: checklist interaktif pindah ke checklist.html; beranda hanya kartu ringkas.
  test('checklist persist & reset', async ({ page }) => {
    await page.goto('/checklist.html');
    const boxes = page.locator('#checklist-items-list input[type="checkbox"]');
    await expect(boxes).toHaveCount(8);
    await boxes.nth(0).check();
    await boxes.nth(3).check();
    await expect(page.locator('#checklist-progress-text')).toContainText('2 dari 8 siap');

    await page.reload();
    await expect(boxes).toHaveCount(8);
    await expect(boxes.nth(0)).toBeChecked();
    await expect(boxes.nth(3)).toBeChecked();
    const stored = await page.evaluate(() => localStorage.getItem('cp_checklist_v1'));
    expect(stored).not.toBeNull();
    const parsed = JSON.parse(stored);
    // item dirender per kelompok, jadi urutan DOM != indeks item — cek jumlah & nilai
    expect(Object.values(parsed).filter(Boolean).length).toBe(2);
    expect(parsed[Object.keys(parsed)[0]]).toBe(true);

    await page.click('#btn-reset-checklist');
    await page.click('#btn-reset-confirm');
    await expect(boxes.nth(0)).not.toBeChecked();
    await expect(page.locator('#checklist-progress-text')).toContainText('0 dari 8 siap');
    expect(await page.evaluate(() => localStorage.getItem('cp_checklist_v1'))).toBeNull();
  });

  // (f) Semua elemen interaktif >= 44px
  test('semua elemen interaktif >= 44px (375x812)', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const page = await ctx.newPage();
    await page.goto('/formasi.html');
    await expect(page.locator('#formasi-result-list .formasi-card').first()).toBeVisible();
    const small = await page.evaluate(() => {
      const bad = [];
      document.querySelectorAll('a[href], button, input, select').forEach(el => {
        const inToggle = !!el.closest('.toggle-row'); // wrapper >=44px sesuai spec
        if (inToggle) return;
        // kontrol legacy tersembunyi (aria-hidden) — dinilai lewat UI sheet/barunya
        if (el.closest('.formasi-legacy') || (el.classList && el.classList.contains('mode-radio'))) return;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44)) {
          bad.push(`${el.tagName}.${el.className || ''} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
      });
      return bad;
    });
    expect(small).toEqual([]);
    await ctx.close();
  });
});
