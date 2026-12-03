# Theme Spec Prompt — "Glass Bento" (AI Friday · BFSI)

> **How to use:** paste this whole file into Claude (or save it as `CLAUDE.md` / a skill in your repo) before asking for any screen. Then say e.g. _"Using the Glass Bento spec, build the [use case] dashboard."_

---

## 0. Instructions to the AI

You are building a BFSI (banking, financial services, insurance) web app UI. Follow this spec **exactly**:

1. Stack: **Next.js (App Router) + React + TypeScript + Tailwind CSS + shadcn/ui** (Base UI / Radix primitives). Charts: **shadcn/ui Charts (Recharts)** or **Tremor**. Icons: **lucide-react** (stroke 2, size 16–20). Never use emoji as icons.
2. Use **only the tokens in §2**. Never hard-code another colour, font, radius or shadow.
3. Every screen supports **dark (default) and light** themes via a `.dark` class on `<html>` and a Dark/Light toggle in the header.
4. Layout is a **bento grid** (§5): content lives in glass tiles of different sizes.
5. Every AI output shows **reasons + sources** and a **human action** (Approve / Escalate). The AI never acts silently.
6. Placeholders: use `[VALUE]`-style placeholders or clearly-labelled sample data. Never invent real customer data or statistics.
7. Accessibility is mandatory (§9). Real `<button>`, `<a>`, `<label>`; visible focus; text contrast ≥ 4.5:1.

---

## 1. Design principles

| Principle           | Meaning                                                                                                                                 |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Glass bento**     | Frosted-glass tiles on a dark/pale ground with soft colour glows behind. Tiles vary in size (1×1, 2×1, 2×2, 4×1).                       |
| **One loud colour** | Primary `#E50914` is used sparingly: one primary button per area, one solid "hero/highlight" tile per grid, active states, focus rings. |
| **Explainable AI**  | Copilot answers show steps, citations `[1]`, and Approve / Escalate.                                                                    |
| **Calm data**       | Numbers large and bold; labels small and muted; monospace for IDs, scores, amounts in tables.                                           |
| **Semantic colour** | Primary = brand/action. Success = green. Warning = amber. Error = red with tint + icon + text (never colour alone).                     |

---

## 2. Design tokens

### 2.1 Colour — raw tokens (CSS variables)

| Token                        | Dark                                | Light                             | Use                                                                    |
| ---------------------------- | ----------------------------------- | --------------------------------- | ---------------------------------------------------------------------- |
| `--bg`                       | `#08090B`                           | `#EEF1F3`                         | Page background (under the glows)                                      |
| `--cell`                     | `rgba(28,28,34,.52)`                | `rgba(255,255,255,.55)`           | Glass tile / card / popover surface                                    |
| `--sunk`                     | `rgba(0,0,0,.28)`                   | `rgba(255,255,255,.45)`           | Inputs, inset trays, segmented-control track                           |
| `--raise`                    | `rgba(255,255,255,.07)`             | `rgba(255,255,255,.65)`           | Secondary buttons, hover/selected rows, incoming chat bubbles          |
| `--line`                     | `rgba(255,255,255,.08)`             | `rgba(24,24,27,.08)`              | Dividers, table rows                                                   |
| `--line2`                    | `rgba(255,255,255,.14)`             | `rgba(24,24,27,.14)`              | Control borders (inputs, buttons, menus)                               |
| `--edge`                     | `rgba(255,255,255,.12)`             | `rgba(255,255,255,.85)`           | Glass tile border                                                      |
| `--hl`                       | `rgba(255,255,255,.10)`             | `rgba(255,255,255,.90)`           | 1px inner top highlight on glass                                       |
| `--sh`                       | `rgba(0,0,0,.45)`                   | `rgba(15,23,42,.10)`              | Tile drop shadow                                                       |
| `--ink`                      | `#F4F4F5`                           | `#18181B`                         | Primary text                                                           |
| `--ink2`                     | `#D4D4D8`                           | `#3F3F46`                         | Secondary text, labels                                                 |
| `--muted`                    | `#A8A8B3`                           | `#4B4B55`                         | Captions, placeholders, meta                                           |
| `--acc`                      | `#E50914`                           | `#E50914`                         | **Primary** fill (buttons, active, progress, focus)                    |
| `--on-acc`                   | `#FFFFFF`                           | `#FFFFFF`                         | Text/icons on primary (contrast 4.8:1)                                 |
| `--acc-soft`                 | `rgba(229,9,20,.18)`                | `rgba(229,9,20,.10)`              | Primary tint (selected chip bg, focus halo, glow under primary button) |
| `--acc-ink`                  | `#FF4D57`                           | `#C40812`                         | Primary-coloured **text/links** on surfaces                            |
| `--ok-soft` / `--ok-ink`     | `rgba(74,222,128,.14)` / `#86EFAC`  | `rgba(22,163,74,.12)` / `#15803D` | Success badges, ✓, "Cleared", money-in                                 |
| `--warn-soft` / `--warn-ink` | `rgba(251,191,36,.16)` / `#FCD34D`  | `rgba(217,119,6,.14)` / `#92400E` | Warning, "Review", "Pending"                                           |
| `--crit`                     | `#F87171`                           | `#DC2626`                         | Error borders, destructive fill                                        |
| `--crit-soft` / `--crit-ink` | `rgba(248,113,113,.16)` / `#FCA5A5` | `rgba(220,38,38,.10)` / `#B91C1C` | Error badge/alert tint + text                                          |
| `--crit-line`                | `rgba(248,113,113,.45)`             | `rgba(220,38,38,.35)`             | Destructive outline button border                                      |

