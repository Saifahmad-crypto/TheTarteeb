# Health, reliability and performance

Living record of Tarteeb's measured health. Numbers are copied from local runs,
never estimated. Phase 17a is an audit: no new features, no visible change
except the fixes listed here.

## How to reproduce

```bash
npm run analyze   # build + largest chunks, gzip size, lazy imports
npm run size      # initial-JS budget check (fails above +5%)
npm run deadcode  # ts-prune
npm test          # unit suite
npx playwright test --project=mobile-chrome
```

`npm run analyze` writes `stats.json` (visualizer raw data) and
`dist/.vite/manifest.json`. Both are gitignored.

## Initial JS budget

The initial bundle is what the browser must fetch before the app can paint:
the entry script plus every `modulepreload` in `dist/index.html`.

| Date | Initial JS (gzip) | Files | Note |
| --- | --- | --- | --- |
| 2026-12-13 (before) | 259.6 KB | 4 | entry, react, dexie, adhan |
| 2026-12-13 (step 1) | 253.0 KB | 4 | −6.6 KB (−2.5%), no Home regression |

`size-budget.json` holds 253.0 KB; `scripts/check-size-budget.mjs` fails when
the build exceeds it by more than 5% (265.6 KB). Raise it only on purpose, in
the same commit that explains why.

## Chunk table (step 1)

| Chunk | Raw | Gzip | Loaded |
| --- | --- | --- | --- |
| `index` (entry + shell + Home) | 622.0 KB | 171.7 KB | always |
| `react` | 130.8 KB | 42.1 KB | always |
| `dexie` | 105.4 KB | 34.7 KB | always |
| `adhan` | 13.2 KB | 4.6 KB | always |
| `SettingsPage` | 75.7 KB | 15.6 KB | on route |
| `AcademicsPage` | 65.2 KB | 14.1 KB | on route |
| `RefreshPage` | 31.3 KB | 8.9 KB | on route |
| `RamadanPage` | 28.9 KB | 7.8 KB | on route |
| `WeekPage` | 24.4 KB | 6.8 KB | on route |
| `AccountsPage` | 23.9 KB | 6.9 KB | on route |
| `BreaksTab` | 18.8 KB | 5.8 KB | with Refresh |

All other routes are 5–18 KB raw. CSS is unchanged at 48.5 KB raw / 9.7 KB gzip.

## What loads when

- **Shell, always:** header, bottom nav, settings provider, DB provider, undo
  toast, celebration host, reminder toaster, update prompt.
- **Home, eager:** the landing screen. It is the first thing painted, so it
  stays in the entry chunk. Making it lazy was tried and reverted: preloading
  its chunk brought the initial payload back to the previous size while adding
  a request waterfall, so the honest result was no gain.
- **Routes, lazy:** every other page, including Focus, Week, Later, Done,
  Settings, Backup, Namaz, Academics, Accounts, Money, Insights, Timeline,
  Ramadan, Consistency, Evening review, Habit detail and What's new.
- **Overlays, lazy (step 1):** search, onboarding, what's new sheet and the
  keyboard help sheet load only when opened. Previously they were part of the
  entry chunk. The onboarding chunk is also requested when the tutorial is
  replayed or data is cleared, because its state comes from settings, not only
  from `localStorage`.
- **Audio:** the refresh audio engine is a dynamic import, so it never sits in
  the entry chunk.

## Dependencies

- Removed `sharp` (no script imported it) and `depcheck` (ts-prune covers dead
  exports without the noisy false positives).
- Added dev-only: `rollup-plugin-visualizer`, `@axe-core/playwright`,
  `ts-prune`. None reach the production bundle.

## Lighthouse (mobile, headless Chrome, local preview)

| Metric | Before step 1 | After step 1 |
| --- | --- | --- |
| Performance | 86 | 87 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO | 100 | 100 |
| FCP | 2.7 s | 2.8 s |
| LCP | 3.4 s | 3.4 s |
| TBT | 150 ms | 110 ms |
| CLS | 0 | 0 |

A single Lighthouse run varies by roughly ±3 points on this machine; the TBT
drop is consistent with the smaller entry chunk. Final scores are re-measured
in step 6.

## Large-data performance

Filled in by step 2 (seed + `scripts/perf-scale.mjs`).

## Reliability and errors

Filled in by steps 3 and 4.

## Accessibility

See `docs/ACCESSIBILITY.md`. Filled in by step 5.
