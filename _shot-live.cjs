const {chromium} = require('@playwright/test');
(async()=>{
 const b = await chromium.launch();
 for (const [name,w,h] of [['m375',375,812],['d1280',1280,900]]) {
  const p = await b.newPage({viewport:{width:w,height:h}});
  await p.goto('https://cpns.cvkita.id/?z=' + Date.now(), {waitUntil:'networkidle'});
  await p.waitForSelector('#formasi-result-list .formasi-card');
  await p.locator('#formasi-pagination').scrollIntoViewIfNeeded();
  await p.waitForTimeout(500);
  await p.screenshot({path:'_shots/live-pagination-'+name+'.png'});
  await p.close();
 }
 await b.close(); console.log('OK');
})();
