import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=process.cwd(),out='academy-previews';await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
let requests=0,fail=false,received=[];
const server=createServer(async(req,res)=>{
 if(req.url==='/api/ai/aangan/tutor'&&req.method==='POST'){
  let body='';for await(const chunk of req)body+=chunk;const data=JSON.parse(body);requests++;received.push({data,auth:req.headers.authorization});
  if(fail){res.writeHead(503,{'content-type':'application/json'}).end(JSON.stringify({error:'Provider temporarily unavailable'}));return}
  const corrections=data.answer.includes('I go')?[{original:'I go',corrected:'I went',reason:'Use past tense for yesterday.',hindi:'Kal ki baat hai.',kind:'grammar',retry:'Describe a different activity yesterday.'}]:[{original:'never actually said this',corrected:'Invented',reason:'invalid',hindi:'',kind:'grammar',retry:''}];
  res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({reply:'What did you do next?',focus:'Talk about completed actions',corrections,remaining:24}));return;
 }
 try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))throw Error();if((await stat(p)).isDirectory())p=resolve(p,'index.html');res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream'}).end(await readFile(p))}catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await ctx.addInitScript(()=>{
  window.AanganTutorAuth={connect:async()=>({displayName:'Test Learner'}),token:async()=>'test-id-token'};
  window.voiceTest={starts:0,stops:0,spoken:[],recognition:null,failMic:false};
  Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}});
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[],addEventListener(){},cancel(){},speak(u){window.voiceTest.spoken.push(u.text);setTimeout(()=>u.onend?.(),20)}}});
  const R=class{start(){window.voiceTest.recognition=this;window.voiceTest.starts++;if(window.voiceTest.failMic){queueMicrotask(()=>this.onerror?.({error:'not-allowed'}));return}this.onstart?.()}stop(){window.voiceTest.stops++;queueMicrotask(()=>this.onend?.())}abort(){window.voiceTest.stops++}result(value){const a=[{transcript:value}];a.isFinal=true;this.onresult?.({results:[a]})}};
  Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:R});
 });
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));let rejectLeave=false;p.on('dialog',d=>rejectLeave?d.dismiss():d.accept());
 const old=await ctx.newPage();old.on('pageerror',e=>errs.push(e.message));old.on('dialog',d=>d.accept());
 await old.goto(origin+'/aangan/');await old.getByRole('button',{name:'Speak',exact:true}).click();await old.getByRole('button',{name:'Guided speaking',exact:true}).click();await old.locator('#transcript').fill('Unsent academy draft');
 await p.goto(origin+'/aangan/');await p.getByRole('link',{name:'Talk with AI →'}).click();await p.waitForURL('**/#live');await p.locator('#live-root').waitFor();await p.goBack();await p.locator('.hero h1').waitFor();assert.equal(new URL(p.url()).hash,'');await p.goForward();await p.locator('#live-root').waitFor();await p.locator('#live-fallback').click();await p.waitForURL('**/#tutor');
 await p.screenshot({path:out+'/tutor-home-desktop.png'});
 assert.equal(requests,0);assert.equal(await p.locator('#start').isDisabled(),true);assert.equal(await p.locator('#handsfree').isChecked(),true);assert.equal(await p.locator('#manual-tools').isVisible(),false);assert.equal(await p.evaluate(()=>voiceTest.starts),0);
 await p.goBack();await p.locator('#live-root').waitFor();await p.goForward();await p.locator('#start').waitFor();assert.match(p.url(),/#tutor$/);
 await p.locator('#sign-in').click();await p.waitForFunction(()=>document.querySelector('#account-state').textContent==='Test Learner');assert.equal(await p.locator('#start').isDisabled(),true);
 await p.locator('#handsfree').uncheck();await p.locator('#consent').check();await p.locator('.tutor-options summary').click();await p.locator('#goal').selectOption('Placement HR interview');await p.locator('.tutor-options summary').click();await p.locator('#start').click();await p.locator('[data-state=ready]').waitFor();
 assert.equal(await p.evaluate(()=>voiceTest.starts),0);assert.equal(requests,0);assert.match(await p.locator('#subtitle').innerText(),/introduce yourself/);
 await p.locator('#answer').fill('Synthetic unsent draft');rejectLeave=true;await p.goBack();await p.waitForURL('**/#tutor');await p.locator('#answer').waitFor();assert.equal(await p.locator('#answer').inputValue(),'Synthetic unsent draft');rejectLeave=false;await p.locator('#answer').fill('');
 await p.locator('#listen-turn').click();await p.waitForFunction(()=>voiceTest.starts===1);
 await p.evaluate(()=>voiceTest.recognition.result('Yesterday I go to college.'));await p.locator('#finish-turn').click();await p.locator('[data-state=ready]').waitFor();
 assert.equal(requests,0,'manual capture never transmits before send');assert.equal(await p.locator('#answer').inputValue(),'Yesterday I go to college.');
 await p.locator('#send').click();await p.locator('.tutor-correction').waitFor();await p.locator('[data-state=ready]').waitFor();
 assert.equal(requests,1);assert.equal(received[0].auth,'Bearer test-id-token');assert.equal(received[0].data.consent,true);assert.match(await p.locator('#corrections').innerText(),/I went/);
 await p.locator('#ask-why').click();assert.match(await p.locator('#answer').inputValue(),/Explain why/);assert.equal(requests,1);await p.locator('#answer').fill('');await p.getByRole('button',{name:'Save to notebook'}).click();assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('aangan.academy.v1')).mistakes[0].corrected),'I went');
 await p.screenshot({path:out+'/tutor-feedback-desktop.png'});await p.locator('.room-card').scrollIntoViewIfNeeded();await p.screenshot({path:out+'/tutor-active-desktop.png'});
 await p.locator('#settings-toggle').click();await p.locator('#handsfree').check();await p.locator('#settings-toggle').click();await p.locator('#listen-turn').click();await p.waitForFunction(()=>voiceTest.starts===2);
 await p.evaluate(()=>voiceTest.recognition.result('I studied electronics.'));await p.waitForFunction(()=>voiceTest.starts===3);assert.equal(requests,2,'silence automatically finalizes continuous recognition and sends');assert.equal(await p.locator('#manual-tools').isVisible(),false);assert.equal(await p.locator('#finish-turn').isVisible(),false);
 assert.equal(await p.locator('.tutor-correction').count(),0,'ungrounded correction suppressed');await p.locator('#interrupt').click();
 await p.locator('#settings-toggle').click();await p.locator('#handsfree').uncheck();await p.locator('#settings-toggle').click();await p.locator('#answer').fill('An unsent draft');fail=true;await p.locator('#send').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Provider temporarily unavailable'));assert.equal(await p.locator('#answer').inputValue(),'An unsent draft');fail=false;
 await p.locator('#settings-toggle').click();await p.locator('#consent').uncheck();await p.locator('[data-state=ended]').waitFor();await p.locator('#save-summary').click();
 const stored=await p.evaluate(()=>JSON.parse(localStorage.getItem('aangan.academy.v1')));assert.equal(stored.events[0].type,'ai-tutor');assert.equal(stored.events[0].turns,2);assert.equal(stored.events[0].seconds,0);assert.ok(!JSON.stringify(stored.events).includes('An unsent draft'));
 // An Academy tab opened before the tutor saved must preserve both writes and its own draft.
 await old.locator('#theme').click();assert.equal(await old.locator('#transcript').inputValue(),'Unsent academy draft');
 let after=await old.evaluate(()=>JSON.parse(localStorage.getItem('aangan.academy.v1')));
 assert.equal(after.mistakes[0].corrected,'I went');assert.equal(after.events[0].type,'ai-tutor');
 await old.locator('[data-go=review]').first().click();await old.getByText('I went',{exact:true}).waitFor();
 const stale=await ctx.newPage();await stale.goto(origin+'/aangan/#profile');
 await stale.locator('#profile-form input[name=name]').fill('Edited learner name');
 await old.locator('[data-remove-mistake]').click();
 await stale.locator('#profile-form button').click();
 after=await stale.evaluate(()=>JSON.parse(localStorage.getItem('aangan.academy.v1')));
 assert.equal(after.mistakes.length,0,'intentional deletion must not be resurrected');assert.equal(after.events.length,1);assert.equal(after.profile.name,'Edited learner name');
 await old.locator('[data-go=profile]').first().click();await old.locator('[data-reset]').click();
 await stale.locator('#theme').click();
 after=await stale.evaluate(()=>JSON.parse(localStorage.getItem('aangan.academy.v1')));
 assert.equal(after.events.length,0,'reset must not restore stale summary');assert.equal(after.mistakes.length,0);assert.equal(after.profile.name,'');
 await p.getByRole('button',{name:'Review',exact:true}).click();await p.locator('#view .page-title').waitFor();assert.match(p.url(),/#review$/);assert.equal(await p.locator('#voice-orb').count(),0);
 await p.getByRole('button',{name:'Speak',exact:true}).click();await p.getByRole('button',{name:'Automatic voice',exact:true}).click();await p.locator('#start').waitFor();assert.equal(await p.locator('#start').isDisabled(),true);
 // Default direct voice flow: do not toggle hands-free, click Finish turn or Send.
 const autoPage=await ctx.newPage();autoPage.on('pageerror',e=>errs.push(e.message));autoPage.on('dialog',d=>d.accept());
 await autoPage.goto(origin+'/aangan/#tutor');await autoPage.locator('#sign-in').click();await autoPage.locator('#consent').check();
 assert.equal(await autoPage.locator('#handsfree').isChecked(),true);await autoPage.locator('#start').click();
 await autoPage.waitForFunction(()=>voiceTest.starts===1);const before=requests;
 await autoPage.evaluate(()=>voiceTest.recognition.result('I enjoy learning English.'));
 await autoPage.waitForFunction(()=>voiceTest.starts===2);assert.equal(requests,before+1);assert.equal(await autoPage.locator('#send').isVisible(),false);
 assert.equal(await autoPage.locator('#finish-turn').isVisible(),false);await autoPage.locator('#end').click();await autoPage.close();
 assert.deepEqual(errs,[]);
 for(const w of [320,360,390,768,1024]){const c=await browser.newContext({viewport:{width:w,height:844},reducedMotion:'reduce'});const x=await c.newPage();await x.goto(origin+'/aangan/tutor.html');await x.locator('#start').waitFor();assert.equal(await x.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'width '+w);if(w===390)await x.screenshot({path:out+'/tutor-home-390.png'});await c.close()}
 console.log('PASS: auth gate, consent, manual transcript, genuine endpoint contract via isolated fixture, exact correction evidence, hands-free turn, pause, provider failure, opt-out, local summary, mobile layouts');
}finally{await browser.close();server.close()}
