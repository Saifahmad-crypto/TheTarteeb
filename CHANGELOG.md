# Changelog

All notable changes to Tarteeb. The app is local-first; no backend or account is involved.

## 7.13.0 — extras and polish (3–17)

- **Appearance (3–4):** five accent colour presets and a text-size setting (normal/large/extra-large), applied via html attributes with pre-paint boot mirrors so there is no colour/size flash on load.
- **Capture speed (5, 13):** voice input inside Quick Add, plus a Quick add Android app shortcut (`?quick=1` opens quick add once and strips the query).
- **Year in review (6):** Insights gains a year-so-far card (focus hours, tasks done, habit ticks, top category) with a share action.
- **Auto backup (7):** choose a folder once (File System Access API, Chromium); the app then writes one backup file there daily, handle stored only on-device. Backup schemaVersion 22. If the folder permission expires, the Backup page says so instead of failing silently.
- **Encrypted backups (8):** password-protected export/import (PBKDF2-SHA256 + AES-GCM); password dialogs on both sides, wrong-password errors are calm and specific.
- **CSV imports (9):** tasks CSV (generic + Todoist) with a preview-before-import step, and timetable CSV import in Academics (day/subject/start/end/room, auto-creates subjects, invalid rows counted).
- **Share card, honestly (2–3, 8):** the weekly share card now uses real session data (focus minutes, change vs last week, best day, top categories, streak, namaz marked/total), its namaz and task-title toggles actually work, and card strings are English-only (the card is an outward-facing artifact; the legacy Hinglish branches were removed).
- **Vault (C):** a new on-device vault (Dexie v17, stores-only) for photos (downscaled on-device), PDFs/files and links with notes — searchable, in Apps and the palette. Videos are excluded by design; vault blobs are deliberately not part of JSON backups (the UI says so).
- **Review fixes (1–5, 6–12 follow-ups):** visible-only Now-strip chips, persisted evening-review snooze honoured by the contextual selector, single Focus tab layer (shell drives Refresh tabs), localized Ramadan tile date, install tip only after first activity and with a real Install button when the browser offers it, Evening Review segment in the Review shell, exam chip in the Now strip, first-run Home guidance card, balanced last Apps tile, per-module heatmap metric gating, drag reorder in Customize Home, and lazy contextual cards (initial JS 290.2 KB gzip).
- App version 7.13.0.

## Phase 18b — calmer Home and regrouped navigation

