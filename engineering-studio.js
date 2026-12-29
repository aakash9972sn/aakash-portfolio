'use strict';
function parseEngineeringUID(value) {
  const bytes = value.trim().split(/\s+/);
  if (![4,7,10].includes(bytes.length) || bytes.some(byte => !/^[0-9a-f]{2}$/i.test(byte))) throw new RangeError('Enter 4, 7 or 10 two-digit hexadecimal bytes (00–FF).');
  return bytes.map(byte => byte.toUpperCase());
}
function compareEngineeringUID(registered, presented) {
  const a=parseEngineeringUID(registered), b=parseEngineeringUID(presented);
  return {a,b,lengthMatch:a.length===b.length,match:a.length===b.length&&a.every((byte,i)=>byte===b[i])};
}
function illustrativeScan(time,direction,status='ACCEPTED'){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!['IN','OUT'].includes(direction)||!['ACCEPTED','REVOKED'].includes(status))throw new RangeError('Choose a valid time, direction and status.');
  return {time:'2026-11-16T'+time+':00+05:30',direction,status,person:'P001'};
}
document.addEventListener('DOMContentLoaded',()=>{
  const el=id=>document.getElementById(id);
  const hub=document.querySelector('.engineering-hub .eng-actions'),assistant=document.querySelector('aakash-assistant');
  if(hub&&assistant)hub.append(assistant);
  const uid=el('eng-uid-form');
  if(uid){
    function renderUID(){
      const result=el('eng-uid-result'), grid=el('eng-uid-bits');grid.replaceChildren();
      try{
        const r=compareEngineeringUID(el('eng-uid-registered').value,el('eng-uid-presented').value);
        result.textContent=r.match?'REGISTERED · Green LED · accepted UID':r.lengthMatch?'UNREGISTERED · Red LED · one or more bytes differ':'UNREGISTERED · Red LED · UID length mismatch';
        if(!r.lengthMatch)return;
        grid.replaceChildren(...r.a.map((byte,i)=>{const n=document.createElement('span');n.dataset.match=String(byte===r.b[i]);n.textContent='Byte '+(i+1)+': '+byte+' / '+r.b[i];return n;}));
      }catch(error){result.textContent=error.message;}
    }
    uid.addEventListener('submit',e=>{e.preventDefault();renderUID();});
    el('eng-uid-mismatch').addEventListener('click',()=>{el('eng-uid-registered').value='04 A1 B2 C3';el('eng-uid-presented').value='04 A1 B2 C4';renderUID();});
    el('eng-uid-long').addEventListener('click',()=>{el('eng-uid-registered').value='04 A1 B2 C3';el('eng-uid-presented').value='04 A1 B2 C3 01 02 03';renderUID();});
    uid.addEventListener('reset',()=>setTimeout(renderUID,0));
    renderUID();
  }
  const eventsForm=el('eng-event-form');
  if(eventsForm && typeof analyzeAttendance==='function'){
    let records=[];
    function renderEvents(){
      const r=analyzeAttendance(records,'2026-11-16T00:00:00+05:30','2026-11-17T00:00:00+05:30');
      for(const [id,n] of Object.entries({minutes:r.minutes,visits:r.sessions,flags:r.flags,rejected:r.rejected}))el('eng-event-'+id).textContent=String(n);
      const sorted=records.map((event,index)=>({event,index})).sort((a,b)=>Date.parse(a.event.time)-Date.parse(b.event.time));
      el('eng-event-rows').replaceChildren(...sorted.map(({event,index})=>{
        const tr=document.createElement('tr');
        [event.time.slice(11,16),event.direction,event.status].forEach(value=>{const td=document.createElement('td');td.textContent=value;tr.append(td);});
        const td=document.createElement('td'),remove=document.createElement('button');
        remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove '+event.direction+' scan at '+event.time.slice(11,16));remove.addEventListener('click',()=>{records.splice(index,1);renderEvents();});td.append(remove);tr.append(td);return tr;
      }));
      el('eng-event-note').textContent=records.length?records.length+' illustrative scans · chronological event order · incomplete and ambiguous visits excluded from confirmed duration.':'No scans. Add a scan to begin.';
    }
    eventsForm.addEventListener('submit',e=>{e.preventDefault();if(records.length>=64){el('eng-event-note').textContent='Maximum 64 illustrative scans. Remove a scan first.';return;}try{records.push(illustrativeScan(el('eng-event-time').value,el('eng-event-dir').value,el('eng-event-status').value));renderEvents();}catch(error){el('eng-event-note').textContent=error.message;}});
    el('eng-event-reset').addEventListener('click',()=>{records=[];renderEvents();});
    el('eng-event-example').addEventListener('click',()=>{records=[illustrativeScan('09:00','IN'),illustrativeScan('12:00','OUT'),illustrativeScan('13:00','IN'),illustrativeScan('17:00','OUT')];renderEvents();});
    renderEvents();
  }
  const bias=el('eng-bias-reset');if(bias)bias.addEventListener('click',()=>{for(const [id,value] of [['calc-vcc',20],['calc-ic',10],['calc-beta',100]]){const input=el(id);input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));}});
  const review=el('eng-review-progress');if(review){const boxes=[...document.querySelectorAll('.eng-check-items input')];function updateReview(){const count=boxes.filter(b=>b.checked).length;review.value=count;el('eng-review-status').textContent=count+' / '+boxes.length+' reviewed';}boxes.forEach(b=>b.addEventListener('change',updateReview));el('eng-review-reset').addEventListener('click',()=>{boxes.forEach(b=>{b.checked=false;});updateReview();});updateReview();}
  const copy=el('eng-vector-copy');if(copy){
    const vector=()=>el('vector').textContent,valid=()=>el('error').textContent==='';const status=el('eng-vector-status');
    copy.addEventListener('click',async()=>{if(!valid()){status.textContent='Enter valid operands first.';return;}try{await navigator.clipboard.writeText(vector());status.textContent='Test vector copied.';}catch{status.textContent='Clipboard unavailable. Select the vector and copy it manually.';}});
    el('eng-vector-download').addEventListener('click',()=>{if(!valid()){status.textContent='Enter valid operands first.';return;}const url=URL.createObjectURL(new Blob(['// Illustrative testbench stimulus, not a complete testbench.\n'+vector()+'\n'],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='signed-adder-vector.sv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Test vector downloaded.';});
  }
});
