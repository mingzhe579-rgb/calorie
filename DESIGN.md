---
name: nutri
description: A personal nutrient tracker that reads each day as a clinical lab report, with native iPhone behaviour.
colors:
  paper: "#fafaf7"
  paper-2: "#f0efe9"
  paper-raised: "#ffffff"
  ink: "#16181b"
  ink-2: "#5d6066"
  hairline: "#dcdbd4"
  band: "#d3d0c4"
  accent: "#1b5ead"
  flag-low: "#9a5800"
  flag-high: "#b42318"
  danger: "#b42318"
  paper-dark: "#0e0f11"
  paper-2-dark: "#1a1c1f"
  paper-raised-dark: "#2c2e33"
  ink-dark: "#ecedee"
  ink-2-dark: "#9a9da3"
  hairline-dark: "#2b2d31"
  band-dark: "#3e4248"
  accent-dark: "#6fa8f5"
  flag-low-dark: "#e3a43b"
  flag-high-dark: "#f2776b"
  danger-dark: "#f2776b"
  photo-ground: "#000000"
  on-photo: "#f2f2f2"
typography:
  display:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: "41px"
    letterSpacing: "-0.01em"
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: "28px"
  headline:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: "22px"
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: "22px"
  subhead:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "20px"
  footnote:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
  caption:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: "13px"
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: "16px"
    letterSpacing: "0.08em"
  label-ios:
    fontFamily: "system-ui, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: "16px"
    letterSpacing: "0.08em"
    fontFeature: "all-small-caps"
  numeric:
    fontFamily: "ui-monospace, 'SF Mono', SFMono-Regular, Menlo, Consolas, monospace"
    fontFeature: "'tnum' 1"
rounded:
  xs: "1px"
  sm: "6px"
  md: "9px"
  lg: "14px"
spacing:
  unit: "4px"
  gutter: "16px"
  tap: "44px"
  tabbar: "49px"
components:
  result-row:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    height: "44px"
  range-bar-band:
    backgroundColor: "{colors.band}"
    rounded: "{rounded.xs}"
    height: "8px"
  range-bar-tick:
    backgroundColor: "{colors.ink}"
    rounded: "{rounded.xs}"
    width: "2px"
    height: "14px"
  range-bar-tick-low:
    backgroundColor: "{colors.flag-low}"
  range-bar-tick-high:
    backgroundColor: "{colors.flag-high}"
  section-header:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
  tab-bar:
    backgroundColor: "{colors.paper}"
    height: "{spacing.tabbar}"
  tab-bar-item:
    textColor: "{colors.ink-2}"
    typography: "{typography.caption}"
  tab-bar-item-active:
    textColor: "{colors.accent}"
  segmented-control:
    backgroundColor: "{colors.paper-2}"
    rounded: "{rounded.md}"
    padding: "2px"
  segmented-control-segment:
    textColor: "{colors.ink-2}"
    typography: "{typography.subhead}"
    rounded: "{rounded.sm}"
    height: "{spacing.tap}"
  segmented-control-segment-selected:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
  link-row:
    textColor: "{colors.accent}"
    typography: "{typography.body}"
    height: "{spacing.tap}"
  bottom-sheet:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.lg}"
---

# Design System: nutri

## Overview

**Creative North Star: "The Lab Report"**

Each day reads as a clinical lab printout, modelled on a Malaysian or Singapore pathology report: a letterhead, patient details, a column header (ANALYTES | RESULTS | UNITS | REF. RANGES), a bold underlined panel title, and analyte rows with bracketed reference ranges, with out-of-range results marked the way a printer marks them, an asterisk and a bold underline. The page is off-white paper with near-black ink, ruled by 1px hairlines. Labels are set in the system face (SF Pro on iPhone); every number is set in the system monospace (SF Mono) with tabular figures, so columns line up like a printed report. Section headers are small caps, tracked wide. The system rejects the nutrition-app defaults of rings as decoration, cards and cheerful colour; the one ring it allows is the energy ring SPEC.md specifies, drawn in report language (see Components). Colour is reserved for meaning.

It behaves like a native iPhone app rather than a web page: large titles, a tab bar padded for the home indicator, 44pt targets, a 0.97 press scale in place of haptics, bottom sheets and springs. The report look is the content layer; iOS is the interaction layer. Density is report-like: one row per measurement, full-bleed hairlines, no decorative spacing.

Product truth that changes the display: missing nutrient data is `null`, never `0`. A value with no data shows the words "no data" in ink-2, never a zero, never an empty range bar presented as zero intake, and the day's coverage ("3 of 5 foods had data for vitamin D") is always visible in footnote type.

Tokens live in `src/styles/tokens.css` (light, dark, and `[data-theme]` overrides) and are mapped into Tailwind v4 in `src/index.css`. Screens use them through utilities, never raw values.

**Key Characteristics:**
- Paper, ink and hairlines; no cards, no content shadows, no gradients.
- Every number in monospace tabular figures (`num`).
- Colour only for meaning: blue = tappable, amber L = under target, red H = over the upper limit. The lab report itself is colourless: its flags are typographic.
- Small-caps section headers over a hairline rule.
- Native iOS behaviour: large titles, safe areas, 44pt targets, 0.97 press, sheets, springs.

### Status of the system (M2)

Shipped in M2: the Diary (energy-first report header, swipeable date bar, meal sections, swipe-to-delete rows with Motion layout animation, copy a past meal to today), Vaul bottom sheets for add-food and edit, the amount form, the undo toast, filled input fields, the collapsing large title, and the `Num` helper.

Shipped in M0: tokens (light, dark, manual override), Tailwind mapping, `num` / `smallcaps` / `pressable` utilities, base styles (selection, caret, focus ring, 16px+ inputs, reduced motion), tab bar with safe-area padding, Screen with large title and optional 44pt back row, Section header, RangeBar + flag logic, the Appearance segmented control (System / Light / Dark), the styleguide route, `viewport-fit=cover` and Apple web-app metas, theme-color sync, and the app icon.

