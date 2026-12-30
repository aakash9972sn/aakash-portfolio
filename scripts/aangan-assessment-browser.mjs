import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=process.cwd(),out='academy-previews';await mkdir(out,{recursive:true});
const mimes={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.json':'application/json','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))throw Error();if((await stat(p)).isDirectory())p=resolve(p,'index.html');res.writeHead(200,{'content-type':mimes[extname(p)]||'application/octet-stream'}).end(await readFile(p))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/aangan/#assessment';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
const a=(p,k)=>p.locator('[data-al-action="'+k+'"]').first();
const inp=(p,k)=>p.locator('[data-al-input="'+k+'"]').first();
const choose=(p,k)=>p.locator('[data-al-action="mode"][data-al-mode="'+k+'"]');
const go=async(p,mode)=>{await choose(p,mode).click();await a(p,'start').click();};
function wave(seconds){
 const rate=8000,n=seconds*rate,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;
}
try{
 const ctx=await browser.newContext({viewport:{width:1440,height:960},reducedMotion:'reduce',permissions:['microphone']});
 await ctx.addInitScript(()=>{
  window.recognitionStarts=0;
  const R=class{start(){window.recognitionStarts++;window.activeRecognition=this;}stop(){this.onend?.();}result(t){let a=[{transcript:t}];a.isFinal=true;this.onresult?.({results:[a]});}};
  Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:R});
  const old=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);window.openedStreams=[];
  navigator.mediaDevices.getUserMedia=async(...args)=>{const s=await old(...args);window.openedStreams.push(s);return s;};
 });
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));let accept=true;p.on('dialog',d=>accept?d.accept():d.dismiss());
 await p.goto(url);await p.locator('.al-shell').waitFor();assert.equal(await p.locator('[data-al-action="mode"]').count(),5);
 await p.screenshot({path:out+'/assessment-menu-desktop.png'});
 await go(p,'analyzer');await a(p,'record').click();await p.waitForFunction(()=>document.querySelector('[data-al-mic-badge]')?.textContent.includes('Recording'));
 assert.equal(await p.evaluate(()=>recognitionStarts),0);await p.waitForTimeout(650);await a(p,'stop').click();
 await p.locator('[data-al-playback]:not([hidden])').waitFor();assert.equal(await p.evaluate(()=>openedStreams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))),true);
 await inp(p,'answer').fill('Um I am agree. I have went to college.');await inp(p,'confirmed').check();await a(p,'next').click();await a(p,'make-report').click();assert.match(await p.locator('.al-shell').innerText(),/NOT A GRADE/);assert.equal(await p.locator('.al-mark.al-correction').count(),2);
 assert.equal(await p.locator('.al-response audio').count(),1,'recording available in report until module leaves');await a(p,'notebook').click();await a(p,'save').click();
 let store=await p.evaluate(()=>JSON.parse(localStorage.getItem('aangan.academy.v1')));assert.equal(store.speechLab.history.length,1);assert.equal(store.speechLab.history[0].answers[0].text,'');assert.equal(store.mistakes[0].corrected,'I agree');
 assert.equal(store.events[0].type,'speak');assert.equal(await a(p,'save').isDisabled(),true);
 await p.screenshot({path:out+'/assessment-feedback-desktop.png',fullPage:true});
 await a(p,'exit').click();await go(p,'analyzer');
 await inp(p,'audio-file').setInputFiles({name:'sample.wav',mimeType:'audio/wav',buffer:wave(10)});
 await p.waitForFunction(()=>document.querySelector('[data-al-duration]')?.textContent.includes('0:10'));
 await inp(p,'answer').fill('one two three four five six seven eight nine ten');
 await inp(p,'confirmed').check();await a(p,'next').click();await a(p,'make-report').click();
 assert.match(await p.locator('.al-statgrid').first().innerText(),/60\s*Estimated WPM/);
 await inp(p,'keep-text').check();await a(p,'save').click();store=await p.evaluate(()=>JSON.parse(localStorage.getItem('aangan.academy.v1')));
 assert.equal(store.speechLab.history[0].answers[0].metrics.wpm,60);assert.equal(store.speechLab.history[0].answers[0].text,'one two three four five six seven eight nine ten');
 assert.equal(store.events.at(-1).seconds,0,'uploaded file does not inflate speaking minutes');assert.equal(store.speechLab.history.length,2);
 await a(p,'exit').click();await a(p,'view-history').click();assert.match(await p.locator('.al-response').innerText(),/one two three/);
 await a(p,'exit').click();await go(p,'ielts');
 for(let n=0;n<3;n++){await inp(p,'answer').fill('I like this activity because it helps me learn.');await a(p,'next').click();}
 assert.match(await p.locator('.al-task').innerText(),/PART 2/);assert.equal(await a(p,'record').isDisabled(),true);await a(p,'prep').click();await a(p,'skip-prep').click();
 assert.match(await p.locator('[data-al-clock]').innerText(),/2:00/);assert.equal(await a(p,'record').isEnabled(),true);
 // Leave and confirm/cancel: draft survives cancellation and cleanup on acceptance.
 await inp(p,'answer').fill('This is a draft.');accept=false;await p.getByRole('button',{name:'Home',exact:true}).click();assert.equal(await inp(p,'answer').inputValue(),'This is a draft.');accept=true;await p.getByRole('button',{name:'Home',exact:true}).click();assert.equal(await p.locator('.al-shell').count(),0);
 await p.goto(url);await p.locator('.al-shell').waitFor();await go(p,'writing');assert.equal(await p.locator('[data-al-action="record"]').count(),0);assert.match(await p.locator('[data-al-clock]').innerText(),/20:00/);await inp(p,'answer').fill('A report about transport.');await a(p,'next').click();assert.match(await p.locator('[data-al-clock]').innerText(),/40:00/);await inp(p,'answer').fill('Both views have advantages and disadvantages.');await a(p,'next').click();await a(p,'make-report').click();assert.match(await p.locator('.al-shell').innerText(),/no IELTS band is assigned/i);
 await a(p,'exit').click();await go(p,'level');for(let i=0;i<4;i++){await inp(p,'answer').fill('This is an original practice sentence.');await a(p,'next').click();}
 assert.match(await p.locator('.al-stimulus').innerText(),/Our class planned a small exhibition/);await inp(p,'answer').fill('Our class planned a small exhibition.');await a(p,'next').click();
 assert.equal(await p.locator('svg.al-scene[role="img"]').count(),1);await inp(p,'answer').fill('A student is sitting near the library.');await a(p,'next').click();
 await p.locator('[data-al-listen-reveal] summary').click();assert.match(await p.locator('[data-al-listen-reveal]').innerText(),/Riya was going to meet/);await inp(p,'answer').fill('The group should meet at the cafe at twelve.');await a(p,'next').click();
 assert.equal(await p.locator('fieldset').count(),8);for(let i=0;i<8;i++)await p.locator('input[data-al-input="quiz"][data-al-index="'+i+'"]').first().check();
 await a(p,'quiz-next').click();await p.locator('input[data-al-input="self-level"][value="B1"]').check();await a(p,'make-report').click();assert.match(await p.locator('.al-shell').innerText(),/provisional CEFR:\s*B1/i);assert.match(await p.locator('.al-shell').innerText(),/objective questions correct/i);
 await a(p,'exit').click();await choose(p,'interview').click();await inp(p,'pack').selectOption('Business / data analyst');await a(p,'start').click();assert.match(await p.locator('.al-task').innerText(),/monthly sales/);
 await inp(p,'stt').check();await a(p,'record').click();await p.waitForFunction(()=>recognitionStarts===1);await p.evaluate(()=>activeRecognition.result('I would investigate monthly sales.'));assert.equal(await inp(p,'answer').inputValue(),'I would investigate monthly sales.');
 // The speech-recognition fixture delivers text instantly; the real synthetic MediaRecorder must capture audio frames before Stop.
 await p.waitForFunction(()=>document.querySelector('[data-al-mic-badge]')?.textContent.includes('Recording'));await p.waitForTimeout(900);
 await a(p,'stop').click();await p.locator('[data-al-playback]:not([hidden])').waitFor();assert.deepEqual(errors,[]);
 for(const width of [320,360,390,768,1024]){const mob=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});const x=await mob.newPage();x.on('dialog',d=>d.accept());await x.goto(url);await x.locator('.al-shell').waitFor();assert.equal(await x.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'menu width '+width);if(width===390)await x.screenshot({path:out+'/assessment-menu-390.png',fullPage:true});await go(x,'analyzer');assert.equal(await x.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'task width '+width);if(width===390)await x.screenshot({path:out+'/assessment-task-390.png',fullPage:true});await mob.close();}
 console.log('PASS: integrated Speech Lab, synthetic recording with no STT opt-in, actual uploaded duration, transcript-paced metric, notebook, private save/history, IELTS timing, explicit unsaved cancel/accept, writing, level self-check, role prompts, mocked opt-in STT, responsive widths');
}finally{await browser.close();server.close();}
