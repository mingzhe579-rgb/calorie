import { motion } from 'motion/react'
import type { Flag, Range } from '../targets'

const spring = { type: 'spring', stiffness: 260, damping: 30 } as const

export const fmtValue = (n: number, decimals: number) =>
  n.toLocaleString('en-SG', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

/** 'Target 1,500 mg · limit 2,300 mg', 'Target 56 g or more', 'Limit 25 g'. */
export function rangeText(r: Range | undefined, unit: string, decimals = 0) {
  if (!r || (r.min === undefined && r.max === undefined)) return 'No target'
  const f = (n: number) => fmtValue(n, n % 1 ? decimals || 1 : 0)
  if (r.min !== undefined && r.max !== undefined) return `Target ${f(r.min)} ${unit} · limit ${f(r.max)} ${unit}`
  if (r.min !== undefined) return `Target ${f(r.min)} ${unit} or more`
  return `Limit ${f(r.max!)} ${unit}`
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
