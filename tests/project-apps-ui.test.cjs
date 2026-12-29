const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../perfect-guess/app.js'), 'utf8');

function fixture(seed=499, blockedStorage=false) {
  const values = new Map(), elements = new Map();
  function element() {
    return {
      dataset:{}, style:{}, children:[], events:{}, value:'', textContent:'',
      setAttribute(name,v){ this[name]=v }, focus(){this.focused=true},
      addEventListener(name,cb){this.events[name]=cb},
      append(...items){this.children.push(...items)},
      replaceChildren(...items){this.children=items},
      set innerHTML(_) {this.children=[]},
      get firstChild(){return this.children[0]},
      className:'',
    };
  }
  function byId(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)}
  const document={getElementById:byId,createElement:element,querySelector:()=>null};
  const storage={getItem(k){if(blockedStorage)throw Error('blocked');return values.get(k)||null;},setItem(k,v){if(blockedStorage)throw Error('blocked');values.set(k,v);}};
  const window={crypto:{getRandomValues(a){a[0]=seed}},addEventListener(){},AakashAccount:{getState:()=>({signedIn:false}),bestGuess:async()=>{}}};
  vm.runInNewContext(source,{document,window,localStorage:storage,Uint32Array,Math,Number,String});
  return {byId, submit(v){byId('guess-input').value=v;byId('guess-form').events.submit({preventDefault(){}});}, click(id){byId(id).events.click()},storage};
}

test('guarded input, midpoint, directional narrowing, win and round reset', ()=>{
  const f=fixture(749);
  assert.equal(f.byId('range-display').textContent,'1 — 1000');
  assert.equal(f.byId('window-count').textContent,'1,000 candidates remaining');
  for(const invalid of ['1e2','12.3','12.0','0','1001','']) {
    f.submit(invalid);
    assert.equal(f.byId('attempts-val').textContent,'0');
    assert.equal(f.byId('feedback-tag').textContent,'INVALID');
  }
  f.click('midpoint-btn');
  assert.equal(f.byId('guess-input').value,'500');
  f.submit('500');
  assert.equal(f.byId('feedback-tag').textContent,'TOO LOW');
  assert.equal(f.byId('window-count').textContent,'500 candidates remaining');
  assert.equal(f.byId('pg-range-fill').style.width,'50%');
  f.click('midpoint-btn');
  assert.equal(f.byId('guess-input').value,'750');
  f.submit('750');
  assert.equal(f.byId('digit-stage').dataset.state,'won');
  assert.equal(f.byId('attempts-val').textContent,'2');
  assert.equal(f.byId('best-val').textContent,'2');
  assert.equal(f.byId('wins-val').textContent,'1');
  assert.equal(f.byId('submit-guess-btn').disabled,true);
  assert.equal(f.byId('midpoint-btn').disabled,true);
  assert.equal(f.byId('window-count').textContent,'Secret found!');
  f.submit('750'); // programmatic/Enter submission after a win
  assert.equal(f.byId('attempts-val').textContent,'2');
  f.click('new-round-btn');
  assert.equal(f.byId('attempts-val').textContent,'0');
  assert.equal(f.byId('submit-guess-btn').disabled,false);
  assert.equal(f.byId('best-val').textContent,'2');
});
test('disabled browser storage preserves game and session scores', ()=>{
  const f=fixture(999,true);
  f.submit('1000');
  assert.equal(f.byId('attempts-val').textContent,'1');
  assert.equal(f.byId('digit-3').hidden,false);
  assert.equal(f.byId('best-val').textContent,'1');
  assert.equal(f.byId('wins-val').textContent,'1');
  assert.match(f.byId('best-note').textContent,/Session only/);
  f.click('new-round-btn');
  f.submit('1000');
  assert.equal(f.byId('wins-val').textContent,'2');
});
test('scope and safe effects for both entry points', ()=>{
  const store=fs.readFileSync(path.join(__dirname,'../blunder/index.html'),'utf8');
  const game=fs.readFileSync(path.join(__dirname,'../perfect-guess/index.html'),'utf8');
  for(const doc of [store,game]) {
    assert.match(doc,/prism-motion\.css\?v=3/);
    assert.match(doc,/prism-motion\.js\?v=3/);
  }
  assert.match(store,/body class="blunder-pro" data-prism="standard"/);
  assert.match(store,/id="checkout-dialog" data-prism="off"/);
  assert.match(store,/id="delivery-dialog" data-prism="off"/);
  assert.match(game,/body class="pg-body" data-prism="gentle"/);
});
