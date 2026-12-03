// CP-015 bukti: screenshot beranda 360/412 (layar 1-2, bottom bar) + desktop 1280
const { chromium } = require('playwright');
(async () => {
  const base = 'https://cpns.cvkita.id';
  const out = 'shots/final-cp015';
  const b = await chromium.launch();
  for (const w of [360, 412]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 667 }, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.goto(base + `/?z=${Math.random()}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}/home-${w}-1.png` });
    await p.evaluate(() => document.getElementById('home-feature-menu')?.scrollIntoView());
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${out}/home-${w}-2.png` });
    await ctx.close();
  }
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  await p.goto(base + `/?z=${Math.random()}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${out}/home-desktop.png` });
  await ctx.close();
  await b.close();
  console.log('done ' + out);
})();
