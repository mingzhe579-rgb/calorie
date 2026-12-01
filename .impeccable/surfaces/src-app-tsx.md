---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/screens/Styleguide.tsx"]
---

# App shell + styleguide (M0)

Scope: the app shell (tab bar, placeholder screens) and /styleguide. Visitor mode: Operate.
Audience/job: the owner on iPhone, logging and reading the day's intake. M0 sets up the shell and design system only.
Constraints: SPEC.md "UI direction"; 44 pt targets; safe areas; reduced motion; manual Light/Dark/System override.

## Direction contract

THESIS: Each day reads as a clinical lab report: measured values against reference ranges, with flags only where intake is out of range. It refuses the category default of rings, cards and cheerful colours.

OWN-WORLD: Off-white paper and near-black ink, separated by 1 px hairline rules with no cards or shadows. Labels in system-ui; every number in ui-monospace with tabular-nums; small-caps tracked section headers. Colour carries meaning only: clinical blue for anything tappable, amber L for under target, red H for over the upper limit.

STORY: The owner opens the app, sees today's report, reads the out-of-range rows first because only they carry colour, and taps blue to act.

FIRST VIEWPORT: Large title on paper at the top, then small-caps sections ruled by hairlines, with result rows of name, mono value + unit, range bar and flag. A fixed tab bar sits at the bottom, padded for the home indicator, with the active tab in accent blue. /styleguide shows every token, the type scale and one sample result row.

FORM: Lab report (position 1 on my grounded list; chosen by the user as IMPECCABLE'S PICK over the rolled Tingkat direction). seed:e1f279ff51bee3b7

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
