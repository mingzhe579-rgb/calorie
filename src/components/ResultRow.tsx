import { useState } from 'react'
import { motion } from 'motion/react'
import { flagFor, percentOf, type Flag, type Range } from '../targets'
import type { Total } from '../nutrition'
import { Num } from './Num'

const spring = { type: 'spring', stiffness: 260, damping: 30 } as const

export const fmtValue = (n: number, decimals: number) =>
  n.toLocaleString('en-SG', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

export function rangeText(r: Range | undefined, unit: string, decimals = 0) {
  if (!r || (r.min === undefined && r.max === undefined)) return 'No target'
  const f = (n: number) => fmtValue(n, n % 1 ? decimals || 1 : 0)
  if (r.min !== undefined && r.max !== undefined) return `Target ${f(r.min)}–${f(r.max)} ${unit}`
  if (r.min !== undefined) return `Target ${f(r.min)} ${unit} or more`
  return `Limit ${f(r.max!)} ${unit}`
}

export const STATUS = { L: 'below target', H: 'above upper limit' } as const

/**
 * One lab-report result: name · value + unit · reference-range bar · flag.
 * Tap to show the target, % of target and data coverage. `quiet` hides flags
 * (nothing logged yet, so there is nothing to judge).
 */
export function ResultRow({
  name,
  unit,
  decimals,
  total,
  range,
  quiet = false,
  note,
}: {
  name: string
  unit: string
  decimals: number
  total: Total
  range?: Range
  quiet?: boolean
  note?: string // extra detail line, e.g. '% of energy'
}) {
  const [open, setOpen] = useState(false)
  const value = total.value
  const flag = value === null || quiet ? null : flagFor(value, range)
  const pct = value === null ? null : percentOf(value, range)
  const missing = total.entries - total.withData
  const status = value === null ? 'no data' : flag ? STATUS[flag] : range ? 'in range' : 'no target'

  return (
    <div className="border-b border-hairline">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="grid min-h-tap w-full grid-cols-[minmax(0,1fr)_auto_2rem_6.5rem_1rem] items-center gap-x-2 text-left"
      >
        <span className="truncate text-body">{name}</span>
        {value === null ? (
          <span className="col-span-2 text-right text-footnote text-ink-2">no data</span>
        ) : (
          <>
            <span className="num text-right text-body">{fmtValue(value, decimals)}</span>
            <span className="num text-footnote text-ink-2">{unit}</span>
          </>
        )}
        {value === null || !range ? <span /> : <RangeBar value={value} range={range} flag={flag} />}
        <span className={`num text-right text-subhead font-bold ${flag === 'H' ? 'text-flag-high' : 'text-flag-low'}`} aria-hidden>
          {flag}
        </span>
        <span className="sr-only">{status}</span>
      </button>
      {(open || missing > 0) && (
        <p className="-mt-1.5 pb-2 text-footnote text-ink-2">
          {open && (
            <Num>{[rangeText(range, unit, decimals), pct !== null ? `${Math.round(pct)}% of ${range?.min !== undefined ? 'target' : 'limit'}` : '', note ?? ''].filter(Boolean).join(' · ')}</Num>
          )}
          {open && missing > 0 && ' · '}
          {missing > 0 && <Num>{`no data for ${missing} of ${total.entries} foods`}</Num>}
        </p>
      )}
    </div>
  )
}

/** Thin track, shaded band from target to upper limit (edges marked), and an intake tick that springs. */
export function RangeBar({ value, range, flag }: { value: number; range: Range; flag: Flag }) {
  const scaleMax = (range.max ?? (range.min ?? 0) * 1.6) * 1.2 || 1
  const pct = (n: number) => Math.min(100, (n / scaleMax) * 100)
  const lo = pct(range.min ?? 0)
  const hi = range.max !== undefined ? pct(range.max) : 100
  const tick = flag === 'H' ? 'bg-flag-high' : flag === 'L' ? 'bg-flag-low' : 'bg-ink'

  return (
    <span className="relative block h-3.5" aria-hidden>
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-hairline" />
      <span
        className={`absolute top-1/2 h-2 -translate-y-1/2 bg-band ${range.min !== undefined ? 'border-l' : ''} ${range.max !== undefined ? 'border-r' : ''} border-ink-2`}
        style={{ left: `${lo}%`, width: `${hi - lo}%` }}
      />
      <motion.span
        className={`absolute top-0 h-full w-0.5 -translate-x-1/2 rounded-xs ${tick}`}
        initial={false}
        animate={{ left: `${pct(value)}%` }}
        transition={spring}
      />
    </span>
  )
}