Shipped in M3: DRI targets and overrides (Targets screen), the Settings profile and the energy ring. The M3 nutrient panel (result rows with range bars, the out-of-range line and the periodic-table tiles) was replaced after M8 by the printed lab report (see Components).

Shipped in M5: barcode scanning inside the add-food sheet. Shipped in M6: the Body tab. Shipped in M7: the Trends tab. Shipped in M8: backup and restore, persistent storage, the backup reminder, the About screen with data credits, the update prompt, and the final accessibility and polish pass. Every part of SPEC.md's UI direction is now built.

## Colors

A near-monochrome paper-and-ink palette with one interactive blue and two clinical flag colours, each tuned per theme for contrast on paper.

Contrast against paper, measured: light ink 17.0:1, ink-2 6.0:1, accent 6.2:1, flag-low 5.3:1, flag-high 6.3:1; dark ink 16.4:1, ink-2 7.1:1, accent 7.9:1, flag-low 8.8:1, flag-high 7.0:1. Every text-bearing colour clears 4.5:1 in both themes.

### Primary
- **Clinical Blue** (accent): anything tappable and nothing else: links, the active tab, back buttons, link rows, the caret, the focus ring, and text selection (at 22% mix). If it is blue, it responds to touch.

### Secondary
- **Specimen Amber** (flag-low): the L flag and the intake tick when a value is under target (below RDA/AI).
- **Report Red** (flag-high): the H flag and the intake tick when a value is over the upper limit (UL).