### 2.2 Background glow (both themes)

```css
/* dark */
--glow:
  radial-gradient(600px 420px at 8% 6%, rgba(229, 9, 20, 0.22), transparent 70%),
  radial-gradient(520px 420px at 92% 22%, rgba(251, 191, 36, 0.12), transparent 70%),
  radial-gradient(640px 480px at 30% 55%, rgba(229, 9, 20, 0.1), transparent 70%),
  radial-gradient(560px 460px at 85% 80%, rgba(248, 113, 113, 0.1), transparent 70%);
/* light */
--glow:
  radial-gradient(600px 420px at 8% 6%, rgba(229, 9, 20, 0.16), transparent 70%),
  radial-gradient(520px 420px at 92% 22%, rgba(245, 158, 11, 0.16), transparent 70%),
  radial-gradient(640px 480px at 30% 55%, rgba(229, 9, 20, 0.08), transparent 70%),
  radial-gradient(560px 460px at 85% 80%, rgba(244, 63, 94, 0.1), transparent 70%);
body {
  background-color: var(--bg);
  background-image: var(--glow);
}
```

### 2.3 shadcn/ui mapping — `app/globals.css`

```css
@import "tailwindcss";
@custom-variant dark (&:is(.dark *));

:root {
  /* LIGHT */
  --background: #eef1f3;
  --foreground: #18181b;
  --card: rgba(255, 255, 255, 0.55);
  --card-foreground: #18181b;
  --popover: rgba(255, 255, 255, 0.72);
  --popover-foreground: #18181b;
  --primary: #e50914;
  --primary-foreground: #ffffff;
  --secondary: rgba(255, 255, 255, 0.65);
  --secondary-foreground: #18181b;
  --muted: rgba(255, 255, 255, 0.45);
  --muted-foreground: #4b4b55;
  --accent: rgba(229, 9, 20, 0.1);
  --accent-foreground: #c40812;
  --destructive: #dc2626;
  --border: rgba(24, 24, 27, 0.14);
  --input: rgba(24, 24, 27, 0.14);
  --ring: #e50914;
  --chart-1: #e50914;
  --chart-2: #d97706;
  --chart-3: #15803d;
  --chart-4: #3f3f46;
  --chart-5: #c40812;
  --sidebar: rgba(255, 255, 255, 0.55);
  --sidebar-foreground: #18181b;
  --sidebar-primary: #e50914;
  --sidebar-primary-foreground: #ffffff;
  --sidebar-accent: rgba(255, 255, 255, 0.65);
  --sidebar-accent-foreground: #18181b;
  --sidebar-border: rgba(255, 255, 255, 0.85);
  --sidebar-ring: #e50914;
  --radius: 0.75rem;
  /* extras */
  --edge: rgba(255, 255, 255, 0.85);
  --hl: rgba(255, 255, 255, 0.9);
  --sh: rgba(15, 23, 42, 0.1);
  --acc-ink: #c40812;
  --ok-soft: rgba(22, 163, 74, 0.12);
  --ok-ink: #15803d;
  --warn-soft: rgba(217, 119, 6, 0.14);
  --warn-ink: #92400e;
  --crit-soft: rgba(220, 38, 38, 0.1);
  --crit-ink: #b91c1c;
}
.dark {
  /* DARK (default) */
  --background: #08090b;
  --foreground: #f4f4f5;
  --card: rgba(28, 28, 34, 0.52);
  --card-foreground: #f4f4f5;
  --popover: rgba(28, 28, 34, 0.78);
  --popover-foreground: #f4f4f5;
  --primary: #e50914;
  --primary-foreground: #ffffff;
  --secondary: rgba(255, 255, 255, 0.07);
  --secondary-foreground: #f4f4f5;
  --muted: rgba(0, 0, 0, 0.28);
  --muted-foreground: #a8a8b3;
  --accent: rgba(229, 9, 20, 0.18);
  --accent-foreground: #ff4d57;
  --destructive: #f87171;
  --border: rgba(255, 255, 255, 0.14);
  --input: rgba(255, 255, 255, 0.14);
  --ring: #e50914;
  --chart-1: #e50914;
  --chart-2: #fcd34d;
  --chart-3: #86efac;
  --chart-4: #a8a8b3;
  --chart-5: #ff4d57;
  --sidebar: rgba(28, 28, 34, 0.52);
  --sidebar-foreground: #f4f4f5;
  --sidebar-primary: #e50914;
  --sidebar-primary-foreground: #ffffff;
  --sidebar-accent: rgba(255, 255, 255, 0.07);
  --sidebar-accent-foreground: #f4f4f5;
  --sidebar-border: rgba(255, 255, 255, 0.12);
  --sidebar-ring: #e50914;
  --edge: rgba(255, 255, 255, 0.12);
  --hl: rgba(255, 255, 255, 0.1);
  --sh: rgba(0, 0, 0, 0.45);
  --acc-ink: #ff4d57;
  --ok-soft: rgba(74, 222, 128, 0.14);
  --ok-ink: #86efac;
  --warn-soft: rgba(251, 191, 36, 0.16);
  --warn-ink: #fcd34d;
  --crit-soft: rgba(248, 113, 113, 0.16);
  --crit-ink: #fca5a5;
}
@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-edge: var(--edge);
  --color-acc-ink: var(--acc-ink);
  --color-ok-soft: var(--ok-soft);
  --color-ok-ink: var(--ok-ink);
  --color-warn-soft: var(--warn-soft);
  --color-warn-ink: var(--warn-ink);
  --color-crit-soft: var(--crit-soft);
  --color-crit-ink: var(--crit-ink);
  --font-sans: var(--font-poppins), system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace;
  --radius-sm: 8px;
  --radius-md: 10px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  --radius-2xl: 20px;
}
@layer utilities {
  .glass {
    background: var(--card);
    border: 1px solid var(--edge);
    backdrop-filter: blur(20px) saturate(170%);
    -webkit-backdrop-filter: blur(20px) saturate(170%);
    box-shadow:
      inset 0 1px 0 var(--hl),
      0 10px 30px var(--sh);
  }
  .glass-sm {
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    box-shadow: inset 0 1px 0 var(--hl);
  }
}
body {
  background-color: var(--background);
  background-image: var(--glow);
  color: var(--foreground);
}
```

