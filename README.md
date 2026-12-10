# Tarteeb

**Tarteeb se sukoon.** A local-first personal planner — no login, no backend, no analytics. Everything lives in your own browser (IndexedDB via Dexie).

## Stack

- Vite + React + TypeScript
- Tailwind CSS
- Dexie + `dexie-react-hooks` (IndexedDB)
- `@phosphor-icons/react` (single icon set)
- `vite-plugin-pwa` (installable + offline)
- Self-hosted Fraunces + DM Sans (offline-safe)

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build
npm run test     # pure unit tests: stats, prayer wrapper, ICS, accounts, desk routes (Vitest)
npm run preview  # serve dist/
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

`vercel.json` already included (framework `vite`, output `dist`, SPA rewrite). Import the GitHub repo at [vercel.com/new](https://vercel.com/new) — no env vars needed. Or with CLI:

```bash
npx vercel login
npx vercel --prod
```

PWA `start_url` `/` hai, is liye root domain par deploy karein (Vercel default). Data build-time par nahi, browser IndexedDB mein rehta hai.

> **Note:** this environment blocks the unsigned native Rollup binary (Windows Application Control). `package.json` therefore has an `overrides` entry that swaps Rollup for `@rollup/wasm-node`. It is slower but fully portable. On an unrestricted machine you can remove the override and run a normal `npm install`.

## Phase 1 — planner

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

### Not built (on purpose)

Syncing · Web Push · backend/login · any analytics.

## Structure

```
src/
  App.tsx                 hash routing + TimerProvider shell
  types.ts                Item / HabitLog / Meta / Session / Settings / Page
  db/
    db.ts                 Dexie v3 schema (items, habitLogs, meta, sessions, namazLogs, accounts)
    actions.ts            planner mutations + meta
    sessions.ts           focus/break session reads/writes
  lib/
    dates.ts              local-day helpers, deadlines, streaks
    stats.ts              pure weekly stats (unit tested)
    routes.ts             real Page routes + guard
    settings.ts           Pomodoro/namaz/desk defaults + validation
    weeklyFocus.ts        weekly project + auto-pause
    backup.ts             v3 export / v1+v2+v3 import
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
    ui/                   Card, Button, Input, Modal, ConfirmDialog, TickButton, KindChip, Toggle
    home/                 BrainDump, TodaysThree, DeadlinesCard, HabitsCard, FocusShortcut, WeeklyFocus…
    focus/                TimerRing
    settings/             FocusSettings, DeskSettingsCard
    items/                ItemRow, TypeMenu (with reminder editor)
  pages/                  Home, Focus, Week, Later, Projects, Learning, Done, Settings
  assets/                 tarteeb-desk.svg (inlined at build time)
public/
  fonts/                  Fraunces + DM Sans woff2
  icons/                  PWA icons
```

## Data model (v3)

One `items` table with a `kind` discriminator (`task | deadline | habit | lecture | project | learning`) plus optional fields (`dueDate`, `projectId`, `nextStep`, `learningStatus`, `watched`, `scheduledFor`, `paused`, `reminderAt`, `reminderTime`). Separate `habitLogs` for daily ticks, `sessions` for focus/break history, `namazLogs` keyed by `YYYY-MM-DD:prayer`, `accounts` for AI tool metadata, and a key/value `meta` table (settings, weekly focus, backup timestamps). The v1→v2 upgrade adds `sessions` and fills `paused: false`; the v2→v3 upgrade adds `namazLogs`/`accounts` and fills `reminderAt`/`reminderTime` without touching existing rows. Phase 4 adds only two settings fields (`deskView`, `showDeskLabels`) — no schema change. Old v1 and v2 backups still import.

## Design notes

Clean white editorial theme: background `#FFFFFF`, cards `#FFFFFF` with `#EAEAEA` borders and a very soft `0 1px 2px rgba(0,0,0,0.04)` shadow, subtle rows/hover `#F7F7F7`, text `#111111`, muted `#6B6B6B`, bold red accent `#D62839` (hover `#B91F2F`, soft tint `#FDECEE`), success `#1F9D55`, dividers `#EDEDED`. Fraunces bold headings, DM Sans body, red squares in section labels, mixed sharp/rounded corners, red 2px focus outlines. No patterns, teal/gold, gradients, glassmorphism, or paper grain.

### Theme tokens

Every color is a CSS variable in `src/index.css` (`--bg`, `--surface`, `--text`, `--accent`, …) and Tailwind maps to them via `rgb(var(--token) / <alpha-value>)`. A dark palette already lives under `[data-theme='dark']`; adding a toggle later only means setting that attribute on `<html>` (plus remembering the user's choice). No component color changes needed.
