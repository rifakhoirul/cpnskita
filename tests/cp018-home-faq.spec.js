// CP-018: hapus kartu Paket Penuh dari beranda + pindah FAQ ke beranda
import { test, expect } from '@playwright/test';

const MOBILE = { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true };
const openMob = async (browser, path) => {
  const ctx = await browser.newContext(MOBILE);
  const page = await ctx.newPage();
  await page.goto(path, { waitUntil: 'networkidle' });
  return { ctx, page };
};

test('beranda tanpa "Paket Penuh"; paket.html tetap terbuka dari footer; tombol beli tryout/audit tetap ada', async ({ browser }) => {
  const { ctx, page } = await openMob(browser, '/index.html');

  await page.locator('#app-footer a[href="paket.html"]').tap();
  await expect(page).toHaveURL(/paket\.html/);
  await expect(page.getByText('CPNS Kita Pro').first()).toBeVisible();

  await page.goto('/tryout.html', { waitUntil: 'networkidle' });
  await expect(page.locator('a[href="paket.html"]').first()).toBeVisible();
  await page.goto('/audit-berkas.html', { waitUntil: 'networkidle' });
  await expect(page.locator('#btn-buy-pro')).toBeVisible();
  await ctx.close();
});

test('FAQ di beranda: details, toggle stabil, footer FAQ menggulir ke #faq, tanpa JS handler', async ({ browser }) => {
  const { ctx, page } = await openMob(browser, '/index.html');
  const items = page.locator('#faq details.faq-item');
  expect(await items.count()).toBeGreaterThanOrEqual(4);
  const first = items.first();
  await first.locator('summary').tap();
  await page.waitForTimeout(500);
  await expect(first).toHaveAttribute('open', '');
  await first.locator('summary').tap();
  await expect(first).not.toHaveAttribute('open');

  await page.locator('#app-footer a[href="index.html#faq"]').tap();
  await page.waitForTimeout(400);
  const y = await page.evaluate(() => Math.round(window.scrollY));
  expect(y).toBeGreaterThan(200);

  // tidak ada handler JS yang menyentuh elemen FAQ (native details murni)
  const hasListener = await page.evaluate(() => {
    const el = document.querySelector('#faq details.faq-item summary');
    const evt = new MouseEvent('click', { bubbles: true, cancelable: true });
    el.dispatchEvent(evt);
    return evt.defaultPrevented;
  });
  expect(hasListener).toBe(false);
  await ctx.close();
});

test('JSON-LD FAQPage hanya di index.html & jumlahnya sama dengan yang terlihat; formasi bersih', async ({ request }) => {
  const idx = await (await request.get('/index.html')).text();
  const faqCount = (idx.match(/<details class="faq-item">/g) || []).length;
  const ldCount = (idx.match(/"@type": "Question"/g) || []).length;
  expect(ldCount).toBe(faqCount);
  expect((idx.match(/application\/ld\+json/g) || []).length).toBeGreaterThan(0);

  for (const p of ['formasi.html', 'tryout.html', 'audit-berkas.html', 'privacy.html', 'terms.html']) {
    const html = await (await request.get('/' + p)).text();
    expect(html).not.toContain('FAQPage');
    expect(html).not.toContain('Pertanyaan yang sering diajukan');
    expect(html).not.toContain('Istilah penting CPNS');
  }
});

test('jawaban usia bersih dari sisa koreksi & merujuk Pasal 23', async ({ browser }) => {
  const { ctx, page } = await openMob(browser, '/index.html');
  const body = await page.content();
  expect(body).not.toContain('akhir tahun');
  expect(body).toContain('Pasal 23 ayat (1) huruf a');
  await ctx.close();
});

test('tidak ada klaim "tanpa batas"/"5 set tryout" di teks halaman yang dilayani', async ({ request }) => {
  for (const p of ['index.html', 'formasi.html', 'tryout.html', 'audit-berkas.html', 'paket.html', 'terms.html', 'privacy.html', 'disclaimer.html', 'checklist.html']) {
    const html = await (await request.get('/' + p)).text();
    expect(html, p).not.toContain('tanpa batas');
    expect(html, p).not.toContain('5 set tryout');
  }
});

test('mobile 375 & 412: tanpa overflow-x, bisa scroll sampai footer, 0 console error', async ({ browser }) => {
  for (const w of [375, 412]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 375 ? 667 : 915 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    for (const p of ['index.html', 'formasi.html']) {
      await page.goto('/' + p, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${p} @${w}`).toBeLessThanOrEqual(0);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(200);
      await expect(page.locator('#app-footer')).toBeInViewport();
    }
    expect(errors, `console @${w}`).toEqual([]);
    await ctx.close();
  }
});
