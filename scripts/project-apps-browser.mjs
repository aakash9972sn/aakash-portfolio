import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=join(root,'project-apps-screenshots');
await mkdir(out,{recursive:true});
const sharedPrism=existsSync(join(root,'prism-motion.css'));
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.json':'application/json'};
const server=createServer(async(req,res)=>{
 try {
   const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
   if(pathname.startsWith('/api/leaderboard/')) {res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({available:false}));return}
   if(pathname.startsWith('/api/')) {res.writeHead(404,{'Content-Type':'application/json'}).end('{}');return}
   const rel=pathname.replace(/^\/+/, '') || 'index.html';
   const full=resolve(join(root,rel.endsWith('/')?rel+'index.html':rel));
   if(!full.startsWith(root+'/'))throw Error('Invalid path');
   res.writeHead(200,{'Content-Type':types[extname(full)]||'application/octet-stream'}).end(await readFile(full))
 }catch{res.writeHead(404).end('Not found')}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
async function localPage(opts={}) {
 const page=await browser.newPage(opts);
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await page.addInitScript(()=> {
   // Deterministic game secret of 750. No real account, map, order or API use.
   const original=crypto.getRandomValues.bind(crypto);
   Object.defineProperty(crypto,'getRandomValues',{value:a=>{if(a instanceof Uint32Array&&a.length===1){a[0]=749;return a}return original(a)}});
 });
 return page;
}
async function noOverflow(page) {
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal document overflow');
}
async function screenshot(page,name) {
 // Trigger the store's existing IntersectionObserver reveals before full-page capture.
 if(name.startsWith('blunder') && !name.includes('basket')) {
   const h=await page.evaluate(()=>document.documentElement.scrollHeight);
   for(let y=0;y<h;y+=650){await page.evaluate(y=>window.scrollTo(0,y),y);await page.waitForTimeout(150)}
   await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(700);
 }
 await page.screenshot({path:join(out,name+'.png'),fullPage:true,animations:'disabled'})}
async function settled(page) {await page.waitForTimeout(700)}
async function burstAfter(page,selector) {
 await settled(page);
 await page.locator(selector).evaluate(el=>el.click());
 if(sharedPrism) {
   assert.ok(await page.locator('.prism-burst').count()>0,'Action produced a prism burst');
   assert.equal(await page.locator('.prism-burst').first().evaluate(e=>getComputedStyle(e).pointerEvents),'none');
   await settled(page);
   assert.equal(await page.locator('.prism-burst').count(),0,'Temporary overlay settled');
 }
}
try {
 const shop=await localPage({viewport:{width:1366,height:900},reducedMotion:'no-preference'});
 await shop.goto(origin+'/blunder/index.html',{waitUntil:'domcontentloaded'});
 await shop.locator('.product-card').first().waitFor({timeout:20000});
 assert.match(await shop.locator('#store-status').textContent(),/STORE DEMO/);
 await settled(shop);
 await noOverflow(shop);
 await screenshot(shop,'blunder-desktop');
 await burstAfter(shop,'.filter-chips [data-filter="Fruits"]');
 await shop.waitForFunction(()=>document.querySelector('[data-filter="Fruits"]').getAttribute('aria-pressed')==='true');
 assert.ok(await shop.locator('.product-card').count()>0);
 await settled(shop);
 await shop.locator('.product-picture').first().click();
 await shop.locator('#product-dialog[open]').waitFor();
 assert.ok(await shop.locator('#detail-title').isVisible());
 await shop.locator('#product-dialog [data-close]').click();
 await shop.locator('#product-dialog').waitFor({state:'hidden'});
 // Add exactly one product to an isolated local basket; do not start checkout.
 await shop.locator('.product-card .add-button').first().click();
 assert.equal(await shop.locator('#bag-count').textContent(),'1');
 await shop.locator('.bag-trigger').click();
 await shop.locator('#bag-dialog[open]').waitFor();
 assert.ok(await shop.locator('#bag-dialog .bag-line').count()>0);
 assert.match(await shop.locator('#bag-dialog').textContent(),/Demo only/);
 await screenshot(shop,'blunder-basket');
 await shop.locator('#bag-dialog [data-close]').click();
 await shop.locator('#bag-dialog').waitFor({state:'hidden'});
 await shop.locator('[data-theme-toggle]').first().click();
 await shop.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
 assert.equal(await shop.locator('.everyday-story').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(30, 57, 40)');
 assert.equal(await shop.locator('.site-footer').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(22, 42, 30)');
 await screenshot(shop,'blunder-dark');
 await shop.close();

 const game=await localPage({viewport:{width:1366,height:900},reducedMotion:'no-preference'});
 await game.goto(origin+'/perfect-guess/index.html',{waitUntil:'domcontentloaded'});
 await game.locator('#midpoint-btn').waitFor();
 await noOverflow(game);
 await screenshot(game,'perfect-guess-desktop');
 await game.locator('#guess-input').fill('1e2');
 await game.locator('#submit-guess-btn').click();
 assert.equal(await game.locator('#feedback-tag').textContent(),'INVALID');
 assert.equal(await game.locator('#attempts-val').textContent(),'0');
 await burstAfter(game,'#midpoint-btn');
 assert.equal(await game.locator('#guess-input').inputValue(),'500');
 await game.locator('#submit-guess-btn').click();
 assert.equal(await game.locator('#feedback-tag').textContent(),'TOO LOW');
 assert.equal(await game.locator('#window-count').textContent(),'500 candidates remaining');
 await game.locator('#midpoint-btn').click();
 assert.equal(await game.locator('#guess-input').inputValue(),'750');
 await game.locator('#submit-guess-btn').click();
 assert.equal(await game.locator('#digit-stage').getAttribute('data-state'),'won');
 assert.equal(await game.locator('#attempts-val').textContent(),'2');
 assert.equal(await game.locator('#best-val').textContent(),'2');
 assert.equal(await game.locator('#submit-guess-btn').isDisabled(),true);
 assert.equal(await game.locator('#midpoint-btn').isDisabled(),true);
 assert.equal(await game.locator('#pg-share-best').isDisabled(),true);
 await screenshot(game,'perfect-guess-win');
 await game.locator('#new-round-btn').click();
 assert.equal(await game.locator('#attempts-val').textContent(),'0');
 await game.locator('#pg-theme-toggle').click();
 await game.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
 await screenshot(game,'perfect-guess-dark');
 await game.close();

 for(const [url,name] of [['blunder/index.html','blunder'],['perfect-guess/index.html','perfect-guess']]) {
   const mobile=await localPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   await mobile.goto(origin+'/'+url,{waitUntil:'domcontentloaded'});
   await mobile.locator(name==='blunder'?'.product-card':'#midpoint-btn').first().waitFor();
   await noOverflow(mobile);
   const launch=mobile.locator('aakash-assistant').getByRole('button',{name:'Open AI assistant'});
   await launch.waitFor();
   assert.equal(await launch.evaluate(el=>getComputedStyle(el).position),'static','Mobile assistant must not cover controls');
   await screenshot(mobile,name+'-mobile');
   const action=name==='blunder'?'.filter-chips [data-filter="Vegetables"]':'#midpoint-btn';
   await mobile.locator(action).evaluate(el=>el.click());
   assert.equal(await mobile.locator('.prism-burst').count(),0,'Reduced motion must skip effects');
   await mobile.close();
 }
 console.log('PASS: desktop/mobile catalog, local basket, game, dark themes, no overflow and reduced motion.'+
  (sharedPrism?' Shared Prism clickable effects verified.':' Shared Prism v3 not present yet; effect calls deferred.'));
}finally {
 await browser.close();await new Promise(resolve=>server.close(resolve));
}