### Destructive
- **Delete Red** (danger): destructive actions only (the swipe Delete, the edit sheet's Delete). It shares flag-high's value on purpose, iOS's red, but is a separate token so the two meanings can diverge. Never use it for a state.

### Photo viewer
- **Photo Ground** (photo-ground, black in both themes) with **On Photo** text (on-photo, and on-photo-2 at 70% for the counter and meal): the full-screen photo viewer, as in the Photos app, so a photo is never judged against tinted paper; and the small marks that sit on top of photos (the count tab on a diary thumbnail, the remove ✕).

### Neutral
- **Report Paper** (paper): page ground, tab bar ground, sheet ground.
- **Pressed Paper** (paper-2): pressed rows and the segmented-control track.
- **Raised Paper** (paper-raised): the selected segment and other raised controls.
- **Report Ink** (ink): text, values, in-range intake ticks.
- **Faded Ink** (ink-2): secondary text, units, section headers, inactive tabs, the band's edge marks, and "no data".
- **Hairline** (hairline): every 1px rule and the range-bar track.
- **Reference Band** (band): the range-bar fill from target to upper limit. Its fill is below 3:1 against paper, so the band's boundaries are carried by 1px ink-2 edge marks, not the fill. Never rely on the band fill alone to show where a range starts or ends.

Dark values are the `-dark` keys in the frontmatter. Dark applies under `prefers-color-scheme: dark` unless `data-theme="light"` is set, and always under `data-theme="dark"`; any element can carry `data-theme` to preview a theme locally (the styleguide swatches do this).

### Named Rules
**The Meaning-Only Rule.** Colour appears only where it carries meaning. In-range values stay plain ink. Accent means tappable; amber means under target; red means over the upper limit. No decorative colour, no gradients, no tinted backgrounds for sections. The Diary's lab report uses no flag colour at all: out of range is an asterisk and a bold underlined result, as on a printout. Amber and red remain on the energy ring and in Trends.

**The Tokens-Only Rule.** Screens use token utilities (`bg-paper`, `text-ink-2`, `border-hairline`, ...), never raw hex, rgb or named colours. The only hex outside `tokens.css` is where a token cannot reach: the `theme-color` metas in `index.html`, their mirror in `src/theme.ts`, and the app icon artwork. Those must be updated together with `--paper`.

**The Flag Pairing Rule.** A flag colour never appears without its letter (L or H) or a distinct shape, and a screen-reader status. Colour alone never carries a state. In the lab report the asterisk and bold underline carry it, with "(out of range)" for screen readers.

**The Judgement Rule.**
- **Lab report** (`analyte` in `src/labReport.ts`):
  - Anything outside its range is marked at once, all day, as a printed result would be.
  - A result is always the sum of measured and estimated values. It is printed with a leading "~" when it includes any estimate (`est100g` or a runtime gap-fill, see SPEC.md) or any food with no value at all, and is still flagged L or H like any other result. The row's breakdown sheet shows which foods were which.
  - **ND** only when no food logged that day has any value for the nutrient.
  - A day with nothing logged leaves results blank and says so once.
  - Values are judged as displayed (55.96 g shown as 56.0 against 56 g is in range).
- **Trends:** under target on today is not flagged (a day in progress); past days are.

## Typography

**Body Font:** system-ui (SF Pro on iOS), falling back to -apple-system, Segoe UI, Roboto, sans-serif
**Numeric Font:** ui-monospace (SF Mono), falling back to SFMono-Regular, Menlo, Consolas, monospace, always with tabular figures

**Character:** the native iOS text face for labels against a typewriter-straight monospace for measurements, so reading a value feels like reading a printout.

### Hierarchy
The scale is the iOS Dynamic Type default ramp.
- **Large Title** (700, 34px/41px, -0.01em): one per screen, the screen name.
- **Title** (600, 22px/28px): report-level headings such as the Diary report header.
- **Headline** (600, 17px/22px): emphasised row titles, e.g. a food name.
- **Body** (400, 17px/22px): row names, values, link rows. The default.
- **Subhead** (400–500, 15px/20px): secondary lines, segmented-control labels, the flag letter (bold).
- **Footnote** (400, 13px/18px): units, dates, coverage notes, explanations, in ink-2.
- **Caption** (500, 11px/13px): tab-bar labels and styleguide token names.
- **Section label** (600, small caps, 0.08em tracking, ink-2): report section headers such as MACRONUTRIENTS.

### Named Rules
**The Every-Number-Mono Rule.** (Segmented-control labels take `<Num>` too: "30 days", "Per 100 g".)  Every number on screen (values, units next to values, dates, report numbers, percentages, chart tick labels, token values) is set with the `num` utility: monospace with tabular figures. No proportional digits anywhere. In a string that mixes words and numbers ("Mon, 30 Nov 2026", "Search 10,878 foods"), wrap it in `<Num>`, which sets only the digit runs in mono and leaves the words in the text face.

**The True Small Caps Rule.** Section headers use the `smallcaps` utility. On iOS Safari, detected with `@supports (-webkit-touch-callout: none)`, it renders true `font-variant-caps: all-small-caps` at 13px, because SF Pro has real small caps. Elsewhere it falls back to 12px uppercase with 0.08em tracking, because other engines synthesise small caps inconsistently. Never hand-roll small caps with `font-variant` or `text-transform` outside this utility.

## Layout

A single column, max 36rem wide (`max-w-xl`), centred, with a 16px gutter that grows to the safe-area inset when that is larger (`max(16px, env(safe-area-inset-left/right))`). Spacing is a 4px unit; observed steps are 4, 8, 12, 16, 24, 32 and 48px. Sections are separated by 24px above the header.

Rows are full-width, at least 44px tall, and separated by a hairline bottom border. A result row is a fixed five-column grid: name (flexible, truncates), value (right-aligned), unit (2rem), range bar (`clamp(4rem, 22vw, 6.5rem)`, so a 320px phone keeps the names), flag (1rem). Fixed columns keep values and bars aligned down the whole report.

The tab bar is fixed to the bottom: 49px tall plus `env(safe-area-inset-bottom)`, with left and right insets. `index.html` sets `viewport-fit=cover`, so every fixed or edge-touching element must pad for safe areas itself. Screen content must clear the tab bar height plus the bottom inset.

### Named Rules
**The 44pt Rule.** Every tappable element has a hit area of at least 44 × 44px (`min-h-tap`), including back buttons, link rows, segments and tab items.

**The Safe-Area Rule.** Anything fixed to an edge pads with the matching `env(safe-area-inset-*)`. Nothing sits under the home indicator or the notch.

## Elevation & Depth

The report is flat. Depth comes from hairlines and tonal paper (paper, paper-2, paper-raised), never from cards or shadows on content. The single shadow in the system is the iOS segmented control's selected segment (`--shadow-raised`: `0 1px 2px rgb(0 0 0 / 0.12)`, Tailwind `shadow-raised`), which copies the native control's raised segment. It is a property of that control only.

Bottom sheets (specified, M2) are the one floating surface. Their depth comes from the background scaling back behind them, Vaul's native behaviour, not from a drop shadow.

### Named Rules
**The Hairline-Not-Card Rule.** Group content with a small-caps header and 1px hairline rules. Never wrap content in a card, a shadowed box or a tinted panel.

## Shapes

Square by default. The report itself is square: rows, sections and the range-bar track have no radius. The range band and intake tick take a 1px radius only to soften their pixel edges. Radius appears only on native-style controls and floating surfaces: segmented segments (6px), the segmented control and buttons (9px), and bottom-sheet top corners (14px). Icons are Lucide outline icons at 1.5px stroke, 2px when active, 20–24px.

## Components

### Lab report (signature, shipped)
The Diary's nutrient report (`LabReport.tsx`), modelled on a Malaysian/Singapore pathology printout. No real lab's name, logo or accreditation marks: the letterhead says "nutri" and "Nutrient Report".
- **Letterhead:** a 1px ink rule, "nutri" (headline bold) over "Nutrient Report" (footnote, ink-2), centred.
- **Report header:** two columns between hairlines, caption size, `label : value` pairs.
  - Left, under "Patient Details" (footnote semibold): Name, Sex, Age, and Collected (time of the last logged food, DD/MM/YY HH:MM).
  - Right: Lab No (the day as YY-MMDD, e.g. 26-1202) and Report Printed (now, refreshed every 30 s).
  - The two blocks are content-sized and wrap under each other on narrow phones.
  - The right column starts level with Name.
- **Column header:** between two hairlines, caption semibold uppercase, 0.04em tracking, ink-2: ANALYTES | RESULTS | UNITS | REF. RANGES. RESULTS spans the % column so the labels never collide. This and the section headers are the report's exception to the True Small Caps Rule, matching the printed form.
- **Panel title:** DAILY INTAKE PROFILE, subhead bold, underlined.
- **Sections:**
  - Bold uppercase headers (footnote): ENERGY & MACRONUTRIENTS, LIPIDS, MINERALS, VITAMINS, OTHER (M17). Each header is a full-width 44pt button with a Lucide ChevronRight before it, turned 90° when open (`aria-expanded`). Tapping it collapses the section and remembers that.
  - A collapsed section shows one caption line, ink-2: "8 analytes · 1 out of range", with the out-of-range part in bold ink.
  - Sub-items sit under a semibold parent and are indented 12px, like a haematology panel: Fat → Saturated fat; Carbohydrate → Sugars, Fibre. LIPIDS lists trans, mono and poly fat, omega-6, omega-3 and EPA + DHA (soft hyphens in Mono-unsaturated and Poly-unsaturated). OTHER lists caffeine, alcohol and water.
- **Analyte row:** a seven-column grid: margin (0.625rem) | analyte (footnote, wraps; soft hyphen in Carbo-hydrate) | % of target (caption, ink-2, "44 %") | result (footnote `num`, right-aligned, 3.5rem, so "~5,195" fits) | L/H (footnote `num` bold ink, 0.625rem) | unit (caption `num`, left, 2.375rem) | ref. range (caption `num`, left, 5.5rem). Each row is a full-width 44pt button (`pressable`, content centred) that opens its breakdown sheet; one line height for flagged and plain rows. Under 360px the % column drops (kept for screen readers) so names keep room on a 320px phone.
- **% column:** derived from the displayed value and never contradicts the flag: a low result reads at most 99 %, a high one at least 101 %. It is % of the RDA, or of the limit for "(< …)" rows, or of the energy target.
- **Reference ranges:** "(RDA–UL)" when both exist, "(≥ RDA)" with no UL, "(< limit)" for limits (sodium, saturated fat, sugars, cholesterol), "(≈ 1,714)" for energy.
- **Out of range:** an asterisk in the margin, the result in bold with a 1px underline (2px offset), and a printed **L** (below) or **H** (above) after it, all in ink. No colour. Screen readers hear "(below reference range)" or "(above reference range)".
- **ND:** "ND" only when no food has a value, spanning the empty % cell. Coverage stays visible through "~" and the breakdown sheet.
- **Estimated:** "~" before the number, in the result cell, outside the bold underline so a flagged result underlines only its digits ("~<u>**15.7**</u> **L**"). Screen readers hear "estimated".
- **Hidden sections (M17):** left out entirely; the footer adds "Not shown: Other (Settings → Report)."
- **Footer:** a hairline, "* Outside the reference range: L below, H above. ND = no data for any food logged.", then "~ includes estimated values or foods with no data; tap a row for details.", the reference sources (US DRIs; HPB Singapore for the four limits), "Page 1 of 1" right-aligned, then a 1px ink rule and END OF REPORT (caption uppercase), so the sheet has an end before the meals. Footer text uses 16px leading and pretty wrapping.
- **Breakdown sheet:** tapping a row opens a short sheet (as tall as its content): the nutrient as the title with the day's total right-aligned in headline mono ("~22 mg"), then one hairline row per food, largest first and no-data foods last: name (body) over the amount (footnote mono, ink-2), and on the right the value (body mono, "~" for estimates, "—" for none) over its source in caption ink-2: measured, estimated or no data. A footnote says where estimates come from and that a food with no data adds nothing.
- **Protein basis (M16):** when protein comes from g/kg (no override), the footer adds "Protein target: 1.4 g/kg × 70.1 kg." before the reference sources.
- **Supplements (M15):** a nutrient whose total includes supplements gets " †" (mono) after its name; screen readers hear "(includes supplements)". The footer adds "† Includes supplements:" and one indented line per nutrient: "Niacin (B3) 2.0 mg from food + 50.0 mg from supplements". When the supplement share is over a supplement-only upper limit, that line is ink and ends ", **above the 35 mg upper limit for supplements**". The % column drops its space at four digits ("1771%") so it fits.
- **Claude estimates (M14):** a nutrient that a Claude-estimated food adds a value to gets " ‡" (mono) after its name, after any †; screen readers hear "(includes a Claude estimate)". The footer adds "‡ Includes a Claude estimate from a photo: Roast chicken rice." In the breakdown sheet, such a food's own values say "Claude estimate" instead of measured.
- **Empty day:** the letterhead, header, column header, title and "No food logged for this day yet.", then the footer; no blank analyte rows.
- **Motion:** results spring to their new value (the number counts; the layout never moves); under reduced motion the number snaps.

### Range wording
- **Lab report:** bracketed `refRange` ("(1,000–2,500)", "(≥ 56)", "(< 2,000)").
- **Elsewhere (Targets, Trends):** `rangeText` ("Target 18 mg · limit 45 mg", "Target 56 g or more", "Limit 2,000 mg").
- **Never** merge a target and a limit into one "target" range.
- **Limit-only nutrients** (sodium, saturated fat, sugars, cholesterol; HPB Singapore limits) draw a range-bar band from 0 to the limit: the allowed headroom.

### Range Bar (shipped; used in Trends)
- **Track:** 1px hairline line across the full width.
- **Band:** 8px tall, band fill, from target (RDA/AI) to upper limit (UL), with 1px ink-2 edge marks on both ends. With no UL, the band runs to the right edge.
- **Tick:** 2px wide, full bar height (14px). Ink in range, flag-low under target, flag-high over the UL.
- **Scale:** the bar maps 0 to 1.2 × UL (or 1.2 × 1.6 × target with no UL); the tick clamps at the right edge.
- **Motion:** the tick slides to its new value with a Motion spring.

### Section Header (shipped)
Small-caps label in ink-2 over a hairline rule, 6px below the text, 24px above the section.

### Screen and Large Title (shipped; collapse specified)
Large title, bold, 12px top padding. An optional back row sits above it: a 44pt accent link with a chevron and the parent screen's name, where iOS puts it. **Specified, M2:** the large title collapses into the top bar on scroll.

### Navigation: Tab Bar (shipped)
Fixed bottom bar on paper with a hairline top border; four equal items (Diary, Trends, Body, Settings), each an icon over a caption label. Inactive items are ink-2 with a 1.5px icon stroke; the active item is accent with a 2px stroke and `aria-current="page"`. Items are `pressable`.

### Segmented Control (shipped)
The iOS control for mutually exclusive choices (Appearance now; the Trends range picker in M7). Track in paper-2 with a 9px radius and 2px padding; segments are 44pt, subhead medium, ink-2. The selected segment is paper-raised, ink, with the native 1px lift. Uses `radiogroup` / `radio` with `aria-checked`.

### Link Row (shipped)
A full-width 44pt row, body text in accent, hairline bottom border, with a 20px chevron in ink-2 on the right. `pressable`.

### Inputs (shipped)
Every input, textarea and select renders at 16px or larger so iOS does not zoom on focus. The caret is accent. Two field styles:
- **Filled control field:** search, quantity and the serving `<select>` are iOS-style filled fields: paper-2 fill, 9px radius, 44pt, no border. They are controls, so radius is allowed; they sit inside a hairline-ruled section, never in a card.
- **Inline row field:** settings-style fields (Name) are a 44pt hairline row with the label left and a borderless right-aligned input; placeholder in ink-2 ("Not set").
Native `<select>` is used for serving pickers so iOS shows its own wheel.

### Press, Focus and Motion (shipped)
- **Press:** `pressable` scales to 0.97 on `:active` over 120ms with `cubic-bezier(0.2, 0, 0, 1)` and removes the tap highlight. Apply it to every tappable row, link and tab.
- **Focus:** 2px accent outline, 2px offset, on `:focus-visible`.
- **Reduced motion:** under `prefers-reduced-motion: reduce`, all transitions and animations collapse to 0.01ms. Motion springs (M2, M3) must check the same preference and jump to the end state.

### Bottom Sheets (shipped)
Vaul sheets (`Sheet`) for add-food, amount, edit and later barcode. Paper ground, 14px top corners, a hairline-colour grab handle, the scrim token behind, drag-to-dismiss, and the app (`[vaul-drawer-wrapper]`) scales back behind the sheet as on iOS. Content follows the hairline and small-caps rules. Sheet height 94dvh with its own scroll area and a sticky footer padded for the home indicator.
- **Add flow:** "Add food" in a meal → search (focused on open; iOS needs a stand-in input focused inside the tap) with All / Recent → tap a food → amount → "Add to <Meal>". Three taps for a repeat, three plus typing for a new food. Result rows lead with energy for the default serving ("643 kcal · 1 plate · SG FoodID").
- **Amount form:** quantity + serving `<select>` (or grams), "= 361 g", the meal as a single "Meal  Lunch ›" row that expands to the segmented control (always expanded when editing), and a live preview of six nutrients. Invalid amounts blank the preview rather than showing 0. A nutrient the source lacks but the build estimated shows "~" before its value; with neither, "no data".
- **Edit:** Cancel (left) and Delete in danger (right).
- **Search tabs (M4):** All / Recent / Custom / Recipes. All lists your custom foods and recipes first, then bundled foods. Custom and Recipes open with an accent "+ New custom food" / "+ New recipe" row, and each of their rows has a trailing accent "Edit". Saving a new food or recipe from the add flow goes straight on to its amount step.
- **Custom food form (M4):** name; serving label + weight (optional); a Per 100 g / Per serving segmented control that converts what's typed; the eight label nutrients, then "More nutrients"; empty means no data. Stored per 100 g. Save in accent, Delete food in danger text.
- **Identify from a photo (M14):** with Food recognition on, a 44pt filled camera button (Lucide Camera, accent) sits between search and the scan button. The identify step: an 80px photo thumbnail beside the title ("Identifying…", then "Looks like" or "No match") and a footnote. Each guess is a mini section: the dish name (subhead semibold) with "~650 g · likely" (mono footnote, ink-2) on a hairline, then up to 3 ordinary food rows whose kcal is for the estimated weight ("449 kcal · ~650 g · SG FoodID"), then a hairline accent "Let Claude estimate" row (a guess with no matching food shows only that row). Then an accent "None of these: search instead" row (just "Search instead" when nothing matched) and a footnote: names and weights are Claude's guesses; a picked food brings its own nutrients, while with Let Claude estimate the ingredients and the five main nutrients come from Claude. Confidence words: likely (≥0.75), possible (≥0.4), unsure. On failure, search shows a hairline-ruled banner under the field: a 44pt thumbnail, the reason in ink and "The photo is kept with the food you pick." in ink-2, and an ✕ to drop the photo.
- **Claude estimate step (M14):** back link "Looks like". The same 80px thumbnail header with the dish name as the title and "Claude's estimate. Adjust any weight." (footnote ink-2; "Asking Claude for the ingredients and their nutrients." while waiting). An INGREDIENTS section: one hairline row per ingredient, the name (body, wrapping, never truncated) over its kcal (footnote mono ink-2), and a filled 80px grams field (mono, right-aligned) with "g". A TOTAL section of value rows (Weight, Energy, Protein, Carbohydrate, Fat, Fibre; body, mono values) that update as grams are typed. A footnote says which numbers are Claude's, that the rest come from similar foods, and that it's saved to custom foods tagged Claude estimate. A pinned filled accent "Save and continue" (disabled while a field is invalid or the total is 0 g; "Saving…"). An error replaces the list with the reason (subhead) and an accent "Try again", between hairlines.
- **Barcode (M5):** a 44pt filled scan button (Lucide ScanBarcode, accent) sits beside the search field. The scan step shows the rear-camera view in a 4:3 frame with a 9px radius, ink ground behind the video, and a paper aiming line (not red: red means over a limit). Under it: a footnote with distance and lighting advice, and a "Type the number" section (filled numeric field + accent "Look up"). Camera errors replace the view with plain-language text and a "Try the camera again" link. Lookup shows "Looking up 8886467100109…"; offline shows Try again / Add from label. A found product goes to the amount step; a missing one, or one without a nutrition panel, opens the custom food form with the barcode (and name) filled in and a one-line note saying why. The decoder loads only when the scanner opens.
- **Recipe form (M4):** name; ingredient rows (name, editable grams, a 44pt remove ×) with "+ Add ingredient" (search without the Recipes tab → amount without meal → "Add to recipe"); yield (servings, optional cooked weight) with a footnote saying which weight divides; a "One serving" preview. Recipes are computed from ingredients whenever read, never stored as numbers.

### Diary (shipped, M2)
- **Date bar:** chevrons (44pt), swipe left/right to change day, tap the date to return to today. The date is `<Num>`.
- **Order:** the energy ring, then the meals (so Add food stays near the top), then the lab report as the day's printout (see Lab report). The old one-line report header is replaced by the lab report's header.
- **Meal sections:** small-caps meal name with the kcal subtotal in subhead mono; rows of food name, amount footnote in mono ("1 plate · 361 g", followed by " · Claude estimate" in the text face for a Claude-estimated food), and kcal right-aligned; an accent "+ Add food" row; on past days, "Copy to today", which turns into a disabled "Copied to today" once today holds the same entries.
- **Rows:** tap to edit; swipe left to reveal an 88px danger Delete; swipe past 200px or flick to delete. Rows enter and leave with Motion layout animation (off under reduced motion).
- **Photos (M13):** a row with photos leads with the first one's 44pt thumbnail (6px radius, paper-2 while loading), with the count in caption mono on a photo-ground corner tab when there are two or more; tapping it opens the viewer, tapping the text still edits, and the row still swipes to delete. Rows without photos keep their text at the left edge. After the meals, a hairline link row "Photos of the day" with the count in mono and a chevron opens the gallery.
- **Photo viewer:** full screen on photo-ground, above everything (portalled to `body`). A 44pt ✕ top left and "2 of 5" (mono, on-photo-2) top right; the photo fit to the screen; a caption with the food (body) and meal (footnote). Swipe sideways with scroll snap, one photo per page; Escape or ✕ closes.
- **Day gallery:** a full-screen paper page titled "Photos · Thu, 3 Dec" with a semibold accent Done, then a square 3-column grid with 2px gaps, edge to edge. Tiles use the full photo (the 160px thumbnail is too soft at a third of the screen). Tap opens the viewer at that photo.
- **Supplements (M15):** a fifth section after Snacks, "+ Add supplement". Rows read "Vitamin D3 1000 IU" over "2 softgels" in mono; no kcal unless the supplement has energy (the section subtotal likewise). The sheet is titled "Add to Supplements" with no segmented control; rows show what one unit holds ("Vitamin D 25 µg · 1 softgel") with Edit. The amount sheet offers only the unit, never grams.
- **Supplement form:** Name and Unit, then a section "In 1 softgel" (the title follows the unit) with a mono input and unit per nutrient: vitamins, minerals (selenium, copper and manganese included), omega-3 and EPA + DHA, then "More nutrients". A footnote gives the IU and DFE conversions. Save supplement is disabled until there is a name and one value; editing adds Delete supplement (danger, confirmed).
- **Weigh-in banner:** while today has no weight, a slim hairline row above the date bar, styled like the backup reminder: "No weigh-in today." (footnote, ink), an accent "Paste from Health" (footnote, 44pt tall) and a 44pt ✕ (Lucide X, ink-2, "Dismiss for today"). A clipboard error shows as a footnote line under it; a successful import closes it with the toast "Added scale readings for 1 day". It shows whichever day the Diary is on, because it is about today.
- **Collapsed bar:** on days other than today it reads "Diary · Mon, 30 Nov", so the day is never lost on scroll.

### Body (shipped, M6)
- **Date bar** as on the Diary.
- **Weight:** an inline row field (kg) for the day. A footnote says whether the day's weight is logged (or from the scale), then which weight energy uses: "Energy uses the trend weight, 72.0 kg." (M11). Days before the first weigh-in use that first weigh-in.
- **Body fat (M10):** a second row field (%) under Weight. When the day's weight came from the scale import, the footnote says "From the scale at 07:14." (Singapore time, matching the day it's filed under).
- **Body composition (M10, M11):** the lab report's row style without flags or ranges: a column header (ANALYTES | RESULTS | UNITS, caption uppercase under the section hairline), then rows in footnote type with `num` results and caption units:
  - Trend weight; Weekly rate (kg/wk, signed, 2 decimals).
  - Body fat, Fat mass (weight × body fat %) and Lean mass, from the latest day with both readings.
  - "Change over 4 weeks" as a semibold parent with indented Weight, Fat mass and Lean mass (signed, with a real minus).
  - Missing values show ND. One footnote explains trend weight and weekly rate, names the body fat day, and says what a missing 4-week change needs.
  - Hidden until there is a weigh-in.
