// CP-022: bagian bawah Beranda — FAQ/Istilah satu kartu, catatan privasi, footer
const { test, expect } = require('@playwright/test');

const VIEWPORTS = [
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 412, height: 915 },
];

const chevColor = async (loc) => {
  const link = loc;
  return link.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { color: cs.color, td: cs.textDecorationLine, fs: cs.fontSize, fw: cs.fontWeight };
  });
};

for (const vp of VIEWPORTS) {
  test(`cp022-home-bottom @${vp.width}x${vp.height} › struktur, ketukan, anchor, privasi, footer`, async ({ page, browser }) => {
    const ctx = await browser.newContext({ viewport: vp, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    const errors = [];
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto('/index.html');

    // Struktur: satu H2 FAQ, tanpa H2 Istilah, ukuran sama
    await expect(p.locator('.faq-card h2')).toHaveCount(1);
    await expect(p.locator('h2:has-text("Istilah penting CPNS")')).toHaveCount(0);
    const h2style = await p.locator('.faq-card h2').evaluate((el) => {
      const cs = getComputedStyle(el);
      return { fs: cs.fontSize, fw: cs.fontWeight, lh: cs.lineHeight };
    });
    expect(h2style.fs).toBe('20px');
    expect(h2style.fw).toBe('700');
    expect(parseFloat(h2style.lh) / 20).toBeCloseTo(1.3, 1);

    // 5 baris pengungkap: 4 FAQ + 1 istilah
    const rows = p.locator('.faq-card details.faq-item');
    await expect(rows).toHaveCount(5);
    await expect(p.locator('.faq-card .istilah-entry')).toHaveCount(16);

    // Tinggi baris >= 56px & ketukan buka/tutup
    const first = rows.first();
    const fb = await first.boundingBox();
    expect(fb.height).toBeGreaterThanOrEqual(56);
    const sum = first.locator('summary');
    await sum.scrollIntoViewIfNeeded();
    await sum.tap();
    await p.waitForTimeout(500);
    await expect(first).toHaveAttribute('open', '');
    await sum.tap();
    await p.waitForTimeout(100);
    await expect(first).not.toHaveAttribute('open');

    // Chevron svg ada & berputar saat open
    const caret = first.locator('.faq-caret svg');
    await expect(caret).toHaveCount(1);
    await sum.tap();
    await p.waitForTimeout(200);
    const rot = await first.locator('.faq-caret').evaluate((el) => getComputedStyle(el).transform);
    expect(rot).not.toBe('none');

    // JSON-LD 4 pertanyaan
    const qCount = await p.evaluate(() => {
      const ld = [...document.querySelectorAll('script[type="application/ld+json"]')]
        .map((s) => { try { return JSON.parse(s.textContent); } catch (e) { return null; } })
        .find((d) => d && d['@type'] === 'FAQPage');
      return ld.mainEntity.length;
    });
    expect(qCount).toBe(4);

    // Anchor #istilah membuka baris
    await p.goto('/index.html#istilah');
    await p.waitForTimeout(300);
    await expect(p.locator('details#istilah')).toHaveAttribute('open', '');
    const ib = await p.locator('details#istilah').boundingBox();
    expect(ib.y).toBeLessThan(vp.height);

    // Kartu FAQ & catatan privasi rata dengan container
    const cardBox = await p.locator('.faq-card').boundingBox();
    const noteBox = await p.locator('.privacy-note').boundingBox();
    const mainPad = await p.locator('main').evaluate((el) => getComputedStyle(el).paddingLeft);
    const mainBox = await p.locator('main').boundingBox();
    const expLeft = mainBox.x + parseFloat(mainPad);
    expect(Math.abs(cardBox.x - expLeft)).toBeLessThanOrEqual(1);
    expect(Math.abs(noteBox.x - expLeft)).toBeLessThanOrEqual(1);
    // tidak ada elemen bagian bawah melebihi viewport
    expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(vp.width + 1);
    expect(noteBox.x + noteBox.width).toBeLessThanOrEqual(vp.width + 1);

    // Catatan privasi: line-height <= 1.7, tanpa "browser-" terpotong, Detail membuka paragraf
    const noteP = await p.locator('.privacy-note-body > span').evaluate((el) => {
      const cs = getComputedStyle(el);
      return { lh: cs.lineHeight, fs: cs.fontSize, text: el.textContent };
    });
    expect(parseFloat(noteP.lh) / parseFloat(noteP.fs)).toBeLessThanOrEqual(1.7);
    expect(noteP.text).not.toMatch(/browser-\s/);
    expect(noteP.text).toContain('di\u00a0browser\u00a0kamu');
    const psum = p.locator('.privacy-details summary');
    await psum.scrollIntoViewIfNeeded();
    await psum.tap();
    await expect(p.locator('.privacy-detail-panel p')).toBeVisible();

    // Celah privasi -> footer <= 48px; footer tidak tertutup bottom bar
    const foot = await p.locator('#app-footer').boundingBox();
    const gap = foot.y - (noteBox.y + noteBox.height);
    expect(gap).toBeLessThanOrEqual(48);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(300);
    const foot2 = await p.locator('#app-footer').boundingBox();
    const navH = await p.evaluate(() => {
      const nav = document.querySelector('.main-nav');
      return nav ? nav.getBoundingClientRect().top : vp.height;
    });
    if (await p.locator('.main-nav').isVisible()) {
      expect(foot2.y + foot2.height).toBeLessThanOrEqual(navH + 1);
    }

    // Gaya disclosure-link seragam antar halaman
    const home = await p.locator('.privacy-note-body > span > a.disclosure-link').evaluate((el) => {
      const cs = getComputedStyle(el);
      return { color: cs.color, td: cs.textDecorationLine, fs: cs.fontSize, fw: cs.fontWeight };
    });
    for (const url of ['/tryout.html', '/index.html']) {
      const pg = await ctx.newPage();
      await pg.goto(url);
      const loc = url.includes('tryout') ? pg.locator('.disc-btn').first() : pg.locator('.jadwal-toggle');
      const st = await loc.evaluate((el) => {
        const cs = getComputedStyle(el);
        return { color: cs.color, td: cs.textDecorationLine, fs: cs.fontSize, fw: cs.fontWeight };
      });
      expect(st.color).toBe(home.color);
      expect(st.td).toBe('none');
      expect(st.fw).toBe(home.fw);
      await pg.close();
    }

    expect(errors).toEqual([]);
    await ctx.close();
  });
}
