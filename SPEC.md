# Nutrient Tracker: Spec & Build Plan

Dec 1, 2026

## Overview

This is a personal, Cronometer-style nutrient tracker built as an installable web app (PWA) for iPhone, using Claude Code. It logs food, compares macros and micronutrients against daily targets, and tracks weight and exercise. All data stays on the phone.

| Decision | Choice | Why |
| --- | --- | --- |
| Platform | PWA added to the iPhone home screen | No Mac, no App Store fee, full-screen like a native app |
| Users | Just you | No accounts, logins or server to maintain |
| Storage | IndexedDB on the phone + JSON backup export | Works offline; backups protect against data loss |
| Hosting | GitHub Pages (free) | Gives the HTTPS address the camera needs for barcode scanning |
| Food data | USDA FoodData Central, Singapore SG FoodID, Open Food Facts, custom foods/recipes | Micronutrient depth + local dishes + packaged food |
| v1 features | Diary + targets, trends, barcode scanning, body metrics | Your picks |

The milestone section near the end has a ready-to-paste Claude Code prompt for each stage.

## Tech stack

Use Vite + React + TypeScript, with Dexie for storage and vite-plugin-pwa for offline install. Everything is free and runs on your Windows PC.

| Layer | Tool | Role |
| --- | --- | --- |
| Build | Vite + React + TypeScript | Fast dev server; types catch nutrient-unit mistakes |
| Styling | Tailwind CSS | Mobile-first layouts from design tokens; Motion for spring animation, Vaul for iOS-style bottom sheets |
| Storage | Dexie.js (IndexedDB wrapper) | Diary, custom foods, recipes, body metrics on the phone |
| Offline/install | vite-plugin-pwa (Workbox) | Manifest, home-screen icon, caches app + bundled food data |
| Food search | MiniSearch | Fast fuzzy search over ~10,000 foods, fully offline |
| Barcode | @zxing/browser | Camera scanning; iPhone Safari lacks the built-in BarcodeDetector API |
| Charts | Recharts | Trends and nutrient bars |
| Data scripts | Node scripts in `/scripts` | Turn USDA/SG FoodID downloads into compact JSON |
| Hosting | GitHub Pages + GitHub Actions | Auto-deploy on every push to `main` |
| Tests | Vitest | Unit tests for nutrient maths and unit conversion |

No backend, no API keys to hide. Open Food Facts is called directly from the phone.

## Food data

USDA and SG FoodID get bundled into the app as compact JSON at build time. Open Food Facts is a live lookup for barcodes. Custom foods live in IndexedDB. Every food is normalised to **nutrients per 100 g** plus a list of serving sizes, so the diary maths is the same whatever the source.