- **Exercise:** rows of activity, minutes (footnote, mono), kcal and a 44pt remove ×; the section header carries the day's exercise kcal. "+ Add exercise" opens a sheet with a segmented control: **Pick an activity** (native `<select>` of Compendium activities with MET, cycling in speed tiers and indoor-trainer rows; Duration; a footnote with the net-MET sum "945 kcal = (MET 10 − 1) × 70.0 kg × 1.50 h" and why 1 MET comes off) or **Enter kcal directly** (M16: section "From your watch" with Name, Duration and Energy in kcal; a footnote asks for active, not total, calories; stored as entered). A full-width accent Add exercise button.
- **Activity notice (M16, once):** at the top of Body, for someone at Moderate or higher who logged exercise in the last 14 days: a hairline-ruled block, "Your activity level may already include your workouts. Since you log them, Sedentary or Light is probably right." (footnote, ink), a 44pt ✕, and an accent "Change activity level" link to Settings. Either one ends it for good (`settings.activityNoticeShown`).
- **Energy target:** first the two maintenance numbers side by side (M11): FORMULA (BMR × activity) and MEASURED (intake and trend weight, last N days; or "Not yet" with "Needs about 6 more days of logging food and weighing in"). Each cell has a caption uppercase label in ink-2, with "· in use" in ink on the one driving the target, a headline `num` value and a footnote. Then a worked breakdown in result-row form:
  - Formula: BMR (Mifflin–St Jeor, on the trend weight), × activity, + exercise, ± goal, then the Target row in title weight, with the formula in a footnote. Exercise adds on top of the activity level, so the activity level means everyday movement.
  - Measured (Settings toggle on and enough data, M16): Measured maintenance, − Average logged exercise, + This day's exercise, ± goal, Target. The footnote shows the sum (average intake, trend change × 7,700 ÷ days), the average exercise in that window, and that workout days get more and rest days less while the window still adds up to measured maintenance; activity level isn't used.
