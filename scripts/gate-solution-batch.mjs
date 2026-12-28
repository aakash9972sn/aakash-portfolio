// Local only. Nothing in the input or review folder is served by the site.
import {existsSync, readFileSync, writeFileSync, renameSync, realpathSync} from 'node:fs';
import {dirname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {worked} from '../test-centre/gate-worked.mjs';
import {solutions} from '../test-centre/gate-solutions.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const centre = join(root, 'test-centre');
const read = path => JSON.parse(readFileSync(path,'utf8'));
const optional = name => existsSync(join(centre,name)) ? read(join(centre,name)) : {};
const norm = s => String(s ?? '').normalize('NFC').replace(/\s+/g,' ').trim();
const label = s => norm(s).toUpperCase().replace(/[\s.]/g,'');
const paperLabel = s => label(s).replace(/^GATE/,'').replace(/^ECE/,'EC').replaceAll('_','-');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const papers = ['pyp','ee','cs'].flatMap(name => read(join(centre,'gate-'+name+'-index.json')));
const words = s => new Set(norm(s).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);

// A paper position and a printed question label are not interchangeable.
// Some older papers contain both GA Q1 and EC Q1 or CS Q1.
export function catalogue() {
  const rows = [];
  for (const paper of papers) {
    const bank = {...optional('gate-digitized/batch/'+paper.id+'.json'), ...optional('gate-digitized/'+paper.id+'.json')};
    const ocr = optional('gate-digitized/reading/'+paper.id+'.json');
    paper.questions.forEach((q,i) => {
      const record = bank[i];
      const native = q.native || (record?.printedStem ? undefined : record?.native);
      const stem = native?.[0] || ocr[i] || '';
      const id = paper.id+'#'+label(q.number);
      const fingerprint = hash([id,i,q.type,q.answers,q.marksToAll,stem,native || null]);
      rows.push({id, paper:paper.id, number:q.number, position:i+1, q, stem,
        options:native?.slice(1) || [], source:native ? 'text' : stem ? 'ocr' : 'scan',
        existing:solutions[paper.id]?.[i+1] || worked[paper.id]?.[i+1], tokens:words(stem), fingerprint});
    });
  }
  return rows;
}

export function agrees(q, answer) {
  if (!['string','number'].includes(typeof answer) || !q.answers.length || q.marksToAll) return false;
  if (q.type === 'NAT') {
    const text = norm(answer).replace('−','-');
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return false;
    return Number.isFinite(+text) && q.answers.some(([lo, hi]) => +text >= lo && +text <= hi);
  }
  const text = norm(answer).toUpperCase().replace(/^(?:OPTIONS?|CHOICE)\s+/,'').replace(/[(),&+\s]/g,'');
  return /^[A-D]{1,4}$/.test(text) && q.answers.includes([...text].sort().join(''));
}

export function indexArchive(rows) {
  const byId = new Map(), byText = new Map(), postings = new Map();
  function add(map,k,row) {
    if (!map.has(k)) map.set(k,[]);
    map.get(k).push(row);
  }
  for (const row of rows) {
    add(byId,paperLabel(row.paper)+'#'+label(row.number),row);
    if (row.stem.length >= 30) add(byText,norm(row.stem),row);
    for (const word of row.tokens) add(postings,word,row);
  }
  function suggest(text) {
    const tokens = words(text);
    if (tokens.size < 5) return [];
    const hits = new Map();
    for (const word of tokens) {
      const posting = postings.get(word);
      if (!posting || posting.length > rows.length/5) continue;
      for (const row of posting) hits.set(row,(hits.get(row)||0)+1);
    }
    return [...hits].filter(([,n])=>n>=4)
      .map(([row,n])=>({id:row.id, score:2*n/(tokens.size+row.tokens.size)}))
      .sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.id);
  }
  return {byId,byText,suggest};
}