### 2.4 Typography

Fonts (Google Fonts): **Poppins** 400/500/600/700 for all UI; **Geist Mono** 400/500 for IDs, scores, table amounts, kbd, code, small UPPERCASE labels.
`next/font`: `Poppins({ subsets:['latin'], weight:['400','500','600','700'], variable:'--font-poppins' })`, `Geist_Mono({ subsets:['latin'], variable:'--font-geist-mono' })`.

| Style      | Size / line-height | Weight | Tracking         | Use                      |
| ---------- | ------------------ | ------ | ---------------- | ------------------------ |
| Display    | 44–52px / 1.08     | 700    | −1.5px           | Hero headline, balance   |
| H1         | 30–32px / 1.15     | 700    | −0.6px           | Page title               |
| H2         | 22–28px / 1.2      | 700    | −0.5px           | Card/section title       |
| H3         | 15–16px            | 600    | 0                | Tile title               |
| Body       | 14–15px / 1.55     | 400    | 0                | Text, answers            |
| Label      | 13px               | 500    | 0                | Form labels (`--ink2`)   |
| Caption    | 12–13px            | 400    | 0                | Meta (`--muted`)         |
| Mono label | 11–12px            | 400    | +0.5px UPPERCASE | Tile tags, table headers |
| KPI number | 26–36px            | 700    | −1px             | Tile metrics             |

### 2.5 Spacing, radius, elevation, motion

