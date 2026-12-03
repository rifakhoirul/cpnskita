// CP-026 — A2: form paket.html — email DI ATAS tombol, tombol nonaktif sampai
// email valid, teks bantu "Kode lisensi dikirim ke email ini; pastikan benar."
import { test, expect } from '@playwright/test';

test.describe('paket A2 form order', () => {
  test('urutan DOM: email sebelum tombol Beli', async ({ page }) => {
    await page.goto('/paket.html', { waitUntil: 'networkidle' });
    const order = await page.evaluate(() => {
      const email = document.getElementById('input-buyer-email');
      const btn = document.getElementById('btn-buy-pro');
      if (!email || !btn) return null;
      return email.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING ? 'email-first' : 'button-first';
    });
    expect(order).toBe('email-first');
  });

  test('teks bantu email tampil', async ({ page }) => {
    await page.goto('/paket.html', { waitUntil: 'networkidle' });
    const help = page.locator('#paket-email-help');
    await expect(help).toBeVisible();
    await expect(help).toContainText('Kode lisensi dikirim ke email ini');
  });

  test('tombol nonaktif saat kosong / email invalid, aktif saat valid', async ({ page }) => {
    await page.goto('/paket.html', { waitUntil: 'networkidle' });
    const btn = page.locator('#btn-buy-pro');
    await expect(btn).toBeDisabled();
    await page.fill('#input-buyer-email', 'bukan-email');
    await expect(btn).toBeDisabled();
    await page.fill('#input-buyer-email', 'budi@mail.com');
    await expect(btn).toBeEnabled();
  });

  test('klik tombol dengan email valid & checkout gagal -> pesan jelas (tanpa error console)', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('/paket.html', { waitUntil: 'networkidle' });
    await page.route('**/api/cp/checkout', (route) => route.fulfill({
      status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Midtrans sedang tidak tersedia.' }),
    }));
    await page.fill('#input-buyer-email', 'budi@mail.com');
    await page.click('#btn-buy-pro');
    await page.waitForTimeout(800);
    const status = await page.evaluate(() => {
      const el = document.getElementById('checkout-status');
      return { hidden: el.hidden, text: el.textContent };
    });
    expect(status.hidden).toBe(false);
    expect(status.text.trim().length).toBeGreaterThan(3);
    expect(errors).toEqual([]);
  });
});
