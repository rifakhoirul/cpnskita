const {chromium} = require('@playwright/test');
(async()=>{
 const b = await chromium.launch(); const p = await b.newPage({viewport:{width:375,height:812}});
 await p.goto('http://localhost:8096/index.html',{waitUntil:'networkidle'});
 await p.waitForTimeout(800);
 const el = p.locator('#formasi-pagination');
 await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
 await el.screenshot({path:'_shots/pagination-m375-zoom.png'});
 await b.close(); console.log('OK');
})();
