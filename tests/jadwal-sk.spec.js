// Jadwal SKD 2–21 Feb 2027 (Surat BKN 7758/B-KS.04.01/SD/K/2026).
const { test, expect } = require('@playwright/test');

test('beranda: countdown SKD menghitung ke 2 Feb 2027 + catatan jadwal baru', async ({ page }) => {
  await page.goto('index.html', { waitUntil: 'load' });
  await expect(page.locator('#countdown-skd-days')).toHaveText(/^\d+$/, { timeout: 10000 });
  // hari ini (2026-12-01) → 63 hari ke 2 Feb 2027; pastikan > 0 dan <= 70
  const hari = parseInt(await page.locator('#countdown-skd-days').textContent(), 10);
  expect(hari).toBeGreaterThan(0);
  expect(hari).toBeLessThanOrEqual(70);
  // CP-009: tanggal lengkap pindah ke timeline (buka dulu)
  await page.locator('#btn-jadwal-toggle').click();
  await expect(page.locator('#jadwal-timeline')).toContainText('2–21 Feb 2027');
  await expect(page.locator('#jadwal-timeline')).toContainText('27 Jan – 1 Feb 2027');
  await expect(page.locator('#countdown-note')).toContainText('Jam penutupan dan ketentuan bisa berbeda per instansi');
});

test('FAQ + JSON-LD: tidak ada "Januari–Maret 2027" / "menunggu pengumuman" utk SKD', async ({ page }) => {
  await page.goto('index.html', { waitUntil: 'load' });
  const body = await page.content();
  expect(body).not.toContain('Januari–Maret 2027');
  expect(body).not.toContain('menunggu pengumuman');
  expect(body).toContain('SKD dilaksanakan 2–21 Februari 2027');
});
