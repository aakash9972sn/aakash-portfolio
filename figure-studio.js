'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 const form=$('figure-form'),status=$('figure-status'),ref=$('figure-reference'),preview=$('figure-preview'),dl=$('figure-download'),promptInput=$('figure-prompt');
 const presets=[...document.querySelectorAll('[data-preset]')];
 const blockInputs=[1,2,3].map(n=>$('block-label-'+n));
 const clearRef=$('figure-clear-reference');
 const validTypes=['image/png','image/jpeg','image/webp'];
 let resultUrl=null, busy=false;
 function report(message,kind='info'){status.textContent=message;status.dataset.kind=kind}
 function updateCount(){$('figure-count').textContent=promptInput.value.length+' / 1000'}
 function setBusy(value){
  busy=value;
  preview.setAttribute('aria-busy',String(value));form.setAttribute('aria-busy',String(value));
  for(const control of [$('figure-submit'),$('figure-template'),promptInput,ref,clearRef,...presets,...blockInputs])control.disabled=value;
  dl.disabled=value||!resultUrl;
  $('figure-submit').querySelector('span').textContent=value?'Generating…':'Generate / edit with Gemini';
 }
 function bytesAsData(file){
  return new Promise((resolve,reject)=>{
   const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Could not read image.'));
   reader.readAsDataURL(file);
  });
 }
 function show(url,caption,kind){
  resultUrl=url;
  const img=document.createElement('img');img.alt=caption||'Generated educational diagram';img.src=url;
  preview.replaceChildren(img);$('figure-caption').textContent=caption||'Figure preview';
  $('figure-kind').textContent=kind;dl.disabled=busy;
 }
 function checkReference(){
  const file=ref.files?.[0];clearRef.hidden=!file;
  return !file||(validTypes.includes(file.type)&&file.size<=5*1024*1024);
 }
 ref.addEventListener('change',()=>{
  if(!checkReference()){report('Choose PNG, JPEG or WebP images up to 5 MB.','error');return;}
  if(ref.files?.length)report('Reference attached. Only the Gemini workflow uploads this file.');
 });
 clearRef.addEventListener('click',()=>{ref.value='';checkReference();report('Reference cleared.');ref.focus()});
 async function submit(event){
  event.preventDefault();if(busy)return;
  const prompt=promptInput.value.trim();
  if(prompt.length<8){report('Please enter a descriptive prompt of at least 8 characters.','error');promptInput.focus();return;}
  const file=ref.files?.[0];
  if(!checkReference()){report('Use PNG, JPEG or WebP images up to 5 MB.','error');ref.focus();return;}
  setBusy(true);report('Requesting image from the configured Gemini backend…');
  try{
   const response=await fetch((window.API_BASE_URL||'')+'/api/ai/image',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({prompt,referenceDataUrl:file?await bytesAsData(file):null}),
    signal:AbortSignal.timeout(95000)
   });
   const body=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(body.error||'Image generation is not available.');
   if(!/^data:image\/(?:png|jpeg|webp);base64,/.test(body.imageDataUrl||''))throw Error('Image API did not return a valid image.');
   show(body.imageDataUrl,'AI-generated or AI-edited illustration. Review scientific accuracy.','Gemini output');
   report('Image generated. Review and download when ready.','success');
  }catch(e){
   report((e.name==='TimeoutError'?'Image request timed out.':(e.message||'Image generation unavailable.'))+' The local template remains available.','error');
  }finally{setBusy(false)}
 }
 form.addEventListener('submit',submit);
 promptInput.addEventListener('input',()=>{updateCount();presets.forEach(b=>b.setAttribute('aria-pressed','false'))});
 presets.forEach(b=>{
  b.setAttribute('aria-pressed','false');
  b.addEventListener('click',()=>{
   promptInput.value=b.dataset.preset;updateCount();
   const labels=b.dataset.blocks.split('|');blockInputs.forEach((input,i)=>input.value=labels[i]||'');
   presets.forEach(p=>p.setAttribute('aria-pressed',String(p===b)));
   report('Example loaded. Edit the prompt or block labels to fit your figure.');
  });
 });
 function template(){
  if(busy)return;
  const labels=blockInputs.map((input,i)=>input.value.trim()||['Input','Processing','Output'][i]);
  const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,1280,720);
  ctx.fillStyle='#132b49';ctx.font='bold 39px sans-serif';ctx.textAlign='center';
  ctx.fillText('Illustrative block diagram',640,89);
  ctx.fillStyle='#4d6785';ctx.font='22px sans-serif';ctx.fillText('A local layout template · verify connections',640,130);
  ctx.strokeStyle='#2566a7';ctx.lineWidth=4;
  const positions=[120,490,860];
  labels.forEach((word,i)=>{
   const x=positions[i];
   ctx.fillStyle='#edf5ff';ctx.beginPath();ctx.roundRect(x,277,300,147,14);ctx.fill();ctx.stroke();
   ctx.fillStyle='#112b49';ctx.font='bold 28px sans-serif';
   ctx.fillText(word,x+150,357,266);
   if(i<2){ctx.beginPath();ctx.moveTo(x+312,350);ctx.lineTo(x+355,350);ctx.lineTo(x+342,339);ctx.moveTo(x+355,350);ctx.lineTo(x+342,361);ctx.stroke()}
  });
  ctx.font='22px sans-serif';ctx.fillStyle='#526d8b';ctx.fillText('Template only — not a verified electrical schematic',640,594);
  show(canvas.toDataURL('image/png'),'Offline illustrative template with three editable blocks; not a verified schematic.','Offline template · 1280 × 720');
  report('Offline template created locally. No AI request or upload.','success');
 }
 $('figure-template').addEventListener('click',template);
 dl.addEventListener('click',()=>{
  if(busy||!resultUrl)return;
  const img=new Image();img.onload=()=>{
   const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   canvas.getContext('2d').drawImage(img,0,0);
   const a=document.createElement('a');a.download='aakash-figure-'+Date.now()+'.png';a.href=canvas.toDataURL('image/png');a.click();
  };
  img.onerror=()=>report('Could not prepare PNG. Try generating a new figure.','error');
  img.src=resultUrl;
 });
 updateCount();
})();
