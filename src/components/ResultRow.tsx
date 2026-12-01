import { useState } from 'react'
import { motion } from 'motion/react'
import { flagOf, judge, percentOf, type Flag, type Judgement, type Range } from '../targets'
import type { Total } from '../nutrition'
import { Num } from './Num'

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

export const STATUS: Record<Judgement, string> = {
  H: 'above upper limit',
  L: 'below target',
  low: 'below target so far',
  thin: 'too little data to judge',
  ok: 'in range',
  none: 'no target',
}

export type Contributor = { name: string; value: number }

export type RowData = {
  name: string
  unit: string
  decimals: number
  total: Total
  range?: Range
  final: boolean // the day is over, so a low value is a flag
  contributors?: Contributor[]
}

export function judgeRow({ total, range, decimals, final }: RowData): Judgement {
  return total.value === null ? 'none' : judge(total.value, range, { decimals, final, ...total })
}

/** Target, % of it, coverage and the biggest contributors, for expansions and the tile detail. */
export function detailText(d: RowData, extra?: string) {
  const v = d.total.value
  const pct = v === null ? null : percentOf(v, d.range)
  const missing = d.total.entries - d.total.withData
  return [
    rangeText(d.range, d.unit, d.decimals),
    pct !== null ? `${Math.round(pct)}% of ${d.range?.min !== undefined ? 'target' : 'limit'}` : '',
    extra ?? '',
    missing > 0 ? `no data for ${missing} of ${d.total.entries} foods` : '',
    d.contributors?.length ? `from ${d.contributors.map((c) => `${c.name} ${fmtValue(c.value, d.decimals)} ${d.unit}`).join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * One lab-report result: name · value + unit · reference-range bar · flag.
 * Coverage shows without a tap; tap for target, % and what contributed.
 */
export function ResultRow(props: RowData & { note?: string }) {
  const { name, unit, decimals, total, range, note } = props
  const [open, setOpen] = useState(false)
  const value = total.value
  const j = judgeRow(props)
  const flag = flagOf(j)
  const missing = total.entries - total.withData

  return (
    <div className="border-b border-hairline">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="grid min-h-tap w-full grid-cols-[minmax(0,1fr)_auto_2rem_clamp(4rem,22vw,6.5rem)_1rem] items-center gap-x-2 text-left"
      >
        <span className="truncate text-body">{name}</span>
        {total.entries === 0 ? (
          // Nothing logged: the Summary says so once; rows stay quiet so names never truncate.
          <span className="col-span-2" />
        ) : value === null ? (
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
        <span className="sr-only">
          {total.entries === 0 ? 'nothing logged' : STATUS[j]}. {detailText(props, note)}
        </span>
      </button>
      {(open || missing > 0 || j === 'low' || j === 'thin') && total.entries > 0 && (
        <p className="-mt-1.5 pb-2 text-footnote text-ink-2" aria-hidden>
          <Num>
            {open
              ? detailText(props, note)
              : [j === 'low' ? 'low so far' : '', j === 'thin' ? 'too little data to judge' : '', missing > 0 ? `no data for ${missing} of ${total.entries} foods` : '']
                  .filter(Boolean)
                  .join(' · ')}
          </Num>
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
