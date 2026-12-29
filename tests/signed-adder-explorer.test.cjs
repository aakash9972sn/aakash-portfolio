const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../rtl-lab/signed-adder-explorer.html'), 'utf8');

test('signed arithmetic handles operands, extensions, and width extremes', () => {
  const context = vm.createContext({});
  vm.runInContext(html.match(/function binary[\s\S]+?(?=const \$=)/)[0], context);
  for (const [a,b,sum,wrap] of [[5,3,8,8],[-5,3,-2,-2],[5,-3,2,2],[32767,32767,65534,-2],[-32768,-32768,-65536,0],[-32768,32767,-1,-1],[32767,1,32768,-32768]]) {
    const r = context.calculate(a,b);
    assert.equal(r.sum, sum);
    assert.equal(r.wrap, wrap);
    assert.equal(r.overflow, sum !== wrap);
    assert.equal(r.a16.length, 16);
    assert.equal(r.a17.length, 17);
    assert.equal(r.b17.length, 17);
    assert.equal(r.b16.length, 16);
    assert.equal(r.wrap16.length, 16);
    assert.equal(r.b17[0],r.b16[0]);
    assert.equal(r.sum17.length, 17);
    assert.equal(r.a17[0], r.a16[0]);
  }
});

test('interactive controls update outputs, binary bits, validation and recovery', () => {
  function node() {
    return {value:'', textContent:'',dataset:{},attrs:{},children:[],events:{},
      replaceChildren(...kids){this.children=kids},setAttribute(k,v){this.attrs[k]=v},
      removeAttribute(k){delete this.attrs[k]},addEventListener(k,fn){this.events[k]=fn}};
  }
  const ids = ['a','b','error','sum','wrap','overflow','a16','a17','b16','b17','sum17','wrap16','vector'];
  const e = Object.fromEntries(ids.map(id => [id,node()]));
  e.a.value = '5'; e.b.value = '3';
  const examples = [[5,3],[-5,3],[5,-3],[32767,32767],[-32768,-32768],[-32768,32767]].map(([a,b]) => Object.assign(node(),{dataset:{a:String(a),b:String(b)}}));
  const document = {getElementById:id => e[id],createElement:node,querySelectorAll:() => examples};
  vm.runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1], {document});
  assert.equal(e.sum.textContent,'8');
  examples[3].events.click();
  assert.equal(e.sum.textContent,'65,534');
  assert.equal(e.wrap.textContent,'-2');
  assert.equal(e.overflow.dataset.overflow,'true');
  assert.equal(e.sum17.children.length,17);
  assert.match(e.vector.textContent,/17'sd65534/);
  examples[4].events.click();
  assert.equal(e.sum.textContent,'-65,536');
  assert.equal(e.wrap.textContent,'0');
  assert.equal(e.wrap16.attrs['aria-label'],'0000000000000000');
  assert.match(e.vector.textContent,/16'sh8000/);
  assert.match(e.vector.textContent,/17'sh10000/);
  assert.equal(e.sum17.attrs['aria-label'],'10000000000000000');
  e.a.value='32768'; e.a.events.input();
  assert.equal(e.sum.textContent,'—');
  assert.match(e.error.textContent,/valid/);
  assert.equal(e.sum17.children.length,0);
  examples[0].events.click();
  assert.equal(e.sum.textContent,'8');
  assert.equal(e.error.textContent,'');
  assert.equal(e.overflow.dataset.overflow,'false');
});
