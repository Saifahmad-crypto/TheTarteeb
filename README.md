# Tarteeb

**Tarteeb-e-Sukoon.** A local-first personal planner with optional Firebase cloud sync & direct chat. Everything lives in your own browser (IndexedDB via Dexie).

## Stack

- Vite + React + TypeScript
- Tailwind CSS
- Dexie + `dexie-react-hooks` (IndexedDB)
- `@phosphor-icons/react` (single icon set)
- `vite-plugin-pwa` (installable + offline, prompt-based updates)
- Self-hosted Fraunces + DM Sans (offline-safe)
- Vitest (unit) + Playwright (end-to-end) + ESLint

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build
npm run test       # unit tests: stats, prayer, ICS, accounts, desk, academics (bunk/marks/SGPA), recurrence, theme, DB migration (Vitest)
npm run lint       # ESLint
npm run i18n:scan  # fail on hard-coded Hinglish
npm run colors:scan # fail on hard-coded colours outside the token layer
npm run contrast:check # render dark mode in Chrome and fail on WCAG AA misses (build first)
npm run test:e2e   # Playwright smoke + offline + light/dark screenshots (build first)
npm run preview    # serve dist/
```

## Deploy

### GitHub

```bash
gh repo create TheTarteeb --private --source=. --remote=origin --push
```

Ya GitHub par empty repo banao, phir:

```bash
git remote add origin https://github.com/<user>/TheTarteeb.git
git push -u origin main
```

### Vercel

`vercel.json` already included (SPA rewrite + immutable asset headers). Import the GitHub repo at [vercel.com/new](https://vercel.com/new) — no env vars needed. Or with CLI:

```bash
npx vercel login
npx vercel --prod
```

PWA `start_url` `/` hai, is liye root domain par deploy karein (Vercel default). Data build-time par nahi, browser IndexedDB mein rehta hai.

### Optional analytics (off by default)

Cloudflare Web Analytics is cookieless and only counts anonymous page visits. It never sends tasks, prayers or accounts. To enable it, set one build-time env var in Vercel (or `.env.local`):

```bash
VITE_CLOUDFLARE_ANALYTICS_TOKEN=your_token
```

Leave it empty to keep analytics completely off. See `.env.example`.

> **Note:** this environment blocks the unsigned native Rollup binary (Windows Application Control). `package.json` therefore has an `overrides` entry that swaps Rollup for `@rollup/wasm-node`. It is slower but fully portable. On an unrestricted machine you can remove the override and run a normal `npm install`.

## Theme

Light, dark and System are chosen in Settings > Theme (default System). The choice is saved with settings on this device, included in JSON backups and mirrored to `localStorage` so a tiny inline `<head>` script can paint the correct theme before the first frame — no white flash. System follows `prefers-color-scheme` live while the app is open.

All colours, spacing and radii are CSS variables in `src/index.css`; `[data-theme="dark"]` swaps only their values. Dark mode is true black with neutral greys, a slightly brighter red (`#FF4D57`) for text/links/danger and `#E5232E` for buttons, with `#4CC38A` success and an amber attendance warning. Depth comes from borders and surface lift, never shadows.

Every screen - Home, Later, Projects, Learn, Done, Settings, Focus, Namaz, Week, Academics, Accounts, About, onboarding, dialogs, toasts, banners and the error boundary - uses tokens. Charts use chart tokens so bars, axes, labels and empty states stay readable on black, and they re-colour instantly when the theme changes (including during a running Pomodoro). Native controls follow `color-scheme` (date/time pickers, selects, checkboxes, autofill, scrollbars), and printing always uses the light palette.

Verification:

- `npm run colors:scan` fails if a colour is hard-coded outside `src/index.css`, `src/lib/theme.ts`, the data-only subject default and the untouched desk SVG.
- `npm run contrast:check` renders every route and key dialog in Chrome with dark tokens, composites alpha backgrounds and fails on any WCAG AA text/placeholder miss.
- `npm run test:e2e` runs the suite in both colour schemes and captures light + dark screenshots of every main screen (`e2e/visual.spec.ts-snapshots`). Light baselines are pinned to the pre-8b-2 look, so any accidental change to the light theme fails the diff.

## Phase 1 - planner

- **Brain dump** — one input, Enter to add. Items land in Later.
- **Today's 3** — pick exactly three; everything else stays in Later.
- **Deadlines** — due date, “X din baaki”, urgency sort, overdue in red.
- **Habits** — daily tick, streak counter, last-7-days strip.
- **Lectures** — open/watched.
- **Projects** — one pinned next step per project + project tasks.
- **Learning queue** — only one item active at a time.
- **Done log** — dated timeline, reopens with one tap.
- **Backup** — JSON export/import, reminder every 2 weeks, import replaces data after confirmation.
- **Storage** — `navigator.storage.persist()` requested on start + Settings.
- **PWA** — installable, offline shell and assets.
- **Local note** — “Data sirf is device me hai. Device badle to Export/Import karna.”

## Phase 2 — focus + weekly review

- **Pomodoro (Focus tab)** — timestamp-based timer (correct after background/phone lock), red progress ring, category picker, optional task/project link, custom 25/5/15 durations, long break every 4 sessions, skip break, screen wake lock, tab-title countdown, soft chime, vibration, optional notification.
- **Session recovery** — closing the app mid-session resumes the timer; if the session already ended it is auto-logged as completed. Stopping after 5+ minutes asks “Save N min?”.
- **Weekly focus** — one project per week, highlighted on home with its pinned next step; all other projects auto-pause (never deleted) and sit in a collapsed Paused section. Monday prompt with a skip option.
- **Weekly summary (Hafta)** — Monday–Sunday (configurable week start), browse previous weeks, focus total + change vs last week, per-day bar chart with best day in red, category breakdown, done tasks grouped by day, habit streaks + completion %, stuck projects, and a rules-based Hinglish summary.
- **Sunday banner** — “Hafte ka summary ready hai” on home (no push notifications).
- **Backup v2** — JSON now includes `sessions`, `settings`, and `weeklyFocus`; old v1 backups still import.
- **Settings** — Pomodoro durations, long-break interval, sound, vibration, week start, add/rename/delete focus categories.

## Phase 3 — namaz, accounts, reminders

- **Namaz tracker** — Fajr/Dhuhr/Asr/Maghrib/Isha with offline `adhan` calculations (no network, location never leaves the device). Location by small city list, device geolocation, or manual lat/lng + timezone. Karachi method + Hanafi Asr by default, per-prayer ±15 min masjid adjustment, 12h/24h, Umm al-Qura Hijri date with fallback.
- **One-tap marks** — On time / Jamaat / Qaza chooser, current prayer highlighted, “Next: Asr in 1h 24m”, sunrise + Fajr-ends hint, previous day’s Isha markable before Fajr, 30-day history editing, calm grey qaza counter, optional Tahajjud/Duha/Witr/Quran ticks.
- **Namaz stats** — weekly x/35, per-prayer counts, most-missed prayer, on-time/jamaat/qaza totals, all-five streak; also shown on Hafta and optionally in the Hinglish summary.
- **Pomodoro integration** — optional auto-pause when a prayer starts, with a calm “Namaz ka waqt ho gaya. Session paused.” card and Resume. Honest copy: closed-app notifications are not possible.
- **Prayer calendar** — 30-day `.ics` with configurable VALARM (default 10 min), UTC timestamps, CRLF, unique UIDs per prayer/day.
- **Accounts** — per-tool account metadata (tool, label, email/username, plan, status Available/Limit/Resetting, reset time, last used, notes). Available first, soonest reset next, live “resets in 3h 20m”, masked emails with tap-to-reveal. Passwords/API keys are blocked by a secret detector and never stored.
- **Reminders** — optional date-time reminder on tasks/deadlines/lectures, daily time on habits. In-app checker every 30s (+ on tab focus), toast + system notification when permitted, dismissible home card with overdue and today, and per-reminder `.ics` (habits use `RRULE:FREQ=DAILY`). Settings explains the open-app limitation and shows the iOS install hint only where relevant.
- **Navigation** — bottom bar stays at five daily tabs (Ghar, Later, Projects, Seekhna, Done); Focus, Hafta, Namaz, Accounts and Settings live in the header More sheet, with a Namaz shortcut card on home.
- **Backup v3** — exports `namazLogs`, `accounts`, and namaz/reminder settings; v1 and v2 backups still import.

