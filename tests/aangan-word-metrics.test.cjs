const test=require('node:test');
const assert=require('node:assert/strict');
const {words,measure}=require('../aangan/word-metrics.js');
const examples=[
 ['कल मैंने दो सवाल पूछे',5],
 ['कल I asked दो सवाल in lab.',7],
 ['I, um, went to college yesterday.',6],
 ['!!!',0],
 ["I'm ready; don't worry.",4],
];
for(const [text,count] of examples) test('word boundaries: '+text,()=>{
 assert.equal(words(text).length,count);
 assert.equal(words(text,false).length,count);
});
test('metric estimates require sufficient recorded duration and words',()=>{
 assert.deepEqual(measure('कल I asked दो सवाल in lab.',30),{count:7,fillers:0,WPM:14});
 assert.deepEqual(measure('I, um, went to college yesterday.',4),{count:6,fillers:1,WPM:null});
 assert.deepEqual(measure('',60),{count:0,fillers:null,WPM:null});
});
