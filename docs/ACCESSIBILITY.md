# Accessibility — Phase 17a step 5

Tarteeb ka accessibility bar WCAG 2.1 AA hai, kuch jagah usse upar:
sabse chhota UI text 12px, har real control kam se kam 44×44 CSS px,
360px phone par layout fit, aur `prefers-reduced-motion` ka samman.

## Automated checks (sab `npm run check` mein, step 6)

| Check | Command | Kya pakadta hai |
|---|---|---|
| axe scan | `npm run a11y` | Har route (22) + More/Search dialogs par wcag2a/2aa/21a/21aa; serious/critical = fail. Light aur dark dono projects pass. |
| Contrast pairs | `npm run contrast:check` | Dark mode mein har visible text/background pair AA se compare; alpha composite hota hai, image-text skip. 322 pairs, 0 failure. |
| Tap targets | `npm run tap:check` | 20 routes, 360px viewport; har visible control <44px = fail (dense data cells exempt, neeche dekho). |
| Text at 200% | `npm run scale:check` | Root font 200% karke 20 routes: document sideways scroll, clipped/off-screen controls = fail. Intentional horizontal scrollers (heatmap, chip rails) andar scroll karte hain, page nahi hilta. |
| Small text scan | `npm run text:scan` | Source mein 12px se chhota UI font size nahi (decorative desk SVG text exempt). |
| Hard-coded strings | `npm run i18n:scan` | Translated surface par hard-coded Hinglish nahi. |

Run order: `npm run build` pehle (scripts production preview serve karte hain),
phir upar wale commands. Har script apna preview server khud chalata aur band karta hai.

## Is phase mein mile aur fix hue issues

1. **Switches bina naam ke the (critical).** Settings/Insights/Money/Voice/
   Share-card/Timeline/Ramadan cards aur Weekly share dialog ke
   `role="switch"` buttons ke paas koi accessible name nahi tha — sirf
   paas khada label text tha, jo switch se juda nahi hota. Ab har switch par
   usi label ka `aria-label` hai (dono locales, koi naya string nahi).
   Do icon-only close buttons (Evening Review back, Consistency "about")
   ko bhi naam diye.
2. **Selected-state chips AA fail kar rahe the.** `--accent-text #D62839`
   `accent-soft` tint par 4.36:1 tha (AA ke liye 4.5 chahiye). Light theme
   ka text token `#C41E2F` kar diya (soft par 5.15:1, white par 5.88:1) aur
   `--success #1F9D55` (white par 3.49:1) ko `#187A43` (5.38:1). Fills aur
   brand accent waisa hi hai; sirf *text* ink dark hua. Dark theme pehle se
   AA tha, chhua nahi. Print theme light tokens mirror karta hai.
3. **List semantics tooti hui thi.** `ItemRow` apne andar `<li>` render karta
   tha lekin swipe wrapper `<div>` beech mein tha, isliye `<ul> > <div> > <li>`
   ban raha tha (axe `list`/`listitem` serious). Ab `<li>` bahar hai aur
   swipe row uske andar hai; screen reader ko sahi list milti hai.
4. **Prayer row ka naam visible text se match nahi karta tha**
   (`label-content-name-mismatch`). `aria-label` hataya — ab accessible name
   content se banta hai ("Fajr 5:05 am Not marked"), jo dikhta hai wahi
   bola jata hai. Voice-control users ke liye bhi sahi.
5. **Week delta label** 70% opacity par AA fail tha; ab poore `--label` ink
   mein hai.
6. **Timeline ka "Free …" caption** `text-muted/70` tha; ab poora muted.
7. **Missing locale keys:** `pages.ramadan` aur `pages.ramadanHistory`
   dono locales mein missing the — Ramadan pages ke H1 par literal key
   text dikh raha hoga. Dono add kiye (en: Ramadan / Ramadan history;
   hinglish: Ramadan / Ramadan ka itihaas).

## Tap targets — 44px rule aur dense cells

`src/index.css` mein real controls ko `min-height/min-width: 44px` milta hai
(inputs/textarea/select/summary bhi 44px unche). Isse pehle 379 controls
44px se chhote the (header icons 40px, chips 32px, day buttons 36px…);
ab `tap:check` 20/20 routes par 0 failure deta hai.

Ek jaan-bujh kar exception: **Consistency heatmap cells** (84 cells,
`data-dense-target`). Ye data-dense grid hai — 12 weeks × 7 din ek saath
dikhta hai; 44px cells par grid screen se chaar guna lamba ho jata aur
pattern dikhna bandh ho jata. Cells ab 24×24px hain (WCAG 2.5.8 AA minimum
24px poora), spacing ke saath galat tap ka risk kam hai, aur cell dabane se
sirf us din ka detail khulta hai (koi destructive action nahi). Heatmap apne
horizontal scroller mein hai, isliye chhoti screen par bhi poora grid
reachable hai. Namaz history ke letter squares bhi isi wajah se bade
(44px) hue hain — wahan jagah hai, isliye exception nahi diya.

## Text scaling (200%)

200% root font par page sideways scroll nahi hona chahiye (WCAG 1.4.4).
Is check ne kayi asli cheezein pakdi, jo fix hui:

- Flex children ka default `min-width: auto` lambe titles ko row se bahar
  dhakel raha tha. Ab `.flex > *` par `min-width: 0` hai, isliye titles
  wrap karte hain; `shrink-0` rails/scollers apna size rakhe hue hain.
- Body par `overflow-x: clip` lagaya taaki andar ke intentional scrollers
  (heatmap, metric rails) ka overflow poore document ko chaura na kare.
- Header title column ab `flex-1` hai aur row wrap karti hai; akele lambe
  shabd ("Consistency", "Subjects") par `[overflow-wrap:anywhere]` hai —
  ye sirf extreme text par kaam karta hai, normal size par koi farak nahi.
- Kai `justify-between` header rows (Today's 3 footer, ItemRow actions,
  Namaz history rows, Later view toggle) par `flex-wrap` add kiya.
- Grid stats labels (Accounts, Settings data) aur Focus settings ke
  label+unit row par bhi wrap/break allow kiya.

Result: 20/20 routes 200% text par bina sideways scroll, bina clipped
control ke pass.

## Jo automated checks nahi pakad sakte (manual QA)

- Screen reader par full flow (TalkBack/VoiceOver): task add → complete →
  undo announcement, dialogs ka focus trap aur wapas aana, switch state
  ("on/off") sunna.
- Switch/keyboard-only navigation: saare actions bina touch ke milte hain
  ya nahi (swipe actions ke visible button alternatives hain).
- Reduced motion: celebrations text-only ho jate hain, desk animations
  rukte hain (e2e mein covered hai, ek baar aankh se bhi dekho).
- 200% text par asal device rotation aur font scaling (Android Chrome
  font size slider) — script root-font trick use karta hai, device par
  ek baar haath se ghuma kar dekho.

## Scope note

In fixes ke alawa koi visual redesign nahi hua: themes, fonts aur desk
scene waisi hi hain. Jo dikhne wala farak hai wo sirf a11y-driven hai —
text ink halka gehra (AA ke liye), kuch controls 44px ke (tap bar ke
liye), aur switch/button naam (jo dikhne mein kuch nahi badalta).
