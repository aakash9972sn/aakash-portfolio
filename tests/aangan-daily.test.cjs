'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../aangan/daily-content.js');require('../aangan/daily.js');
const L=global.AanganDailyContent,D=global.AanganDailyLogic;
const empty=()=>({lessons:{},days:{}});
const day=86400000,t=Date.UTC(2027,0,1);
test('original lessons cover levels, build target sentences and can recognise example pattern',()=>{
 assert.ok(L.length>=12);
 assert.deepEqual([...new Set(L.map(l=>l.level))],['A1','A2','B1','B2','C1']);
 assert.equal(new Set(L.map(l=>l.id)).size,L.length);
 for(const l of L){
  assert.equal(l.translations.length,2);
  assert.ok(l.listenOptions[l.answer]);
  assert.deepEqual(D.normalise(l.model).split(' ').sort(),l.jumble.map(D.normalise).sort());
  assert.match(l.example,new RegExp(l.target,'i'));
  for(const a of l.translations)assert.ok(D.matches(a.answers[0],a.answers));
 }
});
test('accepted variants allow punctuation and safe contractions but reject unrelated text',()=>{
 assert.ok(D.matches(" I’m a student!  ",['I am a student']));
 assert.ok(D.matches("We'll study in the evening.",['We will study in the evening']));
 assert.ok(D.matches('Yesterday, I went to college.',['Yesterday I went to college']));
 assert.equal(D.matches('I am an engineer',['I am a student']),false);
 assert.equal(D.matches('', ['']),false);
});
test('review intervals 1/2/4/7/14/30 are anchored and early repeat does not advance, late review spaces out',()=>{
 let s=D.nextState(null,t,2);assert.equal(s.due,t+day);assert.equal(s.reviewIndex,0);
 let early=D.nextState(s,t+1000,0);assert.equal(early.reviewIndex,0);assert.equal(early.due,s.due);
 for(let i=0;i<D.OFFSETS.length;i++){
  s=D.nextState(s,t+D.OFFSETS[i]*day,0);
  assert.equal(s.reviewIndex,i+1);assert.equal(s.due,i+1===D.OFFSETS.length?null:t+D.OFFSETS[i+1]*day);
 }
 const late=D.nextState(D.nextState(null,t,0),t+9*day,0);assert.equal(late.due,t+10*day);
});
test('recommend starts at profile level, prioritises due lesson and missed pattern',()=>{
 assert.equal(D.recommend(L,empty(),{level:'B2'},t).lesson.level,'B2');
 assert.equal(D.recommend(L,empty(),{level:'C2'},t).lesson.level,'C1');
 const d=empty();d.lessons.past=D.nextState(null,t-day,1);
 assert.equal(D.recommend(L,d,{level:'A1'},t).lesson.id,'past');
 const weak=empty();weak.lessons.compare={last:t-2*day,lastMisses:3,due:t+day};
 assert.equal(D.recommend(L,weak,{level:'A1'},t).lesson.id,'compare');
});
test('completion appends fresh state without overwriting other keys, legacy events or mistakes',()=>{
 const record={profile:{name:'Fixture'},events:[{id:'legacy'}],mistakes:[{id:1}],words:[{id:2}],other:'keep'};
 const result=D.finish({record,daily:empty()},L[0],{elapsed:120000,attempts:3,matched:2,misses:1},t,'2027-01-01');
 assert.equal(result.profile.name,'Fixture');assert.equal(result.other,'keep');
 assert.deepEqual(result.mistakes,[{id:1}]);assert.deepEqual(result.words,[{id:2}]);
 assert.equal(result.events[0].id,'legacy');assert.equal(result.events[1].type,'daily-lesson');
 assert.deepEqual(result.daily.days['2027-01-01'],{count:1,minutes:2,attempts:3,matched:2});
 assert.equal(result.daily.lessons.introduce.due,t+day);
});
