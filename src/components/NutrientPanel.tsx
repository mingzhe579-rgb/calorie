import { Fragment, useState } from 'react'
import { motion } from 'motion/react'
import { NUTRIENTS, type Nutrient } from '../nutrients'
import { flagOf, type DayTargets, type Range } from '../targets'
import { ResultRow, STATUS, detailText, fmtValue, judgeRow, type RowData } from './ResultRow'
import { Section } from './Screen'
import { Segmented } from './Segmented'
import { Num } from './Num'

const GROUPS = [
  { group: 'macro', label: 'Macronutrients' },
  { group: 'mineral', label: 'Minerals' },
  { group: 'vitamin', label: 'Vitamins' },
] as const

// Protein, carbs and fat are in the summary; the report lists everything else.
const IN_SUMMARY = new Set([1008, 1003, 1005, 1004])
const reportNutrients = (group: string) => NUTRIENTS.filter((n) => n.group === group && !IN_SUMMARY.has(n.id))
// Tiles in display order, numbered like atomic numbers.
const ELEMENTS = GROUPS.flatMap(({ group }) => NUTRIENTS.filter((n) => n.group === group))
const COLS = 5

// Per-viewer conveniences, remembered in this browser only.
function stored<T extends string>(key: string, fallback: T, allowed: readonly T[]): [T, (v: T) => void] {
  const read = (): T => {
    try {
      const v = localStorage.getItem(key) as T | null
      return v && allowed.includes(v) ? v : fallback
    } catch {
      return fallback
    }
  }
  const [value, setValue] = useState(read)
  return [
    value,
    (v: T) => {
      setValue(v)
      try {
        localStorage.setItem(key, v)
      } catch {
        // storage blocked: keep it for this session
      }
    },
  ]
}

const spring = { type: 'spring', stiffness: 140, damping: 22 } as const

/** Where the tile's scale tops out: the upper limit (with room above it) or 1.5 × target. */
const tileScale = (r: Range | undefined) => (r?.max !== undefined ? r.max * 1.2 : (r?.min ?? 0) * 1.5)

/**
 * Element-style tile: number, symbol, % of target. A pale fill rises with intake;
 * a 1px ink-2 line marks the target (or limit) height, so 'at target', 'well over'
 * and 'over the limit' look different. Text stays ≥4.5:1 on the fill.
 */
function Tile({ n, index, row, selected, onSelect }: { n: Nutrient; index: number; row: RowData; selected: boolean; onSelect: () => void }) {
  const v = row.total.value
  const j = judgeRow(row)
  const flag = flagOf(j)
  const scale = tileScale(row.range)
  const level = v === null || !scale ? 0 : Math.min(100, (v / scale) * 100)
  const mark = v !== null && row.range && scale ? ((row.range.min ?? row.range.max ?? 0) / scale) * 100 : null
  const pct = v !== null && row.range ? (v / (row.range.min ?? row.range.max ?? 1)) * 100 : null
  const tone = flag === 'H' ? 'text-flag-high' : flag === 'L' ? 'text-flag-low' : 'text-ink'

  return (
    <button type="button" onClick={onSelect} aria-expanded={selected} className="relative flex aspect-square min-h-tap flex-col justify-between overflow-hidden bg-paper p-1.5 text-left">
      <motion.span aria-hidden className="absolute inset-x-0 bottom-0 border-t border-ink-2 bg-level" initial={false} animate={{ height: `${level}%` }} transition={spring} style={{ borderTopWidth: level > 0 ? 1 : 0 }} />
      {mark !== null && <span aria-hidden className="absolute inset-x-0 border-t border-dashed border-ink-2" style={{ bottom: `${mark}%` }} />}
      <span className="relative flex justify-between text-caption">
        <span className="num text-ink-2">{index}</span>
        <span className={`num font-bold ${tone}`} aria-hidden>
          {flag}
        </span>
      </span>
      <span className={`relative text-center text-title leading-none font-semibold ${tone}`}>{n.symbol}</span>
      <span className="relative truncate text-center text-caption text-ink-2">
        {row.total.entries === 0 ? '' : v === null ? 'no data' : pct === null ? <span className="num">{`${fmtValue(v, n.decimals)} ${n.unit}`}</span> : <span className="num">{Math.round(pct)}%</span>}
      </span>
      {/* selection drawn above the fill so it shows on filled tiles too */}
      {selected && <span aria-hidden className="absolute inset-0 outline-2 -outline-offset-2 outline-accent" />}
      <span className="sr-only">
        {n.name}, {v === null ? '' : `${fmtValue(v, n.decimals)} ${n.unit}, `}
        {STATUS[j]}
      </span>
    </button>
  )
}

