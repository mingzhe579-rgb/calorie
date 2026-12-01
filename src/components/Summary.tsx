import { motion } from 'motion/react'
import type { DayTargets } from '../targets'
import { ResultRow, fmtValue, judgeRow, type RowData } from './ResultRow'
import { Section } from './Screen'
import { Num } from './Num'

const R = 34
const C = 2 * Math.PI * R
const spring = { type: 'spring', stiffness: 120, damping: 24 } as const

/**
 * The one ring the system allows (DESIGN.md): hairline track, ink arc, flag red only
 * when intake passes the energy target.
 */
function EnergyRing({ kcal, target }: { kcal: number; target: number | null }) {
  const over = target !== null && kcal > target
  const frac = target ? Math.min(1, kcal / target) : 0
  return (
    <svg viewBox="0 0 80 80" className="size-20 shrink-0 -rotate-90" aria-hidden>
      <circle cx="40" cy="40" r={R} fill="none" className="stroke-hairline" strokeWidth="2" />
      {target !== null && (
        <motion.circle
          cx="40"
          cy="40"
          r={R}
          fill="none"
          strokeWidth="4"
          className={over ? 'stroke-flag-high' : 'stroke-ink'}
          strokeDasharray={C}
          initial={false}
          animate={{ strokeDashoffset: C * (1 - frac) }}
          transition={spring}
        />
      )}
    </svg>
  )
}

const MACROS = [
  { id: 1003, kcalPerG: 4 },
  { id: 1005, kcalPerG: 4 },
  { id: 1004, kcalPerG: 9 },
] as const

/** 'Sodium H · Fibre L' or nothing out of range: the day's flags, readable at a glance. */
function OutOfRange({ rows }: { rows: Record<number, RowData> }) {
  const flagged = Object.values(rows)
    .map((r) => ({ r, j: judgeRow(r) }))
    .filter(({ j }) => j === 'H' || j === 'L')
    .sort((a, b) => (a.j === b.j ? 0 : a.j === 'H' ? -1 : 1))
  return (
    <p className="border-b border-hairline py-2 text-subhead">
      <span className="text-ink-2">Out of range: </span>
      {flagged.length === 0
        ? 'none'
        : flagged.map(({ r, j }, i) => (
            <span key={r.name}>
              {i > 0 && <span className="text-ink-2"> · </span>}
              {r.name}{' '}
              <span className={`num font-bold ${j === 'H' ? 'text-flag-high' : 'text-flag-low'}`}>
                {j}
                <span className="sr-only">{j === 'H' ? ' above upper limit' : ' below target'}</span>
              </span>
            </span>
          ))}
    </p>
  )
}

export function Summary({ rows, targets, entries, exerciseKcal }: { rows: Record<number, RowData>; targets: DayTargets; entries: number; exerciseKcal: number }) {
  const kcal = rows[1008].total.value ?? 0
  const target = targets.energy
  const over = target !== null && kcal > target
  // Share of energy from each macro, by the macro's own energy (4/4/9 kcal per g).
  const macroKcal = MACROS.map((m) => (rows[m.id].total.value ?? 0) * m.kcalPerG)
  const macroSum = macroKcal.reduce((a, b) => a + b, 0)
  const share = (i: number) => Math.round((macroKcal[i] / macroSum) * 100)

  return (
    <Section label="Summary">
      <div className="flex items-center gap-4 border-b border-hairline py-3">
        <EnergyRing kcal={kcal} target={target} />
        <div className="min-w-0 flex-1">
          <p className="text-footnote text-ink-2">Energy</p>
          {entries > 0 && rows[1008].total.value === null ? (
            <p className="text-subhead text-ink-2">no data</p>
          ) : (
            <p>
              <span className={`num text-title font-semibold ${over ? 'text-flag-high' : ''}`}>{fmtValue(kcal, 0)}</span>{' '}
              <span className="num text-footnote text-ink-2">{target !== null ? `/ ${fmtValue(target, 0)} kcal` : 'kcal'}</span>
              {over && (
                <span className="num ml-2 text-subhead font-bold text-flag-high">
                  H<span className="sr-only">, above energy target</span>
                </span>
              )}
            </p>
          )}
          <p className="text-footnote text-ink-2">
            {target === null ? (
              <a href="#/body" className="text-accent">
                Log your weight and set up your profile for an energy target
              </a>
            ) : (
              <Num>
                {`${over ? `${fmtValue(kcal - target, 0)} kcal over` : `${fmtValue(target - kcal, 0)} kcal left`}${exerciseKcal > 0 ? ` · includes ${fmtValue(exerciseKcal, 0)} kcal exercise` : ''}`}
              </Num>
            )}
          </p>
        </div>
      </div>
      {targets.complete && entries > 0 && <OutOfRange rows={rows} />}
      {entries === 0 && <p className="border-b border-hairline py-2 text-subhead text-ink-2">Nothing logged for this day yet.</p>}
      {MACROS.map((m, i) => (
        <ResultRow key={m.id} {...rows[m.id]} note={macroSum > 0 ? `${share(i)}% of energy` : undefined} />
      ))}
      {macroSum > 0 && (
        <p className="py-2 text-footnote text-ink-2">
          <Num>{`Energy from protein ${share(0)}% · carbohydrate ${share(1)}% · fat ${share(2)}%`}</Num>
        </p>
      )}
    </Section>
  )
}
