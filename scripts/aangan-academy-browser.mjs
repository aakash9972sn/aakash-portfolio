import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=process.cwd(), out='academy-previews';
await mkdir(out,{recursive:true});
const mimes={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))throw Error();if((await stat(p)).isDirectory())p=resolve(p,'index.html');res.writeHead(200,{'content-type':mimes[extname(p)]||'application/octet-stream'}).end(await readFile(p))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
try{
const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',permissions:['microphone']});
const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
await page.goto(origin+'/aangan/');await page.locator('.hero h1').waitFor();assert.match(await page.locator('.hero h1').innerText(),/Find your/);
await page.screenshot({path:out+'/home-desktop.png'});
await page.getByRole('button',{name:'Start today’s practice'}).click();await page.getByRole('button',{name:'am',exact:true}).click();assert.match(await page.locator('#quiz-feedback').innerText(),/Correct/);await page.getByRole('button',{name:'Complete lesson'}).click();assert.match(await page.locator('#view').innerText(),/1 of 24/);
await page.getByRole('button',{name:'Speak',exact:true}).click();
await page.screenshot({path:out+'/speak-desktop.png'});
await page.locator('#record').click();await page.waitForFunction(()=>document.querySelector('#room').classList.contains('mic-on'));await page.waitForTimeout(1300);await page.locator('#stop').click();await page.locator('#playback:not([hidden])').waitFor();for (const [v,w] of [['कल मैंने दो सवाल पूछे',5],['कल I asked दो सवाल in lab.',7],['I, um, went to college yesterday.',6]]){await page.locator('#transcript').fill(v);await page.locator('#analyze').click();assert.equal(await page.locator('#feedback .stat').nth(1).locator('b').innerText(),String(w));}await page.locator('#transcript').fill('Yesterday I go to college. Um I am agree.');await page.locator('#analyze').click();assert.match(await page.locator('#feedback').innerText(),/Yesterday I went/);await page.getByRole('button',{name:'Save for revision'}).first().click();await page.locator('#save-session').click();assert.equal(await page.locator('#save-session').isDisabled(),true);await page.locator('#analyze').click();assert.equal(await page.locator('#save-session').isDisabled(),true);
await page.getByRole('button',{name:'Review',exact:true}).click();assert.match(await page.locator('#view').innerText(),/Yesterday I went/);await page.getByRole('button',{name:'Reviewed',exact:true}).click();assert.match(await page.locator('#view').innerText(),/Next review/);
await page.locator('#word-search').fill('clarify');await page.getByRole('button',{name:'Save word'}).click();await page.locator('#word-search').fill('clarify');await page.getByRole('button',{name:'Flashcard'}).click();await page.getByRole('button',{name:'Remembered'}).click();assert.match(await page.locator('#word-list').innerText(),/SAVED/);
await page.getByRole('button',{name:'Profile',exact:true}).click();await page.locator('[name=name]').fill('Test Learner');await page.locator('[name=minutes]').selectOption('30');await page.getByRole('button',{name:'Save preferences'}).click();
await page.reload();assert.equal(await page.locator('[name=name]').inputValue(),'Test Learner');
await page.getByRole('button',{name:'Home',exact:true}).click();assert.match(await page.locator('.hero').innerText(),/Test Learner/);await page.getByRole('button',{name:'Take initial check'}).click();for(let i=0;i<6;i++)await page.locator('input[name=q'+i+']').first().check();await page.getByRole('button',{name:'See starting recommendation'}).click();assert.match(await page.locator('#dialog-content').innerText(),/not a speaking/);await page.locator('#close-dialog').click();
await page.getByRole('button',{name:'Progress',exact:true}).click();assert.match(await page.locator('#view').innerText(),/Recent sessions/);await page.screenshot({path:out+'/progress-desktop.png'});
assert.deepEqual(errors,[]);
for(const width of [320,390,768]){const mob=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});const p=await mob.newPage();await p.goto(origin+'/aangan/');await p.locator('.hero').waitFor();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'home width '+width);await p.screenshot({path:out+'/home-'+width+'.png'});await p.getByRole('button',{name:'Speak',exact:true}).click();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'speak width '+width);if(width<=650)assert.ok(await p.locator('#record').evaluate(n=>n.getBoundingClientRect().bottom<innerHeight-60),'record must be visible above bottom navigation');await p.screenshot({path:out+'/speak-'+width+'.png'});await mob.close()}
console.log('PASS: desktop + 3 responsive widths, real browser synthetic mic recording, lesson quiz, transcript correction, review schedule, flashcard, profile persistence, assessment, progress');
}finally{await browser.close();server.close()}