## Phase 4 — interactive desk homepage

- **Inline desk** — `src/assets/tarteeb-desk.svg` is imported with `?raw` and rendered inline (no extra request, <20 KB). Its own `<style>` and the ten `.hs` hotspots keep working.
- **Hotspots** — delegated click + Enter/Space, visible focus, and hover/focus tooltips. Mapping: whiteboard → Today’s 3, calendar → Later (no standalone deadlines page), window → Hafta, shelf → Seekhna, guitar → Focus with Guitar selected, lamp → Focus, notebook → Later, laptop → Projects, janamaz → Namaz, drawers → Accounts.
- **Touch labels** — long-press shows one object’s name; “Labels dikhao” shows all and is saved in settings. A collapsible 10-icon grid under the scene gives every destination one tap on phones.
- **Live details** — window tint follows local time (10-minute refresh), lamp glows during a focus session, janamaz pulses when the next prayer is within 15 minutes, whiteboard/calendar show red counts. All overlays are CSS/DOM, the SVG file is untouched.
- **Desk / Simple view** — Settings toggle (desk default), saved in settings and carried through Export/Import. Simple view is the exact old homepage.
- **Layout** — brain dump first, scene, then Today’s 3 / Deadlines / Habits / Namaz. At ≥900px the scene (max 520px) sits left with cards right; bottom nav and data layer unchanged.

## Phase 5 — hardening, polish and launch readiness

- **First-run tutorial** — three short Hinglish cards (device-only data, backup, install), skippable, stored once in settings. “Tutorial dobara dekho” lives in Settings. Namaz city setup stays inside the Namaz screen.
- **Backup format v5** — `{ app: "tarteeb", schemaVersion, exportedAt, data }`; filename `tarteeb-backup-YYYY-MM-DD.json`. Import validates the file, shows a preview (tasks, sessions, prayers, accounts) and asks for confirmation. Legacy v1/v2/v3 backups still import.
- **Undo import** — before replacing anything, the current database is saved as one snapshot. “Undo import” restores it once; a corrupt or foreign file is rejected before any write.
- **Backup reminders** — Settings shows “Last backup: X din pehle”; home shows a dismissible banner when the last backup is older than 14 days (hidden for 3 days after dismissal).
- **Storage status** — persisted yes/no plus approximate usage/quota from `navigator.storage.estimate()`. If IndexedDB is unavailable, a clear warning says data will not be saved.
- **Error boundary** — a crash shows a friendly screen with “Data export karo” (still reads IndexedDB) and “Reload”.
- **PWA** — full manifest (name, shortcuts for Brain dump/Focus/Namaz, maskable icon), portrait-primary, `#E5232E` theme, offline app shell, iOS meta tags, apple-touch-icon and favicon. Updates are prompt-based: “Naya version available. Update?” so a running timer is never interrupted.
- **Performance** — routes are lazy-loaded (Week carries the chart code), vendor chunks split, fonts self-hosted with `font-display: swap`, no external requests by default.
- **Accessibility** — red focus outlines, 44px coarse-pointer tap targets, labels preserved, reduced motion respected everywhere.
- **Meta** — exact title, description, Open Graph/Twitter tags and a 1200×630 OG image based on the desk illustration.
- **About / Privacy** — what the app does, what stays on-device, what is never collected, and how backup works.
- **Tests** — Playwright smoke: brain dump → project → Today’s 3 → done → export → clear → import; Pomodoro start/pause/reset; offline reload of every route.

### Startup performance

The first-run tutorial paints before the planner mounts, so the first visit never renders the desk and all home cards behind a modal. Returning users reuse the cached shell. Below-fold home sections mount when they approach the viewport, the inline desk SVG is inserted in slices, and the self-hosted fonts are subset. Measured mobile Lighthouse: see below.

### Lighthouse (mobile, measured)

Local production preview, Lighthouse 13 with default mobile throttling:

| Category | Score |
| --- | --- |
| Performance | 92–93 (median 92) |
| Accessibility | 100 |
| Best Practices | 100 |
| SEO | 100 |

LCP ≈ 0.8s, CLS 0, TBT ≈ 310–360ms. The first-run tutorial renders without mounting the full home screen behind it, which keeps startup CPU low; returning users already have the shell cached and IndexedDB warm. Fonts are subset to ~21 KB and ~30 KB. Run it yourself:

```bash
npm run build
npm run preview -- --port 4173
npx lighthouse http://127.0.0.1:4173/ --only-categories=performance,accessibility,best-practices,seo --view
```

## Phase 6 — academics + recurring tasks

- **Academics screen** — reachable from the More sheet (Graduation Cap) and the “Aaj ki classes” home card. Bottom navigation stays at five items.
- **Semesters** — “Semester 1” is created once automatically; the Graduation Cap button starts a new semester. Old semesters stay viewable, read-only.
- **Subjects** — name, short code, theory/lab, credits, teacher, colour, per-subject attendance target (global default 75%). Manual attended/total for classes from before Tarteeb.
- **Time Table** — Monday–Saturday (Sunday optional in Settings) with day chips and a vertical list at any width, including 360px. Add/edit/delete slots with subject, start/end and room.
- **Aaj ki classes** — today’s slots with one-tap **Present / Absent / Cancelled**, stored per date + slot. Cancelled classes never count. The card hides itself when there is no timetable.
- **Attendance** — attended/total and one-decimal percentage, progress bar (amber when within 5% below target, red below), exact bunk calculator (`canMiss = floor(attended×100/target − total)`, `mustAttend = ceil((target×total − 100×attended)/(100 − target))`, safe at 0 classes and target 100), what-if calculator, per-subject history with delete. “Kal ki N classes mark nahi hui” prompt appears in the Attendance tab only.
- **Marks** — weighted assessments with pending weightage, target planner (“not achievable” when 100% is not enough), SGPA = Σ(credits × gradePoint) / Σ(credits), CGPA weighted by semester credits plus manual past entries, editable 10-point grade scale (O=10 … F=0), percentage estimate = CGPA × 9.5 by default (clearly labelled as an estimate). Two-decimal rounding, never NaN.
- **Recurring tasks** — Repeat on any task/deadline: None, Daily, Weekly (weekday picker), Monthly (date, clamped to month-end), Every N days/weeks, optional end date. Completing an occurrence schedules the next from the due date (skipping past dates). Missed occurrences collapse into the latest one with an “N baar miss hua” counter. Editing/deleting a series asks “Sirf yeh one / Yeh aur saara future / Repeat band karo”. Reminder times repeat. Habits stay separate and never recur.
- **Data** — Dexie v5 adds seven tables (`recurrences`, `semesters`, `subjects`, `slots`, `attendance`, `assessments`, `semesterResults`) and two item fields (`repeatId`, `repeatMissedCount`); Phase 5 rows are untouched. Backup `schemaVersion` 6 includes all new tables; v1–v5 backups still import.
- **Tests** — 103 unit tests including exact bunk formulas, SGPA/CGPA, weighted marks/planner, monthly month-end recurrence, and a fake-indexeddb migration test (Phase 5 data → upgrade → nothing lost). Playwright adds subject + slot + attendance + bunk flow, recurring completion → next occurrence, offline Academics route, and backup-includes-academics.

## Phase 8a — global search, PWA share target, attendance reminders