- The Diary's ring uses the same day target and says "includes 343 kcal exercise".

### Targets (M3, protein M16)
- **Protein** section first: a radio list of g/kg presets (0.8 · RDA, 1.2, 1.4, 1.6, 2.0), each a 44pt row with an accent check on the chosen one, the value in mono and the grams it gives on the right (footnote mono, ink-2); then a Custom row (0.6–2.5 g/kg, saved on blur). A footnote gives the weight used, what 0.8 means and the 1.2–1.6 advice, and says when a protein override below wins.
- Then the nutrient lists by group (Energy & macronutrients, Lipids, Minerals, Vitamins, Other), each row opening the override sheet (minimum and upper limit). The footnote notes that EPA + DHA, caffeine and trans fat follow common guidance, and that mono and poly fat, alcohol and water have no target.

### Trends (shipped, M7)
- **Range:** a 7 / 30 / 90 days segmented control, then a footnote with logged days ("25 of 30 days logged. Days with nothing logged are gaps, not zeros."). Averages count logged days only.
- **Consistently low:** result rows for nutrients averaging under 75% of target over the range (skipped when under half the logged days had data), with the range bar, an L flag and a footnote giving the % of target, the range wording and data coverage. Tapping a row charts that nutrient.
- **Chart grammar (Recharts):**
  - Height 180px.
  - Grid and axes: horizontal 1px hairline gridlines, solid, no vertical grid; hairline axes with no tick marks.
  - Tick labels: 11px `num` in ink-2, dates as "2 Nov". Y-axis tops round up to clean numbers (`niceCeil`) with quarter ticks.
  - Series lines 2px, round caps.
  - Markers: r 3.5–4 with a 2px paper ring.
  - Tooltip: the inverse ink surface (like the toast), values in `num`.
  - A legend sits under every chart.
  - "Show values" opens a mono table of what's plotted.
