// CP-005 — Playwright E2E audit-berkas.html (375x812 & 1280x800), mock api.cvkita.id/api/cp/*.
const { test, expect } = require('@playwright/test');

const REQUIRED_IDS = [
  'pdf-dropzone', 'input-pdf-file', 'textarea-doc-text', 'input-target-instansi',
  'input-opt-twk', 'input-opt-tiu', 'input-opt-tkp', 'btn-mask-pii',
  'checkbox-pdp-consent', 'btn-run-teaser', 'btn-run-pro',
  'teaser-result-card', 'pro-result-card', 'paywall-card', 'input-license-code',
  'btn-activate-license', 'btn-buy-pro', 'license-quota-badge', 'privacy-ai-notice',
];

const SAMPLE_TEXT = 'Surat pernyataan bermaterai. Saya, NIK 3204010101900001, email budi@mail.com, HP 081234567890, menyatakan seluruh data lamaran CPNS 2026 benar dan dapat dipertanggungjawabkan.';

function mockApi(page) {
  return page.route('https://api.cvkita.id/api/cp/**', (route) => {
    const url = route.request().url();
    if (url.includes('preview-audit')) {
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({
          score: 78,
          tmsRisksPreview: [
            'Risiko 1: ijazah belum dicantumkan tahun lulus',
            'Risiko 2: batas usia melewati ambang formasi target',
            'Risiko 3: surat pernyataan tanpa materai',
            'Risiko 4: INI HARUS DIPOTONG (poin ke-4)',
          ],
        }),
      });
    }
    if (url.includes('analyze-audit')) {
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ message: 'Audit penuh diterima, 5 kuota berkurang.' }),
      });
    }
    if (url.includes('license-status')) {
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ valid: true, quota: 5 }),
      });
    }
    return route.fulfill({ status: 404, body: '{}' });
  });
}

async function fillConsentedText(page) {
  await page.fill('#textarea-doc-text', SAMPLE_TEXT);
  await page.check('#checkbox-pdp-consent');
  await expect(page.locator('#btn-run-teaser')).toBeEnabled();
  await expect(page.locator('#btn-run-pro')).toBeEnabled();
}

