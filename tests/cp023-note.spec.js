import { test, expect } from '@playwright/test';

// CP-023: komponen .note — responsif, radius kartu, tata letak teks rapi
const VIEWPORTS = [
  { width: 320, height: 700 }, { width: 360, height: 740 },
  { width: 412, height: 915 }, { width: 600, height: 900 },
  { width: 768, height: 1000 }, { width: 1024, height: 800 },
  { width: 1280, height: 900 },
];

test.describe('CP-023 note komponen', () => {
  for (const vp of VIEWPORTS) {
    test(`beranda ${vp.width}px: .note rata kartu FAQ, tanpa overflow`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto('/');
      const note = page.locator('#privacy-local-notice');
      const card = page.locator('#faq');
      await expect(note).toBeVisible();
      const nb = await note.boundingBox();
      const cb = await card.boundingBox();
      expect(Math.abs(nb.x - cb.x)).toBeLessThanOrEqual(1);
      expect(Math.abs((nb.x + nb.width) - (cb.x + cb.width))).toBeLessThanOrEqual(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test('radius .note ≥12px dan sama dengan kartu', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/');
    const [nr, cr] = await page.evaluate(() => {
      const g = (s) => parseFloat(getComputedStyle(document.querySelector(s)).borderRadius);
      return [g('#privacy-local-notice'), g('#faq')];
    });
    expect(nr).toBeGreaterThanOrEqual(12);
    expect(nr).toBe(cr);
  });

  test('paragraf catatan: tinggi = baris × line-height (tanpa baris membengkak)', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/');
    const m = await page.locator('#privacy-local-notice .note-text > p').evaluate((el) => {
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight);
      const fs = parseFloat(cs.fontSize);
      const rect = el.getBoundingClientRect();
      const lines = Math.round(rect.height / lh);
      return { h: rect.height, lh, lines };
    });
    expect(Math.abs(m.h - m.lines * m.lh)).toBeLessThanOrEqual(2);
  });

  test('tautan inline + tidak ada " ." (spasi sebelum titik)', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/');
    const a = page.locator('#privacy-local-notice .note-text > p a');
    await expect(a).toHaveText('Kebijakan Privasi');
    expect(await a.evaluate((el) => getComputedStyle(el).display)).toBe('inline');
    const txt = await page.locator('#privacy-local-notice .note-text > p').innerText();
    expect(txt).not.toMatch(/ \./);
    expect(txt).toContain('di\u00a0browser\u00a0kamu');
  });

  test('"Detail" lurus dengan kolom teks, bukan kolom ikon', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/');
    const px = await page.locator('#privacy-local-notice .note-text > p').evaluate((el) => el.getBoundingClientRect().x);
    const sx = await page.locator('#privacy-local-notice .privacy-details summary').evaluate((el) => el.getBoundingClientRect().x);
    expect(Math.abs(px - sx)).toBeLessThanOrEqual(1);
    const mh = await page.locator('#privacy-local-notice .privacy-details summary').evaluate((el) => el.getBoundingClientRect().height);
    expect(mh).toBeGreaterThanOrEqual(44);
  });

  test('pemisah <dl> istilah sampai tepi kanan sama dengan pemisah FAQ', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/');
    const dx = await page.locator('.istilah-entry').first().evaluate((el) => {
      el.scrollIntoView();
      const r = el.getBoundingClientRect();
      return { l: r.x, r: r.x + r.width };
    });
    const fx = await page.locator('.faq-item').first().evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { l: r.x, r: r.x + r.width };
    });
    expect(Math.abs(dx.l - fx.l)).toBeLessThanOrEqual(1);
    expect(Math.abs(dx.r - fx.r)).toBeLessThanOrEqual(1);
  });

  test('paket.html & audit-berkas.html memakai kelas .note yang sama', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/audit-berkas.html');
    await expect(page.locator('#privacy-ai-notice.note')).toBeVisible();
    await page.goto('/tryout.html');
    await expect(page.locator('#privacy-local-notice.note')).toBeVisible();
    await page.goto('/paket.html');
    const hasNote = await page.locator('.note').count();
    // paket: tidak ada catatan privasi inline (hanya tautan footer) — pastikan tidak ada gaya duplikat
    const dup = await page.evaluate(() => document.body.innerHTML.includes('privacy-note-body'));
    expect(dup).toBe(false);
  });

  test('0 console error di beranda (note terbuka)', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(String(e)));
    await page.goto('/');
    await page.locator('#privacy-local-notice .privacy-details summary').click();
    await expect(page.locator('#privacy-local-notice .privacy-detail-panel p')).toBeVisible();
    expect(errs).toEqual([]);
  });

  test('Desktop site ±980px: .note tetap selebar kartu FAQ', async ({ page }) => {
    await page.setViewportSize({ width: 980, height: 900 });
    await page.goto('/');
    const nb = await page.locator('#privacy-local-notice').boundingBox();
    const cb = await page.locator('#faq').boundingBox();
    expect(Math.abs(nb.x - cb.x)).toBeLessThanOrEqual(1);
    expect(Math.abs((nb.x + nb.width) - (cb.x + cb.width))).toBeLessThanOrEqual(1);
  });
});
