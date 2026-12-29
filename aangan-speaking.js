/* Aangan's audio is session-local; browser transcription is separately opt-in. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('speakingStudio');
  if (!root) return;
  const ui = Object.fromEntries(['Start','Stop','Target','Time','Goal','Progress','Status','Transcribe','Privacy','Review','Audio','Discard','Transcript','Duration','Pace','Fillers','Insert','Prompt'].map(key => [key.toLowerCase(), $('voice'+key)]));
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const supported = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  let state = 'idle', generation = 0, media = null, recorder = null, recognition = null, timer = null, audioUrl = null, started = 0, seconds = 0, chunks = [], speechText = '', transcriptEdited = false;
  const MAX_SECONDS = 180;
  const clock = value => [Math.floor(value/60), Math.floor(value%60)].map(n => String(n).padStart(2,'0')).join(':');
  const status = message => {ui.status.textContent = message;};
  const release = stream => stream?.getTracks().forEach(track => track.stop());
  const stopRecognition = abort => {
    const current = recognition;
    recognition = null;
    if (current) try {abort ? current.abort() : current.stop();} catch {}
  };
  function clearAudio(){
    ui.audio.pause();
    ui.audio.removeAttribute('src');
    ui.audio.load();
    ui.audio.hidden = true;
    if(audioUrl){URL.revokeObjectURL(audioUrl);audioUrl=null;}
  }
  function setState(next) {
    state=next;
    const busy=['requesting','recording','stopping'].includes(next);
    root.dataset.recording = String(next==='recording');
    ui.start.hidden = next==='recording'||next==='stopping';
    ui.start.disabled = !supported || busy;
    ui.start.lastChild.textContent = next==='review' ? ' Record again' : ' Start recording';
    ui.stop.hidden = !['requesting','recording','stopping'].includes(next);
    ui.stop.disabled = next==='stopping';
    ui.stop.lastChild.textContent = next==='requesting' ? ' Cancel' : ' Stop';
    ui.target.disabled = busy;
    ui.transcribe.disabled = busy || !Speech || !supported;
    ui.prompt.disabled = busy || !('speechSynthesis' in window);
    ui.review.hidden = next!=='review';
  }
  function updateTime(){
    const target=Number(ui.target.value);
    ui.time.textContent=clock(seconds);
    ui.goal.textContent=seconds>=target ? 'Goal reached' : 'Goal '+clock(target);
    ui.progress.style.width=Math.min(100,seconds/target*100)+'%';
  }
  function updateMetrics(){
    const words=ui.transcript.value.trim().match(/\b[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*\b/gu)||[];
    const fillers=words.filter(word=>/^(?:um+|uh+|erm+|er+)$/i.test(word)).length;
    ui.duration.textContent=seconds ? clock(seconds) : '—';
    ui.pace.textContent=words.length&&seconds>=5 ? String(Math.round(words.length*60/seconds)) : '—';
    ui.fillers.textContent=words.length ? String(fillers) : '—';
    ui.insert.disabled= !ui.transcript.value.trim();
  }
  function reset(message='Ready when you are. Microphone starts only when you press Start.'){
    generation++;
    clearInterval(timer);timer=null;
    stopRecognition(true);
    if(recorder && recorder.state!=='inactive')try{recorder.stop();}catch{}
    recorder=null;
    release(media);media=null;
    clearAudio();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    chunks=[];speechText='';seconds=0;transcriptEdited=false;
    ui.transcript.value='';
    ui.transcribe.checked=false;
    updateTime();updateMetrics();
    setState('idle');
    status(supported?message:'Microphone recording is not supported here. Type your answer below, or use a separate voice recorder and enter your transcript.');
  }
  function initializeRecognition(id,stream){
    if(!ui.transcribe.checked || !Speech) return;
    try {
      const r=new Speech();
      recognition=r;r.lang='en-IN';r.continuous=true;r.interimResults=false;
      r.onresult=e=>{
        if(id!==generation || !['recording','stopping','review'].includes(state)) return;
        for(let i=e.resultIndex;i<e.results.length;i++) if(e.results[i].isFinal) speechText+=(speechText?' ':'')+e.results[i][0].transcript.trim();
        // Do not overwrite user edits after the take has been finalized.
        if(!transcriptEdited) {ui.transcript.value=speechText;updateMetrics();}
      };
      r.onerror=()=>{if(id===generation && state==='recording')status('Recording locally. Browser transcription unavailable; type the transcript after listening.');};
      r.onend=()=>{if(recognition===r)recognition=null;};
      // Browser recognition may process audio on its own service; user opted in above.
      r.start();
    } catch {status('Recording locally. Browser transcription could not start; type the transcript after listening.');}
  }
  async function start(){
    if(!supported||['requesting','recording','stopping'].includes(state))return;
    if(state==='review' && !window.confirm('Replace this unsaved recording and its transcript?'))return;
    const consent=ui.transcribe.checked;
    reset();
    ui.transcribe.checked=consent;
    const id=++generation;
    setState('requesting');
    status('Waiting for microphone permission…');
    try {
      const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      if(id!==generation){release(stream);return;}
      media=stream;
      recorder=new MediaRecorder(stream);
      const take=recorder;
      take.ondataavailable=e=>{if(id===generation&&e.data?.size)chunks.push(e.data);};
      take.onstop=()=>{
        if(id!==generation)return;
        clearInterval(timer);timer=null;release(stream);media=null;
        const blob=new Blob(chunks,{type:take.mimeType||chunks[0]?.type||'audio/webm'});
        if(blob.size){audioUrl=URL.createObjectURL(blob);ui.audio.src=audioUrl;ui.audio.hidden=false;}
        if(!transcriptEdited) ui.transcript.value=speechText;
        setState('review');updateMetrics();
        status(blob.size?'Recording complete. Listen back, edit your transcript and use it as your answer.':'No playable audio captured. Try again or type what you said.');
      };
      take.onerror=()=>{if(id===generation){reset('Recording failed. Check your microphone and try again.');}};
      take.start();
      started=performance.now();seconds=0;
      setState('recording');updateTime();
      status('Recording locally. Speak naturally, then press Stop.');
      initializeRecognition(id,stream);
      timer=setInterval(()=>{
        if(id!==generation||state!=='recording')return;
        seconds=Math.floor((performance.now()-started)/1000);updateTime();
        if(seconds>=MAX_SECONDS)stop();
      },200);
    } catch(e) {
      if(id!==generation)return;
      const denied=e?.name==='NotAllowedError'||e?.name==='SecurityError';
      reset(denied?'Microphone permission was denied. Allow access in browser settings, then try again; typing still works.':'Microphone unavailable. Check your audio device or type your answer instead.');
    }
  }
  function stop(){
    if(state==='requesting'){reset('Microphone request canceled. Try again whenever ready.');return;}
    if(state!=='recording')return;
    seconds=Math.max(1,Math.round((performance.now()-started)/1000));updateTime();
    clearInterval(timer);timer=null;
    setState('stopping');status('Finishing recording…');
    stopRecognition(false);
    const id=generation;
    try {recorder.stop();}catch{reset('Could not finish recording; try again.');}
    setTimeout(()=>{if(id===generation && state==='stopping')reset('Recording could not be finalized. Microphone released; try again.');},3000);
    // Stopping the recorder finalizes its data before tracks are released in onstop.
  }
  ui.start.addEventListener('click',start);
  ui.stop.addEventListener('click',stop);
  ui.target.addEventListener('change',updateTime);
  ui.discard.addEventListener('click',()=>{reset('Recording discarded. Start a new take whenever you are ready.');ui.start.focus();});
  ui.transcript.addEventListener('input',()=>{transcriptEdited=true;updateMetrics();});
  ui.insert.addEventListener('click',()=>{
    const answer=$('answerInput'), value=ui.transcript.value.trim();
    if(!value)return;
    if(answer.value.trim()&&answer.value.trim()!==value&&!window.confirm('Replace the existing typed answer with this transcript?'))return;
    answer.value=value;
    answer.dispatchEvent(new Event('input',{bubbles:true}));
    answer.focus();status('Transcript inserted. Edit it below or check your answer.');
  });
  ui.prompt.addEventListener('click',()=>{
    if(!('speechSynthesis' in window))return;
    window.speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance($('qPrompt').textContent);
    utterance.lang=/[\u0900-\u097F]/.test(utterance.text)?'hi-IN':'en-IN';utterance.rate=.9;
    window.speechSynthesis.speak(utterance);
  });
  ui.transcribe.addEventListener('change',()=>{
    if(ui.transcribe.checked)status('Optional browser transcription enabled. Your browser may send audio to its speech service.');
    else status('Transcription off. Your recording stays in this page.');
  });
  if(!Speech)ui.privacy.textContent='Browser transcription is not available here. Record locally and type your transcript after listening. Changing questions or views discards the recording. No audio is sent to Aangan.';
  window.addEventListener('pagehide',()=>reset());
  window.aanganSpeaking={reset};
  reset();
})();
