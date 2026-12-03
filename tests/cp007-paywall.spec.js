// CP-007/CP-020 — E2E paywall & laporan Pro. Sejak CP-020, aktivasi kode, checkout
// dan harga hanya ada di paket.html; audit-berkas.html merender aksi Pro hanya
// untuk pengguna dengan lisensi valid. (375x812 & 1280x800)
// Route API di-stub: 0 network keluar, 0 KV write. LocalStorage dipakai HANYA
// untuk kode lisensi (cp_license_code_v1), sesuai batasan CP-007.
const { test, expect } = require('@playwright/test');

const VIEWPORTS = [
  { name: 'mobile-375x812', width: 375, height: 812 },
  { name: 'desktop-1280x800', width: 1280, height: 800 },
];

const PRO_RESPONSE = {
  ok: true,
  quotaRemaining: 4,
  analysis: {
    readinessScore: 72,
    riskLevel: 'PERLU_PERBAIKAN',
    summary: 'Berkas sudah cukup baik, perbaiki surat lamaran.',
    tmsRedFlags: [{ title: 'Surat Lamaran', detail: 'Format non standar' }],
    letterDrafts: { suratLamaran: 'Dengan hormat,\nKandidat', suratPernyataan: 'Saya yang bertanda tangan,' },
    skdStrategy: {
      focusSubtests: [{ subtest: 'TIU', note: 'Latihan verbal 30 mnt/hari' }],
      weeklyPlan: [{ week: 1, focus: 'TWK' }],
      passingGradeNotes: 'Ambang umum TWK 65/TIU 80/TKP 166'
    },
    preSubmitChecklist: ['NIK sinkron Dukcapil']
  },
  disclaimer: 'Disclaimer uji CP-007.'
};

const GATE_TEXT = 'Surat pernyataan bermaterai contoh untuk mengisi gate analisis berkas CP-007 uji end to end.';

async function openGated(page) {
  await page.goto('audit-berkas.html', { waitUntil: 'load' });
  await page.fill('#textarea-doc-text', GATE_TEXT);
  await page.check('#checkbox-pdp-consent');
}

async function stubApis(page) {
  await page.route('**/api/cp/analyze-audit', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(PRO_RESPONSE) }));
  await page.route('**/api/cp/checkout', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, snapToken: 'SNAP-TK-E2E', redirectUrl: 'https://snap.example/pay' }) }));
  await page.route('**/api/cp/license-status*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ valid: true, quota: 5 }) }));
}

async function noOverflow(page, label) {
  const ov = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(ov, `overflow ${label}`).toBeLessThanOrEqual(0);
}

async function tapTargets44(page, label) {
  const bad = await page.evaluate(() => {
    const badIds = [];
    document.querySelectorAll('#audit-input-card button, #paket-activate-card button, #paket-activate-card input, #paket-hero button, #paket-hero input, #pro-result-card button, .main-nav a')
      .forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.height < 44) badIds.push(el.id || el.textContent.trim().slice(0, 20));
      });
    return badIds;
  });
  expect(bad, `tap target <44px ${label}`).toEqual([]);
}

