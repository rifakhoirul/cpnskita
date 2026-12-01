import { chromium } from 'playwright';
const pages = [['index','index.html'],['tryout','tryout.html'],['audit','audit-berkas.html'],['privacy','privacy.html'],['terms','terms.html'],['disclaimer','disclaimer.html']];
const vps = [['m375',375,812],['d1280',1280,800]];
const tag = process.argv[2] || 'before';
const browser = await chromium.launch();
for (const v of vps) {
  const ctx = await browser.newContext({viewport:{width:v[1],height:v[2]}});
  const page = await ctx.newPage();
  for (const [name,path] of pages) {
    await page.goto('http://localhost:8096/'+path, {waitUntil:'networkidle'}).catch(()=>{});
    await page.waitForTimeout(400);
    await page.screenshot({path:`_shots/${tag}_${name}_${v[0]}.png`, fullPage:true});
  }
  await ctx.close();
}
await browser.close();
console.log('done');
