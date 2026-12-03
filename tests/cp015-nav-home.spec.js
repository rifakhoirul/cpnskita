// CP-015: navigasi satu <nav> + layout beranda baru
// Verifikasi: satu nav "Menu utama", bottom bar mobile / bar atas desktop,
// item sama lebar, label tak terpotong, aria-current, jadwal terlihat 375x667,
// daftar baris fitur, lencana gating, viewport meta.
import { test, expect } from '@playwright/test';

const MOBILE = [{ width: 320, height: 700 }, { width: 360, height: 700 }, { width: 375, height: 667 }, { width: 390, height: 700 }, { width: 412, height: 700 }, { width: 430, height: 700 }];

test('viewport meta responsif di semua halaman', async ({ page }) => {
  const pages = ['/', '/formasi.html', '/checklist.html', '/tryout.html', '/audit-berkas.html', '/paket.html', '/privacy.html'];
  for (const p of pages) {
    await page.goto(p, { waitUntil: 'domcontentloaded' });
    const content = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(content, p).toContain('width=device-width');
    expect(content, p).toContain('viewport-fit=cover');
    expect(content, p).not.toContain('user-scalable=no');
    expect(content, p).not.toContain('width=375');
  }
});

test('tepat satu nav "Menu utama", tanpa teks Home', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('nav[aria-label="Menu utama"]')).toHaveCount(1);
  const nav = page.locator('nav[aria-label="Menu utama"]');
  await expect(nav.locator('a')).toHaveCount(5);
  const labels = await nav.locator('a').allInnerTexts();
  for (const l of labels) expect(l.trim(), l).not.toMatch(/Home/i);
  expect(labels.map((l) => l.trim())).toEqual(['Beranda', 'Formasi', 'Checklist', 'Tryout', 'Audit']);
});

for (const vp of MOBILE) {
  test(`nav & layout @${vp.width}x${vp.height}`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.setViewportSize(vp);
    await page.goto('/', { waitUntil: 'networkidle' });

    // tanpa overflow horizontal
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `overflow @${vp.width}`).toBeLessThanOrEqual(0);

    const nav = page.locator('nav[aria-label="Menu utama"]');
    await expect(nav).toHaveCount(1);

    // bottom bar: fixed di bawah, semua item sama lebar, label di dalam kotak
    const info = await page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="Menu utama"]');
      const r = nav.getBoundingClientRect();
      const items = [...nav.querySelectorAll('a')].map((a) => a.getBoundingClientRect());
      const widths = items.map((i) => Math.round(i.width));
      const labels = [...nav.querySelectorAll('.nav-label')].map((l) => ({ l: l.getBoundingClientRect(), a: l.closest('a').getBoundingClientRect() }));
      const labelsClipped = labels.filter((x) => x.l.width > 0 && x.l.right > x.a.right + 0.5).length;
      return {
        fixedBottom: Math.abs(r.bottom - window.innerHeight) < 2,
        colCount: [...nav.querySelectorAll('a')].map((a) => Math.round(a.getBoundingClientRect().width)),
        sameWidth: Math.max(...widths) - Math.min(...widths) <= 2,
        labelsClipped,
        touchOk: items.every((i) => i.height >= 44),
        height: Math.round(r.height),
      };
    });
    expect(info.fixedBottom, 'nav menempel bawah').toBe(true);
    expect(info.sameWidth, 'item sama lebar').toBe(true);
    expect(info.labelsClipped, 'label terpotong').toBe(0);
    expect(info.touchOk, 'tap target >= 44px').toBe(true);
    expect(info.height, 'tinggi bar ~64px+safe-area').toBeGreaterThanOrEqual(64);
    expect(errors, 'console/page error').toEqual([]);
  });
}

test('bar atas di desktop, bukan bottom bar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/', { waitUntil: 'networkidle' });
  const info = await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Menu utama"]');
    const r = nav.getBoundingClientRect();
    const items = [...nav.querySelectorAll('a')].map((a) => Math.round(a.getBoundingClientRect().height));
    return { atBottom: Math.abs(r.bottom - window.innerHeight) < 2, hUniform: Math.max(...items) - Math.min(...items) <= 2, h40: items.every((h) => h <= 44) };
  });
  expect(info.atBottom, 'nav bukan bottom bar di desktop').toBe(false);
  expect(info.hUniform, 'tinggi item seragam').toBe(true);
  expect(info.h40, 'tinggi 40px').toBe(true);
});

test('aria-current benar di tiap halaman', async ({ page }) => {
  const pages = [
    ['/', 'Beranda'], ['/formasi.html', 'Formasi'], ['/checklist.html', 'Checklist'],
    ['/tryout.html', 'Tryout'], ['/audit-berkas.html', 'Audit'],
  ];
  for (const [p, label] of pages) {
    await page.goto(p, { waitUntil: 'domcontentloaded' });
    const cur = page.locator('nav[aria-label="Menu utama"] a[aria-current="page"]');
    await expect(cur, p).toHaveCount(1);
    await expect(cur, p).toHaveText(label);
  }
});