- **Nutrient vs target:** the reference range as a band-token fill with 1px ink-2 lines at target and limit (as on the range bar); intake as an ink line with gaps for unlogged days. Day markers: ink dot in range, ▼ amber for L, ▲ red for H. Today is never L, as on the Diary. The scale fits intake and target; a far upper limit goes off the top rather than flattening the line.
- **Weight:** weigh-ins as ink-2 dots, the trend weight (7-day exponentially weighted) as an ink line; legend Weigh-in / Trend weight.
- **Body composition (M11):** shown when the range has body fat readings. Fat mass and lean mass are two small multiples (130px each, footnote semibold titles "Fat mass (kg)", "Lean mass (kg)"), each with readings as ink-2 dots and its trend as an ink line, on its own kg axis. They never share a y-axis: lean is about 4× fat and would flatten both. One legend and one values table under the pair.
- **Energy in vs out:** in (eaten) as a solid ink line with day dots; out (BMR × activity + exercise, no goal adjustment) as a dashed ink-2 line; an averages footnote ("in 1,876 · out 2,310 · balance −434 kcal a day").
- **Validated colour (dataviz validator):** the two series colours are ink and ink-2, greys by design under the Meaning-Only Rule. They fail the categorical lightness and chroma checks on purpose but separate clearly (ΔE 28.0 light, 25.0 dark, all modes) and pass contrast; the dashed line and the legend are the secondary encoding. Amber vs red fails colour-blind separation (ΔE 2.1 deuteranopia light, 7.5 dark), which is why every flag carries its letter and chart markers differ in shape (▼ / ▲).

