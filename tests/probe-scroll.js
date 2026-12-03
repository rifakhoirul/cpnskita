// CP-016 Langkah 0: reproduksi + diagnosis scroll semua halaman
const { chromium } = require('playwright');
(async () => {
  const pages = ['index.html','formasi.html','checklist.html','tryout.html','audit-berkas.html','paket.html','privacy.html','terms.html','disclaimer.html'];
  const base = 'http://127.0.0.1:4173';
  const browser = await chromium.launch();
  for (const [w,h] of [[375,667],[412,915]]) {
    const ctx = await browser.newContext({ viewport:{width:w,height:h}, isMobile:true, hasTouch:true });
    const p = await ctx.newPage();
    for (const pg of pages) {
      await p.goto(`${base}/${pg}`, { waitUntil:'networkidle' });
      const diag = await p.evaluate(() => {
        const se = document.scrollingElement;
        const cs = el => el ? getComputedStyle(el) : null;
        const pick = sel => { const el = document.querySelector(sel); const c = el ? getComputedStyle(el) : null; return c ? {ov:c.overflow, ovx:c.overflowX, ovy:c.overflowY, h:c.height, mh:c.minHeight, pos:c.position, ta:c.touchAction, ob:c.overscrollBehavior, snap:c.scrollSnapType} : null; };
        const vw = innerWidth, vh = innerHeight;
        const overlays = [...document.querySelectorAll('*')].filter(el => {
          const c = getComputedStyle(el); const r = el.getBoundingClientRect();
          return (c.position==='fixed'||c.position==='absolute') && r.width>=vw*0.95 && r.height>=vh*0.8;
        }).map(el => ({tag:el.tagName, id:el.id, cls:el.className, pos:getComputedStyle(el).position, pe:getComputedStyle(el).pointerEvents, vis:getComputedStyle(el).visibility, op:getComputedStyle(el).opacity}));
        // elementsFromPoint 9 titik
        const pts = [[.5,.2],[.1,.5],[.5,.5],[.9,.5],[.5,.8],[.2,.35],[.8,.35],[.2,.9],[.8,.9]];
        const coverage = pts.map(([x,y]) => {
          const els = document.elementsFromPoint(x*vw, y*vh).slice(0,3).map(e => e.tagName + (e.id?'#'+e.id:'') );
          return {x,y,els};
        });
        return { se_h: se.scrollHeight, ch: se.clientHeight, cls_html: document.documentElement.className, cls_body: document.body.className,
          html: pick('html'), body: pick('body'), main: pick('main'), overlays, coverage };
      });
      // wheel scroll
      await p.mouse.move(w/2, h/2);
      await p.mouse.wheel(0, 800);
      await p.waitForTimeout(300);
      const afterWheel = await p.evaluate(() => scrollY);
      // touch gesture
      await p.evaluate(() => scrollTo(0,0));
      await p.waitForTimeout(200);
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Input.synthesizeScrollGesture', { x: Math.floor(w/2), y: Math.floor(h/2), xDistance:0, yDistance:-600 });
      await p.waitForTimeout(500);
      const afterTouch = await p.evaluate(() => scrollY);
      const bodyPad = await p.evaluate(() => getComputedStyle(document.body).paddingBottom);
      console.log(`== ${pg} ${w}x${h}`);
      console.log(`  scrollH=${diag.se_h} clientH=${diag.ch} wheel→${afterWheel} touch→${afterTouch} bodyPad=${bodyPad}`);
      console.log(`  cls html="${diag.cls_html}" body="${diag.cls_body}"`);
      console.log(`  html=${JSON.stringify(diag.html)} body=${JSON.stringify(diag.body)} main=${JSON.stringify(diag.main)}`);
      if (diag.overlays.length) console.log('  OVERLAYS:', JSON.stringify(diag.overlays));
      const topAtPts = diag.coverage.filter(c => !c.els.some(e => e.startsWith('MAIN')||e.startsWith('HEADER')||e.startsWith('SECTION')||e.startsWith('DIV')||e.startsWith('UL')||e.startsWith('A')||e.startsWith('P')||e.startsWith('H')||e.startsWith('NAV')||e.startsWith('FOOTER')||e.startsWith('SPAN')||e.startsWith('svg')));
      console.log('  coverage:', diag.coverage.map(c=>c.els.join('>').slice(0,60)).join(' | '));
    }
    await ctx.close();
  }
  await browser.close();
})();
