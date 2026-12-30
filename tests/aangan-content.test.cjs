const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const sandbox={window:{}};vm.runInNewContext(fs.readFileSync('aangan/content.js','utf8'),sandbox);const c=sandbox.window.AanganContent;
test('original starter content meets all requested minimum counts',()=>{
 assert.ok(c.lessons.length>=12);assert.ok(c.scenarios.length>=20);assert.ok(c.speeches.length>=10);assert.ok(c.interviews.length>=10);assert.ok(c.discussions.length>=5);
 for(const [rows,fields] of [[c.lessons,10],[c.scenarios,5],[c.speeches,2],[c.interviews,4],[c.discussions,5]]){for(const row of rows){assert.equal(row.length,fields);assert.ok(row.every(x=>typeof x==='string'&&x.trim().length>0));}assert.equal(new Set(rows.map(r=>r[0]+r[1])).size,rows.length);}
});
