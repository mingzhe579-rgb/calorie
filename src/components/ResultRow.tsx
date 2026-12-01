// One lab-report result: name · value + unit · reference-range bar · flag.

type Props = {
  name: string
  value: number
  unit: string
  target: number // RDA/AI: lower edge of the reference band
  upper?: number // UL: upper edge; absent when no upper limit exists
  decimals?: number
}

export type Flag = 'L' | 'H' | null

export function flagFor(value: number, target: number, upper?: number): Flag {
  if (value < target) return 'L'
  if (upper !== undefined && value > upper) return 'H'
  return null
}

export function ResultRow({ name, value, unit, target, upper, decimals = 0 }: Props) {
  const flag = flagFor(value, target, upper)
  const formatted = value.toLocaleString('en-SG', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  const status = flag === 'L' ? 'below target' : flag === 'H' ? 'above upper limit' : 'in range'

  return (
    <div
      className="grid min-h-tap grid-cols-[minmax(0,1fr)_auto_2rem_6.5rem_1rem] items-center gap-x-2 border-b border-hairline"
    >
      <span className="truncate text-body">{name}</span>
      <span className="num text-right text-body">{formatted}</span>
      <span className="num text-footnote text-ink-2">{unit}</span>
      <RangeBar value={value} target={target} upper={upper} flag={flag} />
      <span
        className={`num text-right text-subhead font-bold ${flag === 'H' ? 'text-flag-high' : 'text-flag-low'}`}
        aria-hidden
      >
        {flag}
      </span>
      <span className="sr-only">{status}</span>
    </div>
  )
}

// A thin track with a shaded band from target to upper limit and a tick for intake.
export function RangeBar({ value, target, upper, flag }: { value: number; target: number; upper?: number; flag: Flag }) {
  const scaleMax = (upper ?? target * 1.6) * 1.2
  const pct = (n: number) => `${Math.min(100, (n / scaleMax) * 100)}%`
  const tick = flag === 'H' ? 'bg-flag-high' : flag === 'L' ? 'bg-flag-low' : 'bg-ink'

  return (
    <span className="relative block h-3.5" aria-hidden>
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-hairline" />
      <span
        className="absolute top-1/2 h-2 -translate-y-1/2 border-x border-ink-2 bg-band"
        style={{ left: pct(target), width: upper ? `calc(${pct(upper)} - ${pct(target)})` : undefined, right: upper ? undefined : 0 }}
      />
      <span className={`absolute top-0 h-full w-0.5 -translate-x-1/2 rounded-xs ${tick}`} style={{ left: pct(value) }} />
    </span>
  )
}
