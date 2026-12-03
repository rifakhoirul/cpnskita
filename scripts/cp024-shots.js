// CP-024 before/after screenshots at 375px
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const out = p => path.join(__dirname, '..', 'shots', p);
  const b = await chromium.launch();

  // BEFORE (local HEAD copy on :8099)
  {
    const pg = await b.newPage({ viewport: { width: 375, height: 667 } });
    await pg.goto('http://localhost:8099/formasi.html', { waitUntil: 'networkidle' });
    await pg.screenshot({ path: out('cp024-before-1-top.png') });
    const t = pg.locator('#formasi-info-toggle');
    if (await t.count()) {
      await t.scrollIntoViewIfNeeded();
      await t.click();
      await pg.waitForTimeout(400);
      await pg.screenshot({ path: out('cp024-before-2-panel.png') });
    }
    await pg.screenshot({ path: out('cp024-before-3-full.png'), fullPage: true });
    await pg.close();
  }

  // AFTER (live)
  {
    const pg = await b.newPage({ viewport: { width: 375, height: 667 } });
    await pg.goto('https://cpns.cvkita.id/formasi.html?v=' + Date.now(), { waitUntil: 'networkidle' });
    await pg.screenshot({ path: out('cp024-after-1-top.png') });
    await pg.locator('#formasi-sample-note summary').click();
    await pg.waitForTimeout(500);
    await pg.screenshot({ path: out('cp024-after-2-panel.png') });
    await pg.screenshot({ path: out('cp024-after-3-full.png'), fullPage: true });
    await pg.close();
  }

  await b.close();
  console.log('shots done');
})();
