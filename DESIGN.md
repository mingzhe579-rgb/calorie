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
  level: "#ebe9e1"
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
  level-dark: "#24272b"
  accent-dark: "#6fa8f5"
  flag-low-dark: "#e3a43b"
  flag-high-dark: "#f2776b"
  danger-dark: "#f2776b"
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

Each day reads as a clinical lab printout: measured values set against reference ranges, with flags only where intake is out of range. The page is off-white paper with near-black ink, ruled by 1px hairlines. Labels are set in the system face (SF Pro on iPhone); every number is set in the system monospace (SF Mono) with tabular figures, so columns line up like a printed report. Section headers are small caps, tracked wide. The system rejects the nutrition-app defaults of rings as decoration, cards and cheerful colour; the one ring it allows is the energy ring SPEC.md specifies, drawn in report language (see Components). Colour is reserved for meaning.

It behaves like a native iPhone app rather than a web page: large titles, a tab bar padded for the home indicator, 44pt targets, a 0.97 press scale in place of haptics, bottom sheets and springs. The report look is the content layer; iOS is the interaction layer. Density is report-like: one row per measurement, full-bleed hairlines, no decorative spacing.

Product truth that changes the display: missing nutrient data is `null`, never `0`. A value with no data shows the words "no data" in ink-2, never a zero, never an empty range bar presented as zero intake, and the day's coverage ("3 of 5 foods had data for vitamin D") is always visible in footnote type.

Tokens live in `src/styles/tokens.css` (light, dark, and `[data-theme]` overrides) and are mapped into Tailwind v4 in `src/index.css`. Screens use them through utilities, never raw values.

**Key Characteristics:**
- Paper, ink and hairlines; no cards, no content shadows, no gradients.
- Every number in monospace tabular figures (`num`).
- Colour only for meaning: blue = tappable, amber L = under target, red H = over the upper limit.
- Small-caps section headers over a hairline rule.
- Native iOS behaviour: large titles, safe areas, 44pt targets, 0.97 press, sheets, springs.

### Status of the system (M2)

Shipped in M2: the Diary (energy-first report header, swipeable date bar, meal sections, swipe-to-delete rows with Motion layout animation, copy a past meal to today), Vaul bottom sheets for add-food and edit, the amount form, the undo toast, filled input fields, the collapsing large title, and the `Num` helper.

Shipped in M0: tokens (light, dark, manual override), Tailwind mapping, `num` / `smallcaps` / `pressable` utilities, base styles (selection, caret, focus ring, 16px+ inputs, reduced motion), tab bar with safe-area padding, Screen with large title and optional 44pt back row, Section header, ResultRow + RangeBar + flag logic, the Appearance segmented control (System / Light / Dark), the styleguide route, `viewport-fit=cover` and Apple web-app metas, theme-color sync, and the app icon.

Shipped in M3: DRI targets and overrides (Targets screen), the Settings profile, the Summary (energy ring, out-of-range line, macro rows), the nutrient panel (Report, flagged-first, and Elements tiles), and the judgement rules below.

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

### Neutral
- **Report Paper** (paper): page ground, tab bar ground, sheet ground.
- **Pressed Paper** (paper-2): pressed rows and the segmented-control track.
- **Raised Paper** (paper-raised): the selected segment and other raised controls.
- **Report Ink** (ink): text, values, in-range intake ticks.
- **Faded Ink** (ink-2): secondary text, units, section headers, inactive tabs, the band's edge marks, and "no data".
- **Hairline** (hairline): every 1px rule and the range-bar track.
- **Level Paper** (level): the element-tile fill. Pale on purpose so every label on it stays ≥4.5:1 (ink-2 5.2:1, amber 4.6:1, red 5.4:1 light; 5.5 / 6.9 / 5.5 dark). Its edge is carried by a 1px ink-2 line, never by the fill.
- **Reference Band** (band): the range-bar fill from target to upper limit. Its fill is below 3:1 against paper, so the band's boundaries are carried by 1px ink-2 edge marks, not the fill. Never rely on the band fill alone to show where a range starts or ends.

