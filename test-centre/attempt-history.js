/* Device attempt history: read existing rows, preserve exact review identity.
 * The account panel remains the separate existing cloud-history entry point.
 * No new storage keys, inference calls or scoring calculations. */
(function(root,factory){
  const api=factory();
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.TestCentreHistory=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const HISTORY='tclab.analysis.history.v1';
  const PAGE_SIZE=6;
  const num=value=>typeof value==='number'&&Number.isFinite(value)?value:
    typeof value==='string'&&value.trim()&&Number.isFinite(Number(value))?Number(value):null;
  const label=value=>typeof value==='string'?value:'';
  function readRows(storage){
    try{
      const value=storage.getItem(HISTORY);
      if(value==null)return {ok:true,rows:[]};
      const rows=JSON.parse(value);
      return Array.isArray(rows)?{ok:true,rows}:{ok:false,rows:[]};
    }catch{return {ok:false,rows:[]}}
  }
  function trackMatches(row,track){
    const exam=row.examId||'',subject=row.subjectId||'';
    if(!track)return true;
    if(track==='gate-ee'||track==='gate-cs')return exam==='gate'&&subject===track;
    if(track==='gate')return exam==='gate'&&!['gate-ee','gate-cs'].includes(subject);
    if(track==='cuet-pg')return ['cuet-pg','cucet'].includes(exam);
    return exam===track;
  }
  function scopeRows(rows,owner,track){
    return rows.filter(row=>row&&typeof row==='object'&&(row.ownerUid||null)===(owner||null)&&trackMatches(row,track)&&num(row.at)!==null);
  }
  function kind(row){return ['paper','topic','unit'].includes(row.gate?.mode)?row.gate.mode:'test'}
  function filterRows(rows,{query='',mode='',order='newest'}={}){
    const q=query.trim().toLowerCase();
    return rows.filter(row=>(!mode||kind(row)===mode)&&(!q||[row.title,row.testId,row.subject,row.exam,row.gate?.year].map(label).join(' ').toLowerCase().includes(q)))
      .slice().sort((a,b)=>order==='oldest'?num(a.at)-num(b.at):num(b.at)-num(a.at));
  }
  function readJSON(storage,key){try{return JSON.parse(storage.getItem(key))}catch{return null}}
  function reviewInfo(row,storage){
    const owner=row.ownerUid||null;
    const mode=label(row.gate?.mode),set=label(row.gate?.set),year=label(row.gate?.year),attempt=label(row.gate?.attempt);
    const captured={score:num(row.score),total:num(row.total)};
    if(row.gate){
      if(!['paper','topic','unit'].includes(mode)||!set||!attempt)return {...captured,reason:'Attempt details were not retained.'};
      const parts=[mode,set,mode==='paper'?'':year];
      if(owner)parts.push(owner);
      const saved=readJSON(storage,'tclab.gate.attempt.v1.'+JSON.stringify(parts)+'.'+attempt);
      if(!saved?.finished||saved.id!==attempt||!Number.isInteger(saved.current)||!saved.responses||!saved.flags)return {...captured,reason:'Saved responses are unavailable on this device.'};
      return {...captured,href:'gate-test.html?'+new URLSearchParams({mode,set,year,attempt}),action:'Review this attempt'};
    }
    const id=label(row.testId);
    const result=id?readJSON(storage,'tclab.result.'+id):null;
    // A latest result is not a historical snapshot. Never route an older row to
    // a different attempt, even if a newer result has the same test ID.
    const exact=result&&result.testId===id&&num(result.at)===num(row.at)&&Array.isArray(result.responses)&&result.topics;
    if(exact)return {score:captured.score??num(result.score),total:captured.total??num(result.total),href:'#/r/'+encodeURIComponent(id),action:'Review this attempt'};
    return {...captured,reason:'Only the saved summary remains; the original responses are not available.'};
  }
  const kinds={paper:'Full paper',topic:'Topic practice',unit:'Unit practice',test:'Practice test'};
  const states=new WeakMap();
  function render(host,track,owner,storage){
    if(!host)return {count:0,ok:false};
    if(!storage){try{storage=window.localStorage}catch{storage={getItem(){throw new Error('Storage unavailable')}}}}
    const identity=JSON.stringify([track||'',owner||null]);
    let state=states.get(host);
    if(!state||state.identity!==identity){state={identity,query:'',mode:'',order:'newest',page:0};states.set(host,state)}
    const doc=host.ownerDocument;
    const make=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el};
    const data=readRows(storage);
    const rows=scopeRows(data.rows,owner,track);
    const hint=host.closest('details')?.querySelector('.history-hint');
    if(hint)hint.textContent=!data.ok?'History unavailable':rows.length?rows.length+' saved attempt'+(rows.length===1?'':'s'):'No saved attempts yet';
    const kindOptions=[...new Set(rows.map(kind))];
    if(state.mode&&!kindOptions.includes(state.mode))state.mode='';
    host.replaceChildren();
    const note=make('p','history-scope-note','Saved summaries on this device for '+(owner?'this account':'guest practice')+(track?' and selected exam.':' across exam tracks.')+' Cloud history is available from My Results after sign-in.');
    host.append(note);
    const controls=make('div','history-filters');
    const searchLabel=make('label',null,'Search attempts');
    const search=make('input');search.type='search';search.placeholder='Test, subject or year';search.value=state.query;searchLabel.append(search);
    const modeLabel=make('label',null,'Practice type');
    const modeSelect=make('select');modeSelect.add(new Option('All types',''));
    for(const v of kindOptions)modeSelect.add(new Option(kinds[v],v));
    modeSelect.value=state.mode;modeLabel.append(modeSelect);
    const sortLabel=make('label',null,'Date order');
    const sort=make('select');sort.add(new Option('Newest first','newest'));sort.add(new Option('Oldest first','oldest'));sort.value=state.order;sortLabel.append(sort);
    controls.append(searchLabel,modeLabel,sortLabel);controls.hidden=!data.ok||!rows.length;
    const statusRow=make('div','history-status-row');
    const status=make('p','history-count');status.setAttribute('role','status');status.setAttribute('tabindex','-1');
    const reset=make('button','catalog-reset','Clear filters');reset.type='button';
    statusRow.append(status,reset);reset.hidden=!data.ok||!rows.length;
    const list=make('div','history-card-list');list.setAttribute('aria-label','Saved attempts');
    const pagination=make('nav','history-pagination');pagination.setAttribute('aria-label','Attempt history pages');
    const previous=make('button','catalog-reset','Previous');previous.type='button';
    const pageText=make('span');const next=make('button','catalog-reset','Next');next.type='button';
    pagination.append(previous,pageText,next);
    host.append(controls,statusRow,list,pagination);
    const detailsTable=(name,values)=>{
      if(!values||typeof values!=='object'||Array.isArray(values)||!Object.keys(values).length)return null;
      const details=make('details','history-breakdown');details.append(make('summary',null,name));
      const wrap=make('div','history-table-wrap');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',name);
      const table=make('table');const caption=make('caption',null,name);table.append(caption);
      const thead=table.createTHead().insertRow();
      for(const h of ['Unit / topic','Correct','Wrong','Skipped','Excluded']){const th=make('th',null,h);th.scope='col';thead.append(th)}
      const tbody=table.createTBody();
      for(const [word,value] of Object.entries(values)){
        const tr=tbody.insertRow(),th=make('th',null,word);th.scope='row';tr.append(th);
        for(const field of ['correct','wrong','skipped','excluded'])tr.insertCell().textContent=String(num(value?.[field]??(field==='skipped'?value?.unattempted:null))??'—');
      }
      wrap.append(table);details.append(wrap);return details;
    };
    function card(row){
      const info=reviewInfo(row,storage);
      const article=make('article','history-card');
      const header=make('div','history-card-head');
      const heading=make('div');
      heading.append(make('span','history-kind',kinds[kind(row)]),make('h4',null,row.title||row.testId||'Untitled test'));
      if(row.subject)heading.append(make('p','history-subject',row.subject));
      const date=new Date(num(row.at));const time=make('time','history-date',Number.isFinite(date.getTime())?date.toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):'Date not retained');
      if(Number.isFinite(date.getTime()))time.dateTime=date.toISOString();
      header.append(heading,time);article.append(header);
      const numbers=make('dl','history-metrics');
      const score=info.score!==null&&info.total!==null?info.score+' / '+info.total:'Not retained';
      const pairs=[['Score',score],['Accuracy',num(row.accuracy)===null?'Not retained':num(row.accuracy)+'%'],['Correct',num(row.correct)??'—'],['Wrong',num(row.wrong)??'—'],['Skipped',num(row.unattempted)??'—']];
      if(num(row.excluded)>0)pairs.push(['Excluded',num(row.excluded)]);
      for(const [name,value] of pairs){const el=make('div');el.append(make('dt',null,name),make('dd',null,value));numbers.append(el)}
      article.append(numbers);
      const footer=make('div','history-card-footer');
      if(info.href){const link=make('a','history-review-link',info.action);link.href=info.href;footer.append(link)}
      else {footer.append(make('span','history-summary-only','Summary only'),make('p',null,info.reason))}
      article.append(footer);
      const detail=make('div','history-details');
      for(const [name,values] of [['Unit-wise performance',row.unitStats],['Topic-wise performance',row.topicStats]]){const el=detailsTable(name,values);if(el)detail.append(el)}
      if(detail.children.length)article.append(detail);
      return article;
    }
    function refresh(){
      const visible=filterRows(rows,state);
      const pages=Math.max(1,Math.ceil(visible.length/PAGE_SIZE));
      state.page=Math.max(0,Math.min(state.page,pages-1));
      const start=state.page*PAGE_SIZE;
      const shown=visible.slice(start,start+PAGE_SIZE);
      list.replaceChildren();
      reset.disabled=!(state.query||state.mode||state.order!=='newest');
      status.textContent=data.ok?(visible.length?'Showing '+(start+1)+'–'+(start+shown.length)+' of '+visible.length+' matching saved attempt'+(visible.length===1?'':'s')+' ('+rows.length+' total)':'0 matching saved attempts ('+rows.length+' total)'):'Saved history could not be read.';
      if(!data.ok||!shown.length){
        const empty=make('div','history-empty');
        const title=!data.ok?'History unavailable':!rows.length?'No saved attempts yet':'No matching attempts';
        empty.append(make('strong',null,title),make('p',null,!data.ok?'Try again. Existing records have not been changed.':!rows.length?'Submitted tests will appear here when saved on this device.':'Try a different test, subject or practice type.'));
        if(!data.ok||rows.length){
          const action=make('button','catalog-reset',!data.ok?'Retry history':'Clear filters');action.type='button';
          action.addEventListener('click',()=>{if(!data.ok)render(host,track,owner,storage);else{clear();search.focus()}});
          empty.append(action);
        }
        list.append(empty);
      }else list.append(...shown.map(card));
      pagination.hidden=pages<=1;
      pageText.textContent='Page '+(state.page+1)+' of '+pages;
      previous.disabled=state.page===0;next.disabled=state.page+1>=pages;
    }
    function clear(){state.query='';state.mode='';state.order='newest';state.page=0;search.value='';modeSelect.value='';sort.value='newest';refresh()}
    reset.addEventListener('click',()=>{clear();search.focus()});
    search.addEventListener('input',()=>{state.query=search.value;state.page=0;refresh()});
    modeSelect.addEventListener('change',()=>{state.mode=modeSelect.value;state.page=0;refresh()});
    sort.addEventListener('change',()=>{state.order=sort.value;state.page=0;refresh()});
    previous.addEventListener('click',()=>{state.page--;refresh();status.focus({preventScroll:true})});
    next.addEventListener('click',()=>{state.page++;refresh();status.focus({preventScroll:true})});
    refresh();
    return {count:rows.length,ok:data.ok};
  }
  return {readRows,scopeRows,filterRows,reviewInfo,kind,render};
});
