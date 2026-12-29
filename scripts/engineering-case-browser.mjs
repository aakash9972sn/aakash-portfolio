import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json','.pdf':'application/pdf'};
const server=createServer(async(req,res)=>{try{const path=resolve(join(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,'')));if(!path.startsWith(root+'/'))throw 0;const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'}).end(data);}catch{res.writeHead(404).end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
await mkdir('engineering-preview',{recursive:true});
const pages=['rfid-card-detection.html','smart-id-attendance.html','analog-circuit-analysis-design.html','pcb-designing-bootcamp.html','rtl-lab/signed-adder-explorer.html'];
try{
 for(const [label,width,height] of [['desktop',1280,900],['mobile',390,844]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',colorScheme:'light',acceptDownloads:true});
  // No requests to analytics, account services or external libraries from CI.
  await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  for(const file of pages){
   await page.goto(origin+'/'+file,{waitUntil:'domcontentloaded'});
   const target=file.startsWith('rtl')?'.hero':'.engineering-hub';
   await page.locator(target).waitFor();
   await page.locator(target).scrollIntoViewIfNeeded();
   assert.equal(await page.locator('body').getAttribute('data-prism'),'standard');
   assert.equal(await page.locator('link[href*="prism-motion.css?v=3"]').count(),1);
   const bounds=await page.locator(target).boundingBox();assert.ok(bounds&&bounds.x>=-1&&bounds.x+bounds.width<=width+1,file+' workspace overflow');
   await page.locator(target).screenshot({path:'engineering-preview/'+file.split('/').pop().replace('.html','')+'-'+label+'-workspace.png'});
   let lab;
   if(file.startsWith('rfid')){lab='#uid-lab';
    await page.locator('#eng-uid-mismatch').click();assert.match(await page.locator('#eng-uid-result').innerText(),/one or more bytes differ/);
    await page.locator('#eng-uid-long').click();assert.match(await page.locator('#eng-uid-result').innerText(),/length mismatch/);
    await page.locator('#eng-uid-presented').fill('GG');await page.locator('#eng-uid-form button[type=submit]').click();assert.match(await page.locator('#eng-uid-result').innerText(),/hexadecimal/);
    await page.locator('#eng-uid-form button[type=reset]').click();await page.waitForFunction(()=>document.querySelector('#eng-uid-result').textContent.startsWith('REGISTERED'));
    await page.locator('#uid-lab').scrollIntoViewIfNeeded();
   }else if(file.startsWith('smart')){lab='#event-lab';
    await page.locator('#eng-event-example').click();assert.equal(await page.locator('#eng-event-minutes').innerText(),'420');
    await page.locator('#eng-event-rows button').last().click();assert.equal(await page.locator('#eng-event-minutes').innerText(),'180');assert.equal(await page.locator('#eng-event-flags').innerText(),'1');
    await page.locator('#eng-event-time').fill('17:00');await page.locator('#eng-event-dir').selectOption('OUT');await page.locator('#eng-event-form button[type=submit]').click();assert.equal(await page.locator('#eng-event-minutes').innerText(),'420');
    await page.locator('#event-lab').scrollIntoViewIfNeeded();
   }else if(file.startsWith('analog')){lab='.bjt-interactive-card';
    await page.locator('#calc-vcc').fill('30');assert.equal(await page.locator('#out-vre').innerText(),'3.00 V');await page.locator('#eng-bias-reset').click();assert.equal(await page.locator('#out-vre').innerText(),'2.00 V');
    await page.locator('.bjt-interactive-card').scrollIntoViewIfNeeded();
   }else if(file.startsWith('pcb')){lab='.eng-checklist';
    await page.locator('.eng-check-items input').nth(0).check();assert.equal(await page.locator('#eng-review-status').innerText(),'1 / 5 reviewed');
    await page.locator('#eng-review-reset').click();assert.equal(await page.locator('#eng-review-status').innerText(),'0 / 5 reviewed');
    await page.locator('.eng-checklist').scrollIntoViewIfNeeded();
   }else{lab='.binary-panel';
    await page.locator('[data-a="32767"][data-b="32767"]').click();assert.equal(await page.locator('#sum').innerText(),'65,534');assert.equal(await page.locator('#wrap').innerText(),'-2');assert.equal(await page.locator('#b16 .bit').count(),16);assert.equal(await page.locator('#wrap16 .bit').count(),16);
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#eng-vector-download').click()]);assert.equal(download.suggestedFilename(),'signed-adder-vector.sv');
    await page.locator('.binary-panel').scrollIntoViewIfNeeded();
   }
   await page.locator(lab).screenshot({path:'engineering-preview/'+file.split('/').pop().replace('.html','')+'-'+label+'-lab.png'});
   console.log('PASS',file,label);
  }
  await page.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
