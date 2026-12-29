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
