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

## Conversation tutor (next voice-first milestone)

Open `tutor.html` from Home or Speaking Studio. The session uses verified
Google sign-in through the existing portfolio Firebase project, an explicit
consent gate, browser speech-to-text (when supported), the dedicated
`POST /api/ai/aangan/tutor` server route, and device speech synthesis.
Manual finished turns leave an editable transcript before sending; optional
hands-free mode sends only finalized browser transcripts after explicit opt-in.
Voice controls include pause, resume, finish turn, end session, replay,
available device voices and speaking speed. The session is limited to ten turns
and ten minutes. The backend checks Firebase ID tokens before calling Gemini;
it also caps requests per verified UID and globally (25/150 per UTC day per
server process, in addition to the existing per-IP limiter). These in-memory
limits reset when a process restarts and are not a distributed billing cap.
Set `ENABLE_AANGAN_TUTOR=false` to disable this dedicated route. No new
credential or paid subscription is required for code/tests; real calls use the
existing configured Gemini account's quota. Avoid activating paid services
without the owner's explicit authorization.

The teacher produces JSON, one short contextual response and at most two
text corrections. Every correction must quote a phrase actually in the learner's
current answer; invalid or invented excerpts are dropped. Grammar suggestions
and optional wording are distinguished; English/Hinglish guidance is shown.
A user can save a correction to the existing device-local notebook or save a
practice summary (turn count and capture duration, not fabricated speaking
minutes). The transcript itself is retained only in the current tab. User
authentication is used for access and limits, not cloud progress sync; this
does not delete or alter the shared portfolio Google account.

This is a browser-assisted **turn-based** audio experience, not a native
full-duplex speech-to-speech model or validated pronunciation scorer. Browser
recognition may use the browser vendor's audio service and does not guarantee
Hinglish code-switching. On unsupported browsers users can type and hear
device-generated responses. Real microphone, Firebase popup, mobile autoplay,
and provider behavior need device/account verification beyond mocked browser
CI. Do not infer phonemes, true speech timing, accent, or proficiency from text.

### Product coverage checklist

- [x] Guest practice, local profiles/preferences, objective provisional level
  check, dashboard, learning paths, daily goals, starter content counts.
- [x] Local recording/replay, transparent text metrics, Unicode word counts,
  basic pronunciation drills, guided roleplays/speech/interviews/GD,
  vocab notebook and spaced review. Guided GD is scripted, not multi-agent AI.
- [x] Structured optional text AI and authenticated turn-based voice tutor
  code with consent, replay, editable transcript, contextual correction and
  explicit save. Mocked end-to-end verification; live provider unverified.
- [ ] Verified Google sign-in on actual learner devices, email registration,
  recovery, account-safe separate data deletion, cross-device sync/migration.
- [ ] Full native streaming audio, interruption/barge-in, calibrated turn
  detection, noise/reconnect and actual audio pronunciation/prosody assessment.
- [ ] Adaptive personalized plans, fuller CEFR lessons and listening tasks,
  advanced Hindi/Hinglish support, richer speech/placement analytics and
  independent mastery assessment, private progress exports.
- [ ] Community/tutor booking only with moderation and privacy controls;
  secure database/admin tools, cost monitoring, operational budgets, and
  production accessibility/security/device testing.

## Unified Aangan entry point
Open `/aangan/` for all six navigation views. AI conversation is a view within Speak (\`#tutor\`); the existing question bank, answer history and skill scores are internal modules of the same application. The old public placement-coach and tutor URLs redirect into the canonical app. Existing academy and question-bank records keep their original storage keys and origin; no destructive migration or account synchronization is claimed. The drill engine is isolated in a same-origin frame to retain its existing question catalogue, evaluation, audio and history without CSS conflicts. Hosted AI remains dependent on sign-in, consent, device speech availability and backend quota.

## Structured practice and assessment lab
The primary home action starts an original six-step daily learning journey, with listening, sentence construction, Hindi-to-English translation, independent speaking/typing and spaced review. The Speak view includes an in-app assessment lab for timed self-checks, IELTS-style practice, interviews and speech evidence. These are practice exercises, not official CEFR/IELTS tests or certificates. No phoneme, accent, or certified proficiency scores are inferred from a transcript. The app continues on the same URL and APK; no separate account or new paid dependency is created.

## Live voice chat
Speak opens the live-call interface, not a recorder. It streams 16 kHz PCM through an authenticated, origin-checked WebSocket, plays spoken model output and clears pending playback on interruption. The relay is gated by `ENABLE_AANGAN_LIVE_AUDIO=true`; enable only after verifying the existing provider project's quota and billing. No raw audio file or transcript is saved by the call. If native streaming is disabled/unavailable, the automatic browser voice experience uses speech recognition → configured text AI → device voice, with automatic turn detection (not full-duplex native audio). Guided recordings and assessment recordings are separate, optional practice tools.
