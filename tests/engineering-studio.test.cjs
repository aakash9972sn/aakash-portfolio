const test=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'), vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),context=vm.createContext({document:{addEventListener(){}}});
for(const file of ['case-study.js','engineering-studio.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
test('UID comparator handles case, leading zeroes, mismatches and UID length',()=>{
 const compare=context.compareEngineeringUID;
 assert.equal(compare('04 A1 B2 C3','04 a1 b2 c3').match,true);
 assert.equal(compare('04 A1 B2 C3','04 A1 B2 C4').match,false);
 assert.equal(compare('04 A1 B2 C3','04 A1 B2 C3 01 02 03').lengthMatch,false);
 assert.equal(compare('00 11 22 33 44 55 66 77 88 99','00 11 22 33 44 55 66 77 88 99').match,true);
 for(const bad of ['','4 A1 B2 C3','04 A1 BB','04 A1 GG C3','04 A1 B2 C3 DD'])assert.throws(()=>compare(bad,'04 A1 B2 C3'),/hexadecimal/);
});
test('event lab supports order, rejected scans and no guessed exits',()=>{
 const scan=context.illustrativeScan,analyze=context.analyzeAttendance;
 const records=[scan('12:00','OUT'),scan('09:00','IN'),scan('13:00','IN'),scan('17:00','OUT','REVOKED')];
 const result=analyze(records,'2026-11-16T00:00:00+05:30','2026-11-17T00:00:00+05:30');
 assert.equal(result.minutes,180);assert.equal(result.sessions,1);assert.equal(result.flags,1);assert.equal(result.rejected,1);
 for(const bad of ['24:01','9:00','04:60','','abc'])assert.throws(()=>scan(bad,'IN'),/valid/);
});
test('engineering pages preserve evidence labels, anchored workspace navigation and prism contract',()=>{
 const pages=['rfid-card-detection.html','smart-id-attendance.html','analog-circuit-analysis-design.html','pcb-designing-bootcamp.html'];
 for(const page of pages){const html=fs.readFileSync(path.join(root,page),'utf8');assert.match(html,/<body data-prism="standard"/);assert.equal((html.match(/prism-motion\.js\?v=3/g)||[]).length,1);assert.equal((html.match(/prism-motion\.css\?v=3/g)||[]).length,1);const hub=html.match(/<section class="engineering-hub[\s\S]*?<\/section>/)[0];assert.match(hub,/eng-evidence/);for(const m of hub.matchAll(/href="#([^"]+)"/g))assert.ok(html.includes('id="'+m[1]+'"'),page+' missing '+m[1]);}
});
