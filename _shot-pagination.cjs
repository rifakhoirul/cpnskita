const {chromium} = require('@playwright/test');
(async()=>{
 const b = await chromium.launch();
 for (const [name,w,h] of [['m375',375,812],['d1280',1280,900]]) {
  const p = await b.newPage({viewport:{width:w,height:h}});
  await p.goto('http://localhost:8096/index.html',{waitUntil:'networkidle'});
  await p.locator('#formasi-pagination').scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await p.screenshot({path:'_shots/pagination-'+name+'.png'});
  await p.close();
 }
 await b.close(); console.log('OK');
})();
