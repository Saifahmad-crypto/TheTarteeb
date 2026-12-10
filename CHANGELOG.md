# Changelog

All notable changes to Tarteeb. The app is local-first; no backend or account is involved.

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
