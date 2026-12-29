import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const out = resolve(root, 'home-launchpad-screenshots');
await mkdir(out, {recursive:true});
const mime = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
const server = createServer(async (req,res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = resolve(root, '.' + (path.endsWith('/') ? path+'index.html' : path));
  if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  try { const body=await readFile(file); res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'}).end(body); }
  catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const site = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({headless:true});
const links=[
 'test-centre/#/workspace/gate/pyp',
 'test-centre/',
 'placement-english-coach.html',
 'figure-studio.html',
 'rtl-lab/signed-adder-explorer.html',
 '#workshops'
];
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
const focused=async(page,id)=>assert.equal(await page.evaluate(()=>document.activeElement?.id),id);
try {
 for(const width of [320,390,1280]) {
   const page=await browser.newPage({viewport:{width,height:900}, reducedMotion:'reduce'});
   try {
     // No network/service calls outside the local isolated static app.
     await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
     await page.goto(site,{waitUntil:'domcontentloaded'});
     await page.locator('.collection-card').first().waitFor();
     assert.ok(await noOverflow(page),'Home has no horizontal overflow');
     assert.deepEqual(await page.locator('.studio-launchpad a.studio-tool').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),links);
     const study=page.locator('.hero-cta-row a[href="#launchpad"]');
     await study.focus();
     await page.keyboard.press('Enter');
     await focused(page,'launchpad-title');
     assert.equal(await page.locator('#launchpad-title').evaluate(el=>el.getAnimations().some(a=>a.id==='studio-arrival')),false);
     await page.screenshot({path:resolve(out,`launchpad-${width}.png`)});
     const workshop=page.locator('.studio-launchpad a[href="#workshops"]');
     await page.locator('[data-filter="project"]').click();
     await page.locator('#work-search').fill('no-matching-project-test-xyz');
     assert.equal(await page.locator('#workshops').isVisible(),false);
     await workshop.click();
     assert.equal(await page.locator('#workshops').isVisible(),true);
     assert.equal(await page.locator('#workshops .collection-card').count(),2);
     assert.equal(await page.locator('#work-search').inputValue(),'');
     await focused(page,'workshops-title');
     // Same hash: an explicit navigation intent still resets stale filtering.
     await page.locator('[data-filter="project"]').click();
     await workshop.click();
     assert.equal(await page.locator('#workshops').isVisible(),true);
     const showcase=page.locator('.hero-cta-row a[href="#work"]');
     await page.locator('#work-search').fill('no-matching-project-test-xyz');
     await showcase.click();
     assert.equal(await page.locator('[data-filter="all"]').getAttribute('aria-pressed'),'true');
     assert.equal(await page.locator('#work-search').inputValue(),'');
     assert.equal(await page.locator('.collection-card').count(),8);
     await focused(page,'work-title');
     await page.locator('[data-filter="project"]').click();
     await showcase.click(); // same #work hash
     assert.equal(await page.locator('[data-filter="all"]').getAttribute('aria-pressed'),'true');
     // Hero metrics likewise clear stale topic/query and reveal the selected category.
     await page.locator('#work-search').fill('no-matching-project-test-xyz');
     await page.locator('[data-snap-filter="workshop"]').click();
     assert.equal(await page.locator('#workshops .collection-card').count(),2);
     assert.equal(await page.locator('#work-search').inputValue(),'');
     assert.ok(await noOverflow(page),'Navigation leaves no overflow');
     if(width===1280) {
       await page.emulateMedia({reducedMotion:'no-preference'});
       await study.click();
       await focused(page,'launchpad-title');
       assert.ok(await page.locator('#launchpad-title').evaluate(el=>el.getAnimations().some(a=>a.id==='studio-arrival')));
       await page.waitForTimeout(600);
       assert.equal(await page.locator('#launchpad-title').evaluate(el=>el.getAnimations().some(a=>a.id==='studio-arrival')),false);
       // Verified route displays the archive only; do not start a test.
       await page.locator('.studio-tool[href="test-centre/#/workspace/gate/pyp"]').click();
       await page.waitForURL('**/test-centre/#/workspace/gate/pyp');
       await page.locator('#gate-pyp').waitFor({state:'visible'});
       assert.equal(await page.locator('#screen-test').isVisible(),false);
     }
     console.log(`PASS ${width}px: direct links, keyboard focus, stale/same-hash filters, motion preferences, no overflow`);
   } finally {await page.close();}
 }
} finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