export function matchBatch(records, rows=catalogue()) {
  const {byId, byText, suggest} = indexArchive(rows);
  const seen = new Map();
  const results = records.map((input,i) => {
    const result = {row:i+1};
    const stop = reason => ({...result, reason});
    if (!input || typeof input !== 'object') return stop('malformed');
    const text = norm(input.stem);
    const keyed = input.paper || input.number;
    const candidates = keyed ? byId.get(paperLabel(input.paper)+'#'+label(input.number)) : byText.get(text);
    if (candidates?.length !== 1) {
      result.suggestions = candidates?.map(x=>x.id) || suggest(text);
      return stop(candidates?.length ? 'ambiguous' : 'unmatched');
    }
    const target = candidates[0];
    result.id = target.id;
    if (text && text !== norm(target.stem)) return stop('check question text');
    if (input.fingerprint && input.fingerprint !== target.fingerprint) return stop('source changed');
    if (target.existing) return stop('already covered');
    if (!target.q.answers.length || target.q.marksToAll) return stop('ungraded');
    if (!agrees(target.q,input.answer)) return stop('check answer');
    const solution = typeof input.solution === 'string' ? input.solution.trim() : '';
    if (!safeMath(solution) || solution.length < 30 || solution.length > 10000 ||
        /[\u0000-\u0008\u000b-\u001f]|https?:\/\/|[\w.-]+@[\w.-]+\.[a-z]+|<[/!]?[a-z][^>\n]*>/i.test(solution)) {
      return stop('check explanation');
    }
    const entry = {paper:target.paper, number:target.number, fingerprint:target.fingerprint,
      answer:input.answer, solution, approved:false};
    const item = {...result,reason:'review',entry};
    const previous = seen.get(target.id);
    if (previous) {
      if (previous.entry?.solution === solution) return stop('duplicate');
      previous.reason = 'conflicting explanations';
      delete previous.entry;
      return stop(previous.reason);
    }
    seen.set(target.id,item);
    return item;
  });
  return results;
}

// Restrict imported math to notation used by the archive. The browser renders
// plain text with MathJax safe mode. Never interpret markup from a batch.
const commands = new Set((
  'Delta Gamma Omega Phi Psi alpha angle approx begin beta boxed cdot chi circ cos cot cup delta dot end epsilon eta ' +
  'frac gamma geq gg hat iint infty int lambda lceil le left leq lim ln log longleftrightarrow mathbf mathrm max ' +
  'min mu nabla ne oint omega operatorname overline parallel partial phi pi pm propto psi qquad quad rceil rho ' +
  'right rightarrow rm sec sigma sim sin sqrt sum tan tau text theta times to underbrace varepsilon vec widehat ' +
  'widetilde zeta dfrac tfrac lt gt ge mathcal mapsto cdots ldots div exp'
).split(' '));
export function safeMath(text) {
  if (/[\x00-\x08\x0b-\x1f$]|\\(?:begin|end)\{(?!(?:[bpv]?matrix|cases|aligned)\})/.test(text)) return false;
  const plain = text.replace(/\\\((.+?)\\\)/g, (_,formula) => {
    let depth = 0;
    for (const [token] of formula.matchAll(/\\[A-Za-z]+|\\.|[{}]/g)) {
      if (token === '{') depth++;
      if (token === '}' && --depth < 0) return '\\';
      if (token.startsWith('\\') && !commands.has(token.slice(1)) && !/^\\[\\{}%!,;: |]$/.test(token)) return '\\';
    }
    return depth === 0 ? '' : '\\';
  });
  return !/[\\{}]/.test(plain);
}

export function approvedBank(report, rows=catalogue()) {
  const selected = report.filter(r=>r.reason === 'review' && r.entry?.approved === true);
  if (!selected.length) throw Error('No entries marked approved');
  const results = matchBatch(selected.map(r=>r.entry),rows);
  const positions = new Map(rows.map(row=>[row.id,row.position]));
  const bank = structuredClone(worked);
  for (const [i,result] of results.entries()) {
    const {entry,id,reason} = result;
    if (!entry || id !== selected[i].id || selected[i].entry.fingerprint !== entry.fingerprint) {
      throw Error('Recheck row '+selected[i].row+' before importing ('+reason+')');
    }
    const {paper,number,fingerprint,answer,solution} = entry;
    (bank[paper] ??= {})[positions.get(id)] = {number,fingerprint,answer,solution};
  }
  return bank;
}

function outside(filename, output=false) {
  const path = resolve(filename);
  const real = output ? realpathSync(dirname(path)) : realpathSync(path);
  if ((real+sep).startsWith(root)) throw Error('Keep input and review files outside the repository');
  return path;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command,input,output] = process.argv.slice(2);
  if (command === 'check' && input && output) {
    const report = matchBatch(read(outside(input)));
    writeFileSync(outside(output,true), JSON.stringify(report,null,2)+'\n', {mode:0o600,flag:'wx'});
    const counts = {};
    for (const {reason} of report) counts[reason] = (counts[reason] || 0) + 1;
    console.table(counts);
  } else if (command === 'apply' && input && !output) {
    const bank = approvedBank(read(outside(input)));
    const file = join(centre,'gate-worked.mjs');
    const tmp = file+'.'+process.pid+'.tmp';
    writeFileSync(tmp, '// Generated by scripts/gate-solution-batch.mjs. Positions are one-based.\n' +
      'export const worked = '+JSON.stringify(bank,null,2)+';\n',{flag:'wx'});
    renameSync(tmp,file);
    console.log('Total solution drafts:', Object.values(bank).flatMap(Object.keys).length);
  } else {
    throw Error('Use check <input.json> <review.json> or apply <review.json>');
  }
}
