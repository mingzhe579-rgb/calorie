import type { Maintenance } from '../weight'
import { fmt } from './AmountForm'
import { Num } from './Num'

const days = (n: number) => `${n} more ${n === 1 ? 'day' : 'days'}`

/** Maintenance energy two ways, side by side: the formula and what the scale and diary measured. */
export function MaintenanceCompare({ formula, maintenance, measuredInUse }: { formula: number | null; maintenance: Maintenance; measuredInUse: boolean }) {
  const cell = 'min-w-0 py-2'
  const head = 'text-caption font-semibold tracking-[0.04em] text-ink-2 uppercase'
  return (
    <div className="grid grid-cols-2 gap-x-4 border-b border-hairline">
      <div className={cell}>
        <p className={head}>Formula{!measuredInUse && formula !== null && <span className="text-ink"> · in use</span>}</p>
        <p className="num text-headline">{formula === null ? '—' : `${fmt(formula, 0)} kcal`}</p>
        <p className="text-footnote text-ink-2">BMR × activity</p>
      </div>
      <div className={cell}>
        <p className={head}>Measured{measuredInUse && <span className="text-ink"> · in use</span>}</p>
        {maintenance.ok ? (
          <>
            <p className="num text-headline">{fmt(maintenance.kcal, 0)} kcal</p>
            <p className="text-footnote text-ink-2">
              <Num>{`Intake and trend weight, last ${maintenance.days} days`}</Num>
            </p>
          </>
        ) : (
          <>
            <p className="text-headline text-ink-2">Not yet</p>
            <p className="text-footnote text-ink-2">
              <Num>{`Needs about ${days(maintenance.moreDays)} of logging food and weighing in`}</Num>
            </p>
          </>
        )}
      </div>
    </div>
  )
}
