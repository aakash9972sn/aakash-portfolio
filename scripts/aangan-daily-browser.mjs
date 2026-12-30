import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=process.cwd(),output='academy-previews';
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
 try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))throw Error('path');if((await stat(p)).isDirectory())p=resolve(p,'index.html');res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream'}).end(await readFile(p))}catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await ctx.addInitScript(()=>{
  if(!localStorage.getItem('aangan.academy.v1'))localStorage.setItem('aangan.academy.v1',JSON.stringify({profile:{name:'Fixture',level:'A1',minutes:5},theme:'light',completed:[2],events:[{id:'prior',day:'2027-01-01',seconds:0,type:'lesson'}],mistakes:[],words:[]}));
  window.mockMicrophone=0;
  class Recognition{start(){window.mockMicrophone++;queueMicrotask(()=>{const a=[{transcript:'I am an electronics student. I live in Delhi.'}];a.isFinal=true;this.onresult?.({results:[a]});this.onend?.()})}stop(){this.onend?.()}abort(){}}
  Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:Recognition});
 });
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 await p.goto(origin+'/aangan/#daily');await p.locator('.daily-workspace').waitFor();
 const btn=id=>p.locator('[data-daily-action="'+id+'"]');
 await p.screenshot({path:output+'/daily-home-mobile.png'});
 await btn('start:introduce').first().click();await btn('next').click();
 await btn('listen:0').click();await btn('next').click();
 for(const i of [2,3,0,1])await btn('pick:'+i).click();
 await btn('check-jumble').click();await btn('next').click();
 await p.locator('[data-daily-answer]').fill("I'm a student.");
 await btn('check-translation').click();await btn('next').click();
 assert.equal(await btn('mic').isDisabled(),true);
 await p.locator('[data-daily-consent]').check();
 await btn('mic').click();
 await p.waitForFunction(()=>document.querySelector('[data-daily-answer]')?.value.includes('electronics'));
 assert.equal(await p.evaluate(()=>window.mockMicrophone),1);
 await btn('check-speak').click();
 assert.match(await p.locator('.daily-feedback').innerText(),/does not establish correctness/);
 await p.screenshot({path:output+'/daily-feedback-mobile.png'});
 await btn('next').click();
 // Another same-origin writer updates profile/notes before our final save.
 await p.evaluate(()=>{const k='aangan.academy.v1',d=JSON.parse(localStorage.getItem(k));d.profile.name='Updated elsewhere';d.extraFixture='keep';localStorage.setItem(k,JSON.stringify(d))});
 await btn('finish').click();await p.getByText('Saved. Next scheduled review:',{exact:false}).waitFor();
 const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('aangan.academy.v1')));
 assert.equal(saved.profile.name,'Updated elsewhere');assert.equal(saved.extraFixture,'keep');
 assert.equal(saved.events[0].id,'prior');assert.equal(saved.events.at(-1).type,'daily-lesson');assert.equal(saved.completed[0],2);
 assert.equal(saved.daily.lessons.introduce.reviewIndex,0);assert.equal(saved.daily.lessons.introduce.visits,1);
 assert.equal(Object.values(saved.daily.days)[0].matched,3);assert.equal(Object.values(saved.daily.days)[0].attempts,3);
 assert.equal(JSON.stringify(saved).includes('I am an electronics student'),false);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile overflow');
 await btn('home').first().click();await p.reload();
 await p.locator('.daily-workspace').waitFor();assert.match(await p.locator('.daily-lesson[data-daily-action="start:introduce"]').innerText(),/Next/);
 assert.deepEqual(errors,[]);
 await ctx.close();console.log('PASS: canonical daily route, guided exercise flow, simulated opt-in speech, fresh shared-state save, review schedule, reload and mobile fit');
}finally{await browser.close();await new Promise(r=>server.close(r))}