### Weekly report (M12)
The printed weekly cumulative report (`WeeklyReport.tsx`), the lab report's sibling: same letterhead, header fields and type, as two pages.
- **Page 1 header:** "nutri" over "Weekly Cumulative Report". Patient Details (Name, Sex, Age) on the left; Lab No (the Monday as YY-MMDD + "W", e.g. 26-1123W), Period (DD/MM/YY – DD/MM/YY), Days Logged ("6 / 7", "(in progress)" in ink-2 for the current week) and Report Printed on the right.
- **WEEKLY INTAKE PROFILE:** a real `<table>`.
  - Columns: ANALYTES | MON 23 … SUN 29 (weekday over a mono date) | WK AVG | L/H | UNITS | REF. RANGES. Same section headers and parent/child indents as the daily report. A hairline separates WK AVG from the days.
  - On the phone the table scrolls sideways inside its own box (`relative overflow-x-auto`, so cell sr-only text never widens the page). ANALYTES stays fixed (sticky, 7rem, paper ground, hairline right edge).
  - Section titles overhang the empty cells of their row rather than wrap in the narrow column.
- **Cells:** day cells follow the daily rules ("~" outside the underline, "ND" in caption only when no food that day had a value, blank for a day with nothing logged, read as "nothing logged") and are never flagged. Only WK AVG takes the asterisk, bold underline and L/H, in ink.
- **Footer:** the legend (flags on the weekly average only; blank vs ND; "~"; ranges averaged), then **INTERPRETATION:** in footnote ink with the rule-based sentence, then "Page 1 of 2".
- **Page 2, INSIGHTS:** a 1px ink rule and the letterhead again, as on a printed second page. Then a definition list with hairlines between items: each has a title (footnote semibold), a sentence (footnote, numbers in `num`) and, when the week is incomplete, its basis ("Based on 5 of 7 days.", caption ink-2). Too little data gives one ink-2 line saying how many days insights need. Footer: what the counts are, "Page 2 of 2", END OF REPORT.
- **Where it appears:** a sheet on the first open of a new week, with Share (left) and Done (right, semibold) above the title "Last week’s report"; Trends → Weekly reports (link rows: the date range, and a footnote with days logged, "· this week so far" for the current week; the newest 3, then "Show all N weeks"); and the Week screen (back to Trends, Share row, the report).
- **Supplements (M15):** as in the daily report: † after the analyte, and a footer block "† Includes supplements (daily averages):".
- **Share image:** the report rendered flat in the light theme at the table's width plus 32px margins, 2×, paper ground, so it reads the same on any phone. Wording: "Share", "Preparing image…", then "Share image" if iOS needs a second tap.

