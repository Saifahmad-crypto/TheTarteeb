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
npm run test     # pure stats unit tests (Vitest)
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

### Not built (on purpose)

Namaz tracker · AI accounts list · desk illustration · reminders/.ics.

## Structure

```
src/
  App.tsx                 hash routing + TimerProvider shell
  types.ts                Item / HabitLog / Meta / Session / Settings / Page
  db/
    db.ts                 Dexie v2 schema (items, habitLogs, meta, sessions)
    actions.ts            planner mutations + meta
    sessions.ts           focus/break session reads/writes
  lib/
    dates.ts              local-day helpers, deadlines, streaks
    stats.ts              pure weekly stats (unit tested)
    settings.ts           Pomodoro/category defaults + validation
    weeklyFocus.ts        weekly project + auto-pause
    backup.ts             v2 export / v1+v2 import
    feedback.ts           chime, vibration, notifications
    storage.ts            persist + storage estimate
    cn.ts
  hooks/
    useTimer.tsx          timestamp-based timer, recovery, wake lock, title
    useWeeklyStats.ts     weekly aggregation hook
    useSettings.ts
    useInstallPrompt.ts
  components/
    layout/               Header, BottomNav
    ui/                   Card, Button, Input, Modal, ConfirmDialog, TickButton, KindChip
    home/                 BrainDump, TodaysThree, DeadlinesCard, HabitsCard, FocusShortcut, WeeklyFocus…
    focus/                TimerRing
    settings/             FocusSettings
    items/                ItemRow, TypeMenu
  pages/                  Home, Focus, Week, Later, Projects, Learning, Done, Settings
public/
  fonts/                  Fraunces + DM Sans woff2
  icons/                  PWA icons
```

## Data model (v2)

One `items` table with a `kind` discriminator (`task | deadline | habit | lecture | project | learning`) plus optional fields (`dueDate`, `projectId`, `nextStep`, `learningStatus`, `watched`, `scheduledFor`, `paused`). Separate `habitLogs` for daily ticks, `sessions` for focus/break history, and a key/value `meta` table (settings, weekly focus, backup timestamps). The Dexie upgrade from v1 to v2 adds `sessions` and fills `paused: false` without touching existing rows. Old v1 backups still import.

## Design notes

Clean white editorial theme: background `#FFFFFF`, cards `#FFFFFF` with `#EAEAEA` borders and a very soft `0 1px 2px rgba(0,0,0,0.04)` shadow, subtle rows/hover `#F7F7F7`, text `#111111`, muted `#6B6B6B`, bold red accent `#D62839` (hover `#B91F2F`, soft tint `#FDECEE`), success `#1F9D55`, dividers `#EDEDED`. Fraunces bold headings, DM Sans body, red squares in section labels, mixed sharp/rounded corners, red 2px focus outlines. No patterns, teal/gold, gradients, glassmorphism, or paper grain.

### Theme tokens

Every color is a CSS variable in `src/index.css` (`--bg`, `--surface`, `--text`, `--accent`, …) and Tailwind maps to them via `rgb(var(--token) / <alpha-value>)`. A dark palette already lives under `[data-theme='dark']`; adding a toggle later only means setting that attribute on `<html>` (plus remembering the user's choice). No component color changes needed.
