import assert from 'node:assert/strict';

export async function checkTestCentreHome(browser, base) {
  const page = await browser.newPage({viewport: {width: 390, height: 844}});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https?:\/\//, route => new URL(route.request().url()).origin === new URL(base).origin
    ? route.continue() : route.abort());
  const el = selector => page.locator(selector);
  const click = selector => el(selector).click();
  const panels = '#overview,#tests-catalog,#gate-pyp,#ai-generator,#neet-pyp-notice,#branch-ai-notice';
  async function capture(path) {
    await page.evaluate(()=>window.scrollTo({top:0,left:0,behavior:'instant'}));
    await page.waitForTimeout(300);
    await page.screenshot({path,fullPage:true,animations:'disabled'});
  }
  async function only(panel) {
    await el('#' + panel).waitFor();
    assert.deepEqual(await el(panels).evaluateAll(nodes => nodes.filter(n => !n.hidden).map(n => n.id)), [panel]);
  }
  try {
    await page.goto(base);
    await only('overview');
    await el('#quick-list a').first().waitFor();
    assert.equal(await el('#quick-list a').count(), 3);
    await capture('test-centre-overview-mobile.png');
    assert.equal(await el('#study-tools .aakash-command-trigger').evaluate(node => getComputedStyle(node).position), 'static');
    await click('#study-tools .aakash-command-trigger');
    await el('.aakash-command-dialog[open]').waitFor();
    await page.keyboard.press('Escape');
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({width, height: 844});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width);
      if(width===1280) await capture('test-centre-overview-desktop.png');
      const rect = await el('#quick-list a').first().boundingBox();
      assert.ok(rect.y + rect.height <= 844, 'First paper requires scrolling at ' + width);
    }
    await page.setViewportSize({width: 390, height: 844});
    await click('#feature-action');
    await only('gate-pyp');
    assert.equal(await el('[data-gate-mode="paper"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await el('#study-tools .aakash-command-trigger').evaluate(node=>getComputedStyle(node).position),'static');
    await el('#gate-results .gate-card').first().waitFor();
    const paperCount = await el('#gate-summary').innerText();
    await el('#gate-year').selectOption('2026');
    assert.match(await el('#gate-summary').innerText(), /1 paper set/);
    assert.equal(await el('#gate-results .gate-card').count(), 1);
    await el('#gate-search').fill('unlikely-filter-zzzz');
    await el('.gate-empty-state').waitFor();
    assert.match(await el('#gate-summary').innerText(), /^0 paper sets/);
    await click('.gate-empty-state .catalog-reset');
    assert.equal(await el('#gate-year').inputValue(), '');
    assert.equal(await el('#gate-search').inputValue(), '');
    assert.equal(await el('#gate-summary').innerText(), paperCount);
    assert.equal(await el('#gate-clear-filters').isDisabled(), true);
    await el('#gate-status-filter').selectOption('in-progress');
    assert.match(await el('#gate-summary').innerText(), /^0 paper sets/);
    await click('#gate-clear-filters');
    for (const mode of ['topic','unit']) {
      await click('[data-gate-mode="'+mode+'"]');
      assert.equal(await el('#gate-group-field').isVisible(), true);
      assert.ok(await el('#gate-group option').count()>1);
      await el('#gate-group').selectOption({index:1});
      assert.equal(await el('#gate-results .gate-card').count(),1);
      await click('#gate-clear-filters');
    }
    await click('[data-gate-mode="paper"]');
    for(const width of [320,390,768,1280]){
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'Catalogue overflow at '+width);
      if(width===390) await capture('test-centre-catalogue-mobile.png');
      if(width===1280){
        assert.equal(await el('#gate-results').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length),3);
        await capture('test-centre-catalogue-desktop.png');
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.goBack();
    await only('overview');
    await click('#quick-list a:first-child');
    await el('#controls input').first().check();
    assert.equal(await el('.prism-burst').getAttribute('data-prism-profile'),'gentle');
    assert.equal(await el('#palette-open').evaluate(node=>getComputedStyle(node).position),'static');
    const markRect=await el('#flag').boundingBox(), paletteRect=await el('#palette-open').boundingBox();
    assert.ok(paletteRect.y >= markRect.y+markRect.height,'Mobile palette intersects Mark for review');
    await el('.prism-burst').waitFor({state:'detached'});
    await capture('test-centre-runner-mobile.png');
    await page.goBack();
    await only('overview');
    await el('#gate-resume a').first().waitFor();
    assert.match(await el('#gate-resume').innerText(), /1\/65 answered/);
    await click('#activity-history > summary');
    assert.equal(await el('#daily-performance-history').isVisible(), true);
    for (const [branch, label] of [['gate-ee', 'GATE EE'], ['gate-cs', 'GATE CS']]) {
      await click('#change-track');
      await click('[data-branch="' + branch + '"]');
      await only('overview');
      assert.equal(await el('#track-title').innerText(), label);
      await el('#quick-list a').first().waitFor();
      assert.ok((await el('#quick-list a').first().innerText()).includes(label));
      assert.equal(await el('#gate-resume').isVisible(), false);
      await click('[data-view="pyp"]');
      await only('gate-pyp');
      await click('[data-view="ai"]');
      await only('branch-ai-notice');
    }
    await click('#change-track');
    await click('[data-track="neet"]');
    await click('#quick-list button:first-child');
    await only('tests-catalog');
    assert.notEqual(await el('#subject-filter').inputValue(), 'all');
    await el('#search').fill('zzzzzzzz');
    await el('#home-empty').waitFor();
    assert.equal(await el('#test-summary').innerText(),'0 matching tests');
    await click('#catalog-empty-reset');
    assert.equal(await el('#search').inputValue(),'');
    assert.equal(await el('#subject-filter').inputValue(),'all');
    assert.ok(await el('#test-grid .card').count()>0);
    await click('[data-view="pyp"]');
    await only('neet-pyp-notice');
    await click('#neet-pyp-practice');
    await only('tests-catalog');
    assert.equal(await el('#search').inputValue(), '');
    await click('[data-view="ai"]');
    await only('ai-generator');
    assert.equal(await el('#ai-gen-batch').isVisible(), false);
    await click('.ai-gen-settings summary');
    await el('#ai-gen-batch').selectOption('2');
    await click('#change-track');
    await click('[data-track="cuet-pg"]');
    await click('#feature-action');
    await only('tests-catalog');
    assert.ok(await el('#test-grid .card').count() > 0);
    await el('#search').fill('2023');
    assert.equal(await el('[data-view="pyp"]').getAttribute('aria-pressed'), 'true');
    assert.ok(await el('#test-grid .card').count() > 0);
    await page.reload();
    await only('tests-catalog');
    assert.equal(await el('#track-title').innerText(), 'CUET PG');
    await click('#change-track');
    await click('[data-track="gate"]');
    await click('[data-branch="gate"]');
    await el('#gate-resume a').first().waitFor();
    const theme = await el('html').getAttribute('data-theme');
    await click('#theme-toggle');
    assert.notEqual(await el('html').getAttribute('data-theme'), theme);
    assert.deepEqual(errors, []);
    const failurePage=await browser.newPage({viewport:{width:390,height:844}});
    try {
      await failurePage.route(/^https?:\/\//, route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
      const failRoute=route=>route.abort();
      await failurePage.route('**/gate-pyp-index.json*',failRoute);
      await failurePage.goto(base+'#/workspace/gate/pyp');
      await failurePage.locator('.gate-empty-state').getByRole('button',{name:'Retry loading'}).waitFor();
      await failurePage.unroute('**/gate-pyp-index.json*',failRoute);
      await failurePage.locator('.gate-empty-state').getByRole('button',{name:'Retry loading'}).click();
      await failurePage.locator('#gate-results .gate-card').first().waitFor();
      assert.ok(await failurePage.locator('#gate-results .gate-card').count()>0);
    } finally { await failurePage.close(); }
    // Synthetic, isolated browser data only: no real user attempts or cloud access.
    const fixture=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
    try {
      await fixture.route(/^https?:\/\//, route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
      await fixture.addInitScript(()=>{
        const baseDate=1700000000000;
        const common={ownerUid:null,examId:'gate',subjectId:'gate-ec',subject:'Electronics and Communication',exam:'GATE',score:23,total:100,correct:17,wrong:9,unattempted:39,accuracy:65.4};
        const rows=Array.from({length:7},(_,i)=>({...common,at:baseDate+i*86400000,testId:'fixture-'+i,title:'Sample GATE '+(2020+i),gate:{mode:'paper',set:'EC'+(2020+i),year:String(2020+i),attempt:'fixture-'+i}}));
        rows[6].score=-.33;
        rows[6].unitStats={'Sample Networks':{correct:2,wrong:1,skipped:1,excluded:0}};
        rows.push({...common,at:baseDate-86400000,testId:'fixture-topic',title:'Sample Networks topic',gate:{mode:'topic',set:'networks',year:'',attempt:'fixture-topic'}});
        rows.push({...common,ownerUid:'fixture-owner',at:baseDate+99999999,testId:'other-owner',title:'Other account fixture',gate:{mode:'paper',set:'EC2026',year:'2026',attempt:'private-fixture'}});
        rows.push({...common,subjectId:'gate-ee',at:baseDate+99999999,testId:'other-branch',title:'Other branch fixture',gate:{mode:'paper',set:'EE2026',year:'2026',attempt:'ee-fixture'}});
        const neet={ownerUid:null,examId:'neet',subjectId:'neet-bio',subject:'Biology',testId:'neet-bio-repro',title:'Sample Reproduction',correct:2,wrong:1,unattempted:15,accuracy:66.7};
        rows.push({...neet,at:baseDate-1},{...neet,at:baseDate+1});
        localStorage.setItem('tclab.analysis.history.v1',JSON.stringify(rows));
        localStorage.setItem('tclab.gate.attempt.v1.'+JSON.stringify(['paper','EC2026',''])+'.fixture-6',JSON.stringify({id:'fixture-6',finished:true,current:0,responses:{},flags:{},deadline:baseDate}));
        localStorage.setItem('tclab.result.neet-bio-repro',JSON.stringify({...neet,at:baseDate+1,score:1.67,total:18,responses:[1],topics:{Biology:{}}}));
      });
      await fixture.goto(base+'#/workspace/gate/all');
      const hist=fixture.locator('#daily-performance-history');
      await fixture.locator('#activity-history > summary').click();
      await hist.locator('.history-card').first().waitFor();
      assert.match(await fixture.locator('#activity-history .history-hint').innerText(),/8 saved attempts/);
      assert.match(await hist.locator('.history-count').innerText(),/Showing 1–6 of 8/);
      assert.equal(await hist.locator('.history-card').count(),6);
      assert.match(await hist.locator('.history-card').first().innerText(),/Sample GATE 2026[\s\S]*-0.33 \/ 100/);
      assert.match(await hist.getByRole('link',{name:'Review this attempt'}).getAttribute('href'),/attempt=fixture-6$/);
      assert.ok(!(await hist.innerText()).includes('Other account fixture'));
      assert.ok(!(await hist.innerText()).includes('Other branch fixture'));
      await hist.locator('.history-pagination').getByRole('button',{name:'Next'}).click();
      assert.equal(await hist.locator('.history-card').count(),2);
      await hist.getByLabel('Practice type').selectOption('topic');
      assert.equal(await hist.locator('.history-card').count(),1);
      assert.match(await hist.locator('.history-card').innerText(),/Sample Networks topic[\s\S]*Summary only/);
      await hist.getByLabel('Search attempts').fill('zzzz-none');
      assert.match(await hist.locator('.history-empty').innerText(),/No matching attempts/);
      await hist.locator('.history-empty').getByRole('button',{name:'Clear filters'}).click();
      assert.equal(await hist.locator('.history-card').count(),6);
      assert.equal(await hist.getByLabel('Search attempts').evaluate(el=>document.activeElement===el),true);
      await hist.getByLabel('Date order').selectOption('oldest');
      assert.match(await hist.locator('.history-card').first().innerText(),/Sample Networks topic/);
      await hist.getByLabel('Date order').selectOption('newest');
      await hist.getByLabel('Search attempts').fill('2026');
      await hist.locator('.history-breakdown summary').first().click();
      await hist.screenshot({path:'test-centre-history-desktop.png',animations:'disabled'});
      for(const width of [320,390,1280]){
        await fixture.setViewportSize({width,height:900});
        const overflow=await fixture.evaluate(()=>({size:document.documentElement.scrollWidth,width:innerWidth,elements:[...document.querySelectorAll('body *')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1&&!el.closest('.history-table-wrap')}).slice(0,8).map(el=>[String(el.className),Math.round(el.getBoundingClientRect().right)])}));
        assert.ok(overflow.size<=overflow.width,'History overflow at '+width+': '+JSON.stringify(overflow));
        if(width===390)await hist.screenshot({path:'test-centre-history-mobile.png',animations:'disabled'});
      }
      await fixture.locator('#change-track').click();
      await fixture.locator('[data-track="neet"]').click();
      await hist.locator('.history-card').first().waitFor();
      assert.equal(await hist.locator('.history-card').count(),2);
      assert.match(await hist.locator('.history-card').first().innerText(),/1.67 \/ 18/);
      assert.equal(await hist.getByRole('link',{name:'Review this attempt'}).count(),1);
      assert.match(await hist.locator('.history-card').last().innerText(),/Summary only/);
      await fixture.evaluate(()=>{
        localStorage.setItem('tclab.analysis.history.v1','{corrupt');
        window.TestCentreAI.mountHistory();
      });
      assert.match(await hist.locator('.history-empty').innerText(),/History unavailable/);
      await fixture.evaluate(()=>localStorage.setItem('tclab.analysis.history.v1','[]'));
      await hist.getByRole('button',{name:'Retry history'}).click();
      assert.match(await hist.locator('.history-empty').innerText(),/No saved attempts yet/);
      console.log('PASS: History scope, real metrics, exact snapshot links, summary-only, search/type/order/pagination, keyboard focus, corrupt storage recovery and mobile layout.');
    } finally {await fixture.close()}
    console.log('PASS Test Centre home at four widths, all five exam tracks, navigation, saved paper, filters and theme');
  } finally {
    await page.close();
  }
}