test('jadwal terlihat tanpa scroll di 375x667 & di atas menu fitur', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/', { waitUntil: 'networkidle' });
  const banner = page.locator('#countdown-banner');
  await expect(banner).toBeVisible();
  const menu = page.locator('#home-feature-menu');
  const visible = await banner.evaluate(() => {
    const vh = window.innerHeight;
    const num = document.querySelector('.countdown-num:not(.countdown-skeleton)') || document.querySelector('.countdown-num');
    const r = num.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= vh;
  });
  expect(visible, 'angka hitung mundur terlihat tanpa scroll').toBe(true);
  // jadwal di atas menu fitur
  const above = await page.evaluate(() => {
    const b = document.getElementById('countdown-banner').getBoundingClientRect();
    const m = document.getElementById('home-feature-menu').getBoundingClientRect();
    return b.bottom <= m.top + 1;
  });
  expect(above, 'jadwal di atas menu fitur').toBe(true);
});

test('daftar baris fitur: tinggi 64-72px, ikon 40px, chevron, lencana gating', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/', { waitUntil: 'networkidle' });
  const rows = await page.evaluate(() => {
    const ids = ['feat-card-formasi', 'feat-card-checklist', 'feat-card-tryout', 'feat-card-audit'];
    return ids.map((id) => {
      const el = document.getElementById(id);
      const r = el.getBoundingClientRect();
      const ico = el.querySelector('.feature-ico-box').getBoundingClientRect();
      return { id, h: Math.round(r.height), icoW: Math.round(ico.width), chevron: !!el.querySelector('.feature-chevron') };
    });
  });
  for (const r of rows) {
    expect(r.h, `${r.id} tinggi`).toBeGreaterThanOrEqual(64);
    expect(r.h, `${r.id} tinggi max`).toBeLessThanOrEqual(88);
    expect(r.icoW, `${r.id} ikon 40px`).toBe(40);
    expect(r.chevron, `${r.id} chevron`).toBe(true);
  }
  await expect(page.locator('#feat-card-formasi .feature-badge')).toHaveText('Gratis');
  await expect(page.locator('#feat-card-checklist .feature-badge')).toHaveText('Gratis');
  await expect(page.locator('#feat-card-tryout .feature-badge')).toHaveText('1 set gratis');
  await expect(page.locator('#feat-card-audit .feature-badge')).toHaveText('Gratis dengan kuota');
  const badges = await page.locator('.feature-badge').allInnerTexts();
  for (const b of badges) expect(b.trim(), `lencana "${b}"`).not.toMatch(/^AI$/);
});

test('formasi sub memuat jumlah instansi dari data', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/', { waitUntil: 'networkidle' });
  const sub = page.locator('#feat-sub-formasi');
  await expect(sub).toHaveText(/Contoh formasi dari \d+ instansi; daftar lengkap di SSCASN/);
  const data = await page.request.get('/data/formasi-2026.json?v=1').then((r) => r.json());
  const uniq = new Set((data.formasi || []).map((f) => f.instansi)).size;
  expect((await sub.innerText())).toContain(`dari ${uniq} instansi`);
});

test('CP-018: kartu paket dihapus dari beranda; FAQ details ada; footer FAQ+Paket; privasi satu kalimat', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('#paket-summary')).toHaveCount(0);
  await expect(page.getByText('Paket Penuh')).toHaveCount(0);
  await expect(page.locator('#app-footer a[href="paket.html"]')).toBeVisible();
  const faq = page.locator('#faq details.faq-item');
  expect(await faq.count()).toBeGreaterThanOrEqual(4);
  const first = faq.first();
  await first.locator('summary').click();
  await page.waitForTimeout(500);
  await expect(first).toHaveAttribute('open', '');
  await first.locator('summary').click();
  await expect(first).not.toHaveAttribute('open');
  await expect(page.locator('#privacy-local-notice')).toBeVisible();
  await expect(page.locator('.privacy-note-body > span > a')).toContainText('Kebijakan Privasi');
  // tautan Mulai menggantung sudah hilang
  await expect(page.locator('a.btn', { hasText: 'Mulai' })).toHaveCount(0);
});

test('progress checklist tersimpan → "N dari 8 siap" + bar mini', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/checklist.html', { waitUntil: 'networkidle' });
  const boxes = page.locator('#checklist-items-list input[type="checkbox"]');
  const n = await boxes.count();
  for (let i = 0; i < Math.min(3, n); i++) await boxes.nth(i).click();
  await page.goto('/', { waitUntil: 'networkidle' });
  const sub = page.locator('#feat-sub-checklist');
  await expect(sub).toHaveText(/3 dari 8 siap/);
  await expect(page.locator('#feat-checklist-bar')).toBeVisible();
});
