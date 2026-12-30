import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname,sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const out=resolve(root,'signal-world-screenshots');await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost'),path=url.pathname,file=resolve(root,'.'+(path.endsWith('/')?path+'index.html':path));
 if(!file.startsWith(root+sep))return res.writeHead(403).end();
 try{const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'}).end(data)}
 catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const site='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
const noOverflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
const canvasHash=page=>page.locator('[data-world-canvas]').evaluate(c=>{
 const ctx=c.getContext('2d'),pixels=ctx.getImageData(0,0,c.width,c.height).data;
 let hash=2166136261,count=0;for(let i=0;i<pixels.length;i+=112){hash=Math.imul(hash^pixels[i]^pixels[i+1]<<8^pixels[i+2]<<16,16777619);if(pixels[i+3])count++}
 return {hash,count};
});
const expected=['#work','analog-circuit-analysis-design.html','rtl-lab/signed-adder-explorer.html','rfid-card-detection.html','#launchpad'];
const screenshot=(page,name)=>page.locator('.world-stage').screenshot({path:resolve(out,name+'.png'),animations:'disabled'});
const expectChapter=async(page,i)=>{
 await page.waitForFunction(n=>document.querySelector('[data-world]').dataset.worldActive===String(n),i);
 assert.equal(await page.locator('[data-world-link]').getAttribute('href'),expected[i]);
 assert.equal(await page.locator(`[data-world-chapter="${i}"]`).getAttribute('aria-pressed'),'true');
 assert.ok(await noOverflow(page));
};
try{
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'no-preference'});
  try{
   await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
   await page.goto(site,{waitUntil:'domcontentloaded'});
   await page.locator('[data-world-active="0"]').waitFor();
   await page.waitForTimeout(200);
   assert.equal(await page.locator('h1').count(),1);
   assert.ok(await noOverflow(page));
   assert.equal(await page.locator('[data-world-chapter]').count(),5);
   await screenshot(page,`overview-${width}`);
   const view=page.locator('[data-world-view]');
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('.world-backdrop img')).filter(img=>img.naturalWidth>0).length===5);
   assert.equal(await view.getAttribute('aria-pressed'),'false');
   const startFilm=await canvasHash(page);
   const play=page.locator('.film-play'),sound=page.locator('.film-sound');
   await sound.click();
   assert.equal(await sound.getAttribute('aria-pressed'),'false');
   await play.click();
   assert.equal(await play.getAttribute('aria-pressed'),'true');
   await page.waitForFunction(()=>scrollY>innerHeight*.23);
   await play.click();
   assert.equal(await play.getAttribute('aria-pressed'),'false');
   await page.evaluate(()=>scrollTo({top:innerHeight*.51,behavior:'instant'}));
   await page.waitForTimeout(600);
   assert.notEqual((await canvasHash(page)).hash,startFilm.hash,'The camera moves into the lens');
   assert.equal(await page.locator('.world-text').evaluate(el=>el.inert),true);
   await screenshot(page,`lens-${width}`);
   await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
   await page.waitForTimeout(600);
   await view.click();
   await page.waitForFunction(()=>document.querySelector('[data-world-view]').getAttribute('aria-pressed')==='true');
   await page.waitForTimeout(120);
   const first=await canvasHash(page);assert.ok(first.count>1000,'Canvas actually rendered real geometry');
   if(width===1280){
    assert.ok(await page.locator('.world-scroll-enabled').count());
    // Use native browser scrolling, never a wheel listener or forced scrolling.
    await page.evaluate(()=>{const s=document.querySelector('[data-world]'),v=s.querySelector('.world-stage');window.scrollTo(0,s.offsetTop+(s.offsetHeight-v.offsetHeight)*.25)});
    await expectChapter(page,1);await page.waitForTimeout(650);
    assert.notEqual((await canvasHash(page)).hash,first.hash,'Scroll changed real camera/drawing');
    await screenshot(page,'analog-desktop');
    await page.locator('[data-world-chapter="2"]').click();await expectChapter(page,2);
    await page.waitForTimeout(850);await screenshot(page,'digital-desktop');
    await page.locator('[data-world-motion]').click();
    assert.equal(await page.locator('[data-world-motion]').getAttribute('aria-pressed'),'true');
    await page.locator('[data-world-chapter="3"]').click();await expectChapter(page,3);
    await screenshot(page,'embedded-desktop');
    await page.locator('[data-world-motion]').click();
    assert.equal(await page.locator('[data-world-motion]').getAttribute('aria-pressed'),'false');
   }else{
    assert.equal(await page.locator('.world-scroll-enabled').count(),1);
    await page.locator('[data-world-chapter="2"]').click();await expectChapter(page,2);await page.waitForTimeout(650);
    assert.notEqual((await canvasHash(page)).hash,first.hash);
    await screenshot(page,`digital-${width}`);
    await page.locator('[data-world-chapter="2"]').focus();await page.keyboard.press('ArrowRight');await expectChapter(page,3);
    await page.waitForTimeout(650);
   }
   await page.locator('[data-world-chapter="4"]').click();await expectChapter(page,4);
   await view.click();
   await expectChapter(page,4);
   assert.equal(await page.locator('.world-quick').getAttribute('href'),'test-centre/');
   await page.locator('[data-world-link]').click();
   await page.waitForFunction(()=>location.hash==='#launchpad');
   assert.equal(await page.locator('.studio-launchpad a.studio-tool').count(),6);
   assert.equal(await page.locator('.studio-tool[href="test-centre/"]').count(),1);
   console.log(`PASS ${width}: five chapters, live drawing, primary tools, no horizontal overflow`);
  }finally{await page.close()}
 }
 const reduced=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
 try{
  await reduced.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  await reduced.goto(site,{waitUntil:'domcontentloaded'});
  await reduced.locator('[data-world-active="0"]').waitFor();
  assert.equal(await reduced.locator('.world-scroll-enabled').count(),0);assert.equal(await reduced.locator('[data-world-motion]').isDisabled(),true);
  assert.equal(await reduced.locator('.film-play').isVisible(),false);
  await reduced.locator('[data-world-chapter="3"]').click();await expectChapter(reduced,3);
  await screenshot(reduced,'reduced-motion');
  console.log('PASS reduced-motion: static layout and all chapter controls remain usable');
 }finally{await reduced.close()}
 const nojs=await browser.newPage({viewport:{width:390,height:900},javaScriptEnabled:false});
 try{await nojs.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());await nojs.goto(site);assert.equal(await nojs.locator('.world-no-js').isVisible(),true);assert.equal(await nojs.locator('.world-quick').getAttribute('href'),'#launchpad');assert.ok(await noOverflow(nojs));console.log('PASS no-JS fallback links and content');}
 finally{await nojs.close()}
}finally{await browser.close();await new Promise(r=>server.close(r))}
