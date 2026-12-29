const assert=require('node:assert/strict');
const test=require('node:test');
const {readRows,scopeRows,filterRows,reviewInfo,kind}=require('../test-centre/attempt-history.js');
const H='tclab.analysis.history.v1';
const storage=(data={})=>({getItem:k=>data[k]===undefined?null:JSON.stringify(data[k])});
const base={testId:'gate-a',at:100,title:'Electronics 2026',examId:'gate',subjectId:'gate-ec',ownerUid:null,score:-.33,total:100,gate:{mode:'paper',set:'EC2026',year:'2026',attempt:'a'}};
test('history scopes real rows to selected owner and branch; filters are non-mutating',()=>{
 const source=[base,{...base,ownerUid:'other',at:200},{...base,subjectId:'gate-ee',at:300},{...base,title:'Signals topic',at:90,gate:{mode:'topic'}},{...base,examId:'neet',at:110}];
 const scoped=scopeRows(source,null,'gate');
 assert.deepEqual(scoped,[source[0],source[3]]);
 assert.deepEqual(scopeRows(source,'other','gate'),[source[1]]);
 assert.deepEqual(scopeRows(source,null,'gate-ee'),[source[2]]);
 assert.deepEqual(filterRows(scoped,{query:'signals',mode:'topic'}),[source[3]]);
 assert.deepEqual(filterRows(scoped,{order:'oldest'}),[source[3],source[0]]);
 assert.equal(kind(source[3]),'topic');
 assert.equal(source[0],base);
});
test('GATE history offers only exact finished local snapshots for the scoped owner',()=>{
 const prefix='tclab.gate.attempt.v1.';
 const key=prefix+JSON.stringify(['paper','EC2026',''])+'.a';
 assert.equal(reviewInfo(base,storage()).href,undefined);
 assert.match(reviewInfo(base,storage()).reason,/unavailable/);
 const info=reviewInfo(base,storage({[key]:{finished:true,id:'a',current:0,responses:{},flags:{}}}));
 assert.match(info.href,/gate-test.html\?mode=paper&set=EC2026&year=2026&attempt=a/);
 assert.equal(info.score,-.33);
 assert.equal(reviewInfo({...base,ownerUid:'student'},storage({[key]:{finished:true,id:'a',current:0,responses:{},flags:{}}})).href,undefined);
 assert.equal(reviewInfo(base,storage({[key]:{finished:true,id:'different',current:0,responses:{},flags:{}}})).href,undefined);
 assert.equal(reviewInfo(base,storage({[key]:{finished:false,id:'a',current:0,responses:{},flags:{}}})).href,undefined);
});
test('generic attempt never links a different date or guesses missing score',()=>{
 const row={testId:'neet-bio-repro',at:100};
 const latest={testId:row.testId,at:200,responses:[1],topics:{Biology:{}},score:2,total:18};
 const data={'tclab.result.neet-bio-repro':latest};
 const old=reviewInfo(row,storage(data));
 assert.equal(old.href,undefined);assert.equal(old.score,null);
 const exact=reviewInfo({...row,at:200},storage(data));
 assert.equal(exact.href,'#/r/neet-bio-repro');assert.equal(exact.score,2);assert.equal(exact.total,18);
});
test('empty storage and corrupted or blocked storage are distinguished without writes',()=>{
 assert.deepEqual(readRows(storage()),{ok:true,rows:[]});
 assert.equal(readRows(storage({[H]:{bad:true}})).ok,false);
 assert.equal(readRows({getItem(){throw Error('blocked')}}).ok,false);
 assert.deepEqual(readRows(storage({[H]:[base]})),{ok:true,rows:[base]});
});