- **Spacing scale (4px base):** 4 · 6 · 8 · 10 · 12 · 14 · 16 · 18 · 20 · 24 · 28 · 36. Tile padding **18–24px**; grid gap **14px**; page padding **20–36px**.
- **Radius:** tile **20px** · inner card/panel **14–16px** · button/input **10px** · small button/menu item **8px** · chips/avatars/switch **999px**.
- **Elevation:** (1) glass tile = `.glass`; (2) popover/menu/dialog = glass + `0 12px 32px rgba(0,0,0,.18)`; (3) primary button glow = `0 6px 18px var(--acc-soft)`; (4) primary hero tile = `0 14px 34px var(--acc-soft)`.
- **Scrim** behind modal overlays: `rgba(0,0,0,.25)` + `backdrop-filter: blur(4px)`.
- **Motion:** 150ms ease-out for hover/press/toggle; 200–250ms for overlays (fade + 4px slide). Respect `prefers-reduced-motion`. No looping animations except spinners.
- **Performance:** if the demo machine lags, drop blur to 10px or remove `backdrop-filter` on tiles (keep translucency).

---

## 3. Glass recipe (apply to every surface)

| Surface                                 | Background         | Border        | Blur                | Shadow                                                |
| --------------------------------------- | ------------------ | ------------- | ------------------- | ----------------------------------------------------- |
| Tile / Card / Sidebar                   | `--cell`           | 1px `--edge`  | 20px, saturate 170% | `inset 0 1px 0 --hl, 0 10px 30px --sh`                |
| Popover / Menu / Dialog / Sheet / Toast | `--cell` (popover) | 1px `--line2` | 16px                | + `0 12px 32px rgba(0,0,0,.18)`                       |
| Secondary button                        | `--raise`          | 1px `--line2` | 10px                | `inset 0 1px 0 --hl`                                  |
| Input / tray                            | `--sunk`           | 1px `--line2` | —                   | —                                                     |
| Primary button / hero tile              | `--acc` solid      | `--acc`       | —                   | `inset 0 1px 0 rgba(255,255,255,.35)` + acc-soft glow |

---

## 4. States (all interactive components)

| State             | Rule                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| Hover             | Secondary: bg `--raise` → +4% opacity; Primary: brightness 1.08                                                       |
| Pressed / active  | `translateY(1px)`; selected item gets `--raise` bg + `0 0 0 1px --line2`                                              |
| Focus-visible     | `outline: 2px solid var(--acc); outline-offset: 2px` (buttons) · inputs: border `--acc` + `0 0 0 3px var(--acc-soft)` |
| Disabled          | opacity .5–.6, dashed `--line2` border for inputs, `cursor:not-allowed`                                               |
| Error             | border `--crit`, helper text `--crit-ink` 12px, `aria-invalid="true"` + `aria-describedby`                            |
| Loading           | 14–22px ring spinner: 2–3px `--line2` with `--acc` top segment                                                        |
| Selected nav item | `--raise` bg + `inset 3px 0 0 var(--acc)` left marker                                                                 |

---

## 5. Bento grid layout

- Container: `display:grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap:14px; grid-auto-rows:minmax(150px,auto)`.
- Spans: `1×1` KPI · `2×1` wide (lists, chart, actions) · `2×2` hero (balance chart, AI copilot) · `4×1` full (tables).
- **One** solid primary tile (`--acc`) per grid max. Others glass.
- No holes: plan spans so each row fills 4 columns.
- Responsive: ≥1200px 4 cols · 768–1199px 2 cols (2×2 → 2×1 tall) · <768px 1 col; sidebar stacks above content; tables scroll horizontally inside their tile.
- App shell: glass **Sidebar** (220–250px) + main column; header row = breadcrumb + H1 left, search (⌘K) + notifications + theme toggle right.

---

## 6. Component specs (all 66 shadcn/ui components)

Format: **anatomy · sizes · tokens · states/notes**. Every component works identically in dark and light via tokens.

### 6.1 Forms & inputs