Dark values are the `-dark` keys in the frontmatter. Dark applies under `prefers-color-scheme: dark` unless `data-theme="light"` is set, and always under `data-theme="dark"`; any element can carry `data-theme` to preview a theme locally (the styleguide swatches do this).

### Named Rules
**The Meaning-Only Rule.** Colour appears only where it carries meaning. In-range values stay plain ink. Accent means tappable; amber means under target; red means over the upper limit. No decorative colour, no gradients, no tinted backgrounds for sections.

**The Tokens-Only Rule.** Screens use token utilities (`bg-paper`, `text-ink-2`, `border-hairline`, ...), never raw hex, rgb or named colours. The only hex outside `tokens.css` is where a token cannot reach: the `theme-color` metas in `index.html`, their mirror in `src/theme.ts`, and the app icon artwork. Those must be updated together with `--paper`.

**The Flag Pairing Rule.** A flag colour never appears without its letter (L or H) and a screen-reader status ("below target", "above upper limit", "in range"). Colour alone never carries a state.

**The Judgement Rule.** How a total reads (`judge` in `src/targets.ts`):
- **H** shows as soon as a total passes its upper limit, on any day: an upper limit can't be un-exceeded.
- **L** shows only on past days. On today, under target is "low so far" in ink-2 text with an ink tick: a day in progress is expected to be under.
- **Too little data:** when under half the day's foods had a value for the nutrient, a low total is "too little data to judge", never L.
- **Compare what is shown:** values are judged as displayed (55.96 g shown as 56.0 against a 56 g target is in range).
- **Nothing logged** reads "nothing logged", not "no data" (which means logged foods lacked values).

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

### Result Row (signature, shipped)
The unit of the report: `Name · value + unit · reference-range bar · flag`.
- **Layout:** five-column grid, min 44px, hairline bottom border.
- **Value:** body size, `num`, right-aligned, formatted with locale grouping (`en-SG`) and a fixed number of decimals per nutrient.
- **Unit:** footnote, `num`, ink-2.
- **Flag:** subhead bold `num`; L in flag-low under target, H in flag-high over the upper limit, empty when in range. A visually hidden status string always accompanies it.
- **No data:** when the value is `null`, show "no data" in ink-2 in place of the value, no flag and no tick. Never render 0.

### Range wording
`rangeText`: "Target 1,500 mg · limit 2,300 mg", "Target 56 g or more", "Limit 25 g". Never merge a target and a limit into one "target" range. Limit-only nutrients (saturated fat) draw the band from 0 to the limit: the allowed headroom.

### Range Bar (shipped)
- **Track:** 1px hairline line across the full width.
- **Band:** 8px tall, band fill, from target (RDA/AI) to upper limit (UL), with 1px ink-2 edge marks on both ends. With no UL, the band runs to the right edge.
- **Tick:** 2px wide, full bar height (14px). Ink in range, flag-low under target, flag-high over the UL.
- **Scale:** the bar maps 0 to 1.2 × UL (or 1.2 × 1.6 × target with no UL); the tick clamps at the right edge.
- **Motion (specified, M3):** the tick slides to its new value with a Motion spring when totals change.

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
- **Amount form:** quantity + serving `<select>` (or grams), "= 361 g", the meal as a single "Meal  Lunch ›" row that expands to the segmented control (always expanded when editing), and a live preview of six nutrients. Invalid amounts blank the preview rather than showing 0.
- **Edit:** Cancel (left) and Delete in danger (right).
- **Search tabs (M4):** All / Recent / Custom / Recipes. All lists your custom foods and recipes first, then bundled foods. Custom and Recipes open with an accent "+ New custom food" / "+ New recipe" row, and each of their rows has a trailing accent "Edit". Saving a new food or recipe from the add flow goes straight on to its amount step.
- **Custom food form (M4):** name; serving label + weight (optional); a Per 100 g / Per serving segmented control that converts what's typed; the eight label nutrients, then "More nutrients"; empty means no data. Stored per 100 g. Save in accent, Delete food in danger text.
- **Barcode (M5):** a 44pt filled scan button (Lucide ScanBarcode, accent) sits beside the search field. The scan step shows the rear-camera view in a 4:3 frame with a 9px radius, ink ground behind the video, and a paper aiming line (not red: red means over a limit). Under it: a footnote with distance and lighting advice, and a "Type the number" section (filled numeric field + accent "Look up"). Camera errors replace the view with plain-language text and a "Try the camera again" link. Lookup shows "Looking up 8886467100109…"; offline shows Try again / Add from label. A found product goes to the amount step; a missing one, or one without a nutrition panel, opens the custom food form with the barcode (and name) filled in and a one-line note saying why. The decoder loads only when the scanner opens.
- **Recipe form (M4):** name; ingredient rows (name, editable grams, a 44pt remove ×) with "+ Add ingredient" (search without the Recipes tab → amount without meal → "Add to recipe"); yield (servings, optional cooked weight) with a footnote saying which weight divides; a "One serving" preview. Recipes are computed from ingredients whenever read, never stored as numbers.

