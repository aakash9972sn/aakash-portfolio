const test=require('node:test');
const assert=require('node:assert/strict');
const {makeShards,project,DURATION}=require('../prism-motion.js');
test('prism generates deterministic bounded triangular glass pieces',()=>{
 const shards=makeShards(250,48,72,26);
 assert.deepEqual(shards,makeShards(250,48,72,26));
 assert.notDeepEqual(shards,makeShards(250,48,73,26));
 assert.equal(shards.length,26);
 for(const shard of shards){assert.equal(shard.points.length,3);assert.ok(shard.depth>0&&shard.depth<1)}
});
test('glass advances toward camera, expands in perspective and fades in under a second',()=>{
 const shards=makeShards(160,40);
 assert.ok(DURATION<1000);
 for(const s of shards){
  assert.equal(project(s,0,100,200).zoom,1);
  assert.ok(project(s,.6,100,200).zoom>project(s,.15,100,200).zoom);
  assert.equal(project(s,1,100,200).alpha,0);
  for(const t of [0,.05,.3,.75,1]){
   const p=project(s,t,100,200);
   assert.ok(p.points.flat().every(Number.isFinite));
   assert.ok(p.zoom<=1/.18 && p.alpha>=0 && p.alpha<=1);
  }
 }
});
