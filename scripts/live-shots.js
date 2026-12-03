const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [w, h, page, name] of [
    [375, 667, '/formasi.html', 'live-375-p1'],
    [412, 915, '/formasi.html', 'live-412-p1'],
    [375, 667, '/formasi.html?page=9', 'live-375-p9'],
    [412, 915, '/formasi.html?page=9', 'live-412-p9'],
  ]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto('https://cpns.cvkita.id' + page + (page.includes('?')?'&':'?') + 'z=' + Math.random(), { waitUntil: 'networkidle' });
    await p.waitForSelector('#formasi-pagination:not([hidden]) .pagination-status', { timeout: 15000 });
    await p.locator('#formasi-pagination').scrollIntoViewIfNeeded();
    await p.screenshot({ path: 'shots/' + name + '.png' });
    console.log(name, 'ok');
    await p.close();
  }
  await b.close();
})();
