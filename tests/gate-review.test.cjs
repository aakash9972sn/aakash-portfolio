'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const directory = path.join(__dirname,'../test-centre/gate-digitized');
const papers = ['pyp','ee','cs'].flatMap(name => require('../test-centre/gate-' + name + '-index.json'));
const paper = id => papers.find(p => p.id === id);

test('EC 2024 has a genuine stem and worked solution for each question and preserves scoring', async () => {
  const {applyDigitizedRecord} = await import('../test-centre/gate-transcription.mjs');
  const {solutions} = await import('../test-centre/gate-solutions.mjs');
  const data = readFileSync(path.join(directory,'batch/EC2024.json'));
  assert.equal(createHash('sha256').update(data).digest('hex').slice(0,16),
    require(path.join(directory,'batch/manifest.json')).EC2024);
  const bank = JSON.parse(data);
  const p = paper('EC2024');
  assert.equal(p.questions.length,65);
  for (const [index,source] of p.questions.entries()) {
    const question = structuredClone(source);
    if (!question.native) assert.ok(applyDigitizedRecord({paper:p, index, question}, bank[index], true));
    assert.ok(question.native[0].length > 20 && !question.printedStem);
    assert.deepEqual(question.answers, source.answers);
    assert.equal(question.marks, source.marks);
    assert.ok(solutions[p.id][index+1].length > 40);
  }
  for (const [id, notes] of Object.entries(solutions)) {
    for (const number of Object.keys(notes)) assert.ok(paper(id).questions[number - 1]);
  }
});

test('EC 2022 preserves the damaged source and discloses the inferred exponent', async () => {
  const {applyDigitizedRecord} = await import('../test-centre/gate-transcription.mjs');
  const p = paper('EC2022');
  const bank = require(path.join(directory,'EC2022.json'));
  for (const [index,source] of p.questions.entries()) {
    const question = structuredClone(source);
    if (!question.native) assert.ok(applyDigitizedRecord({paper:p, index, question}, bank[index], true));
    if (index === 24) {
      assert.ok(question.usePrintedFigures);
      assert.match(question.native[0], /missing/);
    }
  }
});

test('reading drafts point to archive questions and never override published text', () => {
  const manifest = require(path.join(directory,'reading/manifest.json'));
  const batch = require(path.join(directory,'batch/manifest.json'));
  for (const [id,count] of Object.entries(manifest)) {
    const entries = require(path.join(directory,'reading',id+'.json'));
    assert.equal(Object.keys(entries).length,count);
    const published = batch[id] ? require(path.join(directory,'batch',id+'.json')) : {};
    for (const [i,text] of Object.entries(entries)) {
      assert.equal(typeof text,'string');
      assert.ok(text.trim().length >= 40);
      assert.ok(!paper(id).questions[i].native);
      assert.ok(!published[i]?.native);
    }
  }
});

test('review distinguishes multiple accepted sets, numerical tolerance, missing and dependent keys', async () => {
  const {comparison} = await import('../test-centre/gate-review.mjs');
  assert.equal(comparison({type:'MSQ', answers:['AD','ACD']},'incorrect','AB'), 'Add D · Remove B or Add C, D · Remove B');
  assert.equal(comparison({type:'NAT', answers:[[2.49,2.51]]},'incorrect','2.48'), '0.01 below 2.49');
  assert.match(comparison({},'skipped','x'), /valid number/);
  assert.match(comparison({},'linked','C'), /previous linked/);
  assert.match(comparison({},'ungraded','A'), /Excluded/);
  assert.match(comparison({marksToAll:true},'correct',''), /everyone/);
});
