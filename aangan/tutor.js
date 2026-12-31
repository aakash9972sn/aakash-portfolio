window.AanganTutorMount=()=>{
'use strict';
const $=id=>document.getElementById(id),key='aangan.academy.v1';
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let mounted=true,state='idle',connected=false,active=false,recognition=null,request=null,timer=null,recognitionTimer=null,silenceTimer=null,speechTimer=null,speechCycle=0,turnCycle=0,started=0,turns=0,history=[],corrections=[],lastReply='',lastAnswer='',saved=false,paused=false,voiceSeconds=0,recordStart=0,manualStop=false,finished=false;
const maxTurns=10,maxSession=10*60,maxUtterance=90,quietMs=2400;
const goals={
 'Everyday conversation':'What was the most interesting part of your day?',
 'College and campus conversations':'Tell me about something you recently learned at college.',
 'ECE project explanation':'What engineering project are you working on, and what problem does it solve?',
 'Placement HR interview':'Could you introduce yourself and explain why you are interested in this role?',
 'Technical interview communication':'Explain a technical concept you know to someone with no electronics background.',
 'Group discussion and debate':'Should AI be allowed in classroom assignments? Share your reasoning.',
 'Public speaking':'What is the central message you want an audience to remember?',
 'Hindi to English thinking':'Tell me in Hindi, Hinglish or English about something you want to express naturally.',
 'Vocabulary in context':'Which English word or expression would you like to understand and use naturally?',
 'Email or message writing':'Tell me the situation and the message you want to write; do not include private details.',
 'Grammar clarification':'What grammar pattern or sentence would you like me to explain?',
 'Professional communication':'Imagine your project is running late. How would you update your manager?'
};
function readLocal(){try{let s=JSON.parse(localStorage.getItem(key)||'{}');return s&&typeof s==='object'?s:{}}catch{return {}}}
const profile=readLocal().profile||{};if([...$('level').options].some(x=>x.value===profile.level))$('level').value=profile.level;if([...$('language').options].some(x=>x.value===profile.language))$('language').value=profile.language;
document.body.classList.toggle('dark',readLocal().theme==='dark');
function writeLocal(fn){const data=readLocal();fn(data);try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}}
function status(s){$('status').textContent=s}
function automatic(){return !!SR&&$('handsfree').checked}
function showDraft(){if(automatic()){$('manual-tools').hidden=false;$('type-instead').textContent='Back to automatic voice';}}
function setState(next){state=next;$('voice-orb').dataset.state=next;$('room-badge').textContent=({idle:'NOT CONNECTED',ready:'YOUR TURN',listening:'LISTENING',thinking:'TUTOR THINKING',speaking:'TUTOR SPEAKING',paused:'PAUSED',ended:'SESSION ENDED'})[next]||next.toUpperCase();
 document.body.classList.toggle('active-session',active);$('settings-toggle').hidden=!active;$('close-settings').hidden=!active;$('start').hidden=active;if(!active){$('session-settings').classList.remove('settings-open');$('settings-toggle').setAttribute('aria-expanded','false')}
 const ready=active&&(next==='ready'||next==='paused');
 const auto=automatic(); $('manual-tools').hidden=auto; $('listen-turn').hidden=auto&&next!=='ready'; $('finish-turn').hidden=auto; $('edit-turn').hidden=auto; $('type-instead').hidden=!active;$('type-instead').disabled=next==='thinking'; $('type-instead').textContent=auto?'Type instead':'Back to automatic voice'; $('listen-turn').textContent=auto?'Try microphone again':'● Speak'; if(auto&&next==='ready'&&$('answer').value.trim())showDraft();
 $('start').disabled=active||!connected||!$('consent').checked;
 $('listen-turn').disabled=!ready||!SR||!$('consent').checked||turns>=maxTurns;
 $('finish-turn').disabled=next!=='listening';
 $('interrupt').disabled=!active||!['listening','speaking','thinking','ready','paused'].includes(next);
 $('interrupt').textContent=next==='paused'?'Resume voice':'Pause voice';
 $('end').disabled=!active;$('edit-turn').disabled=!ready;
 $('answer').disabled=!ready||turns>=maxTurns;
 $('send').disabled=!ready||!$('consent').checked||turns>=maxTurns||!$('answer').value.trim();
 $('review-last').disabled=!active||!lastAnswer||!ready||turns>=maxTurns;for(const id of ['ask-why','more-examples','rephrase'])$(id).disabled=!ready||!lastAnswer||turns>=maxTurns;
 $('replay').disabled=!lastReply||!ready||!('speechSynthesis'in window);
 $('save-summary').disabled=active||!turns||saved;
 $('sign-in').disabled=connected||active;
 for(const id of ['goal','level','language','correction','mic-language'])$(id).disabled=active||(id==='mic-language'&&!SR);
 $('turn-count').textContent=turns+' / '+maxTurns+' turns';
}
function clock(n){return [Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')}
function addLine(role,text){const chat=$('conversation');if(!history.length)chat.replaceChildren();const box=document.createElement('div');box.className='chatline '+(role==='learner'?'user':'');const label=document.createElement('small');label.textContent=role==='learner'?'You':role==='tutor'?'AI tutor':'Guided opening';box.append(label,document.createTextNode(text));chat.append(box);history.push({role:role==='opening'?'tutor':role,text});chat.scrollTop=chat.scrollHeight;}
function voiceList(){if(!window.speechSynthesis)return;const prev=$('voice').value;const list=speechSynthesis.getVoices();$('voice').replaceChildren(new Option('Device default',''));for(const v of list.filter(v=>/^(en|hi)[-_]/i.test(v.lang)).slice(0,30))$('voice').add(new Option(v.name+' · '+v.lang,v.voiceURI));if([...$('voice').options].some(o=>o.value===prev))$('voice').value=prev;}
voiceList();if(window.speechSynthesis) speechSynthesis.addEventListener?.('voiceschanged',voiceList);
function stopVoice(){speechCycle++;clearTimeout(speechTimer);try{window.speechSynthesis?.cancel()}catch{}}
function say(text,auto=false){if(!active)return;stopVoice();if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){setState('ready');status('Device voice unavailable. Read the subtitle and type or speak your reply.');return;}const run=++speechCycle,u=new SpeechSynthesisUtterance(text);u.rate=Number($('speed').value)||.9;const v=speechSynthesis.getVoices().find(x=>x.voiceURI===$('voice').value);if(v){u.voice=v;u.lang=v.lang}else u.lang='en-IN';setState('speaking');status('Tutor speaking…');let done=false;
 const finish=()=>{if(done||run!==speechCycle||!active)return;done=true;clearTimeout(speechTimer);setState(paused?'paused':'ready');status(paused?'Voice paused. Resume or type your answer.':'Your turn. Speak, then pause briefly.');if(auto&&!paused&&automatic()&&$('consent').checked) beginListening();};
 u.onend=finish;u.onerror=()=>{if(run!==speechCycle||!active)return;done=true;clearTimeout(speechTimer);setState('ready');status('Voice playback unavailable. Read the subtitle; microphone will listen if supported.');if(auto&&!paused&&automatic()&&$('consent').checked)beginListening();};
 speechTimer=setTimeout(()=>{if(run!==speechCycle||!active)return;stopVoice();setState('ready');status('Voice playback timed out. Read the subtitle and reply.');if(auto&&!paused&&automatic()&&$('consent').checked)beginListening();},40000);
 try{speechSynthesis.speak(u)}catch{u.onerror()}
}
function stopRecognition(abort=false){clearTimeout(recognitionTimer);clearTimeout(silenceTimer);if(!recognition)return;const r=recognition;if(abort){recognition=null;turnCycle++;recordStart=0;try{r.abort()}catch{}}else try{r.stop()}catch{recognition=null;turnCycle++;setState('ready');status('Speech capture ended. Edit your transcript before sending.')}}
function beginListening(){
 if(!active||!SR||!$('consent').checked||!['ready','paused'].includes(state)||turns>=maxTurns)return;
 if($('answer').value.trim()){status('You already have a draft answer. Send or clear it before recording.');setState('ready');return}
 paused=false;stopVoice();const run=++turnCycle;let final='',interim='',error=false,heard=false;
 const waitForPause=()=>{clearTimeout(silenceTimer);if(!automatic()||!heard)return;silenceTimer=setTimeout(()=>{if(run===turnCycle&&recognition&&!paused){status('Answer detected. Sending automatically…');stopRecognition(false)}},quietMs)};
 try{
 const r=new SR();recognition=r;r.lang=$('mic-language').value;r.continuous=true;r.interimResults=true;
 r.onstart=()=>{if(run!==turnCycle||!active)return;recordStart=performance.now();status(automatic()?'Listening… speak naturally, then pause.':'Listening… finish when you are ready.');};
 r.onresult=e=>{if(run!==turnCycle||!active)return;final='';interim='';for(let i=0;i<e.results.length;i++){const x=e.results[i],t=x[0]?.transcript||'';if(x.isFinal)final+=(final?' ':'')+t;else interim+=(interim?' ':'')+t}const draft=(final+' '+interim).trim().slice(0,1400);$('answer').value=draft;$('subtitle').textContent=draft||'Listening…';if(draft){heard=true;waitForPause()}};
 r.onspeechstart=()=>{clearTimeout(silenceTimer)};r.onspeechend=()=>waitForPause();
 r.onerror=e=>{if(run!==turnCycle||!active)return;error=true;recognition=null;clearTimeout(recognitionTimer);clearTimeout(silenceTimer);recordStart=0;turnCycle++;setState('ready');status('Speech recognition unavailable ('+String(e.error||'device error').slice(0,80)+'). Type your answer or try again.');};
 r.onend=()=>{if(run!==turnCycle||!active)return;recognition=null;clearTimeout(recognitionTimer);clearTimeout(silenceTimer);if(recordStart)voiceSeconds+=Math.max(0,Math.round((performance.now()-recordStart)/1000));recordStart=0;
 const text=final.trim().slice(0,1400);if(text)$('answer').value=text;setState(paused?'paused':'ready');if(error)return;
 if(paused){status('Voice paused. Review your draft.');return}
 if(text&&automatic()&&$('consent').checked&&!manualStop){send(false);return}
 if(automatic()&&$('answer').value.trim()){showDraft();status('Speech was not finalized. Check the draft or try the microphone again.');return}status(automatic()?'No speech captured. Tap Try microphone again.':$('answer').value.trim()?'Review your transcript, then send it.':'No speech captured. Type your answer or tap Speak again.');};
 manualStop=false;setState('listening');status('Starting microphone…');r.start();recognitionTimer=setTimeout(()=>{if(run===turnCycle&&recognition){manualStop=!automatic();stopRecognition(false);status(automatic()?'Voice turn finished. Sending captured answer…':'Voice turn limit reached. Review the captured answer.');setTimeout(()=>{if(run===turnCycle&&state==='listening'){stopRecognition(true);setState('ready');status('Speech capture timed out. Type or review your draft.')}},2500)}},maxUtterance*1000)
 }catch{recognition=null;setState('ready');status('Microphone speech recognition could not start. Type instead.')}
}
function pause(){if(!active)return;if(state==='paused'){paused=false;setState('ready');status('Ready when you are.');if(automatic()&&!$('answer').value.trim())beginListening();return}
 paused=true;stopVoice();if(recognition){manualStop=true;stopRecognition(true);}if(request){request.abort();request=null;turnCycle++;}
 setState('paused');status('Paused. You can resume when ready.')}
function end(reason='Session finished. Save a practice summary or return to guided practice.'){if(!active)return;active=false;finished=true;paused=false;stopVoice();stopRecognition(true);if(request){request.abort();request=null}turnCycle++;clearInterval(timer);timer=null;setState('ended');status(reason)}
function start(){if(!connected||!$('consent').checked||active)return;if(finished&&turns&&!saved&&!confirm('Start another session without saving the previous summary?'))return;active=true;finished=false;paused=false;history=[];corrections=[];turns=0;voiceSeconds=0;saved=false;lastReply='';lastAnswer='';$('answer').value='';$('conversation').replaceChildren();$('corrections').replaceChildren();$('focus').textContent='Feedback appears after a real tutor response.';$('summary-status').textContent='';started=Date.now();$('time').textContent='00:00';timer=setInterval(()=>{const sec=Math.floor((Date.now()-started)/1000);$('time').textContent=clock(sec);if(sec>=maxSession)end('10-minute session limit reached. Save your summary or start another session.')},250);
 lastReply=goals[$('goal').value]||goals['Everyday conversation'];addLine('opening',lastReply);$('subtitle').textContent=lastReply;setState('ready');status('Guided opening prompt. Awaiting your first answer.');document.querySelector('.room-card').scrollIntoView({block:'start',behavior:'instant'});say(lastReply,true);
}
function renderCorrections(items){const root=$('corrections');root.replaceChildren();if(!items.length){const p=document.createElement('p');p.className='sub';p.textContent='No verified text correction was returned for this turn. That does not prove the answer was error-free.';root.append(p);return;}
 for(const c of items){const card=document.createElement('article');card.className='tutor-correction';const badge=document.createElement('span');badge.className='badge';badge.textContent=c.kind==='grammar'?'GRAMMAR SUGGESTION':'OPTIONAL WORDING';const orig=document.createElement('p');orig.className='original';orig.textContent=c.original;const better=document.createElement('p');better.className='better';better.textContent=c.corrected;const reason=document.createElement('p');reason.textContent=c.reason;const hindi=document.createElement('p');hindi.textContent=c.hindi||'';const retry=document.createElement('p');retry.textContent=c.retry?'Try: '+c.retry:'';const b=document.createElement('button');b.textContent='Save to notebook';b.dataset.tutorSaveCorrection='';b.addEventListener('click',()=>{if(saveCorrection(c)){b.disabled=true;b.textContent='Saved ✓'}else status('Local storage unavailable. Could not save correction.');});card.append(badge,orig,better,reason,hindi,retry,b);root.append(card)}
}
function saveCorrection(c){return writeLocal(s=>{if(!Array.isArray(s.mistakes))s.mistakes=[];const existing=s.mistakes.find(m=>m.original===c.original&&m.corrected===c.corrected);if(existing){existing.count=(existing.count||1)+1;existing.due=Date.now()}else s.mistakes.push({id:crypto.randomUUID?.()||String(Date.now())+Math.random(),original:c.original,corrected:c.corrected,category:c.kind==='grammar'?'AI grammar suggestion':'AI optional wording',reason:c.reason+(c.hindi?' '+c.hindi:''),task:c.retry||'Try the expression in a new sentence.',step:0,count:1,due:Date.now()})})}
async function send(review=false){
 if(!active||!connected||!$('consent').checked||!['ready','paused'].includes(state)||turns>=maxTurns)return;
 const text=(review?lastAnswer:$('answer').value).trim();if(!text)return;
 const run=++turnCycle;paused=false;setState('thinking');status('Tutor is preparing a response…');request=new AbortController();const ctrl=request;
 let timeout=setTimeout(()=>ctrl.abort(),65000);
 try{
  const token=await window.AanganTutorAuth.token();if(run!==turnCycle||!active)return;if(ctrl.signal.aborted)throw new DOMException('Timed out','AbortError');
  const res=await fetch(window.AakashBackend.url('/api/ai/aangan/tutor'),{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},signal:ctrl.signal,body:JSON.stringify({consent:true,answer:text,level:$('level').value,language:$('language').value,goal:$('goal').value,mode:$('correction').value,review,history:history.slice(-6)})});
  if(!res.ok){let error='Tutor unavailable. Your draft is still here.';try{let msg=await res.json();if(typeof msg.error==='string')error=msg.error.slice(0,160)}catch{}throw Error(error);}
  const data=await res.json();if(!data||typeof data.reply!=='string'||!data.reply.trim())throw Error('Unexpected tutor response. Your draft is still here.');
  if(run!==turnCycle||!active)return;
  if(!review){addLine('learner',text);lastAnswer=text;$('answer').value='';}
  turns++;lastReply=data.reply.slice(0,700);addLine('tutor',lastReply);$('subtitle').textContent=lastReply;
  const valid=(Array.isArray(data.corrections)?data.corrections:[]).filter(c=>c&&typeof c.original==='string'&&text.includes(c.original)&&typeof c.corrected==='string'&&c.corrected!==c.original&&['grammar','wording'].includes(c.kind)).slice(0,2);
  corrections.push(...valid);renderCorrections(valid);$('focus').textContent=typeof data.focus==='string'&&data.focus.trim()?data.focus:'Review the tutor response and retry independently.';
  if(Number.isInteger(data.remaining))$('remaining').textContent=data.remaining+' tutor requests remaining today (this server).';
  setState('ready');if(turns>=maxTurns){end('Session turn limit reached. Read your final feedback and save your practice summary.');return}
  say(lastReply,!review);
 }catch(e){if(run===turnCycle&&active){setState('ready');if(automatic())showDraft();status(e?.name==='AbortError'?'Tutor response timed out. Retry or use guided practice.':String(e?.message||'Tutor unavailable.').slice(0,180))}}
 finally{clearTimeout(timeout);if(request===ctrl)request=null;}
}
$('sign-in').onclick=async()=>{$('sign-in').disabled=true;$('auth-status').textContent='Opening verified Google sign-in…';try{const user=await window.AanganTutorAuth.connect();if(!mounted)return;connected=true;$('account-state').textContent=user.displayName||'Signed in';$('auth-status').textContent='Connected for tutor access only. Your profile and progress remain local.';setState('idle');status('Choose your goal and agree to the privacy terms.')}catch{if(!mounted)return;$('auth-status').textContent='Sign-in unavailable or cancelled. Try again or use guided practice.';$('sign-in').disabled=false;}};
$('consent').onchange=()=>{if(!$('consent').checked&&active)end('Consent withdrawn. Tutor and microphone stopped.');setState(state)};
$('handsfree').onchange=()=>{if(!SR&&$('handsfree').checked){$('handsfree').checked=false;status('Hands-free speech is not supported in this browser. Typed turns still work.')}setState(state)};
$('type-instead').onclick=()=>{if(!active||state==='thinking')return;if(automatic()){if(recognition)stopRecognition(true);stopVoice();paused=false;$('handsfree').checked=false;setState('ready');status('Type your answer, or switch back to automatic voice.');$('answer').focus()}else if(SR){if($('answer').value.trim()&&!confirm('Discard typed draft and resume automatic voice?'))return;$('answer').value='';$('handsfree').checked=true;paused=false;setState('ready');beginListening()}};
$('settings-toggle').onclick=()=>{const settings=$('session-settings');const opened=settings.classList.toggle('settings-open');$('settings-toggle').setAttribute('aria-expanded',String(opened));if(opened)settings.scrollIntoView({block:'start',behavior:'instant'});};$('close-settings').onclick=()=>{$('session-settings').classList.remove('settings-open');$('settings-toggle').setAttribute('aria-expanded','false');document.querySelector('.room-card').scrollIntoView({block:'start',behavior:'instant'});};$('edit-turn').onclick=()=>{$('answer').focus();};$('start').onclick=start;$('listen-turn').onclick=beginListening;$('finish-turn').onclick=()=>{manualStop=!automatic();stopRecognition(false)};$('interrupt').onclick=pause;$('end').onclick=()=>end();$('send').onclick=()=>send(false);$('review-last').onclick=()=>send(true);
function quickPrompt(prompt){if(!active||!lastAnswer||!['ready','paused'].includes(state))return;const input=$('answer');if(input.value.trim()&&!confirm('Replace your current unsent draft with this learning request?'))return;input.value=prompt;input.focus();setState(state);status('Review this request, then Send answer.')}
$('ask-why').onclick=()=>quickPrompt('Explain why you suggested that correction in simple language.');
$('more-examples').onclick=()=>quickPrompt('Give two different examples of the pattern we just practised.');
$('rephrase').onclick=()=>quickPrompt('Suggest a more natural way to express my previous answer while keeping the same meaning.');$('answer').oninput=()=>setState(state);$('replay').onclick=()=>say(lastReply,false);
$('save-summary').onclick=()=>{if(active||!turns||saved||!finished)return;const success=writeLocal(s=>{if(!Array.isArray(s.events))s.events=[];s.events.push({id:crypto.randomUUID?.()||String(Date.now()),type:'ai-tutor',day:new Date().toLocaleDateString('en-CA'),at:Date.now(),seconds:0,voiceCaptureSeconds:voiceSeconds,turns,mode:$('goal').value});s.events=s.events.slice(-2000)});if(success){saved=true;$('summary-status').textContent='Practice summary saved locally. No conversation text was stored.';setState('ended')}else $('summary-status').textContent='Could not save local practice summary.';};
const hide=()=>end('Page closed'),visibility=()=>{if(document.hidden&&active)end('Session stopped when the page left the foreground.')};window.addEventListener('pagehide',hide);document.addEventListener('visibilitychange',visibility);
$('handsfree').checked=!!SR;window.AanganAutoVoiceRequested=false;
if(!SR){$('handsfree').disabled=true;$('mic-language').disabled=true;status('Speech recognition is not available here. After sign-in, typed conversation and device voice still work.')}
fetch(window.AakashBackend.url('/api/health'),{cache:'no-store',signal:AbortSignal.timeout(65000)}).catch(()=>{});
if(window.AanganTutorAuth.current)window.AanganTutorAuth.current().then(u=>{if(mounted&&u){connected=true;$('account-state').textContent='Signed in';$('auth-status').textContent='Allow voice processing and start your chat.';setState(state)}}).catch(()=>{});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
setState('idle');
return {dirty:()=>active||!!(turns&&!saved)||!!$('answer')?.value.trim(),dispose:()=>{mounted=false;end('Session closed');stopVoice();window.removeEventListener('pagehide',hide);document.removeEventListener('visibilitychange',visibility);window.speechSynthesis?.removeEventListener?.('voiceschanged',voiceList);document.body.classList.remove('active-session')}};
};