- **Offline search** — header icon on every screen; desktop `/` opens it when the focus is not in a field. Searches brain-dump tasks, deadlines, projects (title + next step), learning queue, Done log, subjects, assessment names and AI-account tool/label/notes. Account emails are never a search field and are always masked. Results are grouped, match-highlighted, capped at 10 per group with “Show more”, and open the existing item editor or page. Arrow keys, Enter, Escape and focus return to the trigger are supported. No history is stored.
- **PWA share target** — `share_target` (`/share`, `GET`, `title`/`text`/`url`) in both manifests. A share becomes exactly one brain-dump task, with a toast + Undo and a 2-second highlight. Title is prepended only when different, the URL is appended only when absent, and the text is trimmed and capped at 5,000 characters. Empty shares show a gentle note. Duplicate and StrictMode double-adds are guarded. Works offline through the service-worker navigation fallback. Install note: share works on Android and desktop Chrome/Edge after install, not on iPhone Safari.
- **Attendance reminders** — Settings → Academics has a daily “Mark attendance in Tarteeb” reminder (time + weekdays) and one class-reminder file built from the timetable (0/5/10/15/30 minutes before, optional until date, stable `slotId@tarteeb` UIDs and increasing `SEQUENCE`). Both use the existing `.ics` generator: CRLF, 75-octet folding, escaping, floating local times, `DTSTAMP`, `RRULE`/`BYDAY` and `VALARM`. The UI says plainly that only the calendar app can remind when Tarteeb is closed and warns to delete old events before re-importing.
- **While the app is open** — a class starting inside the chosen window shows the existing in-app toast and, only if permission was already granted, a system notification. No permission prompt is added. The existing unmarked-class home prompt stays unchanged.
- **Data** — `AcademicsSettings.reminders` (daily time/days, class minutes/until, monotonic sequence) is normalized on import and backup `schemaVersion` is now 7; older backups still load with defaults.
- **Tests** — share parser (text/title/url combinations, duplicates, empty, 5,000-character cap), `.ics` (RRULE/BYDAY, VALARM, UID/SEQUENCE, folding/escaping, floating times), in-app reminder window, settings normalization, locale parity, zero hard-coded strings, and Playwright coverage for search, one shared brain-dump item and downloaded `.ics`.

## Phase 10a — syllabus tracker, exam countdown, subtasks

- **Syllabus** — new Academics tab (`Timetable, Attendance, Marks, Syllabus, Exams`, horizontally scrollable at 360px). Per subject: units and chapters added one-by-one or via bulk paste (`# ` starts a unit). Chapters cycle status on tap — Not started / Studied / Revised — shown with an icon AND text, never colour alone. Optional note per chapter. Progress bars per unit, subject and overall (studied % counts Studied + Revised). Quick actions: "Add to Today" (creates a task linked to the chapter; completing it asks "Mark chapter as studied?") and "Create task". Deleting a unit cascades its chapters and clears chapter links on tasks. Syllabus follows its subject's semester and archive state.
- **Exams** — new Academics tab. Exam: subject, type (Mid-sem / End-sem / Lab viva / Other), date, optional time/room/notes. Upcoming list sorted by date with "Today" / "Tomorrow" / "N days left"; past exams collapse under "Past". Each upcoming exam shows subject syllabus completion and chapters-per-day needed (pure function; handles 0 days, 0 chapters, no syllabus). Home shows a "Next exam" card only when an exam is within 30 days; tapping opens Exams. "Add to calendar (.ics)" per exam with VALARM 1 day before and 1 hour before, floating local times, all-day when no time. Exams appear read-only in Deadlines with an exam icon (no duplicate data).
- **Subtasks** — any task, deadline or project next step can have a checklist (add, rename, tick, delete; cap 50). Row shows a small "2/5" count, expands on tap. Completing a parent with open subtasks asks "Mark all subtasks done?" (Yes / Complete anyway / Cancel). Recurring tasks copy subtasks unticked to the next occurrence. Done log shows "x/x subtasks". Subtasks are not separate tasks; counts, search and weekly summary are unchanged.
- **Data** — Dexie v6 adds `syllabusUnits`, `syllabusChapters`, `exams` and `subtasks` tables plus `syllabusChapterId` on items; existing rows are untouched. Backup `schemaVersion` 9 includes all new tables; v1-v8 backups still import (new tables empty). `lastModifiedAt` updates on writes (import/undo paused). Pure, tested functions: progress percentages, chapters-per-day (all edge cases), bulk-add parser (blank lines, `# ` headings, long lines, duplicates, CRLF), subtask copy for recurring tasks. Fake-indexeddb migration test from Phase 9a data and backup round-trip/legacy tests included.
- **Tests** — ~40 new unit tests across syllabus, exams, subtasks, ICS two-alarm export and migration; extended Playwright smoke test (subject, bulk chapters, status cycle, exam, home countdown, subtasks, done tally) in both colour schemes; visual snapshots regenerated. `npm run text:scan` reports zero UI text below 12px; `npm run contrast:check` reports 314 pairs, 0 AA failures.

## Phase 10b — auto-suggest Today’s 3, evening review

- **Auto-suggest Today’s 3** — new "Suggest" button on the Today's 3 card (shown when a slot is empty). Opens a sheet with up to 3 ranked suggestions, each with a reason chip (Overdue, Due today, Due within 2 days, Repeats today, Exam soon, Class today, This week's focus, In learning queue). User taps Accept (fills one empty slot), Accept all, or "Not today" (hides that item for the rest of the day). Never auto-fills without a tap.
- Scoring (`SUGGEST_WEIGHTS` constants): overdue 100, due today 90, due within 2 days 60, repeats today 50, focus project next step 45, exam within 7 days 40, class today 30, active learning item 20, plus age bonus (+1 per 3 days in Later, capped 15). Variety rule: max 2 per project/subject unless fewer candidates exist. Deterministic tie-breaks (earlier due date, older item, lower id). Pure function `suggestTop3()` with 14 unit tests.
- Candidates: tasks, deadlines, lectures, project next steps, active learning item, recurring due today. Excludes habits, completed items, already-in-Today-3, dismissed ("Not today"), and paused projects (unless weekly focus).
- Setting: "Auto-suggest Today's 3 when empty" (default off).
- **Evening Review** — home card appears at configurable time (default 21:00) until review is done today. Also reachable from Settings and More sheet. Four-step flow: (a) Today recap — done items, habits ticked, unfinished Today-3 items (Tomorrow / Back to Later / Done), (b) Brain dump — input saved as normal tasks, (c) Tomorrow's 3 — pick up to 3 using suggestTop3 for tomorrow plus items marked Tomorrow, saved as TomorrowPlan, (d) "Today in one line" note stored per date and shown in Done log.
- Namaz: neutral line ("You can still mark today's prayers") with link to Namaz screen if any prayer unmarked. No shaming, no red.
- Rollover: on first app open of a new day, unfinished Today-3 items return to Later; if Today-3 is empty and a tomorrow plan exists, it loads automatically with an undo toast. Runs once per day, handles date change.
- Optional calendar reminder: daily recurring .ics at chosen time with VALARM. UI states only the calendar app can remind when closed.
- Weekly summary (Hafta) gets one line: evening reviews done this week.
- **Data** — Dexie v7 adds `tomorrowPlans`, `dailyNotes`, `eveningReviews` tables (indexed by date); existing rows untouched. Backup `schemaVersion` 10 includes all new tables; v1-v9 backups still import (new tables empty). `lastModifiedAt` tracks writes. Migration test from Phase 10a data + backup round-trip/legacy tests.
- **Tests** — suggestion scoring/variety/tie-break tests, migration test, backup round-trip test, Playwright smoke test (suggest dialog, evening review option) in both colour schemes. `npm run text:scan` zero UI text below 12px; `npm run contrast:check` 317 pairs, 0 AA failures.

## Phase 10c — voice input, consistency heatmap, weekly share card