function Elements({ rows }: { rows: Record<number, RowData> }) {
  const [selected, setSelected] = useState<number | null>(null)
  return (
    <div className="pt-3">
      {GROUPS.map(({ group, label }) => {
        const tiles = ELEMENTS.filter((n) => n.group === group)
        const lines = Array.from({ length: Math.ceil(tiles.length / COLS) }, (_, i) => tiles.slice(i * COLS, i * COLS + COLS))
        return (
          <div key={group} className="mb-3">
            <p className="smallcaps mb-1">{label}</p>
            {/* 1px hairline grid between tiles, like a printed periodic table */}
            <div className="grid grid-cols-5 gap-px border border-hairline bg-hairline">
              {lines.map((line, li) => {
                const sel = line.find((n) => n.id === selected)
                return (
                  <Fragment key={li}>
                    {line.map((n) => (
                      <Tile key={n.id} n={n} index={ELEMENTS.indexOf(n) + 1} row={rows[n.id]} selected={selected === n.id} onSelect={() => setSelected(selected === n.id ? null : n.id)} />
                    ))}
                    {Array.from({ length: COLS - line.length }, (_, i) => (
                      <span key={`blank-${i}`} className="bg-paper" aria-hidden />
                    ))}
                    {/* the tapped tile's reading, directly under its row */}
                    {sel && (
                      <p className="col-span-5 bg-paper px-2 py-2 text-footnote text-ink-2" aria-live="polite">
                        <span className="text-body text-ink">{sel.name}</span>{' '}
                        <Num>{rows[sel.id].total.value === null ? 'no data' : `${fmtValue(rows[sel.id].total.value!, sel.decimals)} ${sel.unit}`}</Num>
                        <br />
                        <Num>{`${STATUS[judgeRow(rows[sel.id])]} · ${detailText(rows[sel.id])}`}</Num>
                      </p>
                    )}
                  </Fragment>
                )
              })}
            </div>
          </div>
        )
      })}
      <p className="pb-2 text-footnote text-ink-2">Fill rises with intake; the dashed line marks the target (or the limit). Tap a tile for its reading.</p>
    </div>
  )
}

function Report({ rows, final }: { rows: Record<number, RowData>; final: boolean }) {
  const [scope, setScope] = stored<'flagged' | 'all'>('nutri:report-scope', 'flagged', ['flagged', 'all'])
  const all = GROUPS.flatMap(({ group }) => reportNutrients(group))
  const flagged = (n: Nutrient) => {
    const j = judgeRow(rows[n.id])
    return j === 'H' || j === 'L'
  }
  const lowSoFar = all.filter((n) => judgeRow(rows[n.id]) === 'low').length
  const shown = (group: string) => reportNutrients(group).filter((n) => scope === 'all' || flagged(n))

  return (
    <>
      {GROUPS.map(({ group, label }) =>
        shown(group).length ? (
          <Section key={group} label={label}>
            {shown(group).map((n) => (
              <ResultRow key={n.id} {...rows[n.id]} />
            ))}
          </Section>
        ) : null,
      )}
      {scope === 'flagged' && !all.some(flagged) && (
        <p className="border-b border-hairline py-3 text-subhead text-ink-2">
          {lowSoFar > 0 && !final ? <Num>{`No nutrient is out of range. ${lowSoFar} are below target so far today.`}</Num> : 'No nutrient is out of range.'}
        </p>
      )}
      <button type="button" onClick={() => setScope(scope === 'all' ? 'flagged' : 'all')} className="pressable min-h-tap w-full border-b border-hairline text-left text-body text-accent">
        {scope === 'all' ? 'Show out-of-range only' : <Num>{`Show all ${all.length} nutrients`}</Num>}
      </button>
    </>
  )
}

/** Nutrient panel: the lab-report table, or the periodic-table grid of the same results. */
export function NutrientPanel({ rows, targets, final }: { rows: Record<number, RowData>; targets: DayTargets; final: boolean }) {
  const [view, setView] = stored<'report' | 'elements'>('nutri:panel-view', 'report', ['report', 'elements'])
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
          onChange={setView}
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
      {view === 'report' ? <Report rows={rows} final={final} /> : <Elements rows={rows} />}
    </>
  )
}
