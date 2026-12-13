# Tarteeb design system

Short reference for keeping screens consistent. Tokens live in
`src/index.css` (CSS variables) and `tailwind.config.js`; components live in
`src/components/ui`.

## Tokens

- **Colour — tokens only, no hex/rgb in components.** Light theme is white
  paper with a red accent; dark theme is true black. Classes come from the
  token map: `bg-surface`, `bg-field`, `bg-surface-2`, `text-ink`,
  `text-muted`, `text-label`, `text-accent-text`, `bg-accent`, `border-line`.
  The desk SVG keeps its own painted colours — never edit that file.
  `scripts/check-hardcoded-colors.mjs` enforces this (run `npm run colors:scan`).
- **Radius scale:** `rounded-[2px]`/`rounded-xs` for cards and inputs,
  `rounded-full` only for chips, toggles and avatars. Mixed `rounded-[6px]`
  on cards is legacy — new cards use `rounded-xs`.
- **Spacing scale:** 4 / 8 / 12 / 16 / 24 px steps (`gap-1/2/3/4/6`,
  `px-4`, `py-3`). Page gutter is `px-4`; sections are `space-y-4`.
- **Tap targets:** minimum 44×44 px (`min-h-[44px]`). Icon‑only buttons
  are `h-11 w-11`. A global CSS rule guarantees 44px for bare `<button>`s,
  but explicit utilities must not shrink below it.
- **Text:** never below 12px (`npm run text:scan`). `label-text` is the
  small‑label style (uppercase, tracked). Numbers that tick/count use
  `tabular-nums`.

## Type scale

| Style | Use |
|---|---|
| `font-display` 1.625rem | Page titles |
| `font-display` 1.3125rem | Card headings (Today's 3) |
| `font-display` 1.1875rem | Settings card titles |
| `text-sm` (14px) | Body copy, lead lines |
| `label-text` (12px) | Meta, hints, section labels |

Section labels use `SectionLabel` (red square + uppercase label). Headings:
one `h1` per screen, then card `h2`s. Direction of travel: Landmark
features get a `font-display` heading; meta stays `label-text`.

## Components

- `Card` — bordered paper surface. `SectionLabel` — eyebrow label.
- `Button` variants: `primary` (accent fill), `ghost` (bordered),
  `quiet` (filled neutral), `danger` (destructive only). Sizes `md`
  (44px) default; `sm` for compact inline actions inside already‑44px rows.
  Every button gets `focus-ring` and the pressed scale (below).
- `Toggle` — switches (assistant‑sized, 44px row). `Modal` — bottom sheet
  on mobile, centred dialog on `sm+`; enter via `animate-rise`, exit via a
  150ms opacity fade, Escape closes.
- `EmptyState` — line‑art (inline SVG, `currentColor`, <1KB, `aria-hidden`),
  one calm line, one action. Used for Later, Deadlines, Projects, Learn,
  Done, Syllabus, Exams, Money, Insights, Consistency, Accounts, Timeline,
  Ramadan history.
- Toasts: Undo (existing), celebrations (stacked above bottom nav, max 2,
  dismissible). Never stack a third.

## Motion rules

- **Transform and opacity only.** No width/height/top layout animation.
  (One documented exception: the focus TimerRing animates
  `stroke-dashoffset` — paint, not layout.)
- **Durations:** screen/dialog enter 150ms fade + 8px rise (`animate-rise`),
  exit 150ms fade; list rows enter 180ms (`row-enter`); pressed state
  `scale(0.98)` in 120ms; count‑up numbers ~400ms; celebration confetti
  ~900ms.
- **Reduced motion wins everywhere:** a global CSS rule collapses durations
  under `prefers-reduced-motion: reduce`; JS features (confetti, pulse,
  count‑up) also check the media query and degrade to static content.
- **Skeleton:** lazy routes show a skeleton only after 150ms — no flash on
  fast loads, no blank screen on slow ones (`RouteFallback` in `App.tsx`).
- **Focus:** `focus-ring` = 2px accent outline, offset 2px. Never remove
  the outline without the class.

## Celebrations (Phase 16a)

- Gentle and factual: three‑done moment, first focus session, first
  all‑habits day, habit streaks 7/14/30/60/100, first backup, first
  fully‑studied subject. Each fires **once** (flags in settings).
- **Never for worship** — namaz, fasting, Quran, Ramadan check‑ins and
  money have no detectors by construction (`src/lib/celebrations.ts`).
  No lost‑streak messages, no leaderboards, no "you missed" copy.
- Reduced motion: static tick + text only, no confetti/movement.
  Haptics follow the existing Vibration setting (`vibrate(15)` max).

## Do / Don't

- Do use tokens, `label-text`, `SectionLabel`, 44px targets, `tabular-nums`.
- Do put every user string in `en.json` + `hinglish.json` (identical keys).
- Don't hard‑code colours, fonts under 12px, or strings in components.
- Don't edit `src/assets/tarteeb-desk.svg` — drive it from React classes
  on the rendered root (`today-1/2/3`, `ramadan`, `.spk.playing`).
- Don't add motion that animates layout, and don't add feedback for
  worship data.