| Component         | Spec                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Button**        | Variants: _default/primary_ bg `--acc`, text `--on-acc` 600; _secondary_ `--raise` + `--line2` border; _outline_ transparent + 1px `--acc`, text `--acc-ink`; _ghost_ transparent, text `--ink2`; _destructive_ transparent + `--crit-line` border, text `--crit-ink` (solid `--crit` + white inside Alert Dialog); _link_ `--acc-ink` underline. Sizes: sm 32px/12px · default 40px/14px · lg 48px/16px · icon 40×40. Radius 10px. Poppins 500. |
| **Button Group**  | Buttons joined: first `10px 0 0 10px`, middle 0, last `0 10px 10px 0`; shared borders (no double).                                                                                                                                                                                                                                                                                                                                               |
| **Toggle**        | 40×40, radius 10. Off: transparent + `--line2`. On: bg `--acc-soft`, border `--acc`. `aria-pressed`.                                                                                                                                                                                                                                                                                                                                             |
| **Toggle Group**  | Segmented track `--sunk` + `--line` border, 4px padding, radius 12. Item 8px radius; selected = `--raise` + `0 0 0 1px --line2`, text `--ink`; others `--muted`.                                                                                                                                                                                                                                                                                 |
| **Label**         | 13px 500 `--ink2`; required asterisk `--crit-ink`. Always `for`/`htmlFor`.                                                                                                                                                                                                                                                                                                                                                                       |
| **Input**         | 40–46px, radius 10, bg `--sunk`, border `--line2`, text 14–15px `--ink`, placeholder `--muted`. Focus ring per §4.                                                                                                                                                                                                                                                                                                                               |
| **Input Group**   | One bordered row: leading addon (₹ in `--acc-ink` 600) + input (transparent) + trailing addon (mono `INR` with left divider `--line2`).                                                                                                                                                                                                                                                                                                          |
| **Input OTP**     | 6 cells 46×50–52px, Geist Mono 600 18–20px, centred; active cell focus ring; optional separator "–" after 3.                                                                                                                                                                                                                                                                                                                                     |
| **Textarea**      | Same as Input, min 3 rows, `resize:vertical`, char counter 12px `--muted` below.                                                                                                                                                                                                                                                                                                                                                                 |
| **Field**         | Stack gap 6: Label → control → description (12px `--muted`) → error (12px `--crit-ink`).                                                                                                                                                                                                                                                                                                                                                         |
| **Checkbox**      | 18×18, `accent-color: var(--acc)`, label 13px `--ink2`, gap 10.                                                                                                                                                                                                                                                                                                                                                                                  |
| **Radio Group**   | 18×18 radios in `fieldset` with (visually-hidden) `legend`; accent `--acc`; vertical gap 8.                                                                                                                                                                                                                                                                                                                                                      |
| **Switch**        | Track 46×26 pill: on `--acc`, off `--line2`; thumb 20px (on: `--on-acc`, off: `--cell`). `role="switch"` + `aria-checked`.                                                                                                                                                                                                                                                                                                                       |
| **Slider**        | Native range or shadcn Slider: track `--line`, range + thumb `--acc`; live value in label.                                                                                                                                                                                                                                                                                                                                                       |
| **Select**        | Trigger = Input style + chevron. Content = popover glass, 4px padding, items 8×10 padding radius 8, highlighted `--raise`, checked ✓ in `--acc-ink`.                                                                                                                                                                                                                                                                                             |
| **Native Select** | Input styling on `<select>`.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Combobox**      | Input with `role="combobox"`; list popover; matched text **bold**; highlighted row `--raise`; show masked account `••4410`.                                                                                                                                                                                                                                                                                                                      |
| **Kbd**           | Geist Mono 12px, `--raise` bg, 1px `--line2` border, 2px bottom border, radius 6, padding 2×6.                                                                                                                                                                                                                                                                                                                                                   |
| **Calendar**      | Header: ‹ month year › (36px icon buttons). 7-col grid, weekday labels mono `--muted`. Day 34px radius 8; selected `--acc` + `--on-acc` 600; today = inset 1px `--line2` ring.                                                                                                                                                                                                                                                                   |
| **Date Picker**   | Input Group with calendar icon (`--muted`) + formatted date "04 Dec 2026"; opens Calendar in popover.                                                                                                                                                                                                                                                                                                                                            |
| **Questionnaire** | Mono step label "QUESTION 2 OF 5", question 15px 500, answer options as full-width radio buttons (42px, radius 10; selected bg `--acc-soft` + border `--acc`), progress bar 6px.                                                                                                                                                                                                                                                                 |

### 6.2 Data display & layout