| Source | How it gets in | Coverage | Licence / notes |
| --- | --- | --- | --- |
| [USDA FoodData Central](https://fdc.nal.usda.gov/download-datasets) — SR Legacy + Foundation Foods | Download CSV once → `scripts/build-usda.ts` → `public/data/usda.json` | ~8,000 whole foods, 80+ nutrients each; mostly Western foods | Public domain (CC0). SR Legacy is frozen (2018); Foundation is updated twice a year |
| [Singapore SG FoodID](https://www.hpb.gov.sg/healthy-living/food-and-beverage/sgfoodid/) (HPB, formerly FOCOS) | Download from the SG FoodID search tool → `scripts/build-sgfoodid.ts` → `public/data/sg.json` | Local dishes (chicken rice, laksa, kopi); mostly macros + a few minerals | [Terms of use](https://file.go.gov.sg/termsofuse-hpbsgfoodid.pdf) require a visible source credit and link. Put it on an About screen |
| [Open Food Facts](https://world.openfoodfacts.org) | Live: `GET https://world.openfoodfacts.org/api/v2/product/{barcode}.json` | Packaged foods; quality varies by product | Open Database Licence. Cache scanned products locally so a rescan works offline |
| Custom foods & recipes | Entered in the app | Anything else | Recipes sum their ingredients, then divide by cooked weight or servings |

**Tracked nutrient set (v1):** energy, protein, fat, saturated fat, carbs, sugars, fibre, cholesterol, sodium, potassium, calcium, iron, magnesium, zinc, phosphorus, vitamins A, C, D, E, K, B1, B2, B3, B6, B12, folate, omega-3. Key each one by its USDA nutrient ID (for example 1008 = energy kcal, 1003 = protein) and map the other sources onto those IDs.

**Missing vs zero:** store a missing value as `null`, never `0`. A laksa with no vitamin C data must show "no data", not 0 mg. Daily totals should show how much of the day's intake had data for each nutrient (Cronometer does this too).

**Estimates for SG FoodID gaps:** SG FoodID gives macros and a few minerals, so one hawker dish used to blank most vitamin rows. `npm run data:sg` runs `scripts/estimate-sg.ts` after `build-sgfoodid.ts` to fill the gaps at build time:

1. **Recipes** (`scripts/sg-recipes.json`, one comment per dish): ~165 common hawker dishes are written as USDA ingredients with gram weights. `scripts/estimate.ts` scales the recipe (ingredient proportions, free water and oil, a cooking-loss factor of 1–1.6) so its energy, protein, fat and carbohydrate match the SG FoodID values, then takes the missing micronutrients from the scaled mix. A fit whose worst macro error is over 15% is rejected and the dish falls through to step 2. Staples use unenriched USDA entries (rice, noodles, flour), since local ones aren't fortified.
2. **Food-group median:** every other dish, and any nutrient its recipe lacks, gets the median nutrient-per-kcal of USDA foods in matching food groups, times the dish's energy.
3. **Never overwrite a measured value.** `per100g` stays measured-only; estimates go in a separate `est100g` that never shares a key with `per100g`, so the source of every number is known. A diary entry snapshots both (`nutrients` and `estimated`); a custom recipe whose total leans on any ingredient estimate stores that nutrient in `est100g`.
4. **Totals** (`dayTotals`): each entry contributes its measured value, else its estimate. A total records whether any estimate went in.
5. **Display:** the lab report prints "~" before a result that includes an estimate, with the footnote "~ includes values estimated from similar foods"; the amount preview does the same. L/H flags apply as usual. Since the gap-filling change (below), results are always the sum, "~" when any food was estimated or had no value, and ND only when no food has any value.

## Data model

There are nine Dexie tables. Bundled foods are read-only JSON. Diary entries copy the nutrient values at log time, so a later data update never rewrites your history.

| Table | Key fields | Notes |
| --- | --- | --- |
| `foods` (bundled JSON, not Dexie) | `id` (`usda:171705`, `sg:1234`), `name`, `source`, `per100g: {nutrientId: number \| null}`, `servings: [{label, grams}]` | Loaded into MiniSearch at startup |
| `customFoods` | Same shape as `foods` + `barcode?`, `createdAt` | Also holds cached Open Food Facts products (`source: 'off'`) and supplements (M15: `source: 'supplement'`, id `supp:…`, values per unit stored as per 100 "g" of a nominal 1 g unit) |
| `recipes` | `id`, `name`, `ingredients: [{foodId, grams}]`, `totalCookedGrams?`, `servings` | Nutrients computed from ingredients, never stored by hand |
| `diary` | `id`, `date` (YYYY-MM-DD), `meal` (breakfast/lunch/dinner/snacks/supplements), `foodId`, `grams`, `nutrients` (snapshot), `estimated?` (estimates for what the food lacked, also a snapshot), `loggedAt` | Index on `date` |
| `bodyLog` | `date`, `weightKg?`, `weightAt?`, `bodyFatPct?`, `exercise: [{name, minutes, kcal}]` | One row per day. `weightAt` (ms) is set only when the weight came from a scale import; typing a weight clears it. `weightAt`/`bodyFatPct` added in Dexie v2 / backup schemaVersion 2 (M10); v1 backups still import |
| `photos` (M13) | `id`, `diaryId`, `date`, `blob` (JPEG ≤1280 px), `thumb` (JPEG ≤160 px), `createdAt` | Any number per diary entry, shown in `createdAt` order. Added in Dexie v3 / backup schemaVersion 3. Deleted with its entry (Undo brings both back) |
| `settings` | `sex`, `birthYear`, `heightCm`, `activityLevel`, `targetOverrides: {nutrientId: {min?, max?}}`, `goal` (maintain/lose/gain + rate), `useMeasuredMaintenance?` (M11), `recognition?: {enabled, model}` (M14), `estimatesBackfilled?` (gap-fill backfill done) | Single row |
| `holidays` (M18) | `id`, `start`, `end?` (both inclusive; none = on until turned off), `label?` | Dexie v5 / backup schemaVersion 4; older backups import with none |
| `secrets` (M14) | `id: 'anthropicKey'`, `value` | Device only: not in backups, and kept when a backup is restored. Dexie v4 |

Backup = a `.zip` (M13): `data.json` holds every Dexie table plus a `schemaVersion`, with each photo row pointing at `photos/<id>.jpg` and `photos/<id>-thumb.jpg` in the zip. Older backups (a bare `.json`, schemaVersion 1–2, no photos) still import. Import replaces everything after a confirm dialog.

## v1 features

There are four tabs along the bottom: **Diary, Trends, Body, Settings**. Logging a food should take three taps or fewer.

**1. Diary + targets**

- Date bar at the top (swipe for previous/next day). The diary is grouped by meal, and each row shows food, amount and kcal.
- "+" opens search with tabs for All / Recent / Custom / Recipes and a barcode button. Choosing a food opens an amount sheet (serving picker or grams) with a live nutrient preview.
- Summary card: an energy ring (eaten vs target), macro bars (protein / carbs / fat in g and % of energy).
- Nutrient panel: a bar per tracked nutrient showing % of target, coloured under / met / over the upper limit, plus a "data coverage" note when some foods lacked values.
- Targets come from the US Dietary Reference Intakes (RDA/AI as minimum, UL as maximum), looked up by age and sex. Any target can be overridden in Settings.
- Copy a meal to today, and edit/delete entries with a swipe.

**2. Trends**

- Range picker: 7 / 30 / 90 days.
- Line chart of any chosen nutrient vs its target, a weight line with a 7-day moving average, and energy in vs out.
- "Consistently low" list: nutrients averaging under 75% of target over the range.

**3. Barcode scanning**

- Live camera view with @zxing/browser (EAN-13, UPC-A). Check the local cache first, then Open Food Facts.
- Product found → the amount sheet. Not found or no nutrition data → a prefilled custom-food form (barcode already filled in) where you type the label's per-100 g panel.

**4. Body metrics**

- Daily weight entry and an exercise list (pick an activity with a MET value + minutes → kcal = MET × weight kg × hours).
- Energy target = BMR × activity factor + logged exercise, adjusted by goal (e.g. −300 kcal/day to lose slowly).

BMR uses the Mifflin–St Jeor equation (s = +5 for male, −161 for female):

```
BMR = 10 × weight(kg) + 6.25 × height(cm) − 5 × age + s
```

**Settings / data:** profile, target overrides, export/import backup, the SG FoodID credit, and app version.

**Out of scope for v1:** syncing across devices, photo logging, fasting timers, and supplements as a separate category (log them as custom foods for now).

## UI direction: lab report, native iPhone feel

The app looks like a clinical lab printout and behaves like a native iOS app. Each day's diary reads as a printed pathology report, modelled on a Malaysian/Singapore lab report: values, units and bracketed reference ranges, with out-of-range results marked the way a printer marks them.

**The look**

- **Paper and ink:** off-white paper background (`#FAFAF7`) with near-black ink (`#16181B`). Dark mode is a near-black page (`#0E0F11`) with soft white ink. Hairline 1 px rules separate sections instead of cards and shadows.
- **Type:** `system-ui` (SF Pro) for labels. All numbers in `ui-monospace` (SF Mono) with `font-variant-numeric: tabular-nums` so columns line up. Section headers in small caps with wide letter-spacing, e.g. MACRONUTRIENTS, VITAMINS, MINERALS.
- **Signature screen, the lab report:** below the energy ring and the meals, the Diary shows a printed report of the day. It does not use any real lab's name, logo or accreditation marks; the letterhead says "nutri" and "Nutrient Report". Top to bottom:
  1. **Report header** in two columns between hairline rules. Left, "Patient Details": Name, Sex, Age, and Collected (time of the last logged food). Right: Lab No (date-based, e.g. 26-1202) and Report Printed (now, DD/MM/YY HH:MM).
  2. **Column header** between two hairline rules: ANALYTES | RESULTS | UNITS | REF. RANGES.
  3. **Panel title**, bold and underlined: DAILY INTAKE PROFILE.
  4. **Sections** as bold uppercase headers: ENERGY & MACRONUTRIENTS, MINERALS, VITAMINS. Sub-items are indented under a bold parent, like a haematology panel: Fat → Saturated fat, Omega-3; Carbohydrate → Sugars, Fibre.
  5. **Analyte rows:** name, % of target in a narrow column ("44 %"), result (monospace, right-aligned), unit and reference range (left-aligned). Ranges read "(RDA–UL)" when both exist, "(≥ RDA)" with no UL, and "(< limit)" for sodium, saturated fat, sugars and cholesterol. Those four limits follow Singapore's HPB: sodium < 2,000 mg, saturated fat and sugars < 10% of energy, cholesterol < 300 mg.
  6. **Out of range:** an asterisk in the left margin, the result in bold and underlined, and a printed L (below) or H (above) after it. No colour; in-range rows stay plain, and lows are marked all day. A result is the sum of measured and estimated values, with "~" when it includes an estimate or a food with no data, and ND only when no food has any value; tapping a row shows each food's share.
  7. **Footer:** "Page 1 of 1" and the reference sources (US Dietary Reference Intakes; HPB limits).
- **Colour only for meaning:** in-range values stay plain ink. Outside the lab report, **L** in amber = under target and **H** in red = over the upper limit (energy ring, Trends). One clinical-blue accent for anything you can tap. No gradients.

**Native iPhone behaviour**

- **Bottom sheets** (Vaul) for add-food, amount and barcode, with drag-to-dismiss and a background that scales back slightly, like iOS.
- **Spring animation** (Motion): report results count to their new value after logging (the number animates, the layout doesn't), range-bar ticks slide in Trends, and diary rows animate in and out with layout animations. Honour `prefers-reduced-motion`.
- **Gestures:** swipe a row left to delete, swipe the date bar to change day, pull down to dismiss sheets.
- **Large titles** that shrink into the top bar as you scroll, and a tab bar padded for the home indicator (`env(safe-area-inset-bottom)`).
- **Touch feel:** 44 pt minimum tap targets, a quick 0.97 scale-down on press (iPhone Safari has no vibration API, so motion stands in for haptics), and 16 px+ input text so iOS doesn't zoom.

All colours, fonts, spacing and radii live as CSS variables in `src/styles/tokens.css`, mapped into Tailwind. Screens use the tokens, never raw hex values.

## Build milestones

There are eight milestones, each one a Claude Code session. Do them in order. Commit and test on your iPhone after each one before starting the next. Start every session with: *"Read SPEC.md first."*

**Skills:** each prompt names the skills to load. Type `/` in Claude Code to check they're listed; copy any missing ones into `.claude/skills/` in the repo.

| Skill | Role | Milestones |
| --- | --- | --- |
| be-a-good-boy | Small, careful changes; define "done" before coding | All |
| impeccable | Main design skill: writes DESIGN.md, critiques and polishes screens | M0, M2, M3, M8 |
| motion-design | Spring animations for ticks, tiles, rows | M2, M3 |
| dataviz | Range bars, energy ring, Trends charts | M3, M7 |
| ui-ux-pro-max | Final accessibility and usability audit only | M8 |

Don't load frontend-design alongside impeccable: they overlap and give conflicting design direction.

### M0 — Skeleton + deploy

```
Use the be-a-good-boy and impeccable skills. Scaffold a Vite + React + TypeScript + Tailwind PWA called "nutri" using vite-plugin-pwa. Add a bottom tab bar (Diary, Trends, Body, Settings) with placeholder screens, an app icon, and a GitHub Actions workflow that deploys to GitHub Pages on push to main. Set the Vite base path for Pages. Then set up the design system from the "UI direction" section of SPEC.md: src/styles/tokens.css with light and dark colour variables (paper, ink, hairline, accent, amber L flag, red H flag) mapped into Tailwind; system-ui for text and ui-monospace with tabular-nums for numbers; small-caps section headers. Install Motion and Vaul. Make the tab bar safe-area aware, add viewport-fit=cover, and add a /styleguide route that shows every token, the type scale, and one sample lab-result row (name, value, unit, reference-range bar, flag). Use impeccable to write DESIGN.md capturing this design system, and follow it in every later milestone.
```

Done when: the Pages URL opens on your iPhone, Share → Add to Home Screen works, and it launches full-screen.

### M1 — Food data pipeline

```
Use the be-a-good-boy skill. Write scripts/build-usda.ts that reads the USDA FoodData Central SR Legacy and Foundation CSVs from data-raw/ and outputs public/data/usda.json: [{id, name, per100g, servings}] limited to the nutrient IDs listed in SPEC.md, with null for missing values. Add scripts/build-sgfoodid.ts for the SG FoodID download in the same shape. Keep the output gzipped under 3 MB. Add Vitest tests for the parsing.
```

Done when: the JSON loads in the browser and a spot check (e.g. raw banana) matches the FoodData Central website. You download the raw files into `data-raw/` yourself (gitignored).

### M2 — Search + diary

```
Use the be-a-good-boy, impeccable and motion-design skills, and follow DESIGN.md. Add Dexie with the tables in SPEC.md. Load the bundled foods into MiniSearch. Build the Diary screen: date bar, meals, add-food search sheet with Recent tab, amount sheet with serving picker and grams, edit and delete. Snapshot nutrients into each diary entry. Follow the UI direction in SPEC.md: a lab-report header at the top of the Diary (date, 'Specimen: daily intake', name, last-logged time, report number); meal sections with small-caps headers and hairline rules; diary rows with monospace tabular numbers. Use Vaul bottom sheets for search and amount, with drag-to-dismiss and the background scaling back. Add swipe-left-to-delete and swipe-to-change-day on the date bar, Motion layout animations when rows are added or removed, a collapsing large title, and a 0.97 press scale on tappable rows. Respect prefers-reduced-motion. When done, run an impeccable critique of the Diary screen and fix the material issues it finds.
```

Done when: you can log a full day in under 2 minutes and it survives closing the app.

### M3 — Targets + nutrient panel

```
Use the be-a-good-boy, impeccable, motion-design and dataviz skills, and follow DESIGN.md. Add the Settings profile and a DRI table (RDA/AI and UL by age and sex) for the tracked nutrients. Build the summary card (energy ring, macro bars) and the nutrient panel with % of target, colour states, and data-coverage notes. Allow per-nutrient target overrides. Style the nutrient panel as a lab report: rows of name, monospace value and unit, a thin reference-range bar (shaded band from target to upper limit, a tick for intake), and an L flag in amber or H flag in red only when out of range. In-range values stay plain ink. Add a toggle to a periodic-table grid of element-style tiles (symbol, % of target, tile fills toward target). Animate range ticks and tile fills with Motion springs when the totals change. When done, run an impeccable critique of the nutrient panel and grid and fix the material issues it finds.
```

Done when: the totals for a test day match a hand calculation.

### M4 — Custom foods + recipes

```
Use the be-a-good-boy skill and follow DESIGN.md. Add a custom food form (per-100 g or per-serving entry, converted to per-100 g) and a recipe builder that sums ingredients and divides by cooked weight or servings. Both should appear in search.
```

Done when: a home-cooked recipe logs correctly by servings.

### M5 — Barcode

```
Use the be-a-good-boy skill and follow DESIGN.md. Add barcode scanning with @zxing/browser using the rear camera. Look up the local cache first, then the Open Food Facts v2 product API. Map nutriments to our nutrient IDs and cache the result in customFoods. If not found, open the custom food form with the barcode prefilled.
```

Done when: three snacks from your fridge scan and log, including one Singapore product.

### M6 — Body metrics + energy

```
Use the be-a-good-boy skill and follow DESIGN.md. Build the Body screen: daily weight, exercise entries with a MET list, and the Mifflin–St Jeor energy target with activity factor and goal adjustment. Feed the target into the Diary energy ring.
```

### M7 — Trends

```
Use the be-a-good-boy and dataviz skills, and follow DESIGN.md. Build the Trends screen with Recharts: 7/30/90-day range, nutrient vs target line, weight with 7-day moving average, energy in vs out, and a 'consistently low' nutrients list. Match the lab-report look: hairline axes, monospace tabular tick labels, the target-to-upper-limit range drawn as a shaded band, colour only for L/H states, and the range picker as an iOS-style segmented control.
```

### M8 — Backup + polish

```
Use the be-a-good-boy skill. Add JSON export (via the iOS share sheet) and import with a confirm dialog. Call navigator.storage.persist(). Add the SG FoodID attribution on an About screen. Use the ui-ux-pro-max skill to audit every screen against the UI direction in SPEC.md: no raw hex values outside tokens.css, 44 pt tap targets, 16 px+ inputs, safe-area insets, dark mode, reduced motion, and numbers aligned in tabular monospace. Fix what it finds, then run an impeccable polish pass and update DESIGN.md to match what shipped.
```

Done when: you export, delete the app, reinstall it, import, and everything is back.

## v2 milestones

v1 (M0–M8) is live. These are the next features, in suggested order. Same rules as before: one milestone per Claude Code session, test on the iPhone before starting the next. Tell Claude Code: *"Pull main, read SPEC.md and do M10."*

| # | Feature | Status |
| --- | --- | --- |
| M9 | Estimates for missing nutrients (`~` instead of ND) | Done (PR #11) |
| M10 | Smart scale import via Apple Health + Shortcut | Built (test on the iPhone with your Shortcut) |
| M11 | Trend weight + measured maintenance calories | Built (check after 3–4 weeks of logging) |
| M12 | Weekly cumulative report + insights | Built (check the Monday sheet) |
| M13 | Picture log | Built (try the camera on the iPhone) |
| M14 | AI food recognition from photos | Built (try a real hawker photo with your key) |
| M15 | Supplements | Built (add your own from their labels) |
| — | Gap-filling: values instead of ND | Built (check a day with a custom or OFF food) |
| M16 | Protein g/kg, activity level and exercise logging fixes | Built (pick your g/kg; log a ride from your watch) |
| M17 | Fuller nutrient panel (copper, selenium, choline, fat breakdown, caffeine…) | Built (check a day with eggs, salmon and a kopi) |
| M18 | Holiday mode | Built (try a test holiday, then check the Welcome back sheet) |

### M9 — Estimates for missing nutrients (done)

SG FoodID dishes list mostly macros, so one hawker meal used to blank most vitamin rows as ND. Missing values are now estimated at build time (dish → USDA ingredient recipes for common dishes, food-group medians for the rest), shown with `~`, and never overwrite measured values.

### M10 — Smart scale import (via Apple Health)

The Xiaomi app syncs to Apple Health, and a web app can't read Health directly, so an iOS Shortcut bridges the gap. It writes your readings to a CSV in a format we define, and nutri imports that file.

**Check first:** open the Health app → Browse → Body Measurements. Confirm **Weight** and **Body Fat Percentage** both have recent readings from your scale's app. Health has no fields for visceral fat, water % or bone mass, so those don't come through. If Body Fat Percentage is missing, tell Claude Code to import weight only.

**What nutri does with the file** (`src/scale.ts`): rows are parsed tolerantly (kg or lb; body fat as 0.182 or 18.2; `+0800` or `+08:00` offsets; header, blank lines, unknown types and unreadable rows skipped; identical readings counted once). Each Singapore day keeps its earliest weight and the body fat reading closest in time to it that same day. Only days with no weight yet are added; a day that already has a different, hand-entered weight is listed in the preview and kept unless you choose "Use the scale". Exercise on a day is never touched.

**Build the Shortcut once** (Shortcuts app → +, name it "nutri scale export"):

1. **Text** → type `date,type,value,unit`
2. **Add to Variable** → name it `rows`
3. **Find Health Samples** → Type: **Weight**; Start Date is in the last **90 days**; sort by Start Date, oldest first
4. **Repeat with Each** (on those samples), inside it:
   - **Format Date** → Repeat Item's **Start Date**, format **ISO 8601**, include time
   - **Text** → `[Formatted Date],weight,[Repeat Item Value],[Repeat Item Unit]`
   - **Add to Variable** → `rows`
5. Repeat steps 3–4 with Type: **Body Fat Percentage** and `bodyfat` instead of `weight`.
6. **Combine Text** → `rows`, separator **New Lines**
7. Either:
   - **Copy to Clipboard** (simplest): then in nutri, Settings → **Paste from Health**. nutri reads the clipboard only when you tap that row (iOS asks you to allow the paste). If the clipboard is empty or isn't in this format, nutri says to run the Shortcut first.
   - or **Save File** → turn off "Ask Where to Save", path `nutri/scale.csv` (in iCloud Drive → Shortcuts), **Overwrite If File Exists** on. Then in nutri, Settings → **Import scale data** → pick `scale.csv`. Optional: Shortcuts → Automation → **Time of Day**, Sunday 9 pm, run "nutri scale export", so the file is always fresh.

Run it and check the output looks like `2026-12-03T07:12:00+08:00,weight,68.4,kg` (paste it into Notes, or open the file in Files). Both ways open the same preview sheet.

```
Use the be-a-good-boy skill and follow DESIGN.md.

Add an import for scale readings exported from Apple Health by the iOS Shortcut described in SPEC.md (M10).
1. Format: CSV with header date,type,value,unit. date is ISO 8601 with offset. type is "weight" or "bodyfat". Be tolerant: weight may be in kg or lb (convert lb to kg); body fat may come as a fraction (0.182) or a percent (18.2), so normalise to percent; ignore unknown types and blank lines.
2. Settings → "Import scale data": pick the .csv with a file input, parse it, show a preview sheet (readings found, date range, days already present, duplicates skipped), confirm to save.
3. Store one reading per day in bodyLog, using Asia/Singapore dates: the earliest (morning) weight, and the body fat reading closest to that weight's time. Add an optional bodyFatPct field with a Dexie version bump. Re-importing the same or a newer file must only add new days. Never overwrite a manually entered weight without asking.
4. Body screen: add a body fat % field next to weight for manual entry, and show the latest weight, body fat %, fat mass (weight × fat %) and lean mass in the lab-report row style.
5. Bump the backup schemaVersion; old backups must still import.
6. Vitest with made-up fixtures: lb→kg, fraction→percent, earliest-per-day in SGT, pairing body fat with weight, dedupe on re-import, migration.
Do not commit any real health data.
```

Done when: importing the same file twice adds nothing, and a newer export adds only the new days.

**Weigh-in banner** (added after M15; `src/weighIn.ts`, `WeighInBanner` in `Diary.tsx`): while today (Asia/Singapore date) has no weight in `bodyLog`, the top of the Diary shows "No weigh-in today." with **Paste from Health** (the same flow and preview sheet as Settings, via `useScaleImport`) and an × to dismiss. A dismissal or a successful import hides it for the rest of that day, even if the import had no reading for today; the day is kept in `localStorage` on this device only (not in backups). It looks again when the app returns from the background. The clipboard is read only on the button's tap.

### M11 — Trend weight + measured maintenance

```
Use the be-a-good-boy and dataviz skills, and follow DESIGN.md.

1. Trend weight: a 7-day exponentially weighted average of logged weights. Use it (not the single latest weigh-in) for BMR and exercise kcal.
2. Body screen, a "Body composition" report block: trend weight, weekly rate (linear fit over the last 28 days), and change over 4 weeks split into fat mass and lean mass when body fat % exists.
3. Measured maintenance (adaptive TDEE): over the last 14–28 days, average logged intake − (change in trend weight × 7700 kcal/kg ÷ days). Show it only when ≥80% of days have food logged and there are ≥10 weigh-ins; otherwise say how many more days are needed.
4. Settings toggle "Use measured maintenance": when on, the energy target uses measured maintenance ± goal instead of Mifflin–St Jeor × activity. Fall back to the formula when there's not enough data. Show both numbers side by side.
5. Trends: trend weight line over raw weigh-in dots; fat and lean mass lines when available.
6. Vitest: trend smoothing, the TDEE maths on a synthetic month, and the data-sufficiency rules.
```

Done when: after 3–4 weeks of logging, Body shows a measured maintenance number and it's within a few hundred kcal of the formula.

**As built** (`src/weight.ts`):
- **Trend weight** weights each weigh-in by 0.75^(days old) (α = 2 ÷ (7 + 1)) over every weigh-in on or before the day, so missed days need no filling. It drives BMR, exercise kcal and the protein target everywhere (Body, Diary, Settings, Trends). Days before the first weigh-in use that first weigh-in.
- **Weekly rate:** least-squares slope of the weigh-ins in the last 28 days × 7. It needs readings at least a week apart.
- **4-week change:** trend today − trend 28 days earlier, for weight and for fat and lean mass (each a trend of weight × body fat % on days with both). It needs a reading from 28 days back.
- **Measured maintenance for a day** uses the days before it, since today is still in progress. The window is up to 28 days ending yesterday, and starts no earlier than the first weigh-in so the trend at its start is real. The value is mean intake on logged days − (trend at end − trend at start) × 7700 ÷ window days. It needs a window of ≥14 days, food logged on ≥80% of them and ≥10 weigh-ins. Otherwise it gives "about N more days", assuming food and a weigh-in every coming day.
- **With the toggle on and enough data:** target = measured maintenance ± goal. Logged exercise is not added, because measured maintenance already includes your usual exercise. Trends' daily targets follow the same rule. Energy out on Trends stays the formula.

### M12 — Weekly report

```
Use the be-a-good-boy, impeccable and dataviz skills, and follow DESIGN.md.

Add a weekly summary report (Mon–Sun, Asia/Singapore).

Page 1 — Weekly cumulative report, in the existing lab-report style:
- Columns: ANALYTES | Mon … Sun | WK AVG | UNITS | REF. RANGES. Flag (* + L/H) the weekly average only.
- Day cells with ND or "~" estimates follow the same rules as the daily report.
- An "Interpretation" line at the bottom, generated from rules (not AI): nutrients persistently low/high on ≥4 of 7 days, and the number of days logged.
- On a phone, scroll the day columns horizontally while keeping ANALYTES fixed.

Page 2 — Insights, each computed from logs and shown only when the data supports it:
- Top 3 food contributors for the most out-of-range nutrient (% of weekly total)
- "Unsung hero": the food with the highest share of nutrients relative to its share of kcal
- Counts: drinks/kopi, hawker (SG FoodID) vs home/custom meals, new foods first logged this week
- Weekend vs weekday average kcal; protein split by meal; latest logged food time
- Best day (most nutrients in range); changes vs last week (top 2 up, top 2 down)
- Logging streak
- When M10/M11 exist: trend weight change and fat/lean split for the week
Each insight states its basis when the week is incomplete ("based on 5 of 7 days"). Neutral wording, no judgements.

Behaviour: show the report as a sheet on the first app open each Monday for the previous week; keep past reports under Trends → Weekly reports. Add a Share button that renders the report to a PNG and opens the iOS share sheet.

Vitest: week boundaries in Asia/Singapore, contributor percentages sum correctly, insights hidden when data is too thin.
```

Done when: the Monday sheet appears once, past weeks are browsable, and Share produces a readable image.

**As built** (`src/weekly.ts`, `src/components/WeeklyReport.tsx`):
- **Weeks** run Mon–Sun on Singapore dates (`sgtToday`); the week turns at midnight SGT.
- **Day cells** use the daily report's rules (`analyte`): "~" for estimates or a food without data, "ND" when no food that day had a value, and blank for a day with nothing logged.
- **WK AVG** is the mean over logged days. It averages the logged days that have a value, with "~" when any day used an estimate or had none, and is ND only when no logged day has a value. It is flagged against the week's daily ranges averaged; energy is shown against the averaged target.
- **Interpretation** lists nutrients below or above range on ≥4 days, then "N of 7 days logged".
- **Insights** that come from food logs need ≥3 logged days, and say "Based on N of 7 days" when fewer than 7 are logged. Each one also has its own rule:
  - **Top sources:** the most out-of-range nutrient (by distance from the bound it crossed) and its top 3 foods, as % of the weekly total. Shares under 0.5 % show as "< 1 %".
  - **Unsung hero:** among ≥3 foods, the one whose average share of vitamins, minerals and fibre is ≥1.5× its share of kcal. Foods under 2 % of kcal don't count.
  - **What was logged:**
    - Drinks are counted by name keyword: kopi, teh, coffee, tea, milo, juice, soda, drink, latte, beverage, bubble tea, smoothie, beer, wine.
    - Hawker dishes are `sg:` foods; home and custom foods are `custom:` and `recipe:`.
    - New foods are those never logged before the week.
  - **Weekdays and weekend:** shown when the week has at least one of each.
  - **Protein by meal.**
  - **Latest food logged:** the latest clock time, ignoring backfills (an entry logged more than 4 hours after its day ended).
  - **Best day:** the most nutrients in range, shown when at least one is in range.
  - **Compared with last week:** top 2 up and top 2 down, by daily average, when last week also has ≥3 days.
- **Logging streak** (≥2 days, up to the week's last day) and **Trend weight** (trend at Sunday vs the Sunday before, with the fat and lean split) don't depend on food days.
- **The sheet** shows on the first open of a new week (usually Monday) for the week just ended, once, and only if that week has food logged. `settings.weeklyReportShownFor` stores its Monday.
- **Trends → Weekly reports** lists weeks with food logged, newest first, including this week so far. A week opens at `#/week/YYYY-MM-DD`.
- **Share** renders both pages flat (no scroll, light theme, as wide as the table) to a 2× PNG with html-to-image, then opens the iOS share sheet (a download elsewhere). If iOS refuses because preparing took too long, the button becomes "Share image" and the next tap shares at once.

### M13 — Picture log

```
Use the be-a-good-boy skill and follow DESIGN.md.

1. Let any diary entry have a photo: a camera button in the amount sheet using <input type="file" accept="image/*" capture="environment">, plus "choose from library".
2. Resize on the phone to max 1280 px, JPEG ~0.75 quality (~200 KB), and store blobs in a new Dexie table photos {id, diaryId, date, blob, createdAt}. Make a 160 px thumbnail too.
3. Diary: show thumbnails on rows; tap opens full screen with swipe between the day's photos. Add a day gallery view.
4. Settings: show storage used by photos and a "delete photos older than N months" option (confirm first).
5. Backups become a .zip (JSZip): data.json + photos/. Import must accept both the new zip and old .json backups.
6. Vitest: resize keeps aspect ratio, zip backup round-trips with photos.
```

Done when: a photo survives closing the app and a full backup → reinstall → import round trip.

**As built** (`src/photos.ts`, `src/components/PhotoField.tsx`, `src/components/PhotoViewer.tsx`, `src/backup.ts`):
- **Several photos per entry.** The amount sheet (adding or editing a diary entry, not recipe ingredients) has a Photos section: "Take photo" (`capture="environment"`, one at a time) and "Choose from library" (can pick several). Each photo shows as a thumbnail with a ✕ to remove it. Photos are saved with the entry, so closing the sheet without saving discards the changes.
- **Resize:** the browser decodes the file (applying the camera's orientation), then a canvas draws it at ≤1280 px on the long side (never scaled up) and at ≤160 px, both JPEG at 0.75. A real phone photo should land near 200 KB; that's still to be checked on the iPhone (the test images were simple drawings, ~20 KB).
- **Diary:** a row with photos shows the first one's thumbnail at the left (44 pt), with a count in the corner when there are more; tapping it opens the viewer at that entry's first photo, tapping the rest of the row still edits. Below the meals, "Photos of the day  N ›" opens the day gallery (a 3-column grid). The viewer is full screen on black, swipes sideways between all the day's photos in diary order (meal, then time logged, then order added), shows "2 of 5", the food and the meal, and closes with ✕ or Escape.
- **Copy to today** copies entries without their photos.
- **Settings → Photos:** storage used ("4.2 MB · 21 photos") and "Delete photos older than" 3 / 6 / 12 months. The button names what would go ("Delete 8 photos (1.6 MB)…") and opens a confirmation sheet; the diary entries stay. "Older than N months" goes by the diary date.
- **Backups** are `nutri-backup-YYYY-MM-DD.zip`. Photos are stored in the zip uncompressed (JPEGs don't shrink); data.json is deflated. Restore reads a zip or an old `.json` and tells the two apart by the zip's "PK" header; the confirmation counts the photos too.

### M14 — AI food recognition (optional)

Costs a little per photo (billed separately from any Claude subscription) and needs your own API key. Only build this if the picture log shows you'd use it.

```
Use the be-a-good-boy skill and follow DESIGN.md.

1. Settings → "Food recognition": off by default. The user pastes their own Anthropic API key; store it only in IndexedDB on the device. Never put a key in the code or repo. Show a note that each photo costs a small API fee.
2. From a diary photo, send the resized image to the Anthropic Messages API directly from the browser (header anthropic-dangerous-direct-browser-access: true). Ask for JSON only: up to 3 guesses, each {dishName, components[], estimatedGrams, confidence}.
3. Prefer real foods: map each guess to real foods with MiniSearch over the bundled database (SG FoodID first for hawker dishes), and show the matches in the amount sheet with grams prefilled. The user confirms or edits before anything is logged.
4. Fail gracefully offline or on API errors: fall back to normal search with the photo attached.
5. Vitest: JSON parsing of model output, mapping guesses to foods, the key never appears in exported backups.
```

Done when: a photo of a common hawker dish suggests the right SG FoodID food in the top 3, and nothing is logged without your confirmation.

**As built** (`src/recognize.ts`, `src/components/IdentifyStep.tsx`, `src/components/FoodRecognition.tsx`):
- **Settings → Food recognition:** off by default. With it on: a password field to paste the key (then shown masked, "sk-ant-…wxyz", with Remove), a model choice (Opus 5.5, the default, or Haiku 5.5: cheaper, less accurate) and a footnote on the per-photo fee. The key lives in the Dexie `secrets` table, outside the backup's tables, so no backup contains it and restoring one keeps it.
- **Two ways in:**
  1. A camera button beside search in Add food. iOS offers Take Photo or Photo Library.
  2. "Identify food from photo" under the photos in the amount sheet, adding or editing. With several photos, it uses the first.
- **The request:** the official SDK (`@anthropic-ai/sdk`, loaded only when used) calls the Messages API from the browser with `dangerouslyAllowBrowser` (which sends `anthropic-dangerous-direct-browser-access: true`). It sends the resized 1280 px JPEG, asks for up to 3 guesses `{dishName, components[], estimatedGrams, confidence}` under a JSON schema (structured outputs), at low effort. On Opus 5.5 it also sets `fallbacks: "default"`, so a declined request is re-run on a fallback model in the same call. One request per photo; going back and forth doesn't ask again.
- **Matching:** the reply is parsed defensively (malformed guesses dropped, grams clamped to 0–3000, at most 3). Every guess is shown, even one with no matching food, so it can still be estimated. Each guess searches the bundled MiniSearch index for the dish name, then its components if that finds nothing. Of the top 10 hits, foods whose usual serving fits the portion come first (a 3 g laksa leaf isn't a 650 g bowl), then SG FoodID ahead of others; 3 foods per guess, no food twice. A picked food brings its own nutrients.
- **Let Claude estimate** (`src/estimate.ts`, `src/components/EstimateStep.tsx`): an accent row under each guess. On tap, a second request sends the photo, the dish name and the guessed grams, at medium effort, under a JSON schema: `{ingredients: [{name, grams, kcal, protein, carbs, fat, fibre}]}`, the nutrients for those grams, the grams adding up to the guessed weight (or Claude's own estimate of it when there is none), at most 12. The reply is parsed defensively (malformed ingredients dropped, negatives to 0) and, if the grams don't add up, rescaled to the guessed weight with each ingredient's nutrients per gram kept. One request per photo and dish; a failure shows the reason with Try again.
  - **Editing:** each ingredient's grams are editable; its kcal and the totals (weight, energy, protein, carbs, fat, fibre) follow live, per gram. An ingredient set to 0 g is left out.
  - **Saving:** a reusable custom food (`customFoods`, id `claude:…`, source `claude`, labelled "Claude estimate"), named after the dish, one serving "1 portion" = the total weight. Claude's five nutrients are its own values (`per100g`). Every other nutrient is gap-filled per ingredient, by the ingredient's name, scaled per kcal as in Gap-filling, summed over the ingredients and stored as `est100g` (so it prints with "~"). Then the amount step opens with the whole portion in grams and the photo attached; nothing is logged until Add. Claude-estimate foods appear in Search → Custom without an Edit button (the custom food form would drop their estimates).
  - **Tagged:** the diary row's amount line ends "· Claude estimate"; the lab report marks every analyte a Claude-estimated entry adds a value to with "‡" and a footer line naming the dishes; its breakdown sheet labels those values "Claude estimate" rather than measured.
- **Confirming:** tapping a food opens the amount sheet with the estimated grams filled in (unit: grams) and the photo attached. Nothing is written until Add or Save. Editing an entry this way replaces its food.
- **Failures** (offline, a refused key, the service busy, a decline, a bad reply) go to search with a one-line reason and the photo kept for whatever food you pick. No food in the photo, or no database match, says so and offers search.

### M15 — Supplements

Supplements were a "later idea": logged as custom foods, they mixed into food search and hid where a high vitamin total came from.

**Agreed design:**
- **Logged like food:** a Supplements section on the Diary, after Snacks, with "+ Add supplement". It searches your own supplements and asks for an amount (number of tablets) each time.
- **In totals, marked:** report totals include supplements, so an H flag still catches a high total. Each nutrient that includes supplements gets a † and a footer line splitting it, e.g. "Vitamin D 3.1 µg from food + 25.0 µg from supplements".

**As built** (`src/supplements.ts`, `src/components/SupplementForm.tsx`):
- **A supplement** is entered as on its label: name, unit (tablet, capsule, softgel, scoop, drop…; default tablet) and what one unit contains. Vitamins, minerals and omega-3 first; energy and macros under "More nutrients" (for protein powder). Hints: vitamin D 40 IU = 1 µg; folate is µg DFE (folic acid × 1.7). Blank nutrients count as none (0, not ND), so a supplement never turns a day's total into ND. Saved needs a name and one value.
- **Stored** in `customFoods` with `source: 'supplement'` and one serving "1 <unit>" of a nominal 1 g, so diary entries, recipes code, backups and Copy to today need no new table or schema version. Diary entries use `meal: 'supplements'`.
- **Kept apart from food:** Add food never lists supplements (search, Recent, My foods); Add supplement lists only supplements, with New supplement and Edit. Amounts are in units only ("2 tablets"); kcal shows only for a supplement with energy. Weekly insights don't count supplements as foods.
- **Reports:** the lab report and the weekly report (daily averages) mark supplemented nutrients with † and list food vs supplement amounts in the footer.
- **Supplement-only upper limits:** the DRI ULs for magnesium (350 mg), niacin (35 mg), vitamin E (1,000 mg) and folic acid (1,000 µg = 1,700 µg DFE) cover supplements only, so food totals are never flagged against them (see `targets.ts`). With M15 the supplement share is checked against them (`SUPPLEMENT_UL`): over it, the footer line is in ink with "above the 35 mg upper limit for supplements" in bold.

### Gap-filling: values instead of ND (after M15)

The report printed "ND (x/y)" whenever any logged food lacked a nutrient, which hid useful totals. Now a value is almost always shown.

1. **Supplements:** an unlisted nutrient is 0, not missing (M15). The same goes for a custom food where you typed 0; a blank stays missing.
2. **Runtime gap-filling** (`src/gapfill.ts`) for foods without build-time estimates: custom foods, Open Food Facts products, recipes and USDA items (SG FoodID keeps its M9 estimates). For each nutrient the food has neither measured nor estimated:
   - from the closest bundled food that has it: MiniSearch on the food's name, where a close match contains every word (fuzzy for long words), at least 20 kcal per 100 g, not the food itself; the first of the top 5 with a value. Scaled per kcal: value ÷ match kcal × food kcal.
   - otherwise from the M9 food-group median (per kcal) of the nearest bundled food (any word matching), or of all USDA foods if nothing is near. `public/data/groups.json` holds the medians and each bundled food's group (`npm run data:groups`, after data:usda and data:sg; `scripts/food-groups.ts` holds M9's group mapping).
   - nothing for energy itself, nothing for a food with no energy, and never over a measured value.
   The estimates are stored on the diary entry's `estimated` field at log time, like SG FoodID estimates.
3. **Report:** always the sum of measured and estimated values, with "~" if it includes an estimate or a food with no value at all. ND only when no food has any value. The weekly report follows suit: WK AVG averages the days with a value.
4. **Breakdown sheet:** tapping a lab report row shows each food's contribution, marked measured, estimated or no data. It adds up to the printed total.
5. **Footnote:** "~ includes estimated values or foods with no data; tap a row for details."
6. **Backfill** (`src/backfill.ts`): once, on app start, entries with no estimates get them from their own snapshot (not today's version of the food). Then `settings.estimatesBackfilled` is set; restoring an older backup runs it again on the next open.

Limits: recipes still sum only their ingredients' values, so an ingredient with no data adds nothing before the recipe's own gaps are filled. Estimates borrow a similar food's ratios per kcal, so a fortified product (such as a malt drink with added vitamins) is only as good as its closest match.

### M16 — Protein g/kg, activity level and exercise logging fixes

Four related problems with how nutri sets targets for someone who trains:

- **Protein** uses the RDA, 0.8 g/kg: a minimum for sedentary adults, not a goal for someone who trains. Endurance athletes are usually advised around 1.2–1.6 g/kg.
- **Activity level double counts workouts.** The levels are described as "exercise 3–5 days a week" and so on, but logged exercise is also added on top. Picking "Moderate" because you ride and then logging the rides counts that training twice (roughly +600 kcal/day too high).
- **Cycling is undercounted.** There are only two cycling options (4.0 and 6.8 MET), while road riding at training pace is 8–12+ MET in the Compendium. There is no way to enter the calories a watch or bike computer reports.
- **MET entries slightly overcount.** MET includes resting burn, which the baseline already covers, so each hour adds about 1 MET too much.

```
Use the be-a-good-boy skill and follow DESIGN.md.

Protein
1. Settings → Targets: add "Protein" with a choice of g per kg body weight, presets 0.8 (RDA, default), 1.2, 1.4, 1.6, 2.0 and a custom value (0.6–2.5, step 0.1). Target = choice × trend weight (or latest weight), rounded to the nearest gram. Show the resulting grams beside the choice. Store it in settings as proteinPerKg; an explicit protein override in targetOverrides still wins.
2. Lab report footer: show the basis, e.g. "Protein target: 1.4 g/kg × 70.1 kg".

Activity level
3. Relabel the levels to describe daily life excluding logged workouts (multipliers unchanged): Sedentary "mostly sitting (desk, study)", Light "on your feet some of the day", Moderate "on your feet most of the day", Active "physical job or duty", Very active "heavy physical work". Under the picker: "Don't count workouts here. Log them on the Body screen."
4. One-time notice for existing users whose level is Moderate or higher and who have logged exercise in the last 14 days: "Your activity level may already include your workouts. Since you log them, Sedentary or Light is probably right." with a button to change it.

Exercise log (Body screen)
5. Add "Enter kcal directly" next to the activity picker (name + minutes + kcal), for calories from a watch or bike computer. Store as entered.
6. Replace the two cycling entries with Compendium tiers: Cycling, leisurely <16 km/h (4.0); 16–19 km/h (6.8); 20–22 km/h (8.0); 23–25 km/h (10.0); 26–30 km/h (12.0); >30 km/h / racing (15.8); Indoor trainer, moderate (6.8); Indoor trainer, vigorous (8.8). Keep old entries' stored kcal unchanged.
7. Use net MET for MET-based entries: kcal = (MET − 1) × kg × hours, since resting burn is already in the baseline. Update the formula line under the form.

Measured maintenance
8. When measured maintenance is on, grey out the activity level with a note. Instead of ignoring logged exercise, spread it: baseline = measured maintenance − average daily logged exercise over the same window; daily target = baseline + that day's logged exercise ± goal. Ride days get more, rest days less, and the weekly total still matches measured maintenance. Explain this in the Body screen's formula line.

Tests (Vitest)
9. g/kg target follows weight; an override still wins; labels changed without changing multipliers; net MET formula; direct-kcal entries stored as entered; in measured mode, a week's targets sum to 7 × measured maintenance ± goal.
Update this section's status in SPEC.md when done.
```

Done when: 1.4 g/kg at 70 kg shows a 98 g protein target; the activity picker says not to count workouts; a ride can be logged with the kcal from your watch; and with measured maintenance on, a ride day's target is higher than a rest day's.

**Status: built.** As built:
- **Protein:** Settings → Targets opens with a Protein section: presets 0.8 (RDA, default), 1.2, 1.4, 1.6, 2.0 and Custom (0.6–2.5, rounded to 0.1), each showing its grams at today's weight (trend weight, else first weigh-in, else the profile weight, as everywhere). `settings.proteinPerKg`; an override in `targetOverrides` still wins. The lab report footer says "Protein target: 1.4 g/kg × 70.1 kg." when g/kg sets it.
- **Activity level:** relabelled as specified (multipliers unchanged), with "Don't count workouts here. Log them on the Body screen." under the picker. With measured maintenance in use, the picker is disabled and the note says it isn't used.
- **Notice:** shown once at the top of the Body screen (Moderate or higher, exercise in the last 14 days), with ✕ and "Change activity level" (to Settings); either sets `settings.activityNoticeShown`.
- **Exercise:** the add sheet has Pick an activity / Enter kcal directly. Direct entries (name, minutes, kcal) are stored as entered; the hint asks for a watch's active calories, since resting burn is in the baseline. Cycling is in the eight Compendium tiers; old entries keep their stored kcal. MET entries use (MET − 1) × kg × hours.
- **Measured maintenance:** `exerciseBaseline` (src/weight.ts) takes the average daily logged exercise over measured maintenance's window off it; a day's target = baseline + that day's exercise ± goal, on the Diary, Body, Trends and the weekly report. The Body screen shows the lines and explains the spread; Settings shows the baseline before the day's exercise.

### M17 — Fuller nutrient panel

USDA FoodData Central has more nutrients than nutri tracks; `build-usda.ts` keeps only the original set. Add the ones with good data coverage, and leave out those USDA barely covers.

**Add** (targets for men 19–50, US DRIs unless noted):

| Nutrient | USDA ID | Target |
| --- | --- | --- |
| Copper | 1098 | 900 µg (UL 10,000) |
| Manganese | 1101 | 2.3 mg (UL 11) |
| Selenium | 1103 | 55 µg (UL 400) |
| Pantothenic acid (B5) | 1170 | 5 mg |
| Choline | 1180 | 550 mg (UL 3,500) |
| Trans fat | 1257 | as low as possible: no target, flag any value ≥ 2 g |
| Monounsaturated fat | 1292 | shown, no target |
| Polyunsaturated fat | 1293 | shown, no target |
| Omega-6 (linoleic acid, 18:2) | 1269 | 17 g (AI) |
| EPA + DHA | 1278 + 1272 | 250 mg (shown as "≥ 250"; common guidance, not a DRI) |
| Caffeine | 1057 | < 400 mg (general safe limit for adults) |
| Alcohol | 1018 | shown, no target |
| Water (from food) | 1051 | shown, no target |

**Leave out:** biotin, iodine, chromium, molybdenum (USDA has almost no data, so they'd be ND or a guess nearly every day), and amino acids (more detail than needed day to day).

```
Use the be-a-good-boy skill and follow DESIGN.md.

Add the nutrients in the M17 table of SPEC.md.
1. Data: extend build-usda.ts (and FNDDS if present) to keep these IDs; rebuild public/data. Extend the SG estimation step (sg-recipes + food-group medians) so SG dishes get "~" values for them too. Keep the bundle size in check (report the before/after gzipped size).
2. Targets: add the ranges in the table to targets.ts with comments citing the source. Nutrients marked "shown, no target" get no range and no flag.
3. Lab report: add the new minerals and vitamins to their sections; add a LIPIDS section (trans, mono, poly, omega-6, EPA+DHA, with omega-3 moved here) and an OTHER section (caffeine, alcohol, water). Settings → Report: let the user collapse or hide whole sections; remember the choice.
4. Old diary entries: backfill only the new nutrient IDs for entries whose food is bundled (usda:/sg:), from the food data. Never change existing values. Custom foods, OFF products and recipes get the new IDs through the existing gap-filling.
5. Supplements: add fields for selenium, copper, manganese, choline, B5 and EPA+DHA to the supplement form.
6. Open Food Facts mapping: map trans-fat, monounsaturated-fat, polyunsaturated-fat, caffeine, alcohol and the copper/selenium/manganese fields when present.
7. Weekly report and Trends: include the new nutrients automatically wherever the nutrient list is used.
8. Vitest: new IDs parse from USDA CSVs; backfill never overwrites; hidden sections don't affect totals or flags.
Update this section's status in SPEC.md when done.
```

Done when: a day with eggs shows choline, a day with salmon shows EPA+DHA, a kopi shows caffeine, and LIPIDS/OTHER can be collapsed.

**As built** (`src/nutrients.ts`, `src/targets.ts`, `src/backfill.ts`, `src/components/LabReport.tsx`, `scripts/usda.ts`, `scripts/sgfoodid.ts`, `scripts/sg-recipes.json`):
- 13 new nutrients. EPA + DHA is app-only ID 9002 in mg, built from 1278 + 1272 (null when both are missing). Copper is stored in µg, so the FDC mg value is multiplied by 1000. Omega-6 falls back from 1269 to 1316.
- Bundled data grew from about 985 KB to 1,331 KB gzipped (usda.json 687 → 919 KB, sg.json 264 → 375 KB, groups.json 35 → 38 KB). That is +35%, well inside the 3 MB budget.
- SG FoodID gives trans, mono and poly fat, selenium and water directly; omega3EPADHA fills both omega-3 and EPA + DHA. Kopi and teh come from 33 new recipes (coffee, tea, condensed or evaporated milk, sugar), about 33 mg caffeine per 100 g for kopi and 17 mg for teh. Teh halia and teh O limau have no recipe, so they show 0 mg.
- Targets use women's DRIs too (manganese 1.8 mg, choline 425 mg, omega-6 12 g, then 11 g over 50). Trans fat flags at 2 g or more (a strict limit). Mono and poly fat, alcohol and water have no range and never flag.
- Lab report sections: ENERGY & MACRONUTRIENTS, LIPIDS (trans, mono, poly, omega-6, omega-3, EPA + DHA), MINERALS, VITAMINS, OTHER (caffeine, alcohol, water). Tap a section title to collapse it to "8 analytes · 1 out of range". Settings → Report sets each section to Show, Collapse or Hide, and remembers it. Hidden sections leave the daily and weekly reports but still count in every total, flag and insight; the weekly report prints collapsed sections in full.
- A one-time backfill adds only the new IDs to old entries and never changes an existing value: measured from the bundled food for usda:/sg: foods, gap-filled otherwise; supplements get 0.
- Open Food Facts maps trans, mono and poly fat, caffeine, alcohol (% vol × 0.789), copper, selenium and manganese. The supplement form adds selenium, copper, manganese, choline, B5 and EPA + DHA.

### M18 — Holiday mode

Pause tracking for a trip without breaking the numbers. Days you don't log aren't just blank. Measured maintenance would read them as "ate nothing", the weekly report would flag them as low, and the water weight from travel food would look like fat gain. Holiday days have to be skipped by the calculations, not just hidden on screen.

```
Use the be-a-good-boy skill and follow DESIGN.md.

1. Settings → Holiday mode: set a start and end date (or "on until I turn it off"). Store periods in a new holidays table {id, start, end, label?}; include it in backups (bump schemaVersion; old backups still import). Turning it off early sets the end to yesterday.
2. Diary on a holiday day: a quiet banner "Holiday: not tracking" instead of the lab report's flags and the energy ring. Logging still works if wanted (e.g. a photo for the picture log), but nothing is flagged and no targets are shown.
3. Suppress during a holiday: the daily weigh-in banner, the missing-log nudges, and the Monday weekly sheet when the whole week was a holiday.
4. Exclude holiday days from:
   - measured maintenance (both intake and the weight trend window), plus the 4 days after the holiday ends, because water weight from travel food and salt settles over several days;
   - weekly averages, flags, "Interpretation" and insights (state "N holiday days excluded");
   - Trends averages and the "consistently low" list;
   - logging-streak breaks (a holiday pauses the streak, it doesn't reset it).
   Weigh-ins during or right after a holiday are still stored and charted, but drawn as hollow dots and left out of the trend line.
5. Weekly reports and Trends charts: shade holiday days and label them "Holiday".
6. On the first open after a holiday ends: a one-time "Welcome back" sheet with the trip's dates and a reminder that measured maintenance resumes after 4 settling days.
7. Vitest: holiday days excluded from maintenance, averages and the trend fit; streak paused not reset; settling days applied; backup round trip with holidays.
Update this section's status in SPEC.md when done.
```

Done when: a test holiday week leaves measured maintenance unchanged, the weekly report says the days were excluded, and the streak continues afterwards.

**Status: built.** As built (`src/holiday.ts`, `src/components/HolidayMode.tsx`):
- **Settings → Holiday mode:** a start date, then "When I turn it off" or "On a date" (the last day), and an optional label. A start after today schedules it. While one is on: its dates and **Turn off holiday mode**, which ends it yesterday (a holiday that began today, or a scheduled one, is removed). Past holidays are listed with Remove. A holiday entered wholly in the past gets no Welcome back.
- **Skipped days:** holiday days, plus 4 **settling days** after a holiday's last day (`SETTLING_DAYS`) for the weight.
  - **Measured maintenance** closes up the calendar: holiday and settling days are taken out and the days either side joined, as if the trip never happened. Their intake and weigh-ins aren't used, they count as neither logged nor missed, and the window reaches back past them for 28 kept days (`lookback` loads food logs from far enough back). M16's exercise spread uses the same kept days. Tested: a holiday week spliced into a month gives exactly the same result as the month without it.
  - **Trend weight** (Body, Trends, energy targets, the weekly insight) leaves out weigh-ins on holiday and settling days. They are still stored and charted, as hollow dots, with "Holiday or 4 days after: not in trend" in the legend and the Body screen's notes.
- **Diary on a holiday day:** "Holiday: not tracking" instead of the energy ring. Logging still works; the lab report prints results with no targets, ranges or flags. No weigh-in banner while today is a holiday. (There are no other missing-log nudges; the backup reminder stays.)
- **Weekly report:** holiday days are shaded and labelled "Holiday" in the table, their cells shown but never flagged; WK AVG, the L/H day counts, the interpretation and the insights use only the other days. The header says "1 / 7 (6 holiday)", the interpretation ends "6 holiday days excluded.", and insight bases say so too. Trends → Weekly reports lists the holiday days per week. The Monday sheet is skipped when the whole week was a holiday or only holiday days had food.
- **Logging streak:** holiday days neither count nor break it, and it says "paused for N holiday days" when one fell inside the run.
- **Trends:** holiday days are shaded and labelled on every chart (over the target band), left out of the day count, the energy averages and "consistently low", and never flagged.
- **Welcome back:** on the first open after a holiday ends (within 14 days), a sheet once with its dates, saying weigh-ins stay out of the trend until the 4th day after and when measured maintenance resumes. `settings.welcomeBackShownFor` keeps the last holiday's end date. If the Monday sheet is due too, it waits for the next open.

## iPhone gotchas

The biggest risk is losing data, so always use the home-screen app, never the Safari tab, and export backups.

- **Separate storage:** the home-screen app and the same URL opened in a Safari tab keep separate data. Pick the home-screen app and stick to it.
- **Eviction:** Safari can wipe data for websites you haven't opened in 7 days. Home-screen apps are exempt, but call `navigator.storage.persist()` anyway and add a "last backup" reminder after 14 days.
- **Camera needs HTTPS:** the Vite dev server opened from your PC's LAN IP is plain HTTP, so the camera won't start. Test scanning on the GitHub Pages build, or run the dev server with `@vitejs/plugin-basic-ssl`.
- **No BarcodeDetector:** iPhone Safari doesn't support it, which is why the plan uses @zxing/browser. Good lighting and holding the phone about 15 cm away help.
- **Camera permission:** iOS may ask again on each launch of a home-screen app. That's annoying but harmless. Test this early, in M0 or M5.
- **Layout:** add `viewport-fit=cover` and pad with `env(safe-area-inset-bottom)` so the tab bar clears the home indicator. Use 16 px+ input text, or iOS zooms in when a field is focused.
- **Updates:** the service worker caches the app. Use vite-plugin-pwa's prompt mode ("New version — tap to reload") so a deploy doesn't leave you stuck on an old version.

## Open questions and later ideas

- [x] **SG FoodID bulk export:** resolved in M1; 2,690 dishes are bundled.
- [ ] **Target source:** US DRIs (detailed, with upper limits) or HPB's Singapore RDAs (local, fewer nutrients)? The plan uses DRIs. Swap the table in M3 if you prefer HPB's.
- [ ] **Diary portions for hawker food:** log SG dishes per plate by default, since that's how SG FoodID lists them?

Later ideas: an iPad layout, sync via an exported file in iCloud Drive, and nutrient-dense food suggestions for the "consistently low" list. (Photo logging, scale import and the weekly report are now M10–M14 above.)

**Parked: Garmin calories.** Instead of logging exercise by hand, import the watch's all-day Active Energy from Apple Health (Shortcut block: Find Health Samples → Active Energy, Source is Garmin Connect) and switch the target to resting burn × 1.1 + Garmin active energy, dropping the activity factor so nothing is counted twice. Before building: check that indoor rides uploaded to Garmin Connect reach Health without being doubled by the watch. Magene rides only reach Strava, so wear the watch outdoors. Best done after M11, which corrects any consistent watch over- or underestimate.

Sources: [FoodData Central downloads](https://fdc.nal.usda.gov/download-datasets) · [SG FoodID](https://www.hpb.gov.sg/healthy-living/food-and-beverage/sgfoodid/) · [SG FoodID terms of use](https://file.go.gov.sg/termsofuse-hpbsgfoodid.pdf)
