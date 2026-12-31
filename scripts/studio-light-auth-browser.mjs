import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(fileURLToPath(new URL('../', import.meta.url)));
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
const http=createServer(async(req,res)=>{
 try {
  const relative=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).replace(/^\/+/,'')||'index.html';
  const filename=resolve(join(root,relative));
  if(!filename.startsWith(root+'/')) throw Error('Unsafe file path');
  const body=await readFile(filename);
  res.writeHead(200,{'Content-Type':types[extname(filename)]||'application/octet-stream'}).end(body);
 }catch(_){res.writeHead(404).end('Not found');}
});
await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1350,height:900}});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const authModule=[
 'const auth={currentUser:null,listeners:[]};',
 'export const browserLocalPersistence={type:"LOCAL"};',
 'export const inMemoryPersistence={type:"NONE"};',
 'export const getAuth=()=>auth;',
 'export async function setPersistence(){return true;}',
 'export function onAuthStateChanged(auth,success){auth.listeners.push(success); Promise.resolve().then(()=>success(auth.currentUser));return ()=>{auth.listeners=auth.listeners.filter(x=>x!==success)}}',
 'export class GoogleAuthProvider{setCustomParameters(){} addScope(){}}',
 'export async function signInWithPopup(auth){',
 'window.__mockPopupCalls=(window.__mockPopupCalls||0)+1;',
 'const user={uid:"mock-google-account",email:"student@example.com",emailVerified:true,displayName:"Student Account",photoURL:"",providerData:[{providerId:"google.com",displayName:"Student Account",email:"student@example.com",photoURL:""}]};',
 'auth.currentUser=user;for(const cb of [...auth.listeners])cb(user);return {user};',
 '}',
 'export async function signOut(auth){auth.currentUser=null;for(const cb of [...auth.listeners])cb(null)}'
].join('\n');
const firestoreModule=[
 'const docs=new Map();',
 'export function getFirestore(_app,id){window.__mockDbId=id;return {id}}',
 'export function doc(_db,...path){return {path:path.join("/")}}',
 'export function serverTimestamp(){return "mock-server-timestamp"}',
 'export async function getDoc(ref){const data=docs.get(ref.path);return {exists:()=>!!data,data:()=>data||{}}}',
 'export async function getDocFromServer(ref){return getDoc(ref)}',
 'export async function setDoc(ref,data){docs.set(ref.path,data);if(ref.path.includes("/testAttempts/"))window.__mockAttemptPath=ref.path}',
 'export async function updateDoc(ref,data){docs.set(ref.path,{...docs.get(ref.path),...data})}',
 'export function collection(_db,...path){return {path:path.join("/")}}',
 'export function query(ref){return ref}export function where(){return null}',
 'export async function getDocs(){return {docs:[]}}',
 'export async function runTransaction(_db,callback){return callback({get:getDoc,set(ref,data){docs.set(ref.path,data)},update(ref,data){docs.set(ref.path,{...docs.get(ref.path),...data})}})}',
].join('\n');
await page.route('https://www.gstatic.com/firebasejs/11.10.0/**',async route=>{
 const url=route.request().url();
 const app='export function getApps(){return []}export function initializeApp(config){window.__mockFirebaseConfig=config;return config}export function getApp(){return {}}';
 const body=url.endsWith('/firebase-app.js')?app:url.endsWith('/firebase-auth.js')?authModule:url.endsWith('/firebase-firestore.js')?firestoreModule:'';
 await route.fulfill({status:body?200:404,contentType:'text/javascript',
  headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'},body});
});
try {
 const origin='http://127.0.0.1:'+http.address().port;
 await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded',timeout:30000});
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'light');
 const switcher=page.locator('#home-theme-toggle');
 await switcher.waitFor({timeout:15000});
 const featured=page.locator('.silicon-spotlight');
 await featured.waitFor({timeout:10000});
 assert.match(await featured.locator('#spot-title').textContent(),/RFID/);
 await featured.getByRole('tab',{name:/02.*Analog/}).click();
 assert.match(await featured.locator('#spot-title').textContent(),/Analog Circuit Analysis/);
 assert.equal(await featured.locator('.lab-board').getAttribute('data-board-mode'),'analog');
 await featured.getByRole('tab',{name:/02.*Analog/}).press('ArrowRight');
 assert.match(await featured.locator('#spot-title').textContent(),/PCB Designing Bootcamp/);
 assert.equal(await featured.locator('#spot-link').getAttribute('href'),'pcb-designing-bootcamp.html');
 await featured.getByRole('tab',{name:/03.*PCB/}).press('Home');
 assert.equal(await featured.locator('.lab-board').getAttribute('data-board-mode'),'rfid');
 assert.equal(await page.locator('.collection-card').count(),8);
 assert.ok(await page.locator('a[href="test-centre/"]').count());
 assert.ok(await page.locator('a[href="blunder/"]').count());
 assert.equal(await page.locator('.studio-tool').count(),6);
 assert.ok(await page.locator('#signed-adder-explorer').isVisible());
 await page.screenshot({path:'portfolio-redesign-desktop.png',fullPage:true});
 // Freeze real DOM/canvas animation time for reliable, reproducible preview frames.
 // No mock graphics: the same production click handler and projection run here.
 const prismPage=await browser.newPage({viewport:{width:1200,height:800}});
 try {
   const epoch=new Date('2026-12-29T12:00:00Z');
   await prismPage.clock.install({time:epoch});
   await prismPage.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
   await prismPage.locator('.spot-btn[data-spot="analog"]').waitFor();
   await prismPage.clock.pauseAt(new Date(epoch.getTime()+30000));
   await mkdir('prism-preview-frames',{recursive:true});
   await prismPage.screenshot({path:'prism-preview-frames/frame-00.png'});
   await prismPage.locator('.spot-btn[data-spot="analog"]').evaluate(el=>el.click());
   assert.equal(await prismPage.locator('.lab-board').getAttribute('data-board-mode'),'analog');
   assert.equal(await prismPage.locator('.prism-burst').getAttribute('aria-hidden'),'true');
   assert.equal(await prismPage.locator('.prism-burst').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
   for(let i=1;i<=8;i++){
     await prismPage.clock.runFor(65);
     await prismPage.screenshot({path:'prism-preview-frames/frame-'+String(i).padStart(2,'0')+'.png'});
   }
   await prismPage.clock.runFor(100);
   assert.equal(await prismPage.locator('.prism-burst').count(),0);
   await prismPage.screenshot({path:'prism-preview-frames/frame-09.png'});
   console.log('PASS: Prism click creates nonblocking decorative projected glass and cleans up on time.');
   // Previously uncovered real button: keyboard click must change theme immediately.
   const beforeTheme=await prismPage.locator('html').getAttribute('data-theme');
   await prismPage.locator('#home-theme-toggle').focus();
   await prismPage.keyboard.press('Enter');
   assert.notEqual(await prismPage.locator('html').getAttribute('data-theme'),beforeTheme);
   assert.equal(await prismPage.locator('.prism-burst').count(),1);
   await prismPage.clock.runFor(600);
   // Dynamic controls and same-document anchors must work with no added handler.
   await prismPage.evaluate(()=>{
     const box=document.createElement('div');box.id='prism-check-box';box.style.cssText='position:fixed;left:10px;top:100px;z-index:90;background:white';
     box.innerHTML='<button id="prism-dynamic">Dynamic</button><button id="prism-disabled" disabled>Disabled</button><button id="prism-aria-disabled" aria-disabled="true">Disabled ARIA</button><a id="prism-hash" href="#prism-target">Link</a><details><summary id="prism-summary">Summary</summary><p>Open</p></details><span id="prism-target"></span>';
     document.body.append(box);
     document.querySelector('#prism-dynamic').onclick=()=>window.__prismAction=(window.__prismAction||0)+1;
     const wrapper=document.createElement('div');wrapper.id='prism-shadow';box.append(wrapper);
     const shadow=wrapper.attachShadow({mode:'open'});shadow.innerHTML='<button id="shadow-button">Shadow control</button>';
     const dialog=document.createElement('dialog');dialog.id='prism-test-dialog';dialog.innerHTML='<button type="button" id="prism-dialog-button">Inside dialog</button>';document.body.append(dialog);
   });
   await prismPage.locator('#prism-dynamic').evaluate(el=>el.click());
   assert.equal(await prismPage.evaluate(()=>window.__prismAction),1);
   assert.equal(await prismPage.locator('.prism-burst').count(),1);
   await prismPage.locator('#prism-dynamic').evaluate(el=>el.click());
   assert.equal(await prismPage.evaluate(()=>window.__prismAction),2);
   assert.equal(await prismPage.locator('.prism-burst').count(),1);
   await prismPage.clock.runFor(600);
   for(const id of ['prism-disabled','prism-aria-disabled']){
     await prismPage.locator('#'+id).evaluate(el=>el.click());
     assert.equal(await prismPage.locator('.prism-burst').count(),0);
   }
   await prismPage.locator('#prism-shadow').locator('button').evaluate(el=>el.click());
   assert.equal(await prismPage.locator('.prism-burst').count(),1);
   await prismPage.clock.runFor(600);
   await prismPage.locator('#prism-test-dialog').evaluate(el=>el.showModal());
   await prismPage.locator('#prism-dialog-button').evaluate(el=>el.click());
   assert.equal(await prismPage.locator('#prism-test-dialog .prism-burst').count(),1);
   await prismPage.locator('#prism-test-dialog').evaluate(el=>el.close());
   await prismPage.clock.runFor(40);
   assert.equal(await prismPage.locator('.prism-burst').count(),0);
   await prismPage.locator('#prism-summary').evaluate(el=>el.click());
   assert.equal(await prismPage.locator('#prism-summary').evaluate(el=>el.parentElement.open),true);
   assert.equal(await prismPage.locator('.prism-burst').count(),1);
   await prismPage.clock.runFor(600);
   await prismPage.locator('#prism-hash').evaluate(el=>el.click());
   assert.equal(await prismPage.evaluate(()=>location.hash),'#prism-target');
   assert.equal(await prismPage.locator('.prism-burst').count(),1);
   await prismPage.clock.runFor(600);
   console.log('PASS: Every enabled dynamic, keyboard, shadow and dialog control uses nonblocking Prism; disabled controls do not.');

 } finally { await prismPage.close(); }

 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 try {
   await mobile.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
   await mobile.locator('.collection-card').first().waitFor();
   assert.equal(await mobile.locator('.collection-card').count(),8);
   assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.equal(await mobile.locator('.studio-tool').count(),6);
   await mobile.screenshot({path:'portfolio-redesign-mobile.png',fullPage:true});
   await mobile.locator('.menu-toggle').click();
   assert.ok(await mobile.locator('#main-navigation').isVisible());
   await mobile.locator('#main-navigation a[href="#workshops"]').click();
   assert.equal(await mobile.locator('.collection-card:visible').count(),2);
   await mobile.getByRole('tab',{name:/02.*Analog/}).click();
   assert.equal(await mobile.locator('.lab-board').getAttribute('data-board-mode'),'analog');
   assert.equal(await mobile.locator('.prism-burst').count(),0);
   await mobile.locator('#home-theme-toggle').evaluate(el=>el.click());
   assert.equal(await mobile.locator('.prism-burst').count(),0);
   await mobile.goto(origin+'/rtl-lab/signed-adder-explorer.html',{waitUntil:'domcontentloaded'});
   await mobile.locator('button[data-a="-32768"][data-b="-32768"]').click();
   assert.equal(await mobile.locator('#sum').textContent(),'-65,536');
   assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await mobile.screenshot({path:'signed-adder-mobile.png',fullPage:true});
 } finally { await mobile.close(); }
 await page.getByRole('button',{name:'Index',exact:true}).click();
 assert.equal(await page.locator('.projects-grid').evaluate(el=>el.classList.contains('is-compact')),true);
 await page.getByRole('button',{name:'Bento'}).click();
 assert.equal(await page.locator('.projects-grid').evaluate(el=>el.classList.contains('is-compact')),false);
 await page.getByRole('button',{name:'Embedded / RFID'}).click();
 assert.match(await page.locator('.projects-grid').textContent(),/RFID/);
 await page.locator('#work-search').fill('MFRC522');
 assert.match(await page.locator('#results-status').textContent(),/result/i);
 await switcher.click();
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'dark');
 await switcher.click();
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'light');
 const explorer=await browser.newPage({viewport:{width:1280,height:900}});
 try {
  await explorer.goto(origin+'/rtl-lab/signed-adder-explorer.html',{waitUntil:'domcontentloaded'});
  await explorer.locator('button[data-a="32767"][data-b="32767"]').click();
  assert.equal(await explorer.locator('#sum').textContent(),'65,534');
  assert.equal(await explorer.locator('#wrap').textContent(),'-2');
  assert.equal(await explorer.locator('#overflow').getAttribute('data-overflow'),'true');
  assert.equal(await explorer.locator('.prism-burst').count(),1);
  await explorer.locator('.prism-burst').waitFor({state:'detached'});
  await explorer.screenshot({path:'signed-adder-desktop.png',fullPage:true});
  for(const detailPath of ['analog-circuit-analysis-design.html','pcb-designing-bootcamp.html','rfid-card-detection.html','smart-id-attendance.html','workshops/analog-circuit-analysis-design/index.html','workshops/pcb-designing-bootcamp/index.html']){
   await explorer.goto(origin+'/'+detailPath,{waitUntil:'domcontentloaded'});
   const toggle=explorer.locator('[data-theme-toggle]').first();
   await toggle.waitFor();
   await explorer.evaluate(()=>document.fonts.ready);
   await toggle.evaluate(el=>el.click());
   assert.equal(await explorer.locator('.prism-burst').count(),1,'Prism missing from '+detailPath);
   await explorer.locator('.prism-burst').waitFor({state:'detached'});
  }
  await explorer.goto(origin+'/test-centre/index.html',{waitUntil:'domcontentloaded'});
  await explorer.locator('.workspace-heading').waitFor();
  assert.equal(await explorer.locator('#workspace-nav .ws-tab').count(),4);
  await explorer.screenshot({path:'rankify-test-centre.png',fullPage:true});
 } finally { await explorer.close(); }
 console.log('PASS: Light-theme default, reversible dark mode, featured tabs, RFID search and compact/Bento layouts.');

 const launcher=page.locator('.account-launcher');
 await launcher.waitFor({timeout:12000});
 await launcher.click();
 const dialog=page.locator('.account-panel[open]');
 await dialog.waitFor({timeout:8000});
 const signIn=dialog.locator('.account-google-btn');
 await signIn.waitFor({state:'visible',timeout:10000});
 await page.waitForFunction(()=>!document.querySelector('.account-google-btn')?.disabled,null,{timeout:12000});
 await signIn.click();
 await page.waitForFunction(()=>document.querySelector('.account-launcher')?.dataset.signedIn==='true',null,{timeout:12000});
 const result=await page.evaluate(()=>({
  dbId:window.__mockDbId,
  popupCalls:window.__mockPopupCalls,
  name:document.querySelector('.account-launcher-label')?.textContent,
  photoOrInitial:document.querySelector('.account-launcher-avatar')?.textContent?.trim()||document.querySelector('.account-launcher-avatar img')?.src
 }));
 assert.equal(result.popupCalls,1);
 assert.equal(result.dbId,'ai-studio-aakashportfolio-297b730c-ac6e-46a6-ab26-9a99d1551840');
 assert.equal(result.name,'Student');
 assert.ok(result.photoOrInitial);
 console.log('PASS: Mocked Google sign-in button, profile name/avatar and exact named Firestore database.');
 await page.goto(origin+'/test-centre/gate-test.html?mode=paper&set=EC2026',{waitUntil:'domcontentloaded'});
 await page.locator('#workbench').waitFor();
 await launcher.click();
 await dialog.locator('.account-google-btn').click();
 await page.waitForFunction(()=>window.AakashAccount.getState().signedIn);
 await dialog.getByRole('button',{name:'Close account dialog'}).click();
 await page.locator('#controls input[value="B"]').check();
 assert.equal(await page.locator('.prism-burst').getAttribute('data-prism-profile'),'gentle');
 await page.locator('#submit').click();
 await page.locator('#confirm-yes').click();
 await page.waitForFunction(()=>window.__mockAttemptPath?.startsWith('users/mock-google-account/testAttempts/gate-'));
 assert.match(await page.locator('#score').textContent(),/^1 correct/);
 await launcher.click();
 await dialog.locator('.account-signout-btn').click();
 await page.waitForFunction(()=>!window.AakashAccount.getState().signedIn);
 await page.locator('#workbench').waitFor(); // Account-specific attempt opens only after acquiring its lock.
 assert.equal(await page.locator('#result').isVisible(),false);
 assert.match(await page.locator('#progress').textContent(),/^0 of 65/);
 console.log('PASS: signed-in GATE history sync and isolated guest attempt after sign-out.');
 if(errors.length)console.warn('Nonfatal page errors:',errors.slice(0,4));
} finally {
 try{await page.screenshot({path:'studio-light-auth-browser.png',fullPage:true})}catch(_){}
 await browser.close();await new Promise(resolve=>http.close(resolve));
}
