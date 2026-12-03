// CP-016: regresi scroll — halaman WAJIB bisa di-scroll di mobile; tidak ada kunci scroll tersisa
const { test, expect } = require('@playwright/test');

const PAGES = ['index.html','formasi.html','checklist.html','tryout.html','audit-berkas.html','paket.html','privacy.html','terms.html','disclaimer.html'];

for (const vp of [{w:375,h:667},{w:412,h:915}]) {
  test.describe(`cp016-scroll @mobile-${vp.w}x${vp.h}`, () => {
    test.use({ viewport: { width: vp.w, height: vp.h }, isMobile: true, hasTouch: true });

    for (const pg of PAGES) {
      test(`${pg}: wheel & touch scroll + footer terlihat + tanpa kunci html/body`, async ({ page, context }) => {
        await page.goto('/' + pg);
        const se = page.locator('html');
        await expect.poll(async () =>
          page.evaluate(() => document.scrollingElement.scrollHeight - document.scrollingElement.clientHeight)
        ).toBeGreaterThan(0);

        // wheel
        await page.mouse.move(vp.w / 2, vp.h / 2);
        await page.mouse.wheel(0, 400);
        const scrollable = await page.evaluate(() => document.scrollingElement.scrollHeight > document.scrollingElement.clientHeight);
        if (scrollable) {
          await expect.poll(async () => page.evaluate(() => scrollY)).toBeGreaterThan(0);
        }

        // sentuh (CDP gesture)
        const cdp = await context.newCDPSession(page);
        await page.evaluate(() => scrollTo(0, 0));
        await cdp.send('Input.synthesizeScrollGesture', { x: Math.floor(vp.w / 2), y: Math.floor(vp.h / 2), xDistance: 0, yDistance: -500 });
        if (scrollable) {
          await expect.poll(async () => page.evaluate(() => scrollY)).toBeGreaterThan(0);
        }

        // bisa mencapai footer (bila halaman punya footer)
        const hasFooter = await page.locator('#app-footer').count();
        if (hasFooter) {
          await page.locator('#app-footer').scrollIntoViewIfNeeded();
          const fb = await page.locator('#app-footer').boundingBox();
          expect(fb).not.toBeNull();
          // footer tidak tertutup bottom bar (nav bawah 64px + safe-area)
          if (vp.w < 720) expect(fb.y + fb.height).toBeLessThanOrEqual(vp.h + 1);
        }

        // tanpa kunci scroll global
        const locked = await page.evaluate(() => {
          const h = getComputedStyle(document.documentElement), b = getComputedStyle(document.body);
          return {
            htmlOvY: h.overflowY, bodyOvY: b.overflowY,
            htmlPos: h.position, bodyPos: b.position,
            htmlCls: document.documentElement.className, bodyCls: document.body.className,
          };
        });
        expect(locked.htmlOvY, 'html overflow-y').not.toBe('hidden');
        expect(locked.bodyOvY, 'body overflow-y').not.toBe('hidden');
        expect(locked.htmlPos).not.toBe('fixed');
        expect(locked.bodyPos).not.toBe('fixed');
      });
    }

    test('sheet formasi & mode ujian: scroll tetap hidup setelah ditutup', async ({ page }) => {
      await page.goto('/formasi.html');
      const open = page.locator('#btn-filter-formasi');
      if (await open.count()) {
        await open.click();
        await page.waitForTimeout(200);
        const esc = page.keyboard;
        await esc.press('Escape');
        await page.waitForTimeout(200);
        const st = await page.evaluate(() => ({
          bodyOv: getComputedStyle(document.body).overflowY, htmlOv: getComputedStyle(document.documentElement).overflowY,
          bodyCls: document.body.className, htmlCls: document.documentElement.className,
        }));
        expect(st.htmlOv).not.toBe('hidden');
        expect(st.bodyCls).not.toMatch(/no-scroll|lock/);
        await page.mouse.wheel(0, 400);
        await expect.poll(async () => page.evaluate(() => scrollY)).toBeGreaterThan(0);
      }
    });

    test('mode ujian Mini CAT: keluar kembali scroll hidup', async ({ page }) => {
      await page.goto('/tryout.html');
      const start = page.locator('#btn-start-cat');
      if (await start.count() && await start.isVisible()) {
        await start.click();
        await page.waitForTimeout(300);
        const exit = page.locator('#btn-exit-cat');
        if (await exit.count()) {
          await exit.click();
          if (await page.locator('#btn-confirm-exit-cat').count() && await page.locator('#btn-confirm-exit-cat').isVisible()) {
            await page.locator('#btn-confirm-exit-cat').click();
          }
          await page.waitForTimeout(300);
          const st = await page.evaluate(() => ({
            bodyOv: getComputedStyle(document.body).overflowY, bodyCls: document.body.className,
          }));
          expect(st.bodyOv).not.toBe('hidden');
          expect(st.bodyCls).not.toContain('exam-focus');
          await page.mouse.wheel(0, 400);
          await expect.poll(async () => page.evaluate(() => scrollY)).toBeGreaterThan(0);
        }
      }
    });

    test('navigasi bottom bar + back: scroll tetap hidup', async ({ page }) => {
      await page.goto('/index.html');
      const nav = page.locator('nav[aria-label="Menu utama"] a');
      await nav.nth(2).click();
      await page.waitForLoadState('networkidle');
      await page.mouse.wheel(0, 400);
      await expect.poll(async () => page.evaluate(() => scrollY)).toBeGreaterThan(0);
      await page.goBack();
      await page.waitForLoadState('networkidle');
      await page.mouse.wheel(0, 400);
      await expect.poll(async () => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    });
  });
}

test.describe('cp016-scroll desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  for (const pg of PAGES) {
    test(`${pg}: wheel scroll di desktop`, async ({ page }) => {
      await page.goto('/' + pg);
      await page.mouse.wheel(0, 400);
      const scrollable = await page.evaluate(() => document.scrollingElement.scrollHeight > document.scrollingElement.clientHeight);
      if (scrollable) {
        await expect.poll(async () => page.evaluate(() => scrollY)).toBeGreaterThan(0);
      }
    });
  }
});
