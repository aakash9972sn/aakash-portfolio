const test=require('node:test'),assert=require('node:assert/strict');
const {normalizeInput,normalizeOutput,createBudget,registerAanganTutor}=require('../src/routes/aangan-tutor');
const body={consent:true,answer:'Yesterday I go to college.',goal:'Interview',mode:'After each answer'};
const correction={original:'I go',corrected:'I went',reason:'Past event.',hindi:'Kal ki baat hai.',kind:'grammar',retry:'Describe yesterday.'};
test('consent, bounded input, exact evidence and no invented correction',()=>{
 assert.equal(normalizeInput({...body,consent:false}),null);assert.equal(normalizeInput({...body,answer:'x'.repeat(1401)}),null);
 const input=normalizeInput(body);const v=normalizeOutput({reply:'What did you do there?',focus:'Past events',corrections:[correction,{...correction,original:'I never said this'}]},input);
 assert.equal(v.corrections.length,1);assert.deepEqual(v.corrections[0],correction);
 assert.equal(normalizeOutput({reply:'',corrections:[]},input),null);
 assert.equal(normalizeOutput({reply:'What happened?',corrections:[correction]}, {...input,mode:'Fluency-focused'}).corrections.length,0);
});
test('budgets isolate users and reset daily',()=>{let now=Date.UTC(2026,0,1);const b=createBudget({perUser:2,global:3,now:()=>now});assert.equal(b('a'),1);assert.equal(b('a'),0);assert.equal(b('a'),null);assert.equal(b('b'),1);assert.equal(b('c'),null);now+=864e5;assert.equal(b('a'),1)});
test('handler rejects no consent, missing token, unverified identity and quota before model',async()=>{
 let handler,calls=0,allow=true,verified=true,licensed=true;const app={post:(path,fn)=>{assert.equal(path,'/api/ai/aangan/tutor');handler=fn}};
 registerAanganTutor(app,{createClient:()=>({models:{generateContent:async()=>{calls++;return {text:JSON.stringify({reply:'What next?',corrections:[correction]})}}}}),model:'test',verify:async()=>{if(!allow)throw Error();return {uid:'test',verified}},budget:()=>licensed?0:null,enabled:()=>true});
 async function request(payload){let status=200,out;const res={status(n){status=n;return this},json(o){out=o;return this}};await handler({body:payload},res);return {status,out}}
 assert.equal((await request({...body,consent:false})).status,400);allow=false;assert.equal((await request(body)).status,401);allow=true;verified=false;assert.equal((await request(body)).status,403);verified=true;licensed=false;assert.equal((await request(body)).status,429);assert.equal(calls,0);licensed=true;const ok=await request(body);assert.equal(ok.status,200);assert.equal(ok.out.corrections.length,1);assert.equal(calls,1)
});
