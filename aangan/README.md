# Aangan Academy — product implementation and release boundaries

Aangan is an original, installable web learning workspace for Indian English learners, with a mobile bottom navigation, desktop sidebar, reduced-motion CSS artwork, light and dark themes, and a progressive web app shell. The former placement coach remains accessible with its original data keys unchanged; Aangan uses a separate browser-local key.

## Included in this iteration
- Guest profile, editable goals, language, level, challenges, time, interests and learning preferences; daily plan, real streak and practice history.
- 24 original compact CEFR-oriented lessons, examples, Hinglish explanations, speech playback, multiple-choice checks and open speaking tasks. This is a starter curriculum, not a complete CEFR-accredited course.
- 20 guided roleplays, ten original speech topics, ten interview packs with STAR guidance, five scripted group discussions, custom topics, public-speaking timer, seven sound/stress practice guides, and free talk. The guided coach is explicitly scripted. Personality and correction choices are passed to optional hosted text AI.
- Real browser MediaRecorder recording, local replay, optional browser transcription, editable transcript, duration, transcript-derived words/fillers/estimated WPM, coarse low-amplitude frame fraction from Web Audio. The latter is not a pause score, and no pronunciation, intonation, task or fluency rating is fabricated.
- Limited clearly labelled rule-based grammar suggestions with correction/explanation/retry, user-added notebook, 1/3/7/14/30-day review intervals, 16 original vocabulary entries with Hindi meanings, examples and flashcards.
- Objective six-question initial language check providing a conservative provisional practice band only. Higher level choices remain self-selected, not certified.
- Optional text AI routed to the existing configured Gemini server, only after explicit transcript-sharing consent. New tutor system instruction requires the backend from this commit to be deployed. No provider request is made in test CI. Failure remains visible; guided practice still works. Text coaching is not live two-way speech.
- Browser-local state and data export/delete, service worker and manifest icons for installation/offline app shell.

## Production work still required
- Enable and verify Google/email sign-in, recovery, account deletion, authenticated owner-only learner data storage, opt-in guest migration, conflict-safe cross-device sync and retention/deletion policies. Do not use unrelated portfolio data collections for these records.
- Deploy/review a dedicated authenticated voice session service with per-user quotas, consent, cost controls, short-lived credentials, stream cancellation, VAD/turn-taking and interruption. The portfolio's existing optional generic live relay is not an authenticated Aangan tutor. Keep secrets server-side.
- Validate a pronunciation/alignment provider using actual audio, representative Indian English speakers, confidence thresholds and human evaluation; a browser transcript cannot establish sound-level accuracy. Add validated timing/intonation and content rubrics, independent evidence-backed assessment and speech-specific questions.
- Expand reviewed curricula, dictionary, video/listening comprehension, richer activity engines, speech-grounded audience questions, actual adaptive multi-agent discussions and personalized monthly planning. The complete original brief was recovered after the first release. Remaining scope includes richer speaking modes and interview assessments, adaptive plans and analytics, gamification, moderated optional peer practice, private account data, admin tools, and verified service cost/usage controls. Starter content meets the requested minimum counts; it is not a complete language curriculum.
- Production readiness requires testing real microphone/recognition on Android devices, backend availability and authentication, offline installation, accessibility, security and traffic limits.

## Run
Serve the repository over HTTP locally (localhost is a secure context for microphone APIs) and open /aangan/. For static GitHub Pages the path is /aakash-portfolio/aangan/. Run the browser test with Playwright Chromium installed: node scripts/aangan-academy-browser.mjs.
