'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const api=require('../aangan/assessment-lab.js');
test('honest metrics use edited transcript and real known duration only',()=>{
 const text='Um I am agree. I I have went to the lab.';
 const a=api.analyze(text,30,true);
 assert.equal(a.count,11);assert.equal(a.fillers,1);assert.equal(a.wpm,22);assert.equal(a.seconds,30);
 assert.equal(a.corrections.length,2);assert.equal(a.repeats[0].original,'I I');
 assert.equal(api.analyze(text,30,false).wpm,null);
 assert.equal(api.analyze(text,null,true).seconds,null);
 assert.equal(api.analyze(text,4,true).wpm,null);
 assert.equal(api.analyze(text,30,true,'writing').fillers,null);
 assert.equal(api.analyze(text,30,true,'writing').wpm,null);
 assert.equal(api.analyze('',60,true).fillers,null);
 const mixed=api.analyze('कल मैंने दो सवाल पूछे',15,true);assert.equal(mixed.count,5);
});
test('marked transcript is escaped and includes exact evidence',()=>{
 const value='<img onerror=x> I am agree.';
 const result=api.analyze(value,10,true);
 const html=api.markedText(value,result.marks);
 assert.match(html,/&lt;img/);assert.ok(!html.includes('<img'));assert.match(html,/<mark class="al-mark al-correction">I am agree<\/mark>/);
 assert.equal(api.markedText('hi',[{kind:'" onclick="evil',start:0,end:2}]),'hi');
});
test('original speaking, IELTS timed tasks, role-specific and writing task sets',()=>{
 assert.equal(api.tasksFor('level').length,7);assert.deepEqual(api.tasksFor('level').slice(-3).map(x=>x.stimulus),['reading','picture','listening']);assert.deepEqual(api.wordMatch('One two three','one two four'),{referenceWords:3,edits:1,similarity:67});assert.equal(api.tests.length,8);assert.equal(api.descriptors.length,6);
 for(const set of ['Campus and learning','Travel and community','Technology and work']){
  const q=api.tasksFor('ielts',set);assert.equal(q.length,6);assert.deepEqual(q.filter(x=>x.prep).map(x=>[x.prep,x.secs]),[[60,120]]);
  assert.ok(q[0].part.startsWith('PART 1')&&q[5].part.startsWith('PART 3'));
 }
 const w=api.tasksFor('writing','General Training · workplace');assert.deepEqual(w.map(x=>[x.target,x.secs]),[[150,1200],[250,2400]]);
 assert.match(api.tasksFor('interview','ECE / semiconductor')[0].prompt,/electronics project/);
 assert.match(api.tasksFor('interview','Business / data analyst')[0].prompt,/monthly sales/);
 assert.equal(api.tasksFor('analyzer','', 'my speech',999)[0].secs,600);assert.equal(api.tasksFor('analyzer','', 'my speech',1)[0].secs,60);
});
test('weighted overall pace excludes unconfirmed and writing responses',()=>{
 const a=[{kind:'speech',metrics:api.analyze('one two three four',10,true)},{kind:'speech',metrics:api.analyze('one two',20,true)},{kind:'speech',metrics:api.analyze('one two three',10,false)},{kind:'writing',metrics:api.analyze('one two',null,false,'writing')}];
 const r=api.aggregate(a);assert.equal(r.words,11);assert.equal(r.seconds,40);assert.equal(r.wpm,12);assert.equal(r.pacedTasks,2);
});
test('local report fresh-mutates scoped field, preserves unrelated Academy data, idempotent',()=>{
 let value=JSON.stringify({profile:{name:'Synthetic'},events:[{id:'old'}],mistakes:[{id:'keep'}],daily:{progress:5},speechLab:{flag:true,history:[]}});
 global.localStorage={getItem:()=>value,setItem:(k,v)=>{assert.equal(k,'aangan.academy.v1');value=v}};
 const record={id:'new',mode:'ielts',at:Date.now(),recordedSeconds:11.2,summary:{answered:1,words:21,seconds:40,wpm:30},answers:[]};
 assert.equal(api.commitRecord(record),true);let s=JSON.parse(value);assert.equal(s.profile.name,'Synthetic');assert.equal(s.mistakes[0].id,'keep');assert.equal(s.daily.progress,5);assert.equal(s.speechLab.flag,true);assert.equal(s.events[1].seconds,11);
 assert.equal(api.commitRecord(record),false);assert.equal(JSON.parse(value).events.length,2);
 s.daily.progress=6;value=JSON.stringify(s);
 assert.ok(api.commitRecord({...record,id:'new2'}));assert.equal(JSON.parse(value).daily.progress,6);
 delete global.localStorage;
});
