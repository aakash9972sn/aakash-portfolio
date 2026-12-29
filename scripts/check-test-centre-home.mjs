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
    await click('#activity-history summary');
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
    console.log('PASS Test Centre home at four widths, all five exam tracks, navigation, saved paper, filters and theme');
  } finally {
    await page.close();
  }
}