| Component        | Spec                                                                                                                                                                                                                                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Card**         | Glass tile (§3), radius 20, padding 18–24. Header row: title 15–16px 600 + action/badge. Nested card: `--sunk` bg, `--line2` border, radius 16.                                                                                                                                                                                                     |
| **Badge**        | Pill 12px, padding 3×10. default `--acc`/`--on-acc`; secondary `--raise`+`--line2`; outline `--line2`; status: Flagged `--crit-soft/--crit-ink`, Review/Pending `--warn-soft/--warn-ink`, Cleared/Done/Active `--ok-soft/--ok-ink`.                                                                                                                 |
| **Avatar**       | 32/36/44px circle; initials 600; primary avatar `--acc` bg; others tinted (`--raise`, ok/warn/crit soft). Stack: −10px overlap + 2px `--cell` ring, "+N" overflow.                                                                                                                                                                                  |
| **Alert**        | Radius 12, padding 12×14, icon + title 14px 600 + body 13px. Info/success: `--sunk` bg, `--line2` border, ✓ `--ok-ink`. Destructive: `--crit-soft` bg, `--crit-line` border, text `--crit-ink`, `role="alert"`.                                                                                                                                     |
| **Progress**     | 8px track `--line`, fill `--acc` (or `--warn-ink` for goals); label row "Loan repaid · 64%". `role="progressbar"` + aria values.                                                                                                                                                                                                                    |
| **Spinner**      | Ring 14–32px; `role="status"` + `aria-label="Loading"`.                                                                                                                                                                                                                                                                                             |
| **Table**        | 14px; header mono 11px UPPERCASE `--muted`; rows 10–11px padding, 1px `--line` dividers; amounts right-aligned Geist Mono; money-in `--ok-ink`. Wrap in `overflow-x:auto`.                                                                                                                                                                          |
| **Data Table**   | Table + toolbar (filter Input max 260px, filter chips, row count) + sortable headers (mono button with ↑↓↕) + row checkboxes + status Badge + row action (sm secondary button).                                                                                                                                                                     |
| **Chart**        | Inside a tile. Series: 1 `--acc` (primary metric, area fill 14% opacity), 2 `--warn-ink` (dashed for comparison), 3 `--ok-ink`. Gridlines `--line`. Legend 13px with squares. Bars radius `6–8px 6–8px 2–3px 2–3px`; latest bar highlighted `--acc`, others `--raise` + `--edge` border. Range toggle (1M/6M/1Y) = Toggle Group. Label sample data. |
| **Accordion**    | Rows separated by `--line`; trigger 14px 500 full-width with +/− in `--muted`; content 13px `--muted`, 12px bottom padding; `aria-expanded`.                                                                                                                                                                                                        |
| **Collapsible**  | Secondary button trigger with count ("3 linked accounts") + +/−; content list of bordered 8px-radius rows.                                                                                                                                                                                                                                          |
| **Skeleton**     | Blocks in `--raise`: circle 40px, lines 10px tall radius 6 (80% / 55% width), card 56px radius 12. Optional shimmer.                                                                                                                                                                                                                                |
| **Empty**        | Dashed `--line2` box radius 14, centred icon (`--muted`), title 14px 600, text 13px `--muted`, primary sm button.                                                                                                                                                                                                                                   |
| **Item**         | Row: 36px icon tile (radius 10, tinted soft bg + ink) · title 14px 600 + meta 12px `--muted` · chevron `›`. Bordered `--line`, radius 12.                                                                                                                                                                                                           |
| **Hover Card**   | Trigger = link in `--acc-ink` underlined; content glass panel max 360px: 44px avatar + name + meta.                                                                                                                                                                                                                                                 |
| **Separator**    | 1px `--line` horizontal; vertical 1×16px `--line2` between inline items. `role="separator"`.                                                                                                                                                                                                                                                        |
| **Aspect Ratio** | Media slot `aspect-ratio:16/9`, `--raise` bg, `--line` border, radius 12.                                                                                                                                                                                                                                                                           |
| **Carousel**     | Slide = primary tile (`--acc`, white text, radius 16) or glass; ‹ › icon buttons 40px; dots 8px (`--line2`), active 20px pill `--acc`.                                                                                                                                                                                                              |
| **Scroll Area**  | Fixed height, `overflow-y:auto`, `--line` border radius 10, `tabindex=0` + aria-label; thin scrollbar `--line2`.                                                                                                                                                                                                                                    |
| **Tooltip**      | Inverted: bg `--ink`, text `--bg`, 12px, radius 8, padding 6×10; `role="tooltip"` + `aria-describedby`.                                                                                                                                                                                                                                             |
| **Resizable**    | Panels separated by 10px `--line` handle with 2×22px `--muted` grip; left panel `--sunk`.                                                                                                                                                                                                                                                           |
| **Typography**   | H1–H3, body, blockquote (2px `--acc` left border, italic `--ink2`), inline code (Geist Mono 13px `--raise` radius 6), lists, muted text — per §2.4.                                                                                                                                                                                                 |

### 6.3 Navigation & overlays