### Diary (shipped, M2)
- **Date bar:** chevrons (44pt), swipe left/right to change day, tap the date to return to today. The date is `<Num>`.
- **Report header:** the result first: "Energy" with the day total in title-size mono, then one footnote line: "Report 2026-335 · Specimen: daily intake · Last logged 09:42 · <name if set>". A coverage note appears when some entries lack energy data.
- **Meal sections:** small-caps meal name with the kcal subtotal in subhead mono; rows of food name, amount footnote in mono ("1 plate · 361 g"), and kcal right-aligned; an accent "+ Add food" row; on past days, "Copy to today", which turns into a disabled "Copied to today" once today holds the same entries.
- **Rows:** tap to edit; swipe left to reveal an 88px danger Delete; swipe past 200px or flick to delete. Rows enter and leave with Motion layout animation (off under reduced motion).
- **Collapsed bar:** on days other than today it reads "Diary · Mon, 30 Nov", so the day is never lost on scroll.

### Body (shipped, M6)
- **Date bar** as on the Diary.
- **Weight:** an inline row field (kg) for the day. A footnote says whether the day's weight is logged, or which weight is in use ("Using 70.0 kg from Mon, 30 Nov…"). The weight in force for a day is the latest on or before it; days before the first weigh-in use the earliest.
- **Exercise:** rows of activity, minutes (footnote, mono), kcal and a 44pt remove ×; the section header carries the day's exercise kcal. "+ Add exercise" opens a sheet: native activity `<select>` (Compendium MET values), duration in minutes, and the working shown in a footnote ("343 kcal = MET 9.8 × 70.0 kg × 0.50 h").
- **Energy target:** a worked breakdown in result-row form: BMR (Mifflin–St Jeor), × activity, + exercise, ± goal, then the Target row in title weight, with the formula in a footnote. Exercise adds on top of the activity level, so the activity level means everyday movement.
- The Diary's ring uses the same day target and says "includes 343 kcal exercise".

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
- **Weight:** weigh-ins as ink-2 dots, the 7-day moving average (mean of weigh-ins in the trailing 7 days) as an ink line.
- **Energy in vs out:** in (eaten) as a solid ink line with day dots; out (BMR × activity + exercise, no goal adjustment) as a dashed ink-2 line; an averages footnote ("in 1,876 · out 2,310 · balance −434 kcal a day").
- **Validated colour (dataviz validator):** the two series colours are ink and ink-2, greys by design under the Meaning-Only Rule. They fail the categorical lightness and chroma checks on purpose but separate clearly (ΔE 28.0 light, 25.0 dark, all modes) and pass contrast; the dashed line and the legend are the secondary encoding. Amber vs red fails colour-blind separation (ΔE 2.1 deuteranopia light, 7.5 dark), which is why every flag carries its letter and chart markers differ in shape (▼ / ▲).

