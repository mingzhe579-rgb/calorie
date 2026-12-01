# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + React + TypeScript, Tailwind CSS, vite-plugin-pwa, Dexie (IndexedDB), MiniSearch, @zxing/browser, Recharts, Motion, Vaul, Vitest. Hosted on GitHub Pages and deployed by GitHub Actions on every push to `main`. All of this was chosen in SPEC.md.

## Users

One person: the owner, who lives in Singapore. They install the app from the GitHub Pages URL onto their iPhone home screen and use it several times a day, usually at meals (hawker centres, home, the office), to log what they ate. They also check their nutrient intake against daily targets and track weight and exercise.

## Product Purpose

A personal, Cronometer-style nutrient tracker. It logs food, compares macros and 27 micronutrients against daily targets based on the US Dietary Reference Intakes, and tracks weight and exercise. Success means logging a food takes three taps or fewer, a full day can be logged in under two minutes, and the data survives with no server.

## Positioning

The tracker is built for one person. It runs offline and all data stays on the phone, so there are no accounts or servers. It combines USDA micronutrient data with Singapore SG FoodID local dishes and Open Food Facts barcodes. Each day reads like a blood-test report: values, units, reference ranges, and flags only where intake is out of range.

## Operating Context

- Used one-handed on an iPhone, launched full-screen from the home screen. The same URL opened in a Safari tab keeps separate storage, so the home-screen app is the canonical copy.
- Barcode scanning needs HTTPS (GitHub Pages) and uses the rear camera.
- Four tabs: Diary, Trends, Body, Settings.
- Hawker dishes are often logged per plate.

## Capabilities and Constraints

- Every food is normalised to nutrients per 100 g plus serving sizes. Nutrients are keyed by USDA nutrient ID.
- Missing data is `null`, never `0`. The UI must show "no data" and how much of the day's intake had data for each nutrient.
- Diary entries snapshot nutrient values at log time.
- Data lives in IndexedDB and is protected by JSON export/import and `navigator.storage.persist()`.
- Out of scope for v1: multi-device sync, photo logging, fasting timers, and supplements as their own category.
- Open decisions: DRI vs HPB Singapore RDA targets; whether SG dishes default to per-plate portions; SG FoodID bulk-export availability.

## Brand Commitments

- Name: **nutri**.
- SG FoodID terms require a visible source credit and link (About screen).

## Evidence on Hand

- SPEC.md: the full spec and milestone plan.
- No food data, screenshots or real diary content yet. Demo values in the styleguide are synthetic.

## Product Principles

1. Logging speed comes first: three taps or fewer to log a food.
2. Be honest about data: "no data" is never shown as zero, and coverage is always visible.
3. Flag only what is out of range; in-range values stay quiet.
4. It should feel like a native iPhone app: gestures, sheets, safe areas and touch feedback.
5. The owner's data never leaves their phone unless they export it.

## Accessibility & Inclusion

44 pt minimum tap targets, input text of 16 px or more (prevents iOS zoom), `prefers-reduced-motion` honoured, light and dark modes (follow the system, with a manual Light/Dark/System override), WCAG AA contrast.
