/* An original daily-lesson engine; no network calls, generated scores, or stored transcripts. */
(function(g){
'use strict';
const KEY='aangan.academy.v1',DAY=86400000,OFFSETS=[1,2,4,7,14,30];
const LEVELS=['A1','A2','B1','B2','C1'];
const words=s=>String(s||'').match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g)||[];
function normalise(s){
 return String(s||'').normalize('NFKC').toLowerCase().replace(/[‘’]/g,"'").replace(/\bi'm\b/g,'i am').replace(/\b(we|you|they)'re\b/g,'$1 are').replace(/\b(he|she|it)'s\b/g,'$1 is').replace(/\b(i|we|you|they)'ve\b/g,'$1 have').replace(/\b(i|we|you|he|she|it|they)'ll\b/g,'$1 will').replace(/\bcan't\b/g,'cannot').replace(/\bwon't\b/g,'will not').replace(/[^\p{L}\p{M}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
}
const matches=(s,answers)=>normalise(s)!==''&&answers.some(a=>normalise(a)===normalise(s));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayKey=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function read(){
 const raw=localStorage.getItem(KEY),record=raw===null?{}:JSON.parse(raw);
 if(!record||typeof record!=='object'||Array.isArray(record))throw Error('Saved progress is not readable');
 const d=record.daily&&typeof record.daily==='object'?record.daily:{};
 return {record,daily:{...d,lessons:d.lessons&&typeof d.lessons==='object'?{...d.lessons}:{},days:d.days&&typeof d.days==='object'?{...d.days}:{}}};
}
function nextState(previous,now,misses){
 const p=previous||{},learnedAt=Number(p.learnedAt)||now;
 let reviewIndex=Number.isInteger(p.reviewIndex)?Math.min(OFFSETS.length,Math.max(0,p.reviewIndex)):0;
 // Advance exactly one scheduled review, only when it is actually due.
 if(p.learnedAt&&Number.isFinite(p.due)&&p.due<=now&&reviewIndex<OFFSETS.length)reviewIndex++;
 const anchor=learnedAt+OFFSETS[Math.min(reviewIndex,OFFSETS.length-1)]*DAY;
 const due=reviewIndex>=OFFSETS.length?null:(p.learnedAt&&p.due>now?p.due:Math.max(anchor,now+DAY));
 return {learnedAt,reviewIndex,due,last:now,visits:(Number(p.visits)||0)+1,misses:(Number(p.misses)||0)+misses,lastMisses:misses};
}
function recommend(lessons,daily,profile,now){
 const level=profile.level==='C2'?'C1':LEVELS.includes(profile.level)?profile.level:'A1',max=LEVELS.indexOf(level);
 const due=lessons.filter(l=>Number.isFinite(daily.lessons[l.id]?.due)&&daily.lessons[l.id].due<=now).sort((a,b)=>daily.lessons[a.id].due-daily.lessons[b.id].due);
 if(due.length)return {lesson:due[0],reason:'Scheduled review is due'};
 const weak=lessons.filter(l=>daily.lessons[l.id]?.lastMisses>0&&daily.lessons[l.id].last<now-DAY).sort((a,b)=>daily.lessons[b.id].lastMisses-daily.lessons[a.id].lastMisses);
 if(weak.length)return {lesson:weak[0],reason:'Repeat a pattern that needed extra help'};
 const next=lessons.find(l=>l.level===level&&!daily.lessons[l.id])||lessons.find(l=>LEVELS.indexOf(l.level)<=max&&!daily.lessons[l.id])||lessons.find(l=>!daily.lessons[l.id]);
 return {lesson:next||lessons[0],reason:next?'Next unpractised pattern at your starting level':'All patterns visited; keep practising and reviewing'};
}
function finish(store,lesson,session,now=Date.now(),day=dayKey()){
 const {record,daily}=store,previous=daily.lessons[lesson.id];
 daily.lessons[lesson.id]=nextState(previous,now,session.misses);
 const d=daily.days[day]||{};
 daily.days[day]={count:(Number(d.count)||0)+1,minutes:(Number(d.minutes)||0)+Math.max(0,Math.round(session.elapsed/60000)),attempts:(Number(d.attempts)||0)+session.attempts,matched:(Number(d.matched)||0)+session.matched};
 record.daily=daily;
 const newEvent={id:g.crypto?.randomUUID?.()||String(now)+'-daily-'+Math.random().toString(36).slice(2),day,type:'daily-lesson',mode:lesson.title,seconds:0,completed:true,structuredAttempts:session.attempts,structuredMatched:session.matched};
 record.events=[...(Array.isArray(record.events)?record.events:[]),newEvent];
 return record;
}
g.AanganDailyLogic=Object.freeze({normalise,matches,nextState,recommend,finish,OFFSETS});
g.AanganDailyMount=function(root){
 const lessons=g.AanganDailyContent;
 if(!root||!Array.isArray(lessons)||!lessons.length)throw Error('Daily lesson content is missing');
 let store,readError='';
 const reload=()=>{try{store=read();readError='';return true}catch{readError='Could not read your saved progress. Existing data has not been changed.';return false}};
 reload();
 let lesson=null,stage=-1,translation=0,jumble=[],attempts=0,matched=0,misses=0,answer='',feedback='',feedbackKind='',passed=false,startedAt=0,completed=false,disposed=false,listening=false,recognition=null,voiceRun=0,consent=false,voiceNotice='',hint=false,listenOrder=[],retries=0;
 const stageNames=['Understand','Listen','Arrange','Translate','Speak','Review'];
 const SR=g.SpeechRecognition||g.webkitSpeechRecognition;
 const btn=(label,action,cl='',extra='')=>'<button type="button" class="daily-btn '+cl+'" data-daily-action="'+action+'" '+extra+'>'+esc(label)+'</button>';
 const primary=(label,action,extra='')=>btn(label,action,'primary',extra);
 const panel=(body,cl='')=>'<div class="daily-panel '+cl+'">'+body+'</div>';
 const localTimeGoal=()=>Math.max(5,Math.min(60,Number(store?.record?.profile?.minutes)||15));
 const isHindi=()=>store?.record?.profile?.language!=='English';
 const planned=()=>localTimeGoal()<=5?1:lesson?.translations.length||2;
 const dueLabel=d=>d===null?'All six reviews completed':Number.isFinite(d)?new Date(d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'Not yet scheduled';
 const speechStatus=()=>'<p class="daily-notice" aria-live="polite">'+esc(voiceNotice||'Type your own answer, or choose microphone with explicit consent. You can edit recognized text before checking.')+'</p>';
 const feedbackHtml=()=>feedback?'<div class="daily-feedback '+esc(feedbackKind)+'" role="status">'+feedback+'</div>':'';
 const speechHtml=()=>'<label class="daily-field">Your own answer<textarea data-daily-answer rows="4" placeholder="Say it in your own words or type here">'+esc(answer)+'</textarea></label><label class="daily-consent"><input type="checkbox" data-daily-consent '+(consent?'checked':'')+'> Allow this browser’s speech service to process microphone audio. Aangan does not store raw audio here.</label><div class="daily-actions">'+btn(listening?'Stop microphone':'Speak with microphone',listening?'stop-mic':'mic','',!SR||(!consent&&!listening)?'disabled':'')+btn('Hear an example','example')+'</div>'+(!SR?'<p class="daily-notice">Speech recognition is unavailable on this device. Typed practice works normally.</p>':'')+speechStatus();
 function render(){
  if(disposed)return;
  root.classList.add('daily-workspace');
  if(!store){root.innerHTML=panel('<h2>Daily learning</h2><p>'+esc(readError)+'</p>'+primary('Try again','reload'));return}
  if(stage<0||!lesson){
   const now=Date.now(),d=store.daily,p=store.record.profile||{},recommendation=recommend(lessons,d,p,now),today=d.days[dayKey()]||{},due=lessons.filter(l=>Number.isFinite(d.lessons[l.id]?.due)&&d.lessons[l.id].due<=now).length;
   root.innerHTML='<header class="daily-intro"><span class="daily-eyebrow">AANGAN · YOUR DAILY PATH</span><h1>One pattern.<br><em>One confident step.</em></h1><p>Learn a rule, listen, build a sentence and try saying it independently. Revisit it over the next month.</p></header>'
   +'<div class="daily-metrics"><div><strong>'+esc(today.count||0)+'</strong><span>Sessions today</span></div><div><strong>'+esc(today.minutes||0)+' / '+localTimeGoal()+'</strong><span>Practice minutes</span></div><div><strong>'+due+'</strong><span>Reviews due</span></div></div>'
   +panel('<span class="daily-chip">'+esc(recommendation.lesson.level)+' · '+esc(recommendation.reason)+'</span><h2>'+esc(recommendation.lesson.title)+'</h2><p>'+esc(recommendation.lesson.rule)+'</p><p class="daily-notice">'+(localTimeGoal()<=5?'Quick path: one translation and an independent answer.':'Full path: two translation checks and an independent answer.')+'</p>'+primary('Start recommended practice','start:'+recommendation.lesson.id),'daily-feature')
   +'<section><div class="daily-section-head"><h2>Choose any lesson</h2><small>'+Object.keys(d.lessons).filter(k=>lessons.some(l=>l.id===k)).length+' / '+lessons.length+' visited</small></div><div class="daily-catalog">'+lessons.map(l=>{const v=d.lessons[l.id],state=v?(v.due===null?'Six reviews done':v.due<=now?'Review due':'Next '+dueLabel(v.due)):'New';return '<button class="daily-lesson" type="button" data-daily-action="start:'+l.id+'"><span class="daily-chip">'+l.level+'</span><strong>'+esc(l.title)+'</strong><small>'+esc(state)+'</small><span aria-hidden="true">→</span></button>'}).join('')+'</div></section>'
   +(readError?'<p class="daily-notice">'+esc(readError)+'</p>':'');
   return;
  }
  const stepBar='<div class="daily-stepbar" aria-label="Lesson progress">'+stageNames.map((name,i)=>'<div class="'+(i<stage?'done':i===stage?'current':'')+'"><span>'+ (i<stage?'✓':i+1)+'</span><small>'+name+'</small></div>').join('')+'</div>';
  let body='';
  if(stage===0)body=panel('<span class="daily-chip">ONE SENTENCE PATTERN</span><h2>'+esc(lesson.title)+'</h2><p class="daily-rule">'+esc(lesson.rule)+'</p>'+(isHindi()?'<p lang="hi" class="daily-hindi">'+esc(lesson.hi)+'</p>':'')+'<div class="daily-example"><span>Example</span><strong>'+esc(lesson.model)+'</strong>'+btn('🔊 Listen to example','model')+'</div>'+primary('Continue to listening','next'));
  if(stage===1)body=panel('<span class="daily-chip">LISTEN & UNDERSTAND</span><h2>What did you hear?</h2><p>Play the English sentence, then choose its meaning. Reveal the text only if you need help.</p>'+btn('▶ Play sentence','listen')+' '+btn(hint?'Hide transcript':'Show transcript','hint')+(hint?'<p class="daily-example">'+esc(lesson.listen)+'</p>':'')+'<div class="daily-options">'+listenOrder.map(index=>btn(lesson.listenOptions[index],'listen:'+index,'daily-option',passed?'disabled':'')).join('')+'</div>'+feedbackHtml()+(passed?primary('Continue','next'):feedback?btn('Compare and continue','assisted'):'')); 
  if(stage===2)body=panel('<span class="daily-chip">BUILD THE SENTENCE</span><h2>Arrange the words</h2><p>Tap the tiles in the correct order. Tap a selected tile to remove it.</p><div class="daily-jumble-selected" aria-label="Your sentence">'+(jumble.length?jumble.map((n,i)=>btn(lesson.jumble[n],'remove:'+i,'daily-token',passed?'disabled':'')).join(''):'<span>Choose your first word</span>')+'</div><div class="daily-tokens">'+lesson.jumble.map((word,i)=>btn(word,'pick:'+i,'daily-token',jumble.includes(i)||passed?'disabled':'')).join('')+'</div><div class="daily-actions">'+btn('Reset tiles','reset','',passed?'disabled':'')+primary('Check order','check-jumble',passed||jumble.length!==lesson.jumble.length?'disabled':'')+'</div>'+feedbackHtml()+(passed?primary('Continue','next'):feedback?btn('Compare and continue','assisted'):'')); 
  if(stage===3){const t=lesson.translations[translation];body=panel('<span class="daily-chip">HINDI → ENGLISH · '+(translation+1)+'/'+planned()+'</span><h2 lang="hi">'+esc(t.hi)+'</h2><p>Think of a natural English sentence. Capitalisation and punctuation do not affect the check.</p><label class="daily-field">Your translation<input data-daily-answer type="text" value="'+esc(answer)+'" autocomplete="off" placeholder="Type the English sentence" '+(passed?'readonly':'')+'></label>'+primary('Check translation','check-translation',passed?'disabled':'')+feedbackHtml()+(passed?primary(translation+1<planned()?'Next translation':'Try free speaking','next'):feedback?btn('Compare and continue','assisted'):'')+'<p class="daily-notice">Only authored English variants are checked; another correct translation may not match. Compare the examples before judging your work.</p>');}
  if(stage===4)body=panel('<span class="daily-chip">YOUR VOICE · NO SCRIPT</span><h2>Use the pattern in real life</h2><p class="daily-prompt">'+esc(lesson.prompt)+'</p>'+speechHtml()+primary('Check my answer','check-speak',listening?'disabled':'')+feedbackHtml()+(passed?'<div class="daily-actions">'+btn('Retry independently','retry')+primary('Save learning & review','next')+'</div>':'')+'<p class="daily-notice">Pattern spotting and word count are limited text checks, not pronunciation, fluency or a proficiency score. Use the example to self-correct.</p>');
  if(stage===5)body=panel('<span class="daily-chip">REVIEW & REMEMBER</span><h2>Make it stick.</h2><p>'+esc(lesson.rule)+'</p><p><strong>'+esc(lesson.model)+'</strong></p>'+btn('Listen once more','model')+'<div class="daily-result"><div><strong>'+matched+' / '+attempts+'</strong><span>Answer checks matched (retries included)</span></div><div><strong>'+misses+'</strong><span>Checks needing more practice</span></div><div><strong>'+retries+'</strong><span>Free-speaking retries</span></div></div>'+(completed?'<p class="daily-feedback success">Saved. Next scheduled review: '+esc(dueLabel(store.daily.lessons[lesson.id]?.due))+'.</p>'+primary('Back to my daily path','home'):primary('Finish and schedule review','finish'))+feedbackHtml()+'<p class="daily-notice">Reviews are scheduled on days '+OFFSETS.join(', ')+'. The next review must be due before it advances. Late reviews are spaced out, never queued all on the same day.</p>');
  root.innerHTML='<div class="daily-session-head">'+btn('← Daily path','home')+'<div><span class="daily-eyebrow">'+lesson.level+' · '+esc(lesson.title)+'</span><strong>'+(stage+1)+' / 6</strong></div></div>'+stepBar+body;
 }
 function stopSpeech(){voiceRun++;const r=recognition;recognition=null;listening=false;try{r?.abort()}catch{}}
 function tts(text){if(!g.speechSynthesis||!g.SpeechSynthesisUtterance){voiceNotice='Speech playback is unavailable on this device.';render();return}try{g.speechSynthesis.cancel();const u=new g.SpeechSynthesisUtterance(text);u.lang='en-IN';u.rate=.86;g.speechSynthesis.speak(u)}catch{voiceNotice='Speech playback is unavailable.';render()}}
 function mic(){if(!consent||!SR||listening)return;try{const run=++voiceRun,r=new SR();recognition=r;r.lang='en-IN';r.continuous=false;r.interimResults=false;listening=true;voiceNotice='Listening… Speak one or two sentences.';render();r.onresult=e=>{if(disposed||run!==voiceRun)return;const text=Array.from(e.results).filter(a=>a.isFinal!==false).map(a=>a[0]?.transcript||'').join(' ').trim();if(text){answer=[answer.trim(),text].filter(Boolean).join(' ');passed=false;feedback='';voiceNotice='Transcript ready. Edit it before checking.';render()}};r.onerror=()=>{if(disposed||run!==voiceRun)return;listening=false;recognition=null;voiceNotice='Microphone unavailable or permission denied. You can still type.';render()};r.onend=()=>{if(disposed||run!==voiceRun)return;listening=false;recognition=null;render()};r.start()}catch{listening=false;recognition=null;voiceNotice='Could not start the microphone. Please type your answer.';render()}}
 function resetCheck(){answer='';feedback='';feedbackKind='';passed=false;hint=false}
 function check(ok,msg,miss){attempts++;if(ok){matched++;passed=true;feedbackKind='success';feedback=msg}else{misses++;feedbackKind='retry';feedback=miss}render()}
 function goNext(){
  if(stage===3&&translation+1<planned()){translation++;resetCheck();render();return}
  stopSpeech();stage++;resetCheck();render();root.querySelector('.daily-panel')?.scrollIntoView?.({block:'nearest'});
 }
 function begin(id){
  if(!reload())return render();
  lesson=lessons.find(l=>l.id===id);if(!lesson)return;
  stage=0;translation=0;jumble=[];attempts=0;matched=0;misses=0;retries=0;completed=false;consent=false;voiceNotice='';startedAt=Date.now();resetCheck();
  const shift=lessons.indexOf(lesson)%lesson.listenOptions.length;listenOrder=lesson.listenOptions.map((_,i)=>(i+shift)%lesson.listenOptions.length);render();
 }
 function save(){
  if(completed||stage!==5)return;
  try{
   const record=finish(read(),lesson,{elapsed:Date.now()-startedAt,attempts,matched,misses});
   localStorage.setItem(KEY,JSON.stringify(record));reload();completed=true;feedback='';render();
  }catch{feedbackKind='retry';feedback='Progress could not be saved. Your existing records have not been replaced. Retry after storage is available.';render()}
 }
 function onClick(e){
  const b=e.target.closest('[data-daily-action]');if(!b||!root.contains(b)||b.disabled)return;
  const [action,arg]=b.dataset.dailyAction.split(':');
  if(action==='reload'){reload();render();return}if(action==='start'){begin(arg);return}
  if(action==='home'){if(stage>=0&&!completed&&!g.confirm('Leave this lesson? Unsaved practice will be discarded.'))return;stopSpeech();try{g.speechSynthesis?.cancel()}catch{};stage=-1;lesson=null;reload();render();return}
  if(!lesson)return;
  switch(action){
   case'model':tts(lesson.model);break;
   case'listen':if(arg===undefined)tts(lesson.listen);else if(stage===1&&!passed)check(Number(arg)===lesson.answer,'Meaning matched.','Not quite. Listen again or reveal the transcript.');break;
   case'hint':hint=!hint;render();break;
   case'pick':if(!jumble.includes(Number(arg))){jumble.push(Number(arg));feedback='';render()}break;
   case'remove':jumble.splice(Number(arg),1);feedback='';render();break;
   case'reset':jumble=[];feedback='';render();break;
   case'check-jumble':check(matches(jumble.map(i=>lesson.jumble[i]).join(' '),[lesson.model]),'Sentence order matched.','Try again. Example: <strong>'+esc(lesson.model)+'</strong>');break;
   case'check-translation':if(!normalise(answer)){feedbackKind='retry';feedback='Enter a sentence first.';render();break}check(matches(answer,lesson.translations[translation].answers),'Matched an accepted answer.','Compare your sentence: <strong>'+esc(lesson.translations[translation].answers[0])+'</strong>. A different natural translation can still be right.');break;
   case'example':tts(lesson.example);break;
   case'mic':mic();break;
   case'stop-mic':try{recognition?.stop()}catch{stopSpeech();render()}break;
   case'check-speak':{const w=words(answer).length;if(w<3){passed=false;feedbackKind='retry';feedback='Try at least one complete sentence so the pattern can be checked.';render();break}const found=new RegExp(lesson.target,'i').test(answer);if(!found)misses++;feedbackKind=found?'success':'retry';feedback='<strong>'+w+' English word'+(w===1?'':'s')+' in your text.</strong> '+(found?'A form related to this pattern was spotted. That does not establish correctness.':'The target pattern was not detected. Compare and retry if useful.')+'<br>Example: '+esc(lesson.example)+'<br>'+esc(lesson.rule);passed=true;render();break}
   case'retry':retries++;answer='';feedback='';passed=false;voiceNotice='Try again with your own words.';render();break;
   case'assisted':if(stage>=1&&stage<=3&&feedback&&!passed){passed=true;goNext()}break;
   case'next':if(stage===0||passed)goNext();break;
   case'finish':save();break;
  }
 }
 function input(e){
  if(e.target.matches('[data-daily-answer]')){answer=e.target.value;if(stage===4&&passed){passed=false;feedback='';feedbackKind='';const f=root.querySelector('.daily-feedback');f?.remove();const next=root.querySelector('[data-daily-action="next"]');if(next)next.disabled=true}}
  if(e.target.matches('[data-daily-consent]')){consent=e.target.checked;if(!consent)stopSpeech();render()}
 }
 root.addEventListener('click',onClick);root.addEventListener('input',input);
 const visibility=()=>{if(document.hidden&&listening){stopSpeech();voiceNotice='Microphone stopped when you left the page.';render()}};
 document.addEventListener('visibilitychange',visibility);render();
 return {dirty:()=>stage>=0&&!completed,dispose:()=>{disposed=true;stopSpeech();try{g.speechSynthesis?.cancel()}catch{};root.removeEventListener('click',onClick);root.removeEventListener('input',input);document.removeEventListener('visibilitychange',visibility);root.classList.remove('daily-workspace')}};
};
})(typeof window!=='undefined'?window:globalThis);