### Settings, data and About (shipped, M8)
- **Data section:** "Back up now" (a JSON file of every table and a schemaVersion, handed to the iOS share sheet; a download elsewhere) and "Restore from a backup" (a hidden file input inside a link row). A footnote gives the last backup ("Last backup 3 days ago."), turning to ink with the two-week advice when one is due, and the storage state (persistent, or may be cleared).
- **Restore confirmation:** a sheet, not a native dialog, stating what the file holds (entries, days, custom foods, recipes, body-log days, export time) and that everything on the phone will be replaced. The one filled danger button in the system ("Replace all data") sits above an accent Cancel. A file that isn't a backup is refused with the reason, inline.
- **Backup reminder:** on the Diary, once there are 5+ entries and no backup in 14 days, a hairline row under the report line: ink text with an accent "Back up".
- **About:** version, then a Food data section of credit rows (an accent 44pt link per source with a footnote: SG FoodID with its terms link, as its terms require; USDA FoodData Central; Open Food Facts under the ODbL), then the sources of targets and formulas, and "not medical advice".
- **Delete confirmations:** deleting a custom food or recipe asks with the native confirm dialog (logged entries keep their values). Diary entries use Undo instead.

### Update prompt (shipped, M8)
The service worker waits for consent: an inverse ink bar at the top (under the safe area) says "A new version of nutri is ready." with Later and a bold Reload. Same anatomy as the toast.

### Navigation focus (shipped, M8)
Changing screens scrolls to the top and moves focus to the new screen's large title (focusable, no outline), so screen readers announce where they landed.

### Toast (shipped)
Transient feedback above the tab bar: inverse (ink fill, paper text), 9px radius, 44pt, with an optional bold "Undo". Used after delete (5 s, Undo restores) and copy (Undo removes the copies), and briefly after add/save. It is the `role="status"` live region, so it is also the screen-reader announcement. It is the one inverse surface in the system.

### Energy Ring and Summary (specified, M3/M6)
SPEC.md asks for a "summary card (energy ring, macro bars)". Build it inside the report language: a ruled section with a small-caps header, not a card; the ring is a hairline-weight track with an ink arc and a `num` value, taking flag colour only when out of range. The direction contract refuses rings as a category default, so this is the one ring the system allows.

### Summary and nutrient panel (shipped, M3)
- **Summary:** the energy ring; "Out of range: Sodium H · Fibre L" (names with paired letters, H first; "none" when clean); protein, carbohydrate and fat as result rows with "% of energy" in their detail.
- **Report view:** shows out-of-range rows only by default, with "Show all 23 nutrients" (remembered per browser). Rows show coverage and "low so far" without a tap; tap for target, % of target or limit, coverage and the top two contributing foods ("from Laksa 3,086 mg, Roasted chicken rice 1,061 mg").

### Periodic Table Tiles (shipped, M3; the signature screen)
A Report / Elements segmented control switches the panel to a 5-column grid of element tiles ruled by 1px hairlines (blank paper cells complete a row).
- **Tile:** display-order number (caption, ink-2), flag letter top-right, symbol (Pr, Ft, Sf, Cb, Sg, Fb, Ch, ω3, Na, K, Ca, Fe, Mg, Zn, P, A, C, D, E, K₁, B1, B2, B3, B6, B12, B9) in title weight, and % of target (or the value with its unit when there is no target).
- **Fill:** Level Paper with a 1px ink-2 top edge. The tile's scale tops out at 1.2 × limit (or 1.5 × target), and a dashed ink-2 line marks the target (or limit) height, so "at target", "well over" and "over the limit" look different. The fill springs with Motion.
- **Selection:** a 2px accent outline drawn above the fill; the reading (status, target, %, coverage, top contributors) opens as a full-width cell directly under the tapped tile's row.

## Do's and Don'ts

### Do:
- **Do** use token utilities only; add a new colour to `tokens.css` (light and dark) before using it.
- **Do** set every number with `num`: monospace, tabular figures.
- **Do** head every report section with `smallcaps` over a hairline rule.
- **Do** keep in-range values in plain ink; use amber L for under target and red H for over the upper limit, always with the letter and a screen-reader status.
- **Do** reserve accent blue for things that respond to touch.
- **Do** show "no data" in ink-2 for a missing value, and show coverage in a footnote.
- **Do** give every tappable element a 44pt hit area and the `pressable` 0.97 press.
- **Do** pad fixed and edge-touching elements with `env(safe-area-inset-*)`.
- **Do** keep inputs at 16px or larger.
- **Do** use Vaul sheets with drag-to-dismiss and background scale for add-food, amount and barcode.
- **Do** animate ticks, tiles and diary rows with Motion springs, and honour `prefers-reduced-motion`.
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
