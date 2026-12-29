# Test Centre: professional workspace, iteration 1

## Benchmarks and design decisions

* [Official GATE 2026 mock](https://gate2026.iitg.ac.in/mock-test-links.html): mock's role is CBT familiarization, not a scored practice service. The timed runner stays a simple working environment; preserve question content, timing, navigation, marking and review logic. No spectacle while taking an exam.
* [Official GATE paper pattern](https://gate2026.iitg.ac.in/question-paper-pattern.html): timed computer-based test, published marks and MCQ/MSQ/NAT rules. Do not imply that local source coverage, scoring and mock practice are the official exam.
* [Testbook ECE test catalogue](https://testbook.com/gate-ec/test-series): distinct full tests, subject-based practice and previous papers make browsing easier. Use strong mode labels, meaningful metadata, searchable/filterable catalogues and real state, not commercial branding or copied assets.

The application already separates GATE EC/EE/CS, NEET UG and CUET PG; includes saved attempts, account-scoped state, question palettes, image rendering, original-source papers, review filters and daily performance. No duplicate trackers or fake statistics. Iteration 1 improves the existing flows instead of adding new data or replacing the engine.

## Acceptance checklist

- Home: visibly named active exam, explicit change-exam control, labeled navigation, latest paper action reflecting actual saved state; first quick paper remains visible at 320, 390, 768 and 1280 px.
- Archive: full-paper / topic / unit modes have explanations, year sorted newest first, search, status, group and reset controls, count of matching sets and recovery action for no matches. EE/CS still paper-only.
- Generic catalogue: actual count, subject/search and working reset, usable empty state. No change to underlying test definitions.
- Error: failure to fetch an archive is explicitly shown with retry; no loss of saved attempts.
- Runner: visually coherent but deliberately calm, preserved answer keyboard controls, mark/clear/submit/palette/timer, score and review navigation. No animation or extra interaction latency.
- Responsive: no page overflow at the four widths, controls fit, screenshots of desktop/mobile overview, archive and runner. Theme retains light/dark support.
- Regression: existing unit and browser tests (all branches, previously saved/new attempts, login/guest state, paper images/scoring, review and exam switching) must pass.

## Unresolved / next iteration (after review of this release)

- Existing AI generator upstream may fail even while health reports configured. The service has separately returned HTTP 502 on a live MCQ diagnostic; this is not a UI problem, and this release changes neither backend nor credentials. Keep actual errors visible rather than claiming generation always works.
- Review exact attempt history affordances and filters after current workspace is evaluated. Consider only improvements supported by existing saved data.
- Verify production after publication; check one representative full-paper workflow in a synthetic guest test, no changes to real student attempts.

## Iteration 2: universal interaction and mobile palette

The shared Prism effect runs on enabled semantic buttons, actionable links, summary controls, button-like inputs, and equivalent ARIA controls, including dynamically added controls and open shadow-root elements. An open dialog hosts its own overlay; rapid clicks replace the prior animation instead of piling up. Standard animation is 560 ms; timed test controls use a smaller 300 ms profile. Both honor reduced-motion preference, preserve native keyboard activation, and never cancel, delay, or replace an action. Full-document links navigate normally, so only the visible portion before navigation can render. Disabled/hidden/inert controls get no effect.

- Use `data-prism="standard"` or `data-prism="gentle"` on an opt-in page and load shared v3 stylesheet/script; a timed game/control region can set gentle independently.
- Preserve familiar CBT interactions as shown in the [official GATE 2027 mock](https://gate2027.iitm.ac.in/mock_test_links); keep scoring, questions and official look distinct from decorative catalogue.
- Keep 320 px and 390 px layouts free of horizontal overflow; readable focus and color contrast. Aim for 44×44 CSS px touch controls (WCAG enhanced target size) or 24 px minimum with adequate spacing. These are design goals, not blanket accessibility certification.
- Honor [WCAG animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), avoid repeated flashes and do not delay user actions. Aim for responsive interactions consistent with [INP](https://web.dev/articles/inp) guidance; no measured field latency claim.
- Mobile question palette moves into ordinary action flow (no overlap with Mark for review); all existing question palette controls, timers, navigation and review remain unchanged.

## Iteration 3: usable attempt history

Existing device history already has account and exam/branch scope; the existing My Results account panel owns cloud history. Improve the in-workspace view, not another analytics tracker.

- Accurate count in the collapsed history summary; search by test/subject/year, practice type selection, date ordering, six attempts per page, clear filters and accessible empty/storage-retry states.
- Cards show stored score/total, accuracy and outcome counts. Older rows without score/total explicitly show Not retained. For new generic submissions retain already-calculated score/total in the existing history row; no new key or score calculation. A matching latest review can supply its stored score, never a different attempt.
- Review only links to a matching, locally retained GATE attempt snapshot or exact generic test ID and submission timestamp. Missing/overwritten result data is labeled summary-only, not linked to a different attempt.
- Keep unit/topic breakdowns available via responsive, labeled tables; no invented aggregate performance, no changes to account sync/backend.
- Browser fixtures are synthetic and isolated, not actual user attempts. Validate account/branch isolation, exact/no-snapshot behavior, negative score display, filtering and reset keyboard focus, pagination, corrupted storage retry, 320/390/1280 widths and existing scoring/runner tests.
