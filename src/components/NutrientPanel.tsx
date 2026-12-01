import { useState } from 'react'
import { motion } from 'motion/react'
import { NUTRIENTS, type Nutrient } from '../nutrients'
import type { Total } from '../nutrition'
import { flagFor, percentOf, type DayTargets } from '../targets'
import { ResultRow, STATUS, fmtValue, rangeText } from './ResultRow'
import { Section } from './Screen'
import { Segmented } from './Segmented'
import { Num } from './Num'

const GROUPS = [
  { group: 'macro', label: 'Macronutrients' },
  { group: 'mineral', label: 'Minerals' },
  { group: 'vitamin', label: 'Vitamins' },
] as const

// Protein, carbs and fat are in the summary; the panel lists everything else.
const IN_SUMMARY = new Set([1008, 1003, 1005, 1004])
const panelNutrients = (group: string) => NUTRIENTS.filter((n) => n.group === group && !IN_SUMMARY.has(n.id))
// Tiles in display order (macros, minerals, vitamins), numbered like atomic numbers.
const ELEMENTS = (['macro', 'mineral', 'vitamin'] as const).flatMap((g) => NUTRIENTS.filter((n) => n.group === g))
const COLS = 5

type View = 'report' | 'elements'
const VIEW_KEY = 'nutri:panel-view'
const readView = (): View => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'elements' ? 'elements' : 'report'
  } catch {
    return 'report'
  }
}

const spring = { type: 'spring', stiffness: 140, damping: 22 } as const

/** Element-style tile: number, symbol, % of target; the fill rises toward target. */
function Tile({
  n,
  index,
  total,
  targets,
  quiet,
  selected,
  onSelect,
}: {
  n: Nutrient
  index: number
  total: Total
  targets: DayTargets
  quiet: boolean
  selected: boolean
  onSelect: () => void
}) {
  const range = targets.ranges[n.id]
  const value = total.value
  const flag = value === null || quiet ? null : flagFor(value, range)
  const pct = value === null ? null : percentOf(value, range)
  // An upper-limit-only nutrient fills toward its limit; a target fills toward the target.
  const fill = pct === null ? 0 : Math.min(100, pct)
  const tone = flag === 'H' ? 'text-flag-high' : flag === 'L' ? 'text-flag-low' : 'text-ink'
  const status = value === null ? 'no data' : flag ? STATUS[flag] : range ? 'in range' : 'no target'

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`relative flex aspect-square min-h-tap flex-col justify-between overflow-hidden bg-paper p-1.5 text-left ${
        selected ? 'outline-2 -outline-offset-2 outline-accent' : ''
      }`}
    >
      <motion.span
        aria-hidden
        className="absolute inset-x-0 bottom-0 bg-band"
        initial={false}
        animate={{ height: `${fill}%` }}
        transition={spring}
      />
      <span className="relative flex justify-between text-caption">
        <span className="num text-ink-2">{index}</span>
        <span className={`num font-bold ${tone}`} aria-hidden>
          {flag}
        </span>
      </span>
      <span className={`relative text-center text-title leading-none font-semibold ${tone}`}>{n.symbol}</span>
      <span className="relative truncate text-center text-caption text-ink-2">
        {value === null ? 'no data' : pct === null ? <span className="num">{fmtValue(value, n.decimals)}</span> : <span className="num">{Math.round(pct)}%</span>}
      </span>
      <span className="sr-only">
        {n.name}, {value === null ? '' : `${fmtValue(value, n.decimals)} ${n.unit}, `}
        {status}
      </span>
    </button>
  )
}

function Elements({ totals, targets, quiet }: { totals: Record<number, Total>; targets: DayTargets; quiet: boolean }) {
  const [selected, setSelected] = useState<number | null>(null)
  const sel = ELEMENTS.find((n) => n.id === selected)
  const t = sel && totals[sel.id]
  return (
    <div className="pt-3">
      {GROUPS.map(({ group, label }) => (
        <div key={group} className="mb-3">
          <p className="smallcaps mb-1">{label}</p>
          {/* 1px hairline grid between tiles, like a printed periodic table */}
          <div className="grid grid-cols-5 gap-px border border-hairline bg-hairline">
            {ELEMENTS.filter((n) => n.group === group).map((n) => (
              <Tile
                key={n.id}
                n={n}
                index={ELEMENTS.indexOf(n) + 1}
                total={totals[n.id]}
                targets={targets}
                quiet={quiet}
                selected={selected === n.id}
                onSelect={() => setSelected(selected === n.id ? null : n.id)}
              />
            ))}
            {/* blank paper cells complete the last row so no hairline block shows through */}
            {Array.from({ length: (COLS - (ELEMENTS.filter((n) => n.group === group).length % COLS)) % COLS }, (_, i) => (
              <span key={`blank-${i}`} className="bg-paper" aria-hidden />
            ))}
          </div>
        </div>
      ))}
      <p className="min-h-tap border-t border-hairline py-2 text-footnote text-ink-2" aria-live="polite">
        {sel && t ? (
          <>
            <span className="text-ink">{sel.name}</span> ·{' '}
            <Num>{t.value === null ? 'no data' : `${fmtValue(t.value, sel.decimals)} ${sel.unit}`}</Num> ·{' '}
            <Num>{rangeText(targets.ranges[sel.id], sel.unit, sel.decimals)}</Num>
          </>
        ) : (
          'Tap a tile for its value and target. Tiles fill as you approach the target.'
        )}
      </p>
    </div>
  )
}

/** Nutrient panel: lab-report table, or the periodic-table grid of the same results. */
export function NutrientPanel({ totals, targets, quiet }: { totals: Record<number, Total>; targets: DayTargets; quiet: boolean }) {
  const [view, setView] = useState<View>(readView)
  const choose = (v: View) => {
    setView(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      // per-viewer convenience only
    }
  }

  return (
    <>
      <div className="mt-6">
        <Segmented
          label="Nutrient view"
          options={[
            { value: 'report', label: 'Report' },
            { value: 'elements', label: 'Elements' },
          ]}
          value={view}
          onChange={choose}
        />
      </div>
      {!targets.complete && (
        <p className="pt-2 text-footnote text-ink-2">
          <a href="#/settings" className="text-accent">
            Set sex and birth year
          </a>{' '}
          to see reference ranges and flags.
        </p>
      )}
      {view === 'report' ? (
        GROUPS.map(({ group, label }) => (
          <Section key={group} label={label}>
            {panelNutrients(group).map((n) => (
              <ResultRow key={n.id} name={n.name} unit={n.unit} decimals={n.decimals} total={totals[n.id]} range={targets.ranges[n.id]} quiet={quiet} />
            ))}
          </Section>
        ))
      ) : (
        <Elements totals={totals} targets={targets} quiet={quiet} />
      )}
    </>
  )
}
