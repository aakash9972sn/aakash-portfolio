import {solutions} from './gate-solutions.mjs?v=1';

import {worked} from './gate-worked.mjs?v=1';

export function workedSolution(entry) {
  const id = entry.paper.id;
  const position = entry.index + 1;
  const note = solutions[id]?.[position];
  if (note) return {text:note, draft:false};
  const item = worked[id]?.[position];
  if (item && item.number === entry.question.number) return {text:item.solution, draft:true};
}

const files = new Map();
async function loadReading(file) {
  if (!files.has(file)) {
    files.set(file, fetch('gate-digitized/reading/' + file + '.json?v=1', {signal:AbortSignal.timeout(6000)})
      .then(res => {
        if (!res.ok) throw new Error('Transcript unavailable');
        return res.json();
      }).catch(() => { files.delete(file); return null; }));
  }
  return files.get(file);
}

export async function showReading(panel, entry, current) {
  panel.hidden = true;
  panel.open = false;
  const content = panel.querySelector('div');
  content.textContent = '';
  if (entry.question.native && !entry.question.printedStem) return;
  const id = entry.paper.id;
  const manifest = await loadReading('manifest');
  if (!current() || !manifest || !Object.hasOwn(manifest, id)) return;
  const draft = (await loadReading(encodeURIComponent(id)))?.[entry.index];
  if (!current() || typeof draft !== 'string') return;
  content.textContent = draft;
  panel.hidden = false;
}

export function comparison(q, status, value) {
  if (q.marksToAll) return 'Full marks awarded to everyone, regardless of response.';
  if (status === 'ungraded') return 'Excluded from your total. No scorable key is available.';
  if (status === 'linked') return 'The previous linked question must be correct for this response to earn credit.';
  if (!value) return 'No response recorded. There is no deduction for skipping.';
  if (status === 'skipped') return 'This entry was not a valid number and counted as skipped.';
  if (q.type === 'NAT') {
    if (status === 'correct') return 'Your value matches an accepted value or range.';
    return q.answers.map(([low, high]) => {
      const below = Number(value) < low;
      const gap = Math.abs((below ? low : high) - Number(value));
      return Number(gap.toPrecision(5)) + (below ? ' below ' + low : ' above ' + high);
    }).join(' · ');
  }
  if (status === 'correct') return 'Your selection matches the key.';
  if (q.type === 'MSQ') {
    return q.answers.map(key => {
      const missing = [...key].filter(x => !value.includes(x));
      const extra = [...value].filter(x => !key.includes(x));
      return [missing.length && 'Add ' + missing.join(', '), extra.length && 'Remove ' + extra.join(', ')]
        .filter(Boolean).join(' · ');
    }).join(' or ');
  }
  return 'Compare your selection with the highlighted answer.';
}

export function showReview(panel, controls, entry, status, value, deduction) {
  panel.replaceChildren();
  panel.hidden = !status;
  if (!status) return;
  const q = entry.question;
  const marks = status === 'correct' ? '+' + q.marks :
    status === 'incorrect' && deduction ? '−' + Number(deduction.toFixed(3)) : '0';
  const line = document.createElement('strong');
  line.textContent = 'Your answer · ' + (value || 'Skipped') +
    (status === 'ungraded' ? '' : '   /   Marks · ' + marks);
  const detail = document.createElement('p');
  detail.textContent = comparison(q, status, value);
  panel.append(line, detail);
  if (!q.marksToAll && q.type !== 'NAT' && q.answers.length === 1 && status !== 'ungraded') {
    for (const input of controls.querySelectorAll('input')) {
      if (q.answers[0].includes(input.value)) input.parentElement.dataset.review = 'key';
      else if (input.checked) input.parentElement.dataset.review = 'extra';
    }
  }
  const solution = workedSolution(entry);
  if (solution) {
    const heading = document.createElement('h3');
    heading.textContent = solution.draft ? 'Solution draft' :
      status === 'ungraded' ? 'Study note · ungraded' : 'Worked solution';
    panel.append(heading);
    if (solution.draft) {
      const notice = document.createElement('small');
      notice.textContent = 'The final answer matches the paper key. Check the reasoning against the original question.';
      panel.append(notice);
    }
    const explanation = document.createElement('p');
    explanation.textContent = solution.text;
    panel.append(explanation);
    if (solution.draft) window.TestCentreMath?.render?.(explanation);
  }
}
