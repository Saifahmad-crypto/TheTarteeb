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

## Phase 1 — what's in it

- **Brain dump** — one input, Enter to add. Items land in Later.
- **Today's 3** — pick exactly three; everything else stays in Later.
- **Deadlines** — due date, “X din baaki”, urgency sort, overdue in rust.
- **Habits** — daily tick, streak counter, last-7-days strip.
- **Lectures** — open/watched.
- **Projects** — one pinned next step per project + project tasks.
- **Learning queue** — only one item active at a time.
- **Done log** — dated timeline, reopens with one tap.
- **Backup** — JSON export/import, reminder every 2 weeks, import replaces data after confirmation.
- **Storage** — `navigator.storage.persist()` requested on start + Settings.
- **PWA** — installable, offline shell and assets.
- **Local note** — “Data sirf is device me hai. Device badle to Export/Import karna.”

### Not built (on purpose)

Pomodoro · weekly summary · namaz tracker · AI accounts list · desk illustration.

## Structure

```
src/
  App.tsx                 hash routing + shell
  types.ts                Item / HabitLog / Meta / Page
  db/
    db.ts                 Dexie schema (items, habitLogs, meta)
    actions.ts            all mutations (complete, schedule, habits, learning…)
  lib/
    dates.ts              local-day helpers, deadlines, streaks
    backup.ts             export / validate / import JSON
    storage.ts            persist + storage estimate
    cn.ts
  hooks/
    useInstallPrompt.ts
  components/
    layout/               Header, BottomNav
    ui/                   Card, Button, Input, Modal, ConfirmDialog, TickButton, KindChip
    home/                 BrainDump, TodaysThree, DeadlinesCard, HabitsCard
    items/                ItemRow, TypeMenu
    Pattern.tsx           header mark + faint khatim-star lattice
  pages/                  Home, Later, Projects, Learning, Done, Settings
public/
  fonts/                  Fraunces + DM Sans woff2
  icons/                  PWA icons
```

## Data model (Phase 2 ready)

One `items` table with a `kind` discriminator (`task | deadline | habit | lecture | project | learning`) plus optional fields (`dueDate`, `projectId`, `nextStep`, `learningStatus`, `watched`, `scheduledFor`). Separate `habitLogs` for daily ticks and a key/value `meta` table. New sections (e.g. namaz) can add their own table + page without touching existing flows.

## Design notes

Clean white editorial theme: background `#FFFFFF`, cards `#FFFFFF` with `#EAEAEA` borders and a very soft `0 1px 2px rgba(0,0,0,0.04)` shadow, subtle rows/hover `#F7F7F7`, text `#111111`, muted `#6B6B6B`, bold red accent `#D62839` (hover `#B91F2F`, soft tint `#FDECEE`), success `#1F9D55`, dividers `#EDEDED`. Fraunces bold headings, DM Sans body, red squares in section labels, mixed sharp/rounded corners, red 2px focus outlines. No patterns, teal/gold, gradients, glassmorphism, or paper grain.

### Theme tokens

Every color is a CSS variable in `src/index.css` (`--bg`, `--surface`, `--text`, `--accent`, …) and Tailwind maps to them via `rgb(var(--token) / <alpha-value>)`. A dark palette already lives under `[data-theme='dark']`; adding a toggle later only means setting that attribute on `<html>` (plus remembering the user's choice). No component color changes needed.