- **Voice input** — microphone button next to the brain dump using the Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`). Feature-detected: hidden when unsupported, with a hint in Settings. Tap to start/stop, clear listening state (pulsing dot, disabled under reduced motion), interim text appended to the input (never auto-saved). Language English (en-IN) or Hindi (hi-IN), default follows the app language; Hindi notes it comes out in Devanagari. Handles permission denied, no speech, network error and tab backgrounding with calm messages. One-time privacy notice before first use (cancel allowed), repeated in About/Privacy, and a setting to turn voice off. State machine in `src/lib/voice.ts` with unit tests.
- **Consistency heatmap** — new screen from Hafta and More: 12-week GitHub-style grid (weeks as columns, Mon–Sun rows, respects week start). Metric switcher (Focus minutes, Tasks done, Habits %, Namaz) with 5 quantile-based intensity levels from the user's own data, Less/More legend and a distinct no-data style. Red intensity scale from tokens (works light + dark). Each cell has an `aria-label` and tapping shows date + exact value; never colour alone. Current and longest streak per metric with a one-line definition. Empty state. Pure aggregation (`src/lib/heatmap.ts`) with unit tests for week boundaries, week start, quantiles, intensities, per-metric aggregation and streaks.
- **Weekly share card** — "Share card" on Hafta: generates a 1080×1350 PNG locally on canvas after `document.fonts.ready` (self-hosted Fraunces + DM Sans). Shows brand line, week range, total focus time with change vs last week, best day, top categories as bars, tasks done and current streak. Optional toggles (namaz total and top task titles, both OFF by default for privacy). Never includes accounts, emails, notes, reminders or typed text unless titles are explicitly enabled. White + red light card by default with a Light/Dark choice, in the active language. Shares via `navigator.share({ files })` when supported, else downloads `tarteeb-week-YYYY-MM-DD.png`; a cancelled share is not an error. Pure layout (`src/lib/shareCard.ts`) with unit tests, including a no-private-data assertion.
- **Data** — settings gain `voice` and `shareCard` blocks; Dexie v8 marks the settings-shape change (no new tables). Backup `schemaVersion` 11; older backups import with defaults. `lastModifiedAt` still tracks writes.
- **Tests** — voice state machine, heatmap aggregation/streaks/quantiles, share-card layout/privacy, migration from Phase 10a data, backup round-trip. Playwright smoke covers the Consistency screen and a share-card download. `npm run text:scan` zero UI text below 12px; `npm run contrast:check` 325 pairs, 0 AA failures; `npm run colors:scan` clean (card palette is data-only, like subject colours).

## Phase 11 — Refresh corner

- **Refresh screen** (`/refresh`, lazy-loaded) with three tabs: Sounds, Breaks, Metronome. The desk speaker hotspot (`/refresh`) maps to it, is labelled from translation keys, and appears in the destinations grid, the More sheet and the Simple view. The `.spk` group gets a `playing` class toggled from React (never by editing the SVG) whenever audio or the metronome runs.
- **Ambient sounds** — generated in the browser only (filtered noise, no bundled audio): Rain, Brown/White/Pink noise, Fan, Wind. Per-sound play toggle + volume, master volume, up to 3 at once. Sleep timer (Off/15/30/60) with a fade in the last 10 seconds. Preferences remembered; "play on focus start" (off), "stop at break" (on), and prayer-time pause reusing the Namaz auto-pause setting. Audio starts only on a tap and handles suspended/interrupted contexts. Ambient loops are rendered offline to a WAV blob and played via a looping `HTMLAudioElement` with Media Session metadata for better background survival; the UI honestly notes it may still stop when the screen locks on some phones. Resources are released when nothing plays.
- **Break ideas** — six calm activities (water, 20-20-20 eye rest with a 20s countdown, neck/shoulder, wrist/hand, one-minute walk, breathing ~4s in/6s out or text under reduced motion). During a Pomodoro break one suggestion shows with Do it / Another / Skip (deterministic no-repeat rotation, setting to disable). The Breaks tab lists all.
- **Metronome** — BPM 30-300 (slider, −/+, numeric), beats 1-12 with 2/4, 3/4, 4/4, 6/8 presets, accent, quarter/eighth subdivision, click/wood sound, volume, start/stop, tap tempo (average of last 4, resets after 2s), beat dots, optional vibration, up to 5 saved presets, and a Wake Lock with fallback. Timing uses an AudioContext look-ahead scheduler, never `setInterval` alone. Guitar category shows an "Open metronome" shortcut on Focus. Honest note: most reliable with the screen on.
- **Thought parking** — on the running timer a "Park a thought" input saves normal brain-dump tasks tagged "Parked during <category>" without touching the timer; a count is shown and the completion card lists them with Later / Today's 3 / Project actions.
- **Data** — settings gain a `refresh` block; Dexie v9 marks the settings-shape change (no new tables). Backup `schemaVersion` 12; older backups import with defaults. Pure, tested functions: mix limit, sleep-timer fade, break rotation, metronome beat scheduling (incl. 6/8), tap tempo. Mockable audio layer; Playwright smoke opens Refresh from the speaker, toggles a sound (playing class), starts/stops the metronome and parks a thought.
- **Performance** — Refresh and the audio engine are lazy-loaded (separate chunk). `npm run text:scan` zero UI text below 12px; `npm run colors:scan` clean; `npm run contrast:check` 325 pairs, 0 AA failures.

## Phase 12 — smart quick add, swipe + undo, shortcuts + palette, What's new

- **Smart quick add** — pure `parseQuickAdd(text, now, projects, locale)` for the brain dump. Nothing special → behaviour is exactly as before. Recognises (EN + Hinglish) today/aaj, tomorrow/kal, parso, weekdays (next occurrence, or today if ahead), "next week"/"agle hafte", "in 3 days"/"3 din me", explicit dates (18 dec, 18/12, 18th — next future occurrence), times (5pm, 5:30 pm, 17:30, and "5 baje" only with subah/dopahar/shaam/raat), repeats (daily/roz, every Monday, weekly) and `#project` tags (case-insensitive prefix match). A date makes a Deadline, a repeat makes a recurring task, a lone `#project` adds to that project. Recognised words are removed from the title; an empty title falls back to the raw text. A live preview chip under the input describes what will be created ("Deadline · Fri 18 Dec, 5:00 PM"); its × keeps the plain note. Setting "Smart parsing" (default on) disables it entirely. A floating "+" on screens without the brain dump opens the same input (laptop `n`); the Android share target stays plain.
- **Swipe gestures** — rows in Later/Deadlines/Projects (not Done): swipe right = complete, left = Add to Today (remove inside Today's 3). Dragging reveals a token-coloured background with icon **and** label; trigger at ~35% width or a fast flick, otherwise spring back. Axis-locked (`touch-action: pan-y`) so vertical scrolling never fires a swipe. Pointer events, no library. Every swipe action stays available as a visible button; rows stay keyboard operable; reduced motion removes the slide; optional `navigator.vibrate(10)` (setting, default on).
- **Undo** — one service: every destructive/state-changing item action shows an 8s toast (`role="status"`, keyboard reachable) — complete/uncomplete, delete, Today↔Later, remove-from-Today, brain-dump delete, habit tick, prayer mark, subtask delete (and today moves). Undo restores the exact previous state incl. subtasks, syllabus link, done-log entry and position; a recurring completion also removes the created next occurrence. The toast undoes the latest action; `Ctrl/Cmd+Z` walks a 5-entry stack (never while typing in an input).
- **Command palette + shortcuts** — `Ctrl/Cmd+K` opens a lazy-loaded palette (grouped Actions + Items, articles reuse Phase 8a search with masked emails; fuzzy match, arrows + Enter, Esc, listbox semantics, focus returns). Actions: quick note, navigate (all pages), start focus, evening review, share backup, switch theme/language. Plain shortcuts (only outside inputs): `/` search, `n` quick add, `?` help sheet, `g` then `h/f/n/p/l/a`. Wild: a "Ctrl K" hint chip in the header on wide screens only. Setting to disable.
- **What's new** — build-time app version (`__APP_VERSION__` from package.json) + structured entries in both languages since Phase 9a. First open after an update (different `lastSeenVersion`) shows a dismissible sheet after the new version is active; never on fresh install, never twice. `lastSeenVersion` lives in settings (Export/Import). Settings and About link to the full history page.
- **Data** — settings gain `quickAdd`, `shortcuts`, `swipe` and `lastSeenVersion`; Dexie v10 marks the shape change (no new tables). Backup `schemaVersion` 13; older backups import with defaults.
- **Tests** — parser phrases in both languages (weekdays same-day before/after, month/year rollover, "5 baje" with/without period word, unknown tags, empty titles), swipe threshold/axis-lock, undo exact-restore per action incl. recurring, toast expiry, shortcut guards, palette filtering, What's new once-per-version + parity. Playwright: smart-add deadline + project tag, swipe complete + undo, Ctrl+K navigation, What's new once. Scans clean; contrast 334 pairs, 0 AA failures. Bundle: main 587.22 kB (gzip 161.78, +30 kB vs Phase 11 from locales), CommandPalette lazy 7.38 kB. Lighthouse is not installed in this repo, so no fresh score was captured here.

## Phase 13 — today timeline, month calendar

- **Data** — items gain optional `scheduledStart` ("YYYY-MM-DDTHH:MM", local) and `durationMin`. A deadline (`dueDate`) is *when it is due*; a time block (`scheduledStart`) is *when you will work on it* — both can exist. Recurring scheduling applies to the current occurrence only; the next one starts unscheduled. Settings add `timeline`: day start (05:00), day end (23:00), snap (15), default block (30), show Hijri (off). Dexie v11 backfills the two fields to null; backup `schemaVersion` 14 (older backups import).
- **Timeline** (`/timeline`, lazy) — day view with prev/next and Today, ~64px/hour scrollable grid opening at now, a red now-line on today, and an all-day strip (deadlines, exams, reminders). Layers: prayer times (+ sunrise info, neutral, not draggable), timetable classes for the weekday (tap → existing attendance actions), scheduled task blocks (tap → Start focus / Mark done / Unschedule), and completed focus sessions as thin muted blocks. Overlapping blocks sit side by side; overlapping a class/prayer shows a calm "Overlaps X" note; free gaps ≥ 45m show chips.
- **Scheduling** — a bottom tray lists unscheduled tasks (Today's 3 first, then due, then Phase 10b suggestions). Long-press then drag onto the grid, or tap a "+" slot to pick a task or create one. Drag blocks to move, drag the 44px bottom handle to resize, 15-minute snap, edge auto-scroll. Pointer events only; page scroll is locked only while dragging. Everyday keyboard: Tab to a block, arrows move, Shift+arrows resize, Enter opens, Delete unschedules, times announced via `aria-live`. Yesterday's unfinished blocks return to the tray with a "from yesterday" label. Schedule/move/resize/unschedule all use the Phase 12 undo service.
- **Month calendar** — segmented `List | Month` on the Deadlines section (so the desk calendar object reaches it without editing the SVG). Month grid honours the week-start setting, prev/next, Today, horizontal swipe (axis-lock helper). Day cells show up to 3 icon+count indicators (exams first) with "+n", today highlighted, optional Hijri day. Tapping a day opens a sheet with that day's exams, deadlines, scheduled tasks, class count and namaz x/5, plus "Open timeline". Agenda toggle lists the next 14 days, skipping empty ones.
- **Integration** — Timeline links from Today's 3, the More sheet, the command palette and the desk icon grid; evening review can optionally schedule tomorrow's picks onto tomorrow's timeline; search still finds scheduled items and shows their time; Hafta shows a scheduled-blocks line.
- **Pure, tested** — `src/lib/timeline.ts` (snap/move/resize with day-edge and midnight clamping, overlap columns, free gaps, prayer markers, timetable→day, first overlap), `src/lib/monthGrid.ts` (5/6-week grids, Mon/Sun start, per-day aggregation, truncation, leap years), `src/lib/hijri.ts` (Intl islamic-umalqura with a safe fallback).
- **Tests** — 24 timeline + 12 month-grid unit tests; migration from Phase 12 data; Playwright schedules a task from a slot, undoes it, and opens the month calendar in both colour schemes. `text:scan` clean, `colors:scan` clean, `contrast:check` clean.

## Phase 14 — habit upgrade, Insights, Money tracker

- **Habit upgrade** — per-habit schedule: every day (default, existing habits unchanged), X times/week (1–7, week start follows the setting), or specific weekdays. Skip a day without breaking the streak; pause until a date. Pure streak engine (`src/lib/habits.ts`) with documented rules: daily/weekday habits count consecutive scheduled days done *or skipped*, weekly habits count consecutive weeks meeting the target; 30-day completion excludes skipped days. Per-habit detail screen: last-30-days grid, streaks, completion, per-day notes, 30-day backfill/edit, archive instead of delete (history kept). Home shows "2/3 this week" for weekly habits; skipped/paused days have their own icon + text. Weekly summary and the Consistency heatmap use the new rules. Phase 3 reminders unchanged.
- **Insights** (`/insights`, lazy) — descriptive cards only from on-device data, each with a plain sentence and a "Needs more data" state: best time of day (hour histogram, min 10 sessions), best weekday (focus + tasks), average session length and finished-vs-early, focus by category (4 weeks), planned-vs-done share for timeline blocks, and task flow (avg days to complete, >14-day waiters). Wording describes, never claims causes; no scores or comparisons. Namaz is excluded by default; an "Include namaz" setting adds a neutral prayer card. Range switcher 4w/12w/all. Pure `src/lib/insights.ts` with tests.
- **Money** (`/money`, lazy) — private local expense tracker. Currency (INR default, Intl en-IN), optional monthly budget, categories (defaults incl. Books and stationery; add/rename/archive), hide-amounts dots. Two-tap add (amount, chips with last used first, note, type), recent-note suggestions, edit/delete with Undo; amounts stored as integer paise. Month view with spent/income/balance, calm amber at 80% of budget, daily average, per-category bars, day-grouped entries. Weekly/monthly repeat templates generated idempotently on open (toast + Undo). CSV export for the month (UTF-8 BOM). Money is never searched, never appears on the share card or Insights, and the backup screen warns that backups also contain money entries.
- **Data** — settings gain `money` and `insights`; items gain habit schedule fields; `HabitLog` gains `status`/`note`; Dexie v12 adds money tables and backfills habit fields (existing streaks stay exactly valid); backup `schemaVersion` 15.
- **Tests** — habit streaks for every schedule type (skips, pauses, Mon/Sun boundaries, migration parity), insights thresholds/histograms, money integer maths + lakh grouping + CSV escaping + repeat idempotence, migration from Phase 13 data, backup round trip. Playwright: weekly habit + skip, Insights empty state, money add/hide/month/CSV. Scans clean; contrast 330 pairs 0 AA failures.

## Phase 15 — Ramadan mode

- **When it is active** — setting Auto (default) / On / Off. Auto turns on from 7 days before the estimated start (a gentle "Ramadan is near" card with a Set up button) until the end of Eid day. The start is estimated from the Hijri calendar (`islamic-umalqura`, falling back to `islamic-civil`, then manual entry) and can be shifted −2…+2 days for the local moon sighting or entered day 1 manually. Month length is 29 or 30 only once the user marks "Eid is tomorrow/today" — the app never assumes. The Hijri date shows next to the Gregorian while active. Past Ramadans stay viewable read-only in History.
- **Today screen** (`/ramadan`, lazy) — "Ramadan day N" + Hijri date; Sehri ends (Fajr − margin, default 10 min) and Iftar (Maghrib + adjustment) from the saved location/method/adjustments, live countdown, Taraweeh after Isha as information only, and the always-visible line "Confirm sehri and iftar with your local masjid timetable." Optional one-tap check-ins with Undo: fast / not fasting (asks nothing, records no reason, increments a manually editable "Qaza to make up" counter), sehri done, iftar done, taraweeh (None/Some/8/20/At the masjid), Quran pages + current Juz, sadaqah/good deed with optional note. Prayer data stays on the Namaz screen, linked only.
- **Quran plan** — mushaf page total (default 604, editable), finish-in-N-days or pages-per-day target, daily target, pages read/remaining, days left, neutral "on track" / "X pages behind", a recomputed target for the remaining days after a mid-month change, and a manual 30-cell Juz grid. Pure maths in `src/lib/ramadanPlan.ts`.
- **Last ten nights** — from the 21st night (which begins at Maghrib on the evening of day 20), odd nights gently highlighted by icon + text, optional Qiyam/Quran/Dua/Dhikr ticks, and a plain note that Laylat al-Qadr's date is not known with certainty.
- **Integrations** — Timeline gains Sehri-ends/Iftar markers (neutral, info markers); Evening review gets one optional check-in line; Home gets a compact Ramadan card (desk scene still opens first) and the rendered desk SVG root gets a `ramadan` class from React (file untouched); Pomodoro/ambient pause at sehri end and iftar reuses the prayer-pause logic (default on during Ramadan); Weekly summary gets an optional Ramadan section; the share card includes Ramadan only when explicitly toggled on. ".ics" download: two floating events per day (+ optional Taraweeh) with VALARMs (30/10 min defaults, configurable), stable UIDs and the usual honest note. Eid day shows a warm card (no fasting tick, optional Fitr sadaqah) and closes the month with a neutral summary kept in History. Search never indexes Ramadan check-ins; they are part of the normal backup.
- **Data** — settings gain `ramadan`; Dexie v13 adds `ramadanSeasons`, `ramadanDays`, `ramadanNights` (no existing row changes); backup `schemaVersion` 16. Tone is calm throughout: no shaming, no red for missed items, no streak language for fasting or worship.
- **Tests** — Hijri estimate/shift/manual start, 29/30-day months, sehri/iftar maths, the night-21-at-Maghrib rule, Quran plan maths, auto windows, ICS output, migration from Phase 14 data, backup round trip; Playwright with a mocked clock walks setup (−1 shift) → check-ins → target change → .ics → last ten nights → Eid. Scans clean; contrast 332 pairs 0 AA failures.

## Extras 3–17 and polish (7.13.0)

- **Appearance:** accent presets (crimson/blue/green/violet/amber) and text size (normal/large/xlarge) in Settings → General, stored in settings and mirrored for the pre-paint boot script (no flash). Dark presets use dark on-accent text so filled buttons stay readable.
- **Faster capture:** mic button in Quick Add (same voice engine as brain dump), a Quick add app shortcut (`/?quick=1`), and the install tip carries a real Install button when the browser offers `beforeinstallprompt` — shown only after the user's first item.
- **Year in review:** Insights opens with a year-so-far card (focus hours, tasks done, habit ticks, top category) and a share action (Web Share API, clipboard fallback).
- **Backups:** daily automatic backup to a user-chosen folder (File System Access API; handle stored on-device only; permission expiry is surfaced on the Backup page), password-encrypted backup export/import (PBKDF2-SHA256 + AES-GCM in `src/lib/cryptoBackup.ts`), tasks CSV import (generic + Todoist, preview-first) and timetable CSV import in Academics (preview-first, subjects auto-created). Backup schemaVersion 22; old backups import fine.
- **Share card honesty:** weekly share card numbers come from real sessions/items (focus change vs last week, best day, top categories, streak, namaz marked/total, task titles) and its namaz/task-title toggles persist to share-card settings. Card strings are English-only by design (`src/lib/shareCard.ts`); the app UI language is unaffected.
- **Vault:** photos (downscaled on-device), PDFs/files and links with notes, stored locally in Dexie v17 (`vaultItems`), searchable, reachable from Apps and the palette. Videos excluded by design; blobs are not included in JSON backups (stated in the UI).
- **Home/navigation polish:** Evening Review is a Review-shell segment (reviews module), the Now strip gained an exam chip and a Continue chip (most recently used module, from `lastUsed`), first-run guidance shows only while Home is empty, heatmap metrics gate per module (namaz/guitar), Customize Home supports drag reorder (buttons remain for touch/keyboard), and the last Apps tile spans the row when the count is odd.

## Phase 18b - calmer Home and regrouped navigation

- **Navigation** — five bottom-bar items (Home, Plan, Focus, Review, Apps); at ≥900px the bar becomes a left rail with the Settings gear (also in the header). `ROUTE_GROUPS` in `src/modules/registry.ts` is the single route-to-group map and a test asserts every router route is mapped. Plan/Focus/Review are segmented shells (`SegmentedShell`): Plan = Later, Projects, Learn (`/learn` alias), Deadlines (new `/deadlines` route into Later's Deadlines section), Timeline; Focus = Timer + Refresh tabs (Sounds/Breaks/Metronome); Review = Week, Done, plus Insights/Consistency/Weekly-review segments only when their modules are on. Segment switches use `history.replaceState` and each segment restores its own scroll position. Apps lists a tile with a live status line per enabled module (next class/prayer, Ramadan day + iftar, balance, guitar current step, counts), a Recently used row (last 3 from `settings.modules.lastUsed`), and quiet links (Settings, Backup, About, What's new, Try with sample data). The More sheet is removed; go-chords (g h/f/n/p/l/a), palette, share target, notifications, .ics and desk hotspots keep working.
- **Home** — at most one banner (priority: data/storage warning → backup reminder → app update → tip; demo's own banner suppresses the slot). Brain dump first, desk at most 40dvh centred (Show labels kept, destinations grid removed), a Now strip of up to three chips (next class, next prayer / Ramadan sehri-iftar, daily-goal progress), then base cards. The contextual zone (`src/lib/homeContextual.ts`, pure selector) shows at most two of: evening review due, weekly review in window, exam within 30 days, Ramadan active, guitar current step, Tidy card — each with Hide-for-today stored by date. Today's-classes card remains after the base cards (one-tap attendance). **Customize Home** (on Home and in Settings → Home and desk) reorders/hides base cards (up/down, no drag), Reset with Undo; stored in `settings.homeLayout` (backup schemaVersion 21, old backups import fine). Desk SVG untouched.

## Phase 18a - optional modules

- **What it is** — a module system (`src/modules/registry.ts`, the single source of truth) that lets each person switch optional parts on or off without removing anything. Core (Home, brain dump/quick-add incl. voice + share target, Today's 3, Later, Projects, Learn queue, Done log, Habits, Deadlines + month calendar, Timeline, Focus, Hafta, Search, command palette, Settings, About, Backup, Demo mode) is always on. Optional: academics, namaz, ramadan (depends on namaz), money, guitar, notes, accounts, insights, reviews.
- **What off means** — hidden in navigation/More, palette, search, Home, Timeline layers, calendar indicators, Hafta/Insights sections, settings (values stay), share-card options and the app badge; stopped: its in-app reminders/notifications, .ics entry points, background jobs (money repeat entries are only generated on the Money page, prayer-time pause, Ramadan auto-mode, class reminders), Pomodoro integrations (guitar picker, prayer pause), and its lazy chunk is never requested. Data is never deleted by switching: it stays in IndexedDB and in Export/Import and comes back untouched. Deep links to an off module open a calm "This module is off" screen with Turn on/Back. Desk hotspots for off modules are dimmed (`module-off` class, "(off)" aria/label marker, "Turn on?" sheet) — the SVG file is never edited.
- **State** — `settings.modules = { enabled, onboardingChoiceDone, tidyCardSeen, lastUsed, hintDismissedUntil }`, included in backups (schemaVersion 20). A missing key means **all modules on** for existing users, old backups and imports; only a brand-new user gets Minimal, after the onboarding choice card. Demo mode has its own settings and starts all-on.
- **Settings + onboarding** — first Settings section (`#/settings/modules`, palette too): switches with quiet entry counts, instant apply + Undo, Minimal/Student/Everything presets with confirmation, and a 60-day-unused hint shown only there (90-day snooze, never in demo). New users get a "What will you use Tarteeb for?" card after the language choice (Minimal default, skippable; demo card stays last). Existing users get a one-time dismissible Tidy Home card instead.
- **Adding a module** — add an entry to `OPTIONAL_MODULE_IDS` + `MODULES` in `src/modules/registry.ts` (label/description keys in both locales, icon, dependencies, routes, and every surface the module touches: more, palette, search, home, timeline, calendar, week, insights, heatmap, reviews, share, settings, reminders, badge, jobs, desk, chunk), gate its surfaces with `isModuleOn`/`useModuleEnabled`, and extend the registry-consistency test data. The consistency test fails if a route is undeclared or owned twice.

## Phase 17e - demo mode with sample data

- **What it is** — a visitor (for example from the landing page) can explore the full app with generated sample data without touching — or even opening — their real data. Entry points: the last onboarding card, About → "Try with sample data", the command palette, and the deep link `/?demo=1`. A permanent banner ("You are viewing sample data. Your own data is untouched.") sits above the bottom nav on every screen with Reset sample data and Exit demo.
- **How it is isolated** — the database name is decided once at startup (`src/lib/demo.ts`, imported before any data access): real mode opens `tarteeb`, demo opens `tarteeb-demo`, and there is exactly one exported Dexie instance per page load, so the two can never be mixed up. In demo every storage key (theme mirror, timer, note drafts, reminder markers, onboarding flag, last guitar item, pending share) and the BroadcastChannel name get a `demo:` prefix via one `storageKey()` helper; the app-lock key is never read or written in demo. Switching in/out/resetting always reloads. The flag lives in sessionStorage: closing the tab ends the demo, and reopening shows the real app. Language/theme are copied read-only from real settings when a demo starts (a cold `?demo=1` falls back to the pre-paint theme mirror read-only and the browser language, because the real database must never open in demo). Isolation is verified by Playwright: real database and real localStorage snapshots are byte-for-byte identical after a full demo session, `indexedDB.open` is never called with the real name, and `Notification.requestPermission`, `setAppBadge`, geolocation and `navigator.share` are never called in demo.
- **What's off in demo** — export/import/share backup, undo import and the backup reminder; notifications and permission prompts; geolocation (prayer times use a sample city); the app-icon badge; the app lock (not shown, not asked — and untouched for real data afterwards); the share target; voice input prompts; service-worker update prompts. Audio and the metronome still work, and .ics downloads are allowed but labelled "-sample".
- **Sample data** — deterministic and generated relative to today (12 weeks of history, exams/deadlines in the future): 3 projects, ~25 tasks and deadlines, habits with streaks, Today's 3, brain dump, 5 subjects with attendance (one below target), syllabus, exams, marks/SGPA, 12 weeks of focus sessions, a daily goal, evening/weekly reviews, 6 notes, money with a budget, a sample guitar course, 2 fake `@example.com` accounts and 7 days of prayer marks. All text comes from the `demo` locale section (English + Hinglish). The seed code is a lazy chunk, outside the initial bundle. Ramadan mode is not seeded. App version 7.10.0.

## Phase 17d — guitar course tracker

- **Tracker** — `/guitar` lists course cards with weighted progress (Comfortable 100%, Practising 50%, Watched 25%, Not started 0%), then a collapsible course > grade (optional) > module > item tree, a sticky "I am here" row, and 16a-style empty states. Items carry type (lesson/practice/song/exercise/other), status, an optional https link, target BPM and notes. Create a course empty, from a generic Beginner-outline template (Grade 1–3 headings only — your own titles, nothing bundled from any provider), or by bulk-pasting modules and items with a preview. One current-step pointer per course with a catch-up prompt, a per-module "Ready to move on" checklist with manual done, chip-tap status advance with Undo, and windowing past 200 rows.
- **Practice and integration** — practice logs (date/minutes/item/module/BPM/free metric/note) roll up with linked Guitar Pomodoro sessions (Focus picker remembers the last item; session completion offers a BPM/metric log; metronome prefill/save-BPM both ways). Course stats show minutes this week/total, practice days (28d), an 8-week chart with text alternative, status counts and metric line charts. Home shows a calm current-step card; an item can be added to Today as a linked task whose completion asks once about advancing the lesson. Hafta gets one optional guitar-minutes line, Consistency a "Guitar minutes" metric, search covers courses/modules/items/logged notes, and the share card includes minutes only via a default-off option. Dexie v16 adds five guitar tables; backup schemaVersion 19 includes them (the Backup screen says titles/links are in backups), and the app lock hides guitar data while locked. App version 7.9.0.

## Phase 17c — notes, weekly review

- **Notes** — plain-text notes (20,000 chars max) with optional title, pin and one parent (project/subject/chapter/item), sorted pinned-first with filters and windowing past 200 rows. The editor autosaves (~500ms debounce, plus flush on blur/hidden/pagehide/unmount and a localStorage crash draft), shows a calm Saved state, and warns instead of overwriting when another tab edits the same note. Notes appear on project/subject/chapter/task surfaces, brain-dump items can become notes with Undo, quick-add and the palette have New note, and search indexes titles and bodies. Deleting a parent with notes asks keep-unattached vs delete-together. Dexie v15 adds the `notes` table; backups (schemaVersion 18) include notes.
- **Weekly review** — a guided, skippable five-step flow (look back, reflect, clean up, plan, done) with a frozen snapshot per week in the new `weeklyReviews` table, a home card inside the Sun 18:00 → Tue 23:59 window (configurable), weekly goals shown with ticks on Hafta, and an optional weekly .ics reminder. Prayer data joins only when opted in; money never. No confetti, streaks or scores. App version 7.8.0.

## Phase 17b — settings, focus goal, app badge, app lock

- **Settings reorganisation** — the same stored settings, regrouped into nine described sections (General, Home and desk, Focus and sounds, Prayer and Ramadan, Academics, Reminders and calendar, Data and backup, Privacy and security, About and what's new) with a keyword search box (English + Hinglish keywords), `#/settings/<section>` deep links with a brief highlight (e.g. Namaz "change" opens Prayer), per-section reset to defaults with confirmation and Undo, and settings sections in the command palette. No stored key or value changes.
- **Daily focus goal** — optional (off by default): minutes (presets 30/60/90/120 or custom) and goal weekdays. A progress ring on Focus and a compact chip on Home show today's minutes against the goal; reaching it fires the existing celebration once per day, respecting the Celebrations setting, and missed days show nothing. Every change is stored in `focusGoalHistory` with its effective date, so past days are judged against their own goal; the Weekly summary gains a goal-days line and Consistency gains a "Goal met" metric. Pure functions in `src/lib/focusGoal.ts`.
- **App icon badge** — Badging API where supported; the number is overdue + due-today tasks/deadlines only (never worship, money or other categories). It updates on open, on data change, on becoming visible and at local midnight; it cannot update in the background (said plainly in Settings). Setting default off and hidden where unsupported.
- **App lock** — optional, default off (Privacy and security). 4–6 digit PIN verified against a salted PBKDF2 hash kept in device-local storage only — never exported or imported, and backups say so. Locks on open and on return from background after the chosen delay (immediately/1/5/15 min). Five wrong tries add persisted backoff (30s → 2m → 5m → 15m). A one-time recovery code is shown once at setup; without it, typed-word erase-and-start-over is the only way back, said plainly. Honest copy everywhere: the lock keeps casual snoopers out and does not encrypt data. While locked, reminders/system notifications keep working (in-app toasts hidden), shared text still saves to the brain dump, running timers/audio keep running, and no private text reaches the DOM.
- **Data** — settings gain `focusGoal`, `focusGoalHistory`, `appBadge` with safe defaults for Phase 17a data and backups; no Dexie change, backup `schemaVersion` stays 17; app version 7.7.0.

## Phase 17a — health, reliability, accessibility

- Bundle audit with lazy overlays and a size-budget gate; DEV-only big-data seed with measured perf fixes and windowed lists; migration-chain tests, atomic backup import and backup fuzzing; central calm bilingual errors, offline/multi-tab notices, persistence and permission handling; axe scans (light+dark), 44px tap targets, 200% text scaling and contrast tokens (`docs/ACCESSIBILITY.md`, `docs/HEALTH.md`); `npm run check` gate + GitHub Actions; app version 7.6.0.

## Phase 16a — in-app polish: living desk, celebrations, micro-interactions

- **Living desk** — the rendered desk SVG root now carries `today-1` / `today-2` / `today-3` (cumulative completed Today's‑3 slots, recomputed on load, on change, and at day change), `ramadan` while Ramadan mode is active, and `playing` on `.spk` while audio plays. The SVG file itself is never edited from code; its whiteboard ticks and lantern reveal from those root classes (the lantern group is `aria-hidden` in the artwork). No new hotspot — the `data-route` set is unchanged.
- **Celebrations** — gentle, factual, once each: the 3/3 moment (whiteboard tick via `today-3`, a quick red check pulse on the Today's 3 card, a CSS‑only confetti burst of at most 24 token‑coloured particles for ~900ms, the toast "Three done. Nice work.", light haptics), first focus session, first all‑habits day, habit streaks 7/14/30/60/100 (also shown as chips on the habit detail screen), first backup, and first fully‑studied subject. Milestones are remembered in settings (`celebrations`) and shown once. **Nothing ever celebrates worship data** — namaz, fasting, Quran, Ramadan check‑ins and money have no detectors by construction. Settings gain "Celebrations" (default on); haptics reuse the existing Vibration setting. With reduced motion there is no confetti or movement, only the static tick and text.
- **Micro‑interactions** — one motion language, documented in `docs/DESIGN.md`: screen transitions 150ms fade + 8px rise, pressed state `scale(0.98)` on buttons/rows, 180ms list‑row entrances, dialog/sheet enter and exit fades, stacked toasts, ~400ms count‑ups for Hafta/Insights numbers, skeletons that appear only after 150ms (no flash), and consistent 2px accent focus rings. Only transform and opacity animate (the timer ring's paint‑only stroke transition is the documented exception), and everything respects `prefers-reduced-motion`.
- **Empty states** — a shared line‑art `EmptyState` component (inline SVG in `currentColor`, `aria-hidden`, under 1 KB) with one calm line and one action, applied to Later, Deadlines, Projects, Learn, Done, Syllabus, Exams, Money, Insights, Consistency, Accounts, Timeline and Ramadan history — in both languages.
- **Consistency pass** — audit fixes (tap targets back to 44px where they had shrunk, card radius scale, press states) and a new `docs/DESIGN.md` covering tokens, type scale, components, motion rules and do/don'ts.
- **Data** — settings gain `celebrations` (seen flags + last 3/3 date); no Dexie change. Backup `schemaVersion` 17; app version 7.5.0.
- **Tests** — pure desk‑class and celebration‑detector suites (0/1/2/3 slots, day reset, Ramadan on/off, once‑per‑day, each milestone once, settings‑off path), migration‑free settings normalization, backup round trip at schema 17; Playwright completes 3 slots and checks ticks, confetti and the once‑only toast, a reduced‑motion run, and 360px layouts. Scans clean; Lighthouse is not installed in this repo, so no score is reported rather than invented.

### Not built (on purpose)

Syncing · Web Push · backend/login · analytics on by default · timetable sharing · dark theme.

## Structure

```
src/
  App.tsx                 hash routing, lazy pages + TimerProvider shell
  main.tsx                error boundary + optional analytics bootstrap
  types.ts                Item / HabitLog / Meta / Session / Settings / Page
  db/
    db.ts                 Dexie v3 schema (items, habitLogs, meta, sessions, namazLogs, accounts)
    actions.ts            planner mutations + meta
    health.ts             IndexedDB availability check
    sessions.ts           focus/break session reads/writes
  lib/
    dates.ts              local-day helpers, deadlines, streaks
    stats.ts              pure weekly stats (unit tested)
    routes.ts             real Page routes + guard
    settings.ts           Pomodoro/namaz/desk/onboarding defaults + validation
    weeklyFocus.ts        weekly project + auto-pause
    backup.ts             v5 export, preview/import, snapshot + undo, legacy import
    analytics.ts          optional Cloudflare beacon (env-gated)
    feedback.ts           chime, vibration, notifications
    storage.ts            persist + storage estimate
    cn.ts
  hooks/
    useTimer.tsx          timestamp-based timer, recovery, wake lock, title, prayer pause
    useWeeklyStats.ts     weekly aggregation hook
    useSettings.ts
    useInstallPrompt.ts
  features/
    desk/                 route map, inline SVG scene, live overlays, icon grid
    namaz/                cities, prayer wrapper, stats, DB hooks, page, settings, .ics
    accounts/             secret guard, sorting/masking, DB hook, page/form
    reminders/            ICS builder, due logic, global checker, banner/toaster, settings
  components/
    layout/               Header, MoreSheet, BottomNav
    ui/                   Card, Button, Input, Modal, ConfirmDialog, TickButton, KindChip, Toggle, DeferredSection
    home/                 BrainDump, TodaysThree, DeadlinesCard, HabitsCard, FocusShortcut, WeeklyFocus…
    focus/                TimerRing
    settings/             FocusSettings, DeskSettingsCard
    items/                ItemRow, TypeMenu (with reminder editor)
    ErrorBoundary.tsx     crash screen with data export
    Onboarding.tsx        one-time 3-card tutorial
    UpdatePrompt.tsx      “Naya version available. Update?”
    DbWarning.tsx         IndexedDB unavailable banner
  pages/                  Home, Focus, Week, Later, Projects, Learning, Done, Settings, About
  assets/                 tarteeb-desk.svg (inlined at build time)
public/
  fonts/                  Fraunces + DM Sans woff2
  icons/                  PWA icons, apple-touch-icon, favicon
  og-image.png            1200×630 social image
e2e/                      Playwright smoke + offline tests
```

## Backup & restore

Settings → **Export backup** downloads `tarteeb-backup-YYYY-MM-DD.json` shaped as `{ app, schemaVersion, exportedAt, data }`. **Import backup** first validates the file, then shows counts of tasks, sessions, namaz marks and accounts before you confirm. Before replacing anything, a snapshot of the current database is stored; **Undo import** restores it once. Corrupted, foreign or unsupported-version files are rejected with no changes. Old Phase 1–4 flat backups (`version: 1–3`) still import.

## Data storage

All rows live in IndexedDB database `tarteeb` (Dexie). Settings and backup timestamps sit in the `meta` table, so export/import carries them automatically. No app data is sent to a server. `navigator.storage.persist()` is requested on launch and from Settings; if the browser declines, the data still stays local but may be evicted under storage pressure.

## Data model (v5)

One `items` table with a `kind` discriminator (`task | deadline | habit | lecture | project | learning`) plus optional fields (`dueDate`, `projectId`, `nextStep`, `learningStatus`, `watched`, `scheduledFor`, `paused`, `reminderAt`, `reminderTime`, `repeatId`, `repeatMissedCount`). Separate `habitLogs` for daily ticks, `sessions` for focus/break history, `namazLogs` keyed by `YYYY-MM-DD:prayer`, `accounts` for AI tool metadata, and a key/value `meta` table (settings, weekly focus, backup timestamps, import snapshot). Phase 6 adds `recurrences`, `semesters`, `subjects`, `slots`, `attendance`, `assessments` and `semesterResults`; the v3→v4 upgrade creates them and fills the two repeat fields on existing items, and the schema-only v4→v5 upgrade adds the compound indexes used by the timetable and recurrence lookups. No rows are dropped or rewritten. Old v1–v5 backups still import.

## Design notes

Clean white editorial theme: background `#FFFFFF`, cards `#FFFFFF` with `#EAEAEA` borders and a very soft `0 1px 2px rgba(0,0,0,0.04)` shadow, subtle rows/hover `#F7F7F7`, text `#111111`, muted `#6B6B6B`, bold red accent `#D62839` (hover `#B91F2F`, soft tint `#FDECEE`), success `#1F9D55`, dividers `#EDEDED`. Fraunces bold headings, DM Sans body, red squares in section labels, mixed sharp/rounded corners, red 2px focus outlines. No patterns, teal/gold, gradients, glassmorphism, or paper grain.

### Theme tokens

Every color is a CSS variable in `src/index.css` (`--bg`, `--surface`, `--text`, `--accent`, …) and Tailwind maps to them via `rgb(var(--token) / <alpha-value>)`. A dark palette already lives under `[data-theme='dark']`; adding a toggle later only means setting that attribute on `<html>` (plus remembering the user's choice). No component color changes needed.

## What's New in v7.14.0

- **Firebase Auth & Cloud Sync**: Email/Password & Google Sign-In, plus Firestore Cloud Sync & Restore (`users/{uid}/tarteeb/snapshot`).
- **Profile & Account Center (`#/profile`)**: Avatar upload, bio, live IndexedDB activity stats, theme & language controls, password reset, and local data wipe.
- **UI & UX Polish**: Unlimited daily tasks, 12-week Task Activity Heatmap, Liquid Glass bottom navigation, Dark Mode circular wipe, and micro-interactions.
