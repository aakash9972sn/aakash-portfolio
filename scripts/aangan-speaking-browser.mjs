import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=process.cwd(), output='aangan-speaking-previews';
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
const server=createServer(async(req,res)=>{
 try {
  let path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if((await stat(path)).isDirectory())path=resolve(path,'index.html');
  if(!path.startsWith(root+'/'))throw Error('bad path');
  res.writeHead(200,{'content-type':mime[extname(path)]||'application/octet-stream'}).end(await readFile(path));
 }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});

const wrap=top=>new Proxy(top,{get(target,prop){if(['locator','getByRole','waitForFunction','evaluate'].includes(prop)){return (...args)=>{const f=target.frames().find(f=>f.url().includes('/aangan/drills.html'));if(!f)throw Error('Question bank frame missing');return f[prop](...args)}}const v=target[prop];return typeof v==='function'?v.bind(target):v}});
const loaded=async top=>{await top.waitForURL('**/aangan/#drills');await top.frameLocator('#drill-frame').locator('#qPrompt').waitFor();await top.waitForFunction(()=>!!document.querySelector('#drill-frame')?.contentWindow?.AanganDrills)};
try{
 const context=await browser.newContext({viewport:{width:1280,height:960},reducedMotion:'reduce'});
 // Fully isolated synthetic recording/transcription. Never touch device mic or real speech services.
 await context.addInitScript(()=>{
  window.mockVoice={requests:0,stops:0,recognition:0,deny:false,pending:false,resolve:null,promptLanguage:null};
  Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text;}}});
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{cancel(){},speak(utterance){window.mockVoice.promptLanguage=utterance.lang;}}});
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async opts=>{
   if(!opts.audio||opts.video)throw Error('wrong constraints');
   const m=window.mockVoice;m.requests++;
   if(m.deny)throw new DOMException('denied','NotAllowedError');
   if(m.pending)await new Promise(resolve=>m.resolve=resolve);
   return {getTracks:()=>[{stop:()=>m.stops++}]};
  }});
  class Recorder {
   constructor(){this.state='inactive';this.mimeType='audio/wav';}
   start(){this.state='recording';}
   stop(){this.state='inactive';const b=new Uint8Array(46);const v=new DataView(b.buffer);['RIFF','WAVE','fmt ','data'].forEach((s,i)=>b.set([...s].map(ch=>ch.charCodeAt(0)),[0,8,12,36][i]));v.setUint32(4,38,true);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);v.setUint32(40,2,true);queueMicrotask(()=>{this.ondataavailable?.({data:new Blob([b],{type:'audio/wav'})});this.onstop?.();});}
  }
  class Recognition {
   start(){window.mockVoice.recognition++;queueMicrotask(()=>{const result=[{transcript:'Um I communicate clearly with my team'}];result.isFinal=true;this.onresult?.({resultIndex:0,results:[result]});});}
   stop(){this.onend?.();}
   abort(){this.onend?.();}
  }
  Object.defineProperty(window,'MediaRecorder',{value:Recorder,configurable:true});
  Object.defineProperty(window,'SpeechRecognition',{value:Recognition,configurable:true});
 });
 const top=await context.newPage();const page=wrap(top);
 const id=name=>page.locator('#voice'+name);
 const visible=async name=>id(name).waitFor({state:'visible'});
 const mock=()=>page.evaluate(()=>window.mockVoice);
 const viewportOK=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
 const screenshot=async(name)=>page.locator('#speakingStudio').screenshot({path:output+'/'+name+'.png',animations:'disabled'});
 await top.goto(origin+'/placement-english-coach.html');await loaded(top);
 await page.waitForFunction(()=>document.querySelector('#qPrompt')?.textContent.trim());
 assert.equal((await mock()).requests,0);
 assert.equal(await id('Transcribe').isChecked(),false);
 await screenshot('desktop-ready');
 await id('Prompt').click();
 const prompt=await page.locator('#qPrompt').innerText();
 assert.equal((await mock()).promptLanguage,/[\u0900-\u097F]/.test(prompt)?'hi-IN':'en-IN');
 await page.locator('button[data-mode="interview"]').click();
 await id('Prompt').click();assert.equal((await mock()).promptLanguage,'en-IN');
 await id('Start').click();await visible('Stop');
 assert.equal((await mock()).recognition,0);
 assert.equal(await page.locator('#speakingStudio').getAttribute('data-recording'),'true');
 await screenshot('desktop-recording');
 await page.waitForTimeout(5200);
 await id('Stop').click();await visible('Review');
 assert.equal((await mock()).stops,1);
 assert.match(await id('Audio').getAttribute('src'),/^blob:/);
 assert.equal(await id('Transcript').inputValue(),'');
 await id('Transcript').fill('Um I speak clearly with my team.');
 assert.equal(await id('Fillers').innerText(),'1');
 assert.match(await id('Pace').innerText(),/^\d+$/);
 await id('Insert').click();
 assert.equal(await page.locator('#answerInput').inputValue(),'Um I speak clearly with my team.');
 assert.equal(await page.locator('#wordCount').innerText(),'7 words');
 await screenshot('desktop-review');
 await id('Discard').click();assert.equal(await id('Review').isVisible(),false);
 assert.equal(await id('Audio').getAttribute('src'),null);
 assert.equal(await page.locator('#answerInput').inputValue(),'Um I speak clearly with my team.');
 await id('Transcribe').check();await id('Start').click();await visible('Stop');
 await id('Stop').click();await visible('Review');
 assert.equal((await mock()).recognition,1);
 assert.match(await id('Transcript').inputValue(),/communicate clearly/);
 // Verify existing typed response cannot be replaced silently.
 page.once('dialog',d=>d.dismiss());await id('Insert').click();
 assert.match(await page.locator('#answerInput').inputValue(),/I speak clearly/);
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  assert.equal(await viewportOK(),true,'page overflow at '+width);
  await screenshot('mobile-review-'+width);
 }
 await id('Discard').click();
 await page.evaluate(()=>window.mockVoice.deny=true);
 await id('Start').click();await page.waitForFunction(()=>document.querySelector('#voiceStatus').textContent.includes('denied'));
 assert.equal(await id('Start').isEnabled(),true);
 await page.evaluate(()=>{window.mockVoice.deny=false;window.mockVoice.pending=true});
 await id('Start').click();await page.waitForFunction(()=>typeof window.mockVoice.resolve==='function');
 await id('Stop').click();await page.evaluate(()=>window.mockVoice.resolve());
 await page.waitForFunction(()=>window.mockVoice.stops===3);
 assert.equal(await id('Review').isVisible(),false);assert.equal(await id('Start').isEnabled(),true);
 await page.evaluate(()=>window.mockVoice.pending=false);
 await id('Start').click();await visible('Stop');await page.locator('#nextTopBtn').click();
 await page.waitForFunction(()=>window.mockVoice.stops===4);
 assert.equal(await id('Review').isVisible(),false);
 assert.equal(await id('Start').isEnabled(),true);
 await context.close();
 const unsupported=await browser.newContext({viewport:{width:320,height:844}});
 await unsupported.addInitScript(()=>{Object.defineProperty(window,'MediaRecorder',{value:undefined,configurable:true});Object.defineProperty(window,'SpeechRecognition',{value:undefined,configurable:true});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined,configurable:true});});
 const fallbackTop=await unsupported.newPage();const fallback=wrap(fallbackTop);
 await fallbackTop.goto(origin+'/placement-english-coach.html');await loaded(fallbackTop);
 await fallback.waitForFunction(()=>document.querySelector('#qPrompt')?.textContent.trim());
 assert.equal(await fallback.locator('#voiceStart').isDisabled(),true);
 assert.match(await fallback.locator('#voiceStatus').innerText(),/not supported/);
 await fallback.locator('#answerInput').fill('I can type my answer.');
 await fallback.locator('#checkBtn').click();await fallback.locator('#feedbackCard').waitFor({state:'visible'});
 await fallback.locator('#speakingStudio').screenshot({path:output+'/mobile-unsupported.png',animations:'disabled'});
 await unsupported.close();
 console.log('PASS: permission, local recording, review, explicit transcription opt-in, replace guard, cancel/stale request, navigation cleanup, responsive sizes and typing fallback');
}finally{await browser.close();await new Promise(r=>server.close(r));}
