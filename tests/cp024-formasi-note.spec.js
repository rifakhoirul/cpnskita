// CP-024: catatan sampel formasi + pengungkap "Tentang data ini" + pagination + footer seragam
const { test, expect } = require('@playwright/test');

const VIEWPORTS = [[360, 640], [375, 667], [412, 915], [768, 1024], [1280, 800]];
const FOOTER_PAGES = ['index.html', 'formasi.html', 'checklist.html', 'tryout.html', 'audit-berkas.html', 'paket.html', 'privacy.html', 'terms.html', 'disclaimer.html'];

for (const [w, h] of VIEWPORTS) {
  test(`CP-024 @${w}x${h} formasi: catatan sampel, panel, pagination, footer`, async ({ page, browser }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 768 });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

    await p.goto('formasi.html', { waitUntil: 'networkidle' });

    // 1. Pemberitahuan sampel terlihat di atas kartu pertama, tanpa interaksi
    const note = p.locator('#formasi-sample-note');
    await expect(note).toBeVisible();
    await expect(note).toContainText('Contoh sebagian formasi');
    await expect(note.locator('p a[href="https://sscasn.bkn.go.id"]').first()).toBeVisible();
    const noteBox = await note.boundingBox();
    const list = p.locator('#formasi-result-list .formasi-card').first();
    await expect(list).toBeVisible();
    const listBox = await list.boundingBox();
    // note harus DI ATAS kartu pertama (vertical order)
    expect(noteBox.y + noteBox.height).toBeLessThanOrEqual(listBox.y + 2);
    expect(Math.abs(noteBox.x - listBox.x)).toBeLessThanOrEqual(2);
    expect(Math.abs((noteBox.x + noteBox.width) - (listBox.x + listBox.width))).toBeLessThanOrEqual(2);
    // angka dihitung dari data (90 entri unik, 10 instansi)
    await expect(note.locator('#formasi-sample-stats')).toHaveText('(90 entri dari 10 instansi)');

    // tidak berubah setelah filter/pencarian
    await p.fill('#input-search-formasi', 'auditor');
    await p.press('#input-search-formasi', 'Enter');
    await expect(note.locator('#formasi-sample-stats')).toHaveText('(90 entri dari 10 instansi)');
    await p.fill('#input-search-formasi', '');
    await p.press('#input-search-formasi', 'Enter');

    // 2. Summary "Tentang data ini" tidak berubah setelah buka-tutup 3x
    const summary = note.locator('summary');
    await expect(summary).toContainText('Tentang data ini');
    for (let i = 0; i < 3; i++) {
      await summary.click();
      await p.waitForTimeout(120);
      await summary.click();
      await p.waitForTimeout(120);
    }
    await expect(summary).toContainText('Tentang data ini');
    await summary.click();
    await p.waitForTimeout(500);
    const det = note.locator('.privacy-detail-panel');
    await expect(det).toBeVisible();
    await expect(summary).toContainText('Tentang data ini'); // tetap terbuka
    await expect(det).toContainText(/Data formasi disusun: 1 Des 2026\./);
    await expect(det).not.toContainText('Total');
    const nInst = await det.locator('#formasi-instansi-list li').count();
    expect(nInst).toBe(10);

    // 3. Tidak ada tautan "90 entri dari 10 instansi" di bawah daftar
    await expect(p.locator('#formasi-info-toggle')).toHaveCount(0);

    // 4. Pagination: margin kiri/kanan sama, target >=44px, tanpa dashed
    const pag = p.locator('#formasi-pagination .pagination-mobile');
    if (await pag.count()) {
      await pag.scrollIntoViewIfNeeded();
      const pb = await pag.boundingBox();
      const refBox = await p.locator('#formasi-result-list > *').first().boundingBox();
      expect(Math.abs(pb.x - refBox.x)).toBeLessThanOrEqual(2);
      expect(Math.abs((pb.x + pb.width) - (refBox.x + refBox.width))).toBeLessThanOrEqual(2);
      const btns = pag.locator('.pagination-btn');
      const n = await btns.count();
      for (let i = 0; i < n; i++) {
        const b = await btns.nth(i).boundingBox();
        expect(b.height).toBeGreaterThanOrEqual(43);
      }
      const statusText = await pag.locator('.pagination-status').innerText();
      expect(statusText).toMatch(/Hal \d+ dari \d+/);
    }
    const dashed = await p.evaluate(() =>
      Array.from(document.querySelectorAll('#formasi-pagination *')).filter((el) =>
        getComputedStyle(el).textDecorationLine.includes('dotted') ||
        getComputedStyle(el).textDecorationLine.includes('dashed')).length);
    expect(dashed).toBe(0);

    // 5. Footer lengkap
    const foot = p.locator('#app-footer');
    await expect(foot).toBeVisible();
    await expect(foot).toContainText('Independen, bukan bagian dari BKN');
    await expect(foot.locator('a[href="disclaimer.html"]')).toBeVisible();
    await expect(foot.locator('a[href="paket.html"]')).toBeVisible();

    // tanpa overflow horizontal
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors.filter((e) => !e.includes('favicon'))).toEqual([]);
    await ctx.close();
  });
}

test('CP-024 footer identik di semua halaman', async ({ page }) => {
  for (const f of FOOTER_PAGES) {
    await page.goto(f, { waitUntil: 'networkidle' });
    const foot = page.locator('#app-footer');
    await expect(foot).toContainText('Independen, bukan bagian dari BKN (Badan Kepegawaian Negara)');
    for (const href of ['index.html#faq', 'index.html#istilah', 'paket.html', 'privacy.html', 'terms.html', 'disclaimer.html']) {
      await expect(foot.locator(`a[href="${href}"]`)).toBeVisible();
    }
  }
});