| Component           | Spec                                                                                                                                                                                                                                                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Breadcrumb**      | 13px; links `--muted`, separator "/" `--muted`, current page `--ink` 500 with `aria-current="page"`.                                                                                                                                                                                                                        |
| **Navigation Menu** | Top links 14px (active `--raise`); dropdown glass panel 2-col grid of link cards (title 14px 600 + 12px description), first highlighted `--sunk`.                                                                                                                                                                           |
| **Menubar**         | Bordered `--line2` bar radius 10, 4px padding; items 34px; open menu = glass popover with shortcuts in mono `--muted`.                                                                                                                                                                                                      |
| **Tabs**            | Segmented (same as Toggle Group) with `role="tablist"/"tab"`, `aria-selected`; panel 14px `--muted` text.                                                                                                                                                                                                                   |
| **Pagination**      | ‹ › secondary sm buttons; page buttons 36×36 radius 10; current = `--acc-soft` bg + `--acc` border + `--acc-ink` text, `aria-current="page"`.                                                                                                                                                                               |
| **Sidebar**         | Glass, 220–250px. Brand row; mono section labels ("MENU", "REPORTS"); items 42px radius 10 (active: `--raise` + red left marker 3px, 600); count badges (`--crit-soft`), "AI" badge (`--acc-soft`); promo card in `--acc`; user footer (avatar + name + sign-out icon) above `--line` divider. Collapses to icons < 1024px. |
| **Command**         | ⌘K palette: glass panel radius 14, search row with icon + borderless input, groups with mono labels ("AI ACTIONS", "NAVIGATE"), items 9×10 padding radius 8, highlighted `--raise`, match text bold, shortcut hints mono. AI actions prefixed ✦.                                                                            |
| **Dropdown Menu**   | Trigger secondary button "Actions ▾"; glass menu, items 7×10 radius 8, separator `--line`, destructive item `--crit-ink`. `role="menu"/"menuitem"`.                                                                                                                                                                         |
| **Context Menu**    | Same as Dropdown; first item "✦ Ask AI why" with ⌘J.                                                                                                                                                                                                                                                                        |
| **Popover**         | Glass panel radius 14, padding 12, contains Field + primary sm "Save".                                                                                                                                                                                                                                                      |
| **Dialog**          | Scrim (§2.5) + centred glass panel max 380–480px radius 16 padding 18: title 16px 700, description `--muted`, fields, footer right-aligned Cancel (secondary) + Save (primary). `role="dialog"` + `aria-labelledby`.                                                                                                        |
| **Alert Dialog**    | As Dialog; destructive confirm button **solid `--crit` + white**; body states consequences ("can't be undone"). `role="alertdialog"`.                                                                                                                                                                                       |
| **Sheet**           | Right panel ~40–58% width (max 480px), glass, left border `--line2`; header title + close ×; status badge; AI summary text; primary action at bottom.                                                                                                                                                                       |
| **Drawer**          | Bottom sheet (mobile): radius `18px 18px 0 0`, 40×4px grab handle `--line2`, title, quick-action buttons.                                                                                                                                                                                                                   |
| **Toast (Sonner)**  | Glass card radius 12, icon (✓ `--ok-ink` / ! `--crit-ink`), title 13px 600 + description 12px `--muted`, dismiss ×. Bottom-right, `role="status"`.                                                                                                                                                                          |
| **Direction**       | `DirectionProvider` / `dir="rtl"` support: layouts use logical properties (`margin-inline`, `padding-inline-start`), icons mirror.                                                                                                                                                                                          |

### 6.4 AI chat components

| Component            | Spec                                                                                                                                                                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Message Scroller** | Scrollable thread (min 240–300px, `aria-live="polite"`), date divider mono "TODAY", auto-scroll to newest; composer row = Input + 44px primary send (↑). Suggested-prompt chips above composer (`--raise`, `--line2`, 12px).      |
| **Message**          | 32px AI avatar tile (✦ on `--acc-soft`) + name 13px 600 + time mono + body 14px/1.5 + actions row (Copy, ↻ Retry sm buttons).                                                                                                     |
| **Bubble**           | Outgoing: `--acc` bg, white, radius `16 16 4 16`, right-aligned, max 80%. Incoming: `--raise` + `--edge` border, radius `16 16 16 4`, left, max 88%. System: outline `--line2`, 13px `--muted`. Typing: three 6px `--muted` dots. |
| **Attachment**       | Row: file-type tile (PDF = `--crit-soft`/`--crit-ink`, mono 10px) + filename 13px 600 + size/status 12px + remove ×; 4px upload progress in `--acc`.                                                                              |
| **Marker**           | Inline `<mark>` highlights in AI text: warning `--warn-soft/--warn-ink`, risk `--crit-soft/--crit-ink`, info `--acc-soft/--acc-ink`; radius 4, padding 1×4.                                                                       |
| **Code Block**       | Header bar (`--sunk`, filename mono + Copy sm button) + `<pre>` Geist Mono 12.5px/1.65, comments `--muted`, keywords `--acc-ink`, strings `--warn-ink`.                                                                           |
| **Trace**            | Agent step list: status icon (✓ `--ok-ink` / spinner) · step "tool · **sql.query** customer_txns" · duration mono right. Last step "human · awaiting approval". Rows divided by `--line`.                                         |

### 6.5 Copilot pattern (compose these, every AI answer)

