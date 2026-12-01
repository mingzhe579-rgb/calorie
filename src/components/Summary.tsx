import { motion } from 'motion/react'
import type { Total } from '../nutrition'
import type { DayTargets } from '../targets'
import { ResultRow, fmtValue } from './ResultRow'
import { Section } from './Screen'
import { Num } from './Num'

const R = 34
const C = 2 * Math.PI * R
const spring = { type: 'spring', stiffness: 120, damping: 24 } as const

/**
 * The one ring the system allows (DESIGN.md): hairline track, ink arc, flag red only
 * when intake passes the energy target. Under target is the normal state of a day in
 * progress, so it is not flagged.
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
          strokeLinecap="butt"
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
  { id: 1003, name: 'Protein', kcalPerG: 4 },
  { id: 1005, name: 'Carbohydrate', kcalPerG: 4 },
  { id: 1004, name: 'Fat', kcalPerG: 9 },
] as const

export function Summary({ totals, targets, quiet }: { totals: Record<number, Total>; targets: DayTargets; quiet: boolean }) {
  const energy = totals[1008]
  const kcal = energy.value ?? 0
  const target = targets.energy
  const over = target !== null && kcal > target
  // Share of energy from each macro, by the macro's own energy (4/4/9 kcal per g).
  const macroKcal = MACROS.map((m) => (totals[m.id].value ?? 0) * m.kcalPerG)
  const macroSum = macroKcal.reduce((a, b) => a + b, 0)

  return (
    <Section label="Summary">
      <div className="flex items-center gap-4 border-b border-hairline py-3">
        <EnergyRing kcal={kcal} target={target} />
        <div className="min-w-0 flex-1">
          <p className="text-footnote text-ink-2">Energy</p>
          {energy.entries > 0 && energy.value === null ? (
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
              <a href="#/settings" className="text-accent">
                Set up your profile for an energy target
              </a>
            ) : over ? (
              <span className="num">{fmtValue(kcal - target, 0)} kcal over</span>
            ) : (
              <span className="num">{fmtValue(target - kcal, 0)} kcal left</span>
            )}
          </p>
        </div>
      </div>
      {MACROS.map((m, i) => (
        <ResultRow
          key={m.id}
          name={m.name}
          unit="g"
          decimals={1}
          total={totals[m.id]}
          range={targets.ranges[m.id]}
          quiet={quiet}
          note={macroSum > 0 ? `${Math.round((macroKcal[i] / macroSum) * 100)}% of energy` : undefined}
        />
      ))}
      {macroSum > 0 && (
        <p className="py-2 text-footnote text-ink-2">
          <Num>{`Energy from ${MACROS.map((m, i) => `${m.name.toLowerCase()} ${Math.round((macroKcal[i] / macroSum) * 100)}%`).join(' · ')}`}</Num>
        </p>
      )}
    </Section>
  )
}
