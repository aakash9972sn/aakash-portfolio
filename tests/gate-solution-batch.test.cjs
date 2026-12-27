'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const batch = import('../scripts/gate-solution-batch.mjs');
const note = {solution:'Use the two independent voltage equations and eliminate the current.'};

test('archive identities distinguish printed section labels and paper sessions', async () => {
  const {catalogue,indexArchive} = await batch;
  const rows = catalogue();
  const {byId} = indexArchive(rows);
  assert.equal(byId.size,rows.length);
  assert.ok(rows.length >= 3675);
  assert.notEqual(byId.get('EC2018#GAQ1')[0].position,byId.get('EC2018#ECQ1')[0].position);
  assert.ok(byId.has('EC2017-1#Q25') && byId.has('EC2017-2#Q25'));
  assert.ok(!byId.has('EC2017#Q25'));
});

test('accept only exact answer sets and inclusive finite numerical ranges', async () => {
  const {agrees} = await batch;
  const q = {type:'MSQ',answers:['AB','ACD']};
  assert.ok(agrees(q,'D, A, C'));
  for (const answer of ['A','AA','ABD','',null,['AB']]) assert.ok(!agrees(q,answer));
  assert.ok(!agrees({...q,marksToAll:true},'AB'));
  assert.ok(!agrees({...q,answers:[]},'AB'));
  const nat = {type:'NAT',answers:[[-1,-0.5],[2,2]]};
  for (const answer of ['−1',-.5,2]) assert.ok(agrees(nat,answer));
  for (const answer of ['-1.1','2 V','Infinity','2+0','']) assert.ok(!agrees(nat,answer));
});

test('batch refuses collisions, altered questions, unreviewed entries and unsafe text', async () => {
  const {catalogue,matchBatch,approvedBank} = await batch;
  const row = catalogue().find(r=>!r.existing && r.stem.length>40 && r.q.type==='MCQ' && r.q.answers.length && !r.q.marksToAll);
  const input = {...note, paper:row.paper,number:row.number,answer:row.q.answers[0]};
  const run = (...inputs) => matchBatch(inputs,[row]);
  assert.equal(run({...note,stem:row.stem,answer:input.answer})[0].id,row.id);
  assert.equal(run({...input,paper:''})[0].reason,'unmatched');
  assert.equal(run({...input,stem:row.stem+' edited'})[0].reason,'check question text');
  assert.equal(run({...input,answer:'Z'})[0].reason,'check answer');
  assert.equal(run(input,input)[1].reason,'duplicate');
  assert.ok(run(input,{...input,solution:note.solution+' Another method.'}).every(r=>!r.entry));
  for (const extra of ['<img src=x>', ' a@example.org',String.raw`\(\href{abc}{x}\)`,String.raw`\(\frac{x}{y\)`]) {
    assert.equal(run({...input,solution:note.solution+extra})[0].reason,'check explanation');
  }
  const report = run({...input,private:'discard',approved:true});
  assert.throws(()=>approvedBank(report,[row]));
  report[0].entry.approved = true;
  const result = approvedBank(report,[row])[row.paper][row.position];
  assert.deepEqual(Object.keys(result).sort(),['answer','fingerprint','number','solution']);
  assert.throws(()=>approvedBank(report,[{...row,existing:note}]));
  assert.throws(()=>approvedBank(report,[{...row,fingerprint:'new'}]));
  delete report[0].entry.fingerprint;
  assert.throws(()=>approvedBank(report,[row]));
});

test('all drafts match current questions, preserve existing notes and use original paper positions', async () => {
  const {catalogue,agrees,safeMath} = await batch;
  const {worked} = await import('../test-centre/gate-worked.mjs');
  const {solutions} = await import('../test-centre/gate-solutions.mjs');
  const {workedSolution} = await import('../test-centre/gate-review.mjs');
  const rows = new Map(catalogue().map(row=>[row.paper+'.'+row.position,row]));

  assert.ok(Object.values(worked).flatMap(Object.keys).length >= 263);
  for (const [id,items] of Object.entries(worked)) {
    for (const [position,item] of Object.entries(items)) {
      const row = rows.get(id+'.'+position);
      assert.ok(row);
      assert.equal(solutions[id]?.[position],undefined);
      assert.equal(row.number,item.number);
      assert.equal(row.fingerprint,item.fingerprint,row.id);
      assert.ok(agrees(row.q,item.answer),row.id);
      assert.ok(safeMath(item.solution),row.id);
      assert.doesNotMatch(item.solution,/https?:|@|\.pdf\b|uploaded|chatgpt|private chat/i);
      const entry = {paper:{id},index:position-1,question:row.q};
      assert.deepEqual(workedSolution(entry),{draft:true,text:item.solution});
      assert.equal(workedSolution({...entry,question:{number:'wrong'}}),undefined);

    }
  }

});

test('paper, unit and topic practice preserve the same solution for each question', async () => {
  const papers = require('../test-centre/gate-pyp-index.json');
  const {workedSolution} = await import('../test-centre/gate-review.mjs');
  globalThis.window = {};
  try {
    const {makeSets} = await import('../test-centre/gate-library.js');
    const notes = mode => new Map(makeSets(papers,mode,'').flatMap(set=>set.questions)
      .filter(workedSolution).map(entry=>[entry.paper.id+'.'+entry.index,workedSolution(entry)]));
    const all = notes('paper');
    assert.ok(all.size > 0);
    assert.deepEqual(notes('unit'),all);
    assert.deepEqual(notes('topic'),all);
  } finally {
    delete globalThis.window;
  }
});
