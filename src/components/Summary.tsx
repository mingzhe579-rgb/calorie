import { motion } from 'motion/react'
import { fmtValue } from './RangeBar'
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
      {target !== null && frac > 0 && (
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

/** Energy at a glance: the ring, eaten against target, and what's left. */
export function Summary({ kcal: value, entries, target, exerciseKcal }: { kcal: number | null; entries: number; target: number | null; exerciseKcal: number }) {
  const kcal = value ?? 0
  const over = target !== null && kcal > target
  return (
    <Section label="Energy">
      <div className="flex items-center gap-4 py-3">
        <EnergyRing kcal={kcal} target={target} />
        <div className="min-w-0 flex-1">
          {entries > 0 && value === null ? (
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
    </Section>
  )
}