### Settings, data and About (shipped, M8)
- **Use measured maintenance (M11):** a row under Goal/Deficit with an iOS-style switch (`input type=checkbox role=switch`, 51×31, paper-2 track with a hairline ring off, accent track on, paper knob). Under it, the same side-by-side FORMULA / MEASURED cells as on Body, then the energy-target footnote saying which one is in use.
- **Data section:** "Back up now" (a .zip of data.json, every table and a schemaVersion, plus photos/ (M13), handed to the iOS share sheet; a download elsewhere) and "Restore from a backup" (a hidden file input inside a link row). A footnote gives the last backup ("Last backup 3 days ago."), turning to ink with the two-week advice when one is due, and the storage state (persistent, or may be cleared).
- **Import scale data (M10):** a link row under Restore with a hidden CSV file input, then a "Paste from Health" link row that reads the clipboard on tap only and opens the same sheet. An empty or unrecognised clipboard gives an inline ink footnote saying to run the "nutri scale export" Shortcut first. The preview sheet ("Add scale readings?") gives the date range, then rows for weight readings, body fat readings, new days, days already present and duplicates skipped, and a footnote on the one-reading-a-day rule. If any day has a different hand-entered weight, a subhead sentence names it ("71.5 vs 69.9 kg") over a Keep mine / Use the scale segmented control (Keep mine by default). The primary button counts what will be written ("Add 13 days"), or reads "Nothing new to add", disabled. A file with no weights is refused inline with the reason.
- **Restore confirmation:** a sheet, not a native dialog, stating what the file holds (entries, days, custom foods, recipes, body-log days, photos, export time) and that everything on the phone will be replaced. A filled danger button ("Replace all data") sits above an accent Cancel; filled danger appears only on these irreversible confirmations. A file that isn't a backup is refused with the reason, inline.
- **Report (M17):** a section after Targets. One block per report section: its title (subhead) over a Show / Collapse / Hide segmented control. A footnote says a collapsed section shows how many results are out of range and opens with a tap, and that hidden sections leave the daily and weekly reports but still count toward every total, flag and insight.
- **Photos (M13):** a section after Data. "Storage used" with "43 KB · 2 photos" in ink-2 mono at the right. "Delete photos older than" (subhead ink-2) over a 3 / 6 / 12 months segmented control (6 by default), then a danger text button naming what goes ("Delete 8 photos (1.6 MB)…"), or "No photos that old" in ink-2, disabled. It opens a sheet like the restore confirmation: "Delete old photos?", the count and cut-off date, that entries stay and it can't be undone, then filled danger "Delete photos" over Cancel. A footnote confirms "Deleted 8 photos."
- **Food recognition (M14):** a section after Photos. An iOS switch "Identify food from photos", off by default. On: the API key as a filled password field with an accent semibold Save, then once saved an "API key" row with the masked key in mono ink-2 and a danger Remove; an Opus 5.5 / Haiku 5.5 segmented control; a footnote on the per-photo fee (billed separately from any Claude subscription), that the key stays on the phone and out of backups, and that nothing is logged until confirmed. Off: a one-line footnote saying what it does and that it needs a key.
- **Amount sheet photos (M13):** a Photos section between Meal and This amount. Two filled paper-2 buttons side by side (Lucide Camera "Take photo", Lucide Image "Choose from library", accent subhead). Above them, the entry's photos as wrapping 80px thumbnails (6px radius), each with a 24px photo-ground ✕ disc on its top-right corner inside a 44pt target ("Remove photo 2"). While resizing, a footnote says "Preparing photos…" and the submit button waits. With Food recognition on, an accent "Identify food from photo" row (Lucide ScanSearch) follows the buttons, above a hairline.
- **Backup reminder:** on the Diary, once there are 5+ entries and no backup in 14 days, a hairline row under the report line: ink text with an accent "Back up".
- **About:** version, then a Food data section of credit rows (an accent 44pt link per source with a footnote: SG FoodID with its terms link, as its terms require; USDA FoodData Central; Open Food Facts under the ODbL), then the sources of targets and formulas, and "not medical advice".
- **Delete confirmations:** deleting a custom food or recipe asks with the native confirm dialog (logged entries keep their values). Diary entries use Undo instead.

### Update prompt (shipped, M8)
The service worker waits for consent: an inverse ink bar at the top (under the safe area) says "A new version of nutri is ready." with Later and a bold Reload. Same anatomy as the toast.

### Navigation focus (shipped, M8)
Changing screens scrolls to the top and moves focus to the new screen's large title (focusable, no outline), so screen readers announce where they landed.

### Toast (shipped)
Transient feedback above the tab bar: inverse (ink fill, paper text), 9px radius, 44pt, with an optional bold "Undo". Used after delete (5 s, Undo restores) and copy (Undo removes the copies), and briefly after add/save. It is the `role="status"` live region, so it is also the screen-reader announcement. It is the one inverse surface in the system.

### Energy ring (shipped)
An "Energy" section above the lab report: the one ring the system allows, a 2px hairline track with a 4px ink arc (eaten ÷ target, capped), the total in title `num` "/ target kcal", "kcal left" (and "includes … kcal exercise"), turning red with an H only when over target.

## Do's and Don'ts

### Do:
- **Do** use token utilities only; add a new colour to `tokens.css` (light and dark) before using it.
- **Do** set every number with `num`: monospace, tabular figures.
- **Do** head app sections with `smallcaps` over a hairline rule; inside the lab report, use its printed forms (uppercase column header, bold uppercase sections).
- **Do** keep in-range values in plain ink. In the lab report mark out of range with an asterisk and a bold underlined result; elsewhere use amber L / red H, always with the letter (or shape) and a screen-reader status.
- **Do** reserve accent blue for things that respond to touch.
- **Do** show "no data" in ink-2 for a missing value, and show coverage in a footnote.
- **Do** give every tappable element a 44pt hit area and the `pressable` 0.97 press.
- **Do** pad fixed and edge-touching elements with `env(safe-area-inset-*)`.
- **Do** keep inputs at 16px or larger.
- **Do** use Vaul sheets with drag-to-dismiss and background scale for add-food, amount and barcode.
- **Do** animate report numbers, ticks and diary rows with Motion springs, and honour `prefers-reduced-motion`.
- **Do** mark the range band's edges with 1px ink-2 lines; the fill alone is too faint to carry the boundary.

### Don't:
- **Don't** use raw hex, rgb or named colours in screens or components.
- **Don't** use cards, shadowed panels or tinted section backgrounds; the segmented control's selected segment is the only shadow.
- **Don't** use gradients or decorative colour. The energy ring SPEC.md specifies (M3, M6) is the one ring: a hairline track with an ink arc, flag colour only when out of range, no gradient.
- **Don't** colour in-range values or use green for "good".
- **Don't** show a missing nutrient as 0, an empty bar or a dash that reads as zero.
- **Don't** set numbers in the proportional text face.
- **Don't** hand-roll small caps or tracked uppercase outside the `smallcaps` utility.
- **Don't** round the report's rows, sections or track; radius belongs to controls and sheets only.