```
[User bubble]
[AI card: REASONING · N STEPS (mono label)
   01 step … 02 step … 03 step
   ── divider ──
   Plain-language answer
   [1] source chip  [2] source chip   (mono 11px, --line2 border, radius 6)
   [Approve (primary)] [Escalate (destructive outline)] ]
```

---

## 7. Screen specs

### 7.1 Login

- Shell: header (logo mark = red 13px square + two translucent blocks; Help link; Dark/Light toggle).
- Two glass tiles, `flex-wrap` (7 : 5 ratio, stack on mobile).
  - **Left / brand:** badge "✦ AI-powered banking" (`--acc-soft`); Display headline "Banking that **explains** itself." (keyword `--acc-ink`); muted subline; 3 stat mini-tiles (middle solid `--acc`); sample Copilot quote card.
  - **Right / form:** "Welcome back" H2 + muted subline; Tabs _Password | Mobile OTP_.
    - Password: Customer ID/email Input; Password Input Group with Show/Hide; "Forgot?" link `--acc-ink`; "Keep me signed in" Checkbox.
    - OTP: +91 Input Group; 6-cell Input OTP; "Resend code in 0:24".
    - Primary full-width "Sign in →" (46px); "or" separator; secondary "Sign in with biometric on phone"; encrypted badge (`--ok`); "Open an account" link.

### 7.2 Home (dashboard)

- **Sidebar** (§6.3) with: Overview, Accounts, Cards, Payments, Insights (AI badge), Alerts (count); "✦ Ask Copilot" promo; user footer + sign out → Login.
- **Header:** breadcrumb "Home / {section}", H1 "Good morning, [Name]"; search "Search or ask AI… ⌘K"; notifications (red dot); theme toggle.
- **Bento (4 cols):**
  1. **Balance** 2×2 — label, Display ₹[BALANCE], ▲ change badge (`--ok`), 12-bar chart (latest bar `--acc`) with 1M/6M/1Y toggle, actions Transfer (primary) / Pay bills / Add money.
  2. **Spent this month** 1×1 — KPI + budget Progress.
  3. **Pre-approved loan** 1×1 — solid `--acc` hero tile, white text, translucent white "View offer" button.
  4. **Credit score** 1×1 — ring gauge (`--acc` on `--line2`) + score + Good badge.
  5. **Alerts** 1×1 — 3 rows with High/5 days/Done badges.
  6. **AI Copilot** 2×2 — Message Scroller + suggested prompts + composer; answers cite sources.
  7. **Where your money went** 2×1 — stacked bar + 2-col legend.
  8. **Quick pay** 2×1 — payee avatars + "New".
  9. **Recent transactions** 4×1 — Data Table with filter tabs (All / Money in / Money out), columns Date (mono) · Description · **AI note** · Status badge · Amount (mono, right, money-in green).

---

## 8. Content & voice

- Indian context: ₹, lakh/crore formatting (₹1,00,000), +91, IFSC, PAN, UPI, NEFT/IMPS.
- Short, plain sentences. Buttons are verbs ("Transfer", "Block card", "Approve").
- AI copy: say what happened, why, and what to do next, with a source.

## 9. Accessibility checklist

- Text ≥ 4.5:1 in both themes (large ≥ 3:1). White on `#E50914` = 4.8:1 ✓. Use `--acc-ink` (not `--acc`) for red text.
- Status never by colour alone: add icon/text.
- Touch targets ≥ 40–44px.
- Keyboard: all controls reachable; visible focus (§4); Esc closes overlays; focus trapped in Dialog/Sheet.
- ARIA: `aria-invalid`, `aria-describedby`, `aria-expanded`, `aria-selected`, `aria-current`, `role="switch"`, live region for chat.
- Respect `prefers-reduced-motion` and `prefers-color-scheme` (default dark).

## 10. Do / Don't

- ✅ One solid red tile per grid · glass everywhere else · mono for numbers in tables · reasons + sources on AI output.
- ❌ No blue-purple gradients · no emoji icons · no left-border accent cards · no more than 2 font families · no red for success · no invented real-world statistics.

---

## 11. Output format expected from the AI

1. `app/globals.css` from §2.3 (+ `--glow` from §2.2).
2. `app/layout.tsx` with Poppins + Geist Mono and a `ThemeProvider` (next-themes, `defaultTheme="dark"`, `attribute="class"`).
3. Components via `npx shadcn@latest add …`, then restyle per §6 (keep shadcn APIs).
4. Shared `<BentoGrid>` / `<Tile span="2x2">` primitives and a `<Copilot>` component implementing §6.5.
5. Pages: `/login`, `/(app)/home` per §7, then the use-case screens.