- **Navigation** — the bottom bar now has exactly five items: Home, Plan, Focus, Review and Apps (on screens ≥900px it becomes a left rail with the same items plus the Settings gear, which also lives in the header next to search). A single route-to-group map in the module registry decides the active item for every route (a note editor belongs to Apps, a project to Plan); a test asserts every router route is mapped. Plan is a shell with a horizontally scrollable segmented control (Later, Projects, Learn, Deadlines, Timeline); Focus groups Timer with the Refresh tabs (Sounds, Breaks, Metronome); Review groups Week and Done plus module-gated Insights, Consistency and Weekly review segments. Segment switches use history replace and keep per-segment scroll. Existing routes keep working, including `/learn` (alias) and a new `/deadlines` route that opens Later focused on its Deadlines section. The old More sheet is gone — everything in it lives in Apps or the shells. Apps shows tiles with a live status line for every enabled module (next class, next prayer, balance, current guitar step…), a Recently used row from `lastUsed`, and a quiet section (Settings, Backup, About, What's new, Try with sample data). Keyboard go-chords (g then h/f/n/p/l/a), the palette, share target, notifications, .ics links and desk hotspots are unchanged.
- **Home** — one banner at a time by priority (data/storage warning, backup reminder, app update, tip; demo keeps its own banner and suppresses the rest). The quick brain dump stays first; the desk is smaller (max-height 40dvh, centred, labels toggle kept, destinations grid removed — Apps replaces it). A Now strip shows at most three chips (next class, next prayer / Ramadan sehri-iftar while active, daily-goal progress). Base cards are Today's 3, Deadlines (top 3 + See all), Habits and the compact Namaz card. A contextual zone shows at most two cards by pure priority (evening review due, weekly review window, exam within 30 days, Ramadan active, guitar current step, the 18a Tidy card), each with "Hide for today" stored by date. The today's-classes card stays after the base cards because it is still the one-tap attendance marker. **Customize Home** (Home overflow button and Settings → Home and desk) reorders/hides base cards with up/down buttons and a Reset with Undo; stored as `settings.homeLayout`, included in Export/Import (backup schemaVersion 21). Same default layout for new and existing users. The desk SVG file is untouched. App version 7.12.0.

## Phase 18a — optional modules

- **Module registry** — `src/modules/registry.ts` is the single source of truth: core pages always exist, and each optional module (academics, namaz, ramadan, money, guitar, notes, accounts, insights, reviews) declares its routes, More-menu entries, palette actions, search sources, Home cards/chips, Timeline layers, calendar indicators, Hafta/Insights sections, heatmap metrics, review steps, share-card options, settings sections, reminders, badge contributions, background jobs, desk hotspots and lazy chunk. Surfaces ask the registry (`isModuleOn`, `moduleForPage`, `useModuleEnabled`) instead of hard-coding page names. A registry-consistency unit test fails if any route is undeclared or doubly owned. Behaviour for enabled modules is unchanged; the desk SVG file is not edited.
- **What off means** — hidden in navigation/More, palette, search, Home, Timeline, calendar, Hafta, settings sections and share-card options; stopped: class reminders, the Pomodoro prayer-pause (namaz) and sehri/iftar pause (ramadan), Ramadan auto-mode, the guitar Focus picker/log (the Guitar category remains a plain category), and add-note surfaces (notes). An off module's lazy chunk is never requested. Data is never deleted: everything stays in IndexedDB and in Export/Import, and returns untouched. Deep links to an off module open a calm "This module is off" screen with Turn on / Back. Desk hotspots for off modules get a `module-off` class (dimmed, no hover glow), an "(off)" marker in aria-labels and labels, and a "Turn on?" sheet. Dependency rule: Ramadan needs Namaz — switching Namaz off asks first and also hides Ramadan; switching Ramadan on brings Namaz on.
- **Settings** — new `modules` setting (backup schemaVersion 20; old backups/imports without the key default to all-on, so existing users notice nothing). First section in Settings (`#/settings/modules`, also in the palette): switches with quiet per-module entry counts, instant apply with Undo, Minimal/Student/Everything presets with a confirmation listing what hides/shows, and a quiet 60-day-unused hint inside this section only (dismiss snoozes 90 days; never in demo).
- **Onboarding** — new users get a "What will you use Tarteeb for?" card right after the language choice (Minimal preselected, skippable; the demo card stays last). Existing users never see it; instead Home shows a one-time dismissible "Tidy your app" card deep-linking to Modules settings. Demo mode starts with every module on. App version 7.11.0.

## Phase 17e — demo mode with sample data

- **Isolation first** — demo mode runs on a completely separate IndexedDB database (`tarteeb-demo`, chosen once at startup in `lib/demo.ts` before any data access; exactly one exported `db` instance per page load). Every other storage location is prefixed with `demo:` in demo (theme mirror, timer state, note drafts, reminder markers, last guitar item, onboarding flag, pending share; the app lock key is never read or written in demo; BroadcastChannel names prefixed too). Switching in, out or resetting always reloads the page — mode never switches live. The flag lives in sessionStorage, so closing the tab ends the demo. Language/theme are copied read-only from real settings at entry (cold `?demo=1` uses the pre-paint mirror read-only plus browser language, since the real database must never open in demo).
- **Explore safely** — a permanent banner on every screen ("You are viewing sample data. Your own data is untouched.") with Reset sample data and Exit demo, sitting above the bottom nav with the quick-add button shifted clear. Entry points: the last onboarding card, About → "Try with sample data" (with confirmation), the command palette, and the `/?demo=1` deep link (query stripped after reading; the app shell is served offline once cached). In demo, export/import/share backup and undo-import are unavailable (Backup page and the Settings backup card say so calmly), as are the backup reminder, notifications and permission prompts, geolocation (prayer times use a sample city), the app-icon badge, the app lock, the share target, voice input and service-worker update prompts. Audio/metronome still work; .ics downloads stay allowed, labelled "-sample".
- **Sample data** — a pure, deterministic seed (`seedDemo(now, locale, seed)`, small seeded PRNG) generates a generic first-year engineering student world relative to today: 3 projects with next steps, ~25 tasks/deadlines (a few overdue by at most 3 days, some due today, subtasks, recurring), 4 habits with realistic streaks plus a weekly-target habit, a partly-done Today's 3, brain dump, 5 subjects with timetable/attendance (one below target), syllabus in all statuses, 2 upcoming exams, marks and an SGPA, 12 weeks of focus sessions across categories, a daily goal, evening + weekly reviews, 6 notes, a small money history with budget, a sample guitar course ("Lesson 1" placeholders, current step set, practice logs), 2 fake accounts (`@example.com`), and 7 days of prayer marks. Ramadan is not seeded. Text comes from the `demo` locale section in both languages. Reset wipes the demo database and re-seeds; exit wipes it and reloads into the real app.
- **Tests** — unit: seed determinism, relative dates, intended-overdue only, no personal data (only `@example.com`), localized text, and the dataset passing the backup importer's schema checks. Playwright: a full round-trip (real task + snapshot of the real database and real localStorage → demo session with adds/completions/settings/reset/exit → byte-for-byte identical real data), `indexedDB.open` never called with the real name in demo, `Notification.requestPermission`/`setAppBadge`/geolocation/`navigator.share` never called, export/import unavailable, demo ends with the session flag, cold `?demo=1` and offline-after-first-load work, and an app-lock user's lock survives the round-trip. App version 7.10.0.

## Phase 17d — guitar course tracker

- **Tracker** — `/guitar`: courses > optional grades > modules > items (lesson/practice/song/exercise/other), each with status (Not started/Watched/Practising/Comfortable; weighted progress 0/25/50/100%, shown plainly), optional link (https only, opened safely), target BPM and note. Reference course create modes: empty, a generic Beginner-outline template (headings only, no provider content), or bulk paste (`# module`, `* song`, `~ routine`, plain = lesson) with a live preview and duplicate skipping. One "I am here" pointer per course with an optional catch-up prompt; module "Ready to move on" checklist plus manual done (with a once-only "Mark done anyway?"); tap a status chip to advance with Undo; windowing past 200 rows; archived courses restorable.
- **Practice** — manual logs (date, minutes, item/module, BPM, free metric label+value+unit, note) and stats: minutes this week/total, practice days in 28 days, an 8-week chart with a text alternative, status counts and per-metric line charts. Focus gains a skippable Guitar item picker ("What are you practising?", remembers the last) that links sessions; completing a linked session offers a BPM/metric log. Metronome prefill/save-BPM works both ways. A Home card shows the current step (Practise now / Open lesson / Mark watched, no guilt copy). Item "Add to Today" creates a linked task; completing it asks once whether to advance the lesson status. Hafta gains one optional guitar-minutes line, Consistency a "Guitar minutes" metric, search finds courses/modules/items and logged notes, and the share card can include minutes only (new default-off option — never titles or links).
- **Data** — Dexie v16 adds `guitarCourses`, `guitarGrades`, `guitarModules`, `guitarItems`, `practiceLogs` (stores-only; 17c rows untouched, chain-tested). Backup `schemaVersion` 19 includes all five tables plus session/task guitar links; old backups import fine. The Backup screen says backups contain course titles and links. App lock hides all guitar data while locked. App version 7.9.0.

## Phase 17c — notes, weekly review

- **Notes** — plain-text notes (max 20,000 chars) with optional title, pin, and one parent (project/subject/chapter/item or none) in a new Dexie `notes` table (v15; stores-only migration). List at `/notes` sorted pinned-first by updated time with excerpt, parent chip and date; filters All/Pinned/Projects/Subjects/Unattached; windowed past 200 rows. Full-screen editor with growing text area, character count, attach picker, pin toggle, delete with Undo, and autosave: ~500ms debounce plus flush on blur, visibility hidden, pagehide and unmount, backed by a localStorage crash draft. A second tab changing the same note shows a "changed in another tab" banner (Show theirs / Keep mine) instead of overwriting. URLs in excerpts open safely (new tab, `noopener`). Notes sections appear on project detail, subject syllabus and chapters/tasks (Add note), brain-dump items get "Make note" (with Undo), and quick-add/command palette have New note. Search indexes titles and bodies with highlighted excerpts; weekly share card, Insights and the badge never include notes. Deleting a parent with notes asks keep-unattached vs delete-together (projects and items; subjects archive with notes attached). Backups (schemaVersion 18) include notes and say so on the Backup screen.
- **Weekly review** — guided five-step flow on one scrolling screen (`/weeklyReview`): Look back (read-only numbers from existing Hafta/stats functions plus 17b goal days, attendance-below-target subjects, exams in 14 days, quiet projects; optional prayer line, off by default), Reflect (three optional prompts, each saveable as a note), Clean up (overdue Today/Reschedule/Later/Delete, stale Later items one at a time, brain-dump triage — all with Undo), Plan (weekly-focus project via the existing feature, next-7-days deadlines/exams, up to 3 goals), Done (stores the review with a frozen look-back snapshot; no confetti). Schedule settings (day/time/on-off, default Sunday 18:00), home card visible from the scheduled moment until Tuesday 23:59 or completion, always startable from More/Hafta, plus an optional weekly .ics reminder with the honest calendar note. Reviews live in a `weeklyReviews` table keyed by week start; past reviews list under History with editable answers and goal ticks. Hafta shows this week's goals. Money is never included; prayer only when opted in.
- **Data** — Dexie v15 adds `notes` and `weeklyReviews` (empty at upgrade; 17b data untouched, chain-tested). Settings gain `weeklyReview` schedule. Backup `schemaVersion` 18; old backups import fine (missing tables = empty). App version 7.8.0.

## Phase 17b — settings, focus goal, badge, app lock

- **Settings reorganisation** — cards grouped into nine described sections (General, Home and desk, Focus and sounds, Prayer and Ramadan, Academics, Reminders and calendar, Data and backup, Privacy and security, About and what's new) with a keyword search box, `#/settings/<section>` deep links with brief highlight, and per-section reset to defaults with confirmation and Undo. Stored keys/values unchanged; week-start moved to General. Settings sections are in the command palette.
- **Daily focus goal** — off by default; presets 30/60/90/120 plus custom minutes and goal weekdays. Progress ring on Focus, compact chip on Home, existing celebration once per day when reached (respects the Celebrations setting; missed days show nothing). Full effective-date history in settings: past days judge against their own goal. Weekly summary gains a goal-days line and Consistency gains a "Goal met" metric.
- **App icon badge** — Badging API where supported; count is overdue + due-today tasks/deadlines only (never worship, money or other categories). Updates on open, data changes, becoming visible, and at midnight. Setting default off, hidden where unsupported, with honest "cannot update in the background" copy.
- **App lock** — optional, default off. 4–6 digit PIN stored only as a salted PBKDF2 hash in device-local storage (never exported/imported); lock on open and on return from background after a chosen delay (immediately/1/5/15 min). Five wrong tries add persisted, increasing backoff (30s → 15m). One-time recovery code shown once at setup; without it, erase-to-start-over with typed confirmation. Honest non-encryption wording in Settings, Backup and About. While locked: reminders/notifications keep working (in-app toasts hidden), shared text still saves to the brain dump, running timers/audio keep running, and no private text reaches the DOM.
- **Data** — settings gain `focusGoal`, `focusGoalHistory`, `appBadge` (all default-safe for 17a data/backups); no Dexie change, backup `schemaVersion` stays 17; app lock data is device-local and never in backups. App version 7.7.0.

## Phase 17a — health, reliability, accessibility

## Phase 16a — in-app polish

- **Living desk** — root classes `today-1/2/3` (cumulative completed slots, day‑reset), `ramadan` while active, `.spk.playing` while audio plays; the whiteboard ticks and lantern in the artwork reveal from those classes. No new hotspot.
- **Celebrations** — 3/3 moment (tick, card pulse, ≤24‑particle CSS confetti ~900ms, toast, light haptics) once per day; one‑time milestones (first focus, first all‑habits day, streaks 7/14/30/60/100 with habit‑detail chips, first backup, first fully‑studied subject) remembered in settings. Never for worship data. New "Celebrations" setting (default on); haptics reuse Vibration. Reduced motion: static tick + text only.
- **Micro‑interactions** — 150ms fade+rise transitions, `scale(0.98)` press states, 180ms list entrances, dialog/sheet exit fades, toast stacking, count‑ups, 150ms‑delayed skeletons, 2px accent focus rings. Transform/opacity only.
- **Empty states** — shared line‑art `EmptyState` for Later, Deadlines, Projects, Learn, Done, Syllabus, Exams, Money, Insights, Consistency, Accounts, Timeline and Ramadan history.
- **Consistency** — audit fixes and `docs/DESIGN.md` (tokens, type, components, motion, do/don't).
- **Data** — settings gain `celebrations`; backup `schemaVersion` 17; app version 7.5.0. No Dexie change.

## Phase 15 — Ramadan mode

- **Ramadan mode** — Auto/On/Off setting; Auto starts 7 days before the Hijri-estimated start (gentle "Ramadan is near" card) through Eid day. Shift −2…+2 for the local moon sighting or enter day 1 manually; 29/30-day month only once Eid is marked. Hijri date shown beside Gregorian; past months read-only in History.
- **Today screen** — sehri ends (Fajr − margin) and iftar (Maghrib + adjustment) with live countdown and the masjid-timetable confirmation line; optional one-tap check-ins with Undo (fast/not fasting with an editable Qaza counter and no reason asked, sehri/iftar done, taraweeh, Quran pages/Juz, sadaqah). Quran plan with recomputed daily target and a 30-cell Juz grid. Last ten nights from the 21st (begins at Maghrib on day 20) with odd nights gently marked. Warm Eid card with a month summary.
- **Integrations** — Timeline sehri/iftar markers, one Evening review line, Home card, desk SVG `ramadan` class (file untouched), Pomodoro/ambient pause at sehri/iftar, optional Weekly summary section, share card only when toggled on, and a Ramadan .ics download with VALARMs and stable UIDs. Search never indexes check-ins.
- **Data** — settings gain `ramadan`; Dexie v13 adds Ramadan tables with no existing-row changes; backup `schemaVersion` 16; app version 7.4.0.
- **Tests** — Hijri/shift/month-length maths, night rule, Quran plan, sehri/iftar, ICS, migration from Phase 14 data, backup round trip, Playwright mocked-clock month walk. Scans clean; contrast 332 pairs 0 AA failures.

## Phase 14 — habit upgrade, Insights, Money tracker

- **Habit upgrade** — schedule types (daily / X×week / weekdays), skip days without breaking streaks, pause until a date, archive instead of delete. Pure streak engine with documented rules; 30-day completion excludes skips. Detail screen with last-30-days editing, notes and backfill. Home shows "2/3 this week" for weekly habits.
- **Insights** — descriptive cards only (best time/weekday, session length, categories, planned-vs-done, task flow) with "Needs more data" states and a range switcher. Namaz excluded by default; optional neutral prayer card. No scores, no judgements.
- **Money** — private expense tracker: integer paise, INR formatting (lakh grouping), categories, hide-amounts, two-tap add with Undo, month view with calm budget tone, repeat templates generated idempotently, CSV export with BOM. Never searched, never on the share card or Insights; backup screen warns backups contain money too.
- **Data** — settings gain `money` and `insights`; items gain habit schedule fields; `HabitLog` gains status/note. Dexie v12 adds money tables and backfills habit fields (existing streaks stay valid); backup `schemaVersion` 15.
- **Tests** — habit streaks for every schedule type, insights thresholds, money maths/CSV/idempotence, migration from Phase 13 data, backup round trip, Playwright habit/insights/money flows. Scans clean; contrast 330 pairs 0 AA failures.

## Phase 13 — today timeline, month calendar

- **Data** — items gain optional `scheduledStart` (local "YYYY-MM-DDTHH:MM") and `durationMin`; deadline (due) and time block (when) are separate. Recurring scheduling is per occurrence. Settings add timeline day start/end, snap, default block and Hijri. Dexie v11 backfills to null; backup `schemaVersion` 14.
- **Timeline** (`/timeline`, lazy) — day view with prev/next/Today, now-line, all-day strip; prayer markers, timetable classes, scheduled task blocks and past focus sessions; side-by-side overlaps, "Overlaps X" notes, free-gap chips.
- **Scheduling** — tray of unscheduled tasks; long-press drag or tap-a-slot; move/resize with 15-min snap and edge auto-scroll; pointer events only; keyboard (arrows/Shift+arrows/Enter/Delete) with `aria-live`; yesterday's leftovers return to the tray; undo for every change.
- **Month calendar** — `List | Month` on Deadlines; week-start grid, swipe months, icon+count indicators, optional Hijri, day sheet with exams/deadlines/scheduled/classes/namaz and "Open timeline"; agenda mode for the next 14 days.
- **Integration** — Timeline in Today's 3, More, palette and desk grid; evening review can schedule tomorrow's picks; search shows scheduled times; Hafta scheduled line.
- **Tests** — pure timeline (24) and month-grid (12) suites, migration from Phase 12 data, Playwright schedule/undo/month flow in both themes. Scans clean.

## Phase 12 — smart quick add, swipe + undo, keyboard shortcuts + palette, What's new

- **Smart quick add** — pure parser for the brain dump (EN + Hinglish): relative days, weekdays, "next week", "in N days", explicit dates, times (incl. "5 baje" only with a period word), repeats, `#project` tags. Deadline / recurring task / project item as appropriate; title cleaned, empty-title fallback. Live preview chip under the input (× keeps plain note). Setting to disable. Global "+" sheet on other screens (`n` on laptop); Android share target stays plain.
- **Swipe gestures** — right = complete, left = Today/remove, 35% threshold or flick, axis-locked scrolling, icon+label backgrounds, reduced-motion safe, optional haptics. Buttons stay visible; rows keyboard-operable.
- **Undo** — central service: 8s toast (`role="status"`) for complete/uncomplete, delete, Today moves, brain-dump/settings actions, habit, prayer, subtask deletes. Exact restore incl. subtasks, syllabus links and removing a recurring next occurrence. `Ctrl/Cmd+Z` walks a 5-entry stack (not while typing).
- **Command palette + shortcuts** — `Ctrl/Cmd+K` palette (Actions + Items, reuses Phase 8a search, masked emails), lazy-loaded. `/`, `n`, `?` help, `g h/f/n/p/l/a` navigation, header "Ctrl K" chip on wide screens. Setting to disable.
- **What's new** — build-time version + bilingual entries since Phase 9a; shown once after an update (never on fresh install). History in Settings and About. `lastSeenVersion` in settings.
- **Data** — settings gain quick-add/shortcut/swipe prefs + last seen version; Dexie v10 (no new tables); backup `schemaVersion` 13; older backups import with defaults.
- **Tests** — parser phrases both languages, swipe maths, undo exact-restore, toast expiry, shortcut guards, palette, What's new gating + parity, Playwright smart-add/swipe-undo/palette flows. Scans clean; contrast 334 pairs 0 AA failures. Bundle: main 587.22 kB (gzip 161.78), palette lazy 7.38 kB. Lighthouse not installed in repo (no fresh score).

## Phase 11 — Refresh corner

- **Refresh screen** (`/refresh`, lazy-loaded): Sounds / Breaks / Metronome tabs. Desk speaker hotspot wired to it (labelled from i18n), added to the destinations grid, More sheet and Simple view. `.spk` gets a `playing` class toggled from React while audio or the metronome runs.
- **Ambient sounds** (generated in-browser only): Rain, Brown/White/Pink noise, Fan, Wind; per-sound + master volume; up to 3 at once; sleep timer with fade; remembered mix; play-on-focus, stop-at-break and prayer pause (reusing Namaz auto-pause). Tap-only start, suspended/interrupted context handling. Offline-rendered WAV via looping HTMLAudioElement + Media Session for background; honest note about screen-lock limits. Resources released when idle.
- **Break ideas**: six calm activities incl. 20-20-20 countdown and breathing (text under reduced motion). One suggestion on Pomodoro breaks with Do it / Another / Skip (deterministic rotation, can be disabled).
- **Metronome**: 30-300 BPM, beats 1-12 with 2/4/3/4/4/4/6/8 presets, accent, quarter/eighth, click/wood, volume, start/stop, tap tempo, beat dots, vibration, 5 presets, Wake Lock. AudioContext look-ahead scheduler (not setInterval). Guitar shortcut on Focus.
- **Thought parking** on the running timer: saves brain-dump tasks tagged with the category, count shown, completion-card actions.
- **Data**: settings gain `refresh`; Dexie v9 (no new tables); backup `schemaVersion` 12; older backups import with defaults.
- **Tests**: mix limit, sleep fade, break rotation, metronome beats/6-8/tap tempo; Playwright smoke for Refresh from the speaker, sound playing class, metronome, parked thought. `text:scan` clean, `colors:scan` clean, `contrast:check` 325 pairs 0 AA failures.

## Phase 10c — voice input, consistency heatmap, weekly share card

- **Voice input** — microphone button next to the brain dump (Web Speech API, feature-detected). Tap to start/stop, listening state with pulsing dot (reduced-motion aware), interim text appended to the input, never auto-saved. Language en-IN / hi-IN (default follows app language; Hindi noted as Devanagari). Handles permission denied, no speech, network error and backgrounding. One-time privacy notice (cancel allowed), repeated in About, plus a setting to disable voice. State machine in `src/lib/voice.ts` with unit tests.
- **Consistency heatmap** — new screen from Hafta and More: 12-week grid, Mon–Sun rows, respects week start. Metric switcher (Focus, Tasks, Habits %, Namaz), 5 quantile levels from the user's data, legend and no-data style, red intensity scale from tokens, aria-labels, tap shows date + value. Current/longest streak per metric with definitions. Pure `src/lib/heatmap.ts` with tests (week boundaries, week start, quantiles, intensities, aggregation, streaks).
- **Weekly share card** — "Share card" on Hafta generates a 1080×1350 PNG locally on canvas after `document.fonts.ready`. Brand, week range, focus time + change, best day, top categories, tasks done, streak. Optional namaz total and task titles (both OFF by default). Never includes accounts, emails, notes, reminders or typed text unless titles are enabled. Light/Dark card, active language, share via `navigator.share` else download `tarteeb-week-YYYY-MM-DD.png`; cancelled share not an error. Pure layout `src/lib/shareCard.ts` with tests incl. no-private-data.
- **Data** — settings gain `voice` and `shareCard`; Dexie v8 marks the settings-shape change (no new tables). Backup `schemaVersion` 11; older backups import with defaults.
- **Tests** — voice state machine, heatmap, share-card layout/privacy, migration from Phase 10a data, backup round-trip, Playwright smoke for Consistency + share-card download. `text:scan` zero sub-12px; `contrast:check` 325 pairs, 0 AA failures; `colors:scan` clean.

## Phase 10b — auto-suggest Today's 3, evening review

- **Auto-suggest Today's 3** — "Suggest" button on Today's 3 card (shown when a slot is empty). Sheet with up to 3 ranked suggestions, each with a reason chip. Tap Accept (fills one empty slot), Accept all, or "Not today" (hides item for the day). Never auto-fills without a tap.
- Scoring (`SUGGEST_WEIGHTS`): overdue 100, due today 90, due within 2 days 60, repeats today 50, focus project 45, exam within 7 days 40, class today 30, active learning 20, age bonus +1 per 3 days (cap 15). Variety: max 2 per project/subject. Deterministic tie-breaks. Pure `suggestTop3()` with unit tests.
- Candidates: tasks, deadlines, lectures, project next steps, active learning item, recurring due today. Excludes habits, completed, already in Today-3, dismissed, paused projects (unless weekly focus).
- Setting: "Auto-suggest Today's 3 when empty" (default off).
- **Evening Review** — home card at configurable time (default 21:00) until done today. Also in Settings and More sheet. Four-step flow: Today recap (done items, habits, unfinished Today-3 → Tomorrow/Back to Later/Done), Brain dump (saved as normal tasks), Tomorrow's 3 (up to 3 via suggestTop3 + marked items, saved as TomorrowPlan), "Today in one line" note (per date, shown in Done log).
- Namaz: neutral line with link to Namaz screen if any prayer unmarked. No shaming.
- Rollover: first app open of new day — unfinished Today-3 → Later; if Today-3 empty and tomorrow plan exists, loads automatically with undo toast. Once per day.
- Optional calendar reminder: daily recurring .ics at chosen time with VALARM.
- Weekly summary (Hafta): evening reviews done this week line.
- **Data** — Dexie v7 adds `tomorrowPlans`, `dailyNotes`, `eveningReviews` tables (indexed by date); existing rows untouched. Backup `schemaVersion` 10 (was 9); v1-v9 backups still import. `lastModifiedAt` tracks writes. Migration test from Phase 10a data + backup round-trip/legacy tests.
- **Tests** — suggestion scoring/variety/tie-break tests, migration test, backup round-trip test, Playwright smoke test in both colour schemes. `npm run text:scan` zero UI text below 12px; `npm run contrast:check` 317 pairs, 0 AA failures.

## Phase 10a — syllabus tracker, exam countdown, subtasks

- **Syllabus** — new Academics tab (`Timetable, Attendance, Marks, Syllabus, Exams`, horizontally scrollable at 360px). Per subject: units and chapters added one-by-one or via bulk paste (`# ` starts a unit). Chapters cycle status on tap — Not started / Studied / Revised — shown with an icon AND text, never colour alone. Progress bars per unit, subject and overall. Quick actions: "Add to Today" (creates a task linked to the chapter; completing it asks "Mark chapter as studied?") and "Create task".
- **Exams** — new Academics tab. Exam: subject, type (Mid-sem / End-sem / Lab viva / Other), date, optional time/room/notes. Upcoming list with "Today" / "Tomorrow" / "N days left"; past exams under "Past". Each exam shows subject syllabus completion and chapters-per-day needed. Home shows a "Next exam" card within 30 days; tapping opens Exams. "Add to calendar (.ics)" per exam with VALARM 1 day before and 1 hour before. Exams appear read-only in Deadlines with an exam icon (no duplicate data).
- **Subtasks** — any task, deadline or project next step can have a checklist (cap 50). Row shows "x/y" count, expands on tap. Completing a parent with open subtasks asks "Mark all subtasks done?" Recurring tasks copy subtasks unticked to the next occurrence. Done log shows "x/y subtasks". Subtasks are not separate tasks.
- **Data** — Dexie v6 adds `syllabusUnits`, `syllabusChapters`, `exams`, `subtasks` plus `syllabusChapterId` on items; existing rows untouched. Backup `schemaVersion` 9 (was 8); v1-v8 backups still import. `lastModifiedAt` tracks writes (paused during import/undo).
- **Tests** — pure functions tested (progress, chapters-per-day edge cases, bulk parser, subtask copy), fake-indexeddb migration from Phase 9a data, backup round-trip + legacy import, extended Playwright smoke test in both colour schemes, visual snapshots regenerated. `npm run text:scan` zero UI text below 12px; `npm run contrast:check` 314 pairs, 0 AA failures.

## Phase 8b-2 - dark theme (part 2)

- **Remaining screens** - Focus (timer ring, category picker, completion card, settings), Namaz (prayer list, next-prayer highlight, chooser, week strip, Qaza), Hafta/Week charts, Academics (timetable grid, attendance, marks/SGPA), Accounts, About/Privacy, Settings import/undo, storage and install hints, recurring/reminder dialogs, search, toasts, time-of-day banner, onboarding, update prompt and empty states are token-audited. No feature, route, data, icon, desk-art or light-theme change.
- **Charts** - Week bars now use `--chart-bar` (light value matches the old `muted @ 22%` exactly), best-day bars/labels use `--accent`/`--accent-text`, and axis/empty-state text stays AA on black. Charts re-colour live on theme switch.
- **Attendance colours** - progress bars use `--success`, `--warning` and `--danger` tokens instead of hard-coded hex, keeping fine / amber-warning / red-below-target states. Qaza remains neutral grey, never alarm red.
- **Contrast fix** - dark `--danger` changed from `#E5232E` to `#FF4D57` because `#E5232E` on `#0E0E0E` is 4.24:1 (below AA 4.5:1); fills keep `#E5232E`. No other 8b-1 token value changed.
- **Native controls** - dark `color-scheme` plus styling for date/time calendar indicators, colour inputs, Chrome autofill, text selection, scrollbars and accent-coloured checkboxes/radios/ranges.
- **Error boundary** - the crash screen now uses inline CSS with system colour keywords (`Canvas`, `CanvasText`, `AccentColor`, `ButtonFace`) and follows `prefers-color-scheme`, so it stays readable even if the stylesheet or tokens fail to load.
- **Print** - `@media print` forces the light token set and removes the desk filter, so printing from dark mode stays on white.
- **Tooling** - `npm run colors:scan` now reports zero hard-coded component colours. New `npm run contrast:check` renders the dark app in Chrome, composites alpha backgrounds and fails on AA misses. Playwright gained `visual-light` and `visual-dark` projects that snapshot every main screen; smoke tests run in both colour schemes. README updated.
- **Fixed colours that remain** - token definitions in `src/index.css`, the untouched `tarteeb-desk.svg`, the data-only subject default in `src/lib/subjectColors.ts`, and the light manifest `background_color`.

## Phase 8b-1 - dark theme (part 1)

- **Theme setting** - Settings > Theme offers Light / Dark / System (default System). Applied via `data-theme` on `<html>`, persisted with settings, mirrored to `localStorage` for the pre-paint script, and included in Export/Import. `system` follows `prefers-color-scheme` live.
- **No white flash** - inline `<head>` script sets `data-theme`, `color-scheme` and the browser `theme-color` before CSS or the app bundle loads; falls back to the device preference when nothing is saved.
- **Dark tokens** - true black (`#000000`), neutral surfaces (`#0E0E0E`), borders (`#242424`/`#262626`), text (`#EDEDED`), AA muted (`#9A9A9A`), button red `#E5232E`, brighter text red `#FF4D57`, soft red selection tint and `#4CC38A` success. No warm tint; shadows are replaced by borders and surface lift.
- **Desk scene** - frame uses `#262626` on `#0E0E0E`, the SVG art dims with `brightness(0.9)` while lamp glow, badges and long-press labels stay crisp. Tooltip labels become dark surface / light text.
- **Screens** - app shell (header, nav, More, dialogs, toasts, search), Home (brain dump, chips, Today's 3, Deadlines, Habits, Namaz-today, backup banner), Later, Projects, Learn, Done and Settings are token-audited for both themes. Focus/Namaz/Hafta/Academics/Accounts and charts remain for 8b-2.
- **Data** - backup `schemaVersion` 7 to 8; old backups without `theme` import as `system`.
- **Tooling** - `npm run colors:scan` reports hard-coded colours left outside `src/index.css`, the desk SVG and tests. README and changelog updated.

## Phase 8a - search, share target, attendance reminders

- **Global search** - header button (and desktop `/`) opens an offline, grouped search over brain-dump tasks, deadlines, projects (title + next step), learning queue, Done log, subjects, assessments and AI-account tool/label/notes. Account emails are never searchable and stay masked. 150 ms debounce, highlighted matches, 10 per group + "Show more", Arrow/Enter/Escape keyboard support, focus returns to the trigger, no history.
- **PWA share target** - `/share` with `title`/`text`/`url` in both manifests. One shared item becomes one brain-dump task with a toast + Undo and a 2-second highlight. Title/URL deduplication, trimming, 5,000-character cap, empty-share message, double-add/StrictMode guard, offline service-worker fallback, and an install-support note in Settings and About.
- **Attendance reminders** - Settings > Academics: daily "Mark attendance in Tarteeb" reminder (time + Mon-Sat weekdays) and timetable-based class reminders (alarm 0/5/10/15/30 min, optional until date, stable `slotId@tarteeb` UIDs, increasing `SEQUENCE`). Shared `.ics` generator gains floating local times, 75-octet folding and proper `PT0M`/`-PT{n}M` alarms; UI warns about re-imports and says only the calendar app can remind when Tarteeb is closed.
- **In-app class toasts** - while open, a class inside the window shows the existing toast and a system notification only when permission was already granted. No new permission prompt.
- **Data** - `academics.reminders` normalized on import; backup `schemaVersion` bumped from 6 to 7 (older backups load with defaults).
- **Tests** - share parser, `.ics` rules/alarms/UIDs/folding, reminder-window logic, settings normalization and locale parity; Playwright adds search > editor, single shared item with duplicate guard, and a downloaded attendance `.ics`.

## Phase 6 - v6.0.0 (academics + recurring tasks)

- **Academics screen** (More sheet + home card): Time Table / Attendance / Marks tabs, semester switcher, auto-created "Semester 1", old semesters read-only.
- Subjects with code, type, credits, teacher, colour; per-subject attendance target (global default 75%).
- Weekly timetable Mon–Sat (Sunday optional) with day tabs; "Aaj ki classes" home card with one-tap Present / Absent / Cancelled saved per date + slot; hidden when no timetable exists.
- Attendance: attended/total/percentage (1 decimal), amber/red progress bar, bunk calculator (`canMiss`/`mustAttend` exact formulas), what-if calculator, manual past entry, per-subject history with delete, missed-mark prompt.
- Marks: weighted assessments with pending weightage, target planner with "not achievable" case, SGPA from credits × grade points, CGPA across semesters (weighted, manual past entries), editable grade scale, percentage estimate (CGPA × 9.5 by default).
- **Recurring tasks**: Daily / weekly weekdays / monthly date / every N days or weeks with optional end date; next occurrence is generated from the due date (not completion date), missed occurrences collapse with a counter, "only this / this and future / stop repeating" edit & delete, repeat icon in lists.
- Dexie v5: seven new tables plus `repeatId`/`repeatMissedCount` on items; schema-only v5 fixes the compound indexes. Backup `schemaVersion` 6; v1–v5 backups still import.
- New pure test suites (bunk/marks/SGPA/recurrence, 103 unit tests total), fake-indexeddb migration test (Phase 5 → Phase 6, nothing lost), extended Playwright smoke tests (academics flow, recurring completion, offline academics, backup includes new data).
- Hinglish strings live in `src/features/academics/strings.ts` and `src/features/recurrence/strings.ts` for later translation.

## Phase 5 — v5.0.0 (hardening & launch readiness)

- One-time, skippable 3-card first-run tutorial; replay from Settings.
- Versioned backup v5 (`schemaVersion` + nested `data`), import preview and confirmation, automatic pre-import snapshot with one-time undo, clear rejection of corrupt/foreign files. Legacy v1–v3 backups still import.
- “Last backup: X din pehle” and a 14-day dismissible home reminder.
- Storage status (persisted + estimated usage/quota) and an IndexedDB-unavailable warning.
- Global error boundary with working data export and reload.
- PWA hardening: manifest, shortcuts, maskable/apple/favicon icons, offline shell, iOS meta tags, and prompt-based updates that never interrupt a running timer.
- Lazy-loaded routes, configurable analytics (off by default, cookieless), SEO/OG/Twitter meta + 1200×630 OG image, About/Privacy screen.
- Startup performance: tutorial paints before the planner mounts, below-fold home sections mount on scroll, desk SVG inserted in slices, fonts subset; measured mobile Lighthouse 92 (LCP 0.8s, CLS 0, TBT ≈ 0.3s).
- ESLint, Playwright smoke tests (planner flow, Pomodoro, offline reload), `vercel.json`, README and this changelog.

## Phase 4 — v4.0.0 (interactive desk homepage)

- Inline `tarteeb-desk.svg` with ten clickable hotspots, keyboard support and long-press labels.
- Desk / Simple view setting, labels toggle, phone icon grid.
- Live overlays: time-of-day window tint, focus lamp glow, prayer pulse, Today’s 3 and deadline badges.
- Two-column desktop layout; all Phase 1–3 cards remain reachable.

## Phase 3 — v3.0.0 (namaz, accounts, reminders)

- Offline namaz times (adhan), prayer marks, history, weekly stats and 30-day `.ics`.
- AI tool account metadata with secret blocking and masked emails.
- In-app reminders + per-reminder `.ics`; backup v3.

## Phase 2 — v2.0.0 (focus + weekly review)

- Timestamp-based Pomodoro with recovery, wake lock and prayer pause.
- Weekly focus, Hafta summary, Sunday banner, backup v2.

## Phase 1 — v1.0.0 (planner)

- Brain dump, Today’s 3, deadlines, habits, lectures, projects, learning queue, Done log.
- JSON backup/import, persistent storage, installable offline PWA.