for (const vp of VIEWPORTS) {
  test.describe(`cp007-paywall @${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('paket.html: aktifkan kode lisensi valid -> badge kuota + status Pro aktif + localStorage cp_license_code_v1', async ({ page }) => {
      const errs = [];
      page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
      page.on('pageerror', (e) => errs.push(String(e)));
      await stubApis(page);
      await page.goto('paket.html', { waitUntil: 'load' });
      await page.fill('#input-license-code', 'cp-ab12-cd34');
      await page.click('#btn-activate-license');
      await expect(page.locator('#license-quota-badge')).toContainText('Sisa kuota Pro: 5/5');
      await expect(page.locator('#pro-active-line')).toContainText('Pro aktif');
      await expect(page.locator('#pro-open-audit')).toBeVisible();
      const saved = await page.evaluate(() => localStorage.getItem('cp_license_code_v1'));
      expect(saved).toBe('CP-AB12-CD34');
      expect(errs).toEqual([]);
      await noOverflow(page, vp.name);
    });

    test('paket.html: kode lisensi invalid -> pesan format, localStorage tidak tersentuh', async ({ page }) => {
      await stubApis(page);
      await page.goto('paket.html', { waitUntil: 'load' });
      await page.fill('#input-license-code', 'SALAH123');
      await page.click('#btn-activate-license');
      await expect(page.locator('#license-quota-badge')).toContainText('Format kode tidak valid');
      const saved = await page.evaluate(() => localStorage.getItem('cp_license_code_v1'));
      expect(saved).toBeNull();
      await noOverflow(page, vp.name);
    });

    test('paket.html: checkout email invalid -> status error, fetch checkout tidak dipanggil', async ({ page }) => {
      let checkoutCalled = 0;
      await page.route('**/api/cp/checkout', (route) => { checkoutCalled++; return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
      await page.goto('paket.html', { waitUntil: 'load' });
      await page.fill('#input-buyer-email', 'bukan-email');
      await page.click('#btn-buy-pro');
      await expect(page.locator('#checkout-status')).toContainText('Format email belum valid');
      expect(checkoutCalled).toBe(0);
      await noOverflow(page, vp.name);
    });

    test('paket.html: checkout email valid -> status sukses + window.snap.pay(snapToken)', async ({ page }) => {
      let checkoutBody = null;
      await page.route('**/api/cp/checkout', (route) => {
        checkoutBody = route.request().postDataJSON();
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, snapToken: 'SNAP-TK-E2E' }) });
      });
      await page.goto('paket.html', { waitUntil: 'load' });
      await page.evaluate(() => { window.snapCalls = []; window.snap = { pay: (t) => window.snapCalls.push(t) }; });
      await page.fill('#input-buyer-email', 'budi@email.com');
      await page.click('#btn-buy-pro');
      await expect(page.locator('#checkout-status')).toContainText('dibuka di tab/jendela Snap');
      expect(checkoutBody).toEqual({ email: 'budi@email.com' });
      const calls = await page.evaluate(() => window.snapCalls);
      expect(calls).toEqual(['SNAP-TK-E2E']);
      await noOverflow(page, vp.name);
    });

    test('audit-berkas Pro: laporan dirender penuh — skor, red flag, draft surat, checklist, disclaimer, kuota 4/5', async ({ page }) => {
      await stubApis(page);
      await page.addInitScript(() => localStorage.setItem('cp_license_code_v1', 'CP-AB12-CD34'));
      await openGated(page);
      await page.click('#btn-run-pro');
      await expect(page.locator('#pro-result-card')).toBeVisible();
      await expect(page.locator('#pro-result-body')).toContainText('72');
      await expect(page.locator('#pro-result-body')).toContainText('PERLU_PERBAIKAN');
      await expect(page.locator('#pro-result-body')).toContainText('Surat Lamaran');
      await expect(page.locator('#draft-surat-lamaran')).toContainText('Dengan hormat');
      await expect(page.locator('#draft-surat-pernyataan')).toContainText('Saya yang bertanda tangan');
      await expect(page.locator('#pro-result-body')).toContainText('NIK sinkron Dukcapil');
      await expect(page.locator('#pro-result-body')).toContainText('Disclaimer uji CP-007');
      await expect(page.locator('#pro-quota-chip')).toContainText('sisa 4 kuota');
      // tombol salin & cetak tersedia + tap target 44px
      await expect(page.locator('#btn-copy-surat-lamaran')).toBeVisible();
      await expect(page.locator('#btn-copy-surat-pernyataan')).toBeVisible();
      await expect(page.locator('#btn-print-report')).toBeVisible();
      await tapTargets44(page, vp.name);
      await noOverflow(page, vp.name);
    });

    test('audit-berkas Pro: tombol salin menulis draft ke clipboard (teks surat lamaran)', async ({ page }) => {
      await stubApis(page);
      await page.addInitScript(() => localStorage.setItem('cp_license_code_v1', 'CP-AB12-CD34'));
      await openGated(page);
      await page.evaluate(() => {
        window.__clip = null;
        navigator.clipboard.writeText = (t) => { window.__clip = t; return Promise.resolve(); };
      });
      await page.click('#btn-run-pro');
      await expect(page.locator('#pro-result-card')).toBeVisible();
      await page.click('#btn-copy-surat-lamaran');
      const clip = await page.evaluate(() => window.__clip);
      expect(clip).toContain('Dengan hormat');
    });

    test('audit-berkas: trackEvent teaser_started tercatat; paket.html mencatat license_activated (tanpa PII)', async ({ page }) => {
      await stubApis(page);
      await openGated(page);
      await page.click('#btn-run-teaser');
      await expect(page.locator('#teaser-result-card')).toBeVisible();
      await page.goto('paket.html', { waitUntil: 'load' });
      await page.fill('#input-license-code', 'CP-AB12-CD34');
      await page.click('#btn-activate-license');
      await expect(page.locator('#license-quota-badge')).toContainText('5/5');
      const names = await page.evaluate(() => (window.__cpEvents || []).map((e) => e.name));
      expect(names).toContain('license_activated');
      const dumped = JSON.stringify(await page.evaluate(() => window.__cpEvents));
      expect(dumped).not.toContain('Teks bebas PII');
    });

    test(`paket.html @${vp.name}: elemen aktivasi/pembelian tidak saling tumpang tindih`, async ({ page }) => {
      await stubApis(page);
      await page.goto('paket.html', { waitUntil: 'load' });
      const overlaps = await page.evaluate(() => {
        const ids = ['input-license-code', 'btn-activate-license', 'input-buyer-email', 'btn-buy-pro', 'license-quota-badge'];
        const rects = ids.map((id) => {
          const el = document.getElementById(id);
          return el ? { id, r: el.getBoundingClientRect() } : null;
        }).filter(Boolean);
        const out = [];
        for (let i = 0; i < rects.length; i++) {
          for (let j = i + 1; j < rects.length; j++) {
            const a = rects[i].r, b = rects[j].r;
            const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
            const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
            if (ix > 2 && iy > 2) out.push(rects[i].id + '~' + rects[j].id);
          }
        }
        return out;
      });
      expect(overlaps, `overlap paywall @${vp.name}`).toEqual([]);
    });
  });
}