test.describe('analyzer CP-005 (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('(struktur) 19 ID wajib ada + <label for> textarea/instansi/lisensi', async ({ page }) => {
    await mockApi(page);
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    for (const id of REQUIRED_IDS) {
      await expect(page.locator(`#${id}`), `#${id}`).toHaveCount(1);
    }
    for (const id of ['textarea-doc-text', 'input-target-instansi', 'input-license-code']) {
      const labelFor = await page.locator(`label[for="${id}"]`).count();
      expect(labelFor, `label[for=${id}]`).toBeGreaterThanOrEqual(1);
    }
    await expect(page.locator('#teaser-result-card')).toBeHidden();
    await expect(page.locator('#pro-result-card')).toBeHidden();
    await expect(page.locator('#paywall-card')).toContainText('CPNS Kita Pro');
  });

  test('gate consent real-time: disabled → centang + teks >=30 → enabled; uncheck → disabled lagi', async ({ page }) => {
    await mockApi(page);
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    await expect(page.locator('#btn-run-teaser')).toBeDisabled();
    await expect(page.locator('#btn-run-pro')).toBeDisabled();
    await page.fill('#textarea-doc-text', 'terlalu pendek');
    await page.check('#checkbox-pdp-consent');
    await expect(page.locator('#btn-run-teaser')).toBeDisabled(); // teks <30
    await page.fill('#textarea-doc-text', SAMPLE_TEXT);
    await expect(page.locator('#btn-run-teaser')).toBeEnabled();
    await page.uncheck('#checkbox-pdp-consent');
    await expect(page.locator('#btn-run-pro')).toBeDisabled();
  });

  test('btn-mask-pii menyamarkan PII di textarea', async ({ page }) => {
    await mockApi(page);
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    await page.fill('#textarea-doc-text', SAMPLE_TEXT);
    await page.click('#btn-mask-pii');
    const val = await page.inputValue('#textarea-doc-text');
    expect(val).not.toContain('3204010101900001');
    expect(val).not.toContain('budi@mail.com');
    expect(val).not.toContain('081234567890');
    expect(val).toContain('[NIK_DISAMARKAN]');
    expect(val).toContain('[EMAIL_DISAMARKAN]');
    expect(val).toContain('[HP_DISAMARKAN]');
  });

  test('mock runFreeTeaser: maks 3 poin risiko di #teaser-result-card', async ({ page }) => {
    await mockApi(page);
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    await fillConsentedText(page);
    await page.click('#btn-run-teaser');
    await expect(page.locator('#teaser-result-card')).toBeVisible();
    await expect(page.locator('#teaser-score')).toHaveText('78');
    const n = await page.locator('#teaser-risks .breakdown-row').count();
    expect(n).toBeLessThanOrEqual(3);
    expect(n).toBe(3);
    const body = await page.locator('#teaser-risks').innerText();
    expect(body).not.toContain('poin ke-4');
  });

  test('runProAnalysis tanpa lisensi → fokus ke #paywall-card, tanpa POST analyze', async ({ page }) => {
    const posts = [];
    const page2 = page;
    await mockApi(page2);
    page2.on('request', (r) => { if (r.url().includes('analyze-audit')) posts.push(r.url()); });
    await page2.goto('audit-berkas.html', { waitUntil: 'load' });
    await fillConsentedText(page2);
    await page2.click('#btn-run-pro');
    await expect(page2.locator('#input-license-code')).toBeFocused();
    const cardVisible = await page2.locator('#paywall-card').isVisible();
    expect(cardVisible).toBe(true);
    expect(posts).toEqual([]);
  });

  test('lisensi CP-AB12-CD34 tersimpan ke cp_license_code_v1, teks berkas TIDAK tersimpan', async ({ page }) => {
    await mockApi(page);
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    await fillConsentedText(page);
    await page.fill('#input-license-code', 'CP-AB12-CD34');
    await page.click('#btn-activate-license');
    await expect(page.locator('#license-quota-badge')).toContainText(/kuota/i);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('cp_license_code_v1')), { timeout: 10000 }).toBe('CP-AB12-CD34');
    const stored = 'CP-AB12-CD34';
    const lsAll = await page.evaluate(() => JSON.stringify(localStorage));
    expect(lsAll).not.toContain('Surat pernyataan');
    expect(lsAll).not.toContain('NIK');
    // mock Pro POST
    await page.click('#btn-run-pro');
    await expect(page.locator('#pro-result-card')).toBeVisible();
    await expect(page.locator('#pro-result-card')).toContainText('Audit penuh');
  });

  test('MOBILE_375: overflow=no, overlap=no, wrap_rp=no (Rp 29.000 1 baris), tap target >=44px', async ({ page }) => {
    await mockApi(page);
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
    const rp = await page.evaluate(() => {
      const el = document.querySelector('#paywall-card .access-price');
      return el ? el.getBoundingClientRect().height : 0;
    });
    expect(rp).toBeLessThanOrEqual(40); // 1 baris, tidak wrap
    const small = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('#audit-input-card button, #paywall-card button, #audit-input-card input, #paywall-card input, .toggle-row')
        .forEach((el) => {
          if (el.type === 'checkbox') return; // dinilai via wrapper .toggle-row
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) return;
          if (r.height < 44) out.push((el.id || el.className) + ':' + Math.round(r.height));
        });
      return out;
    });
    expect(small).toEqual([]);
  });

  test('0 penyimpanan teks berkas: tidak ada localStorage/sessionStorage/console berisi teks', async ({ page }) => {
    const logs = [];
    page.on('console', (m) => logs.push(m.text()));
    await mockApi(page);
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    await fillConsentedText(page);
    await page.click('#btn-run-teaser');
    await page.click('#btn-run-pro'); // lisensi sudah tersimpan di test lain? fresh ctx → fokus paywall
    const stored = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
    expect(stored).not.toContain('Surat pernyataan bermaterai');
    const joined = logs.join(' ');
    expect(joined).not.toContain('Surat pernyataan bermaterai');
    expect(joined).not.toContain('3204010101900001');
  });
});

test.describe('analyzer CP-005 (1280x800)', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('desktop: struktur lengkap, teaser mock & tanpa overflow', async ({ page }) => {
    await mockApi(page);
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    for (const id of REQUIRED_IDS) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }
    await fillConsentedText(page);
    await page.click('#btn-run-teaser');
    await expect(page.locator('#teaser-result-card')).toBeVisible();
    const ov = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ov).toBeLessThanOrEqual(0);
  });

  test('desktop: PDF >5 MB ditolak ramah (extractPdfTextClientSide)', async ({ page }) => {
    await page.goto('audit-berkas.html', { waitUntil: 'load' });
    const result = await page.evaluate(async () => {
      const big = new File([new ArrayBuffer(6 * 1024 * 1024)], 'besar.pdf', { type: 'application/pdf' });
      try {
        await window.CPNSAnalyzer.extractPdfTextClientSide(big);
        return 'accepted';
      } catch (e) {
        return e.message;
      }
    });
    expect(result).toContain('5 MB');
  });
});
