import { useState, type ReactNode } from 'react'
import { CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { parseISODate, today } from '../date'
import { flagFor, type Flag } from '../targets'
import type { DayPoint } from '../trends'
import { fmtValue, rangeText } from './ResultRow'
import { Num } from './Num'

// Lab-report chart styling (DESIGN.md Trends): hairline axes and grid, mono tabular
// tick labels in ink-2, ink series, colour only for L/H markers (which also differ
// in shape, since amber and red are hard to tell apart for red-green colour blindness).
const tick = { fill: 'var(--ink-2)', fontFamily: 'var(--font-num)', fontSize: 11 }
const axis = { stroke: 'var(--hairline)', tick, tickLine: false, axisLine: { stroke: 'var(--hairline)' } } as const
const dayLabel = (d: string) => parseISODate(d).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' })
/** Round an axis top up to a clean number (1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 × a power of ten). */
export function niceCeil(n: number): number {
  if (n <= 0) return 1
  const mag = 10 ** Math.floor(Math.log10(n))
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * mag >= n) ?? 10) * mag
}
const compact = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}K` : n.toLocaleString('en-SG', { maximumFractionDigits: n < 10 ? 1 : 0 }))

function Frame({ children, summary, height = 180 }: { children: ReactNode; summary: string; height?: number }) {
  return (
    <div className="mt-2" style={{ height }} role="img" aria-label={summary}>
      <ResponsiveContainer width="100%" height="100%">
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  )
}

/** Inverse ink tooltip, like the toast: the one floating surface for chart readings. */
function TipBox({ label, lines }: { label: string; lines: string[] }) {
  return (
    <div className="rounded-md bg-ink px-3 py-2 text-footnote text-paper">
      <p className="num">{label}</p>
      {lines.map((l) => (
        <p key={l}>
          <Num>{l}</Num>
        </p>
      ))}
    </div>
  )
}

/** Day marker: ink dot in range, ▼ amber for L, ▲ red for H; each with a 2px paper ring. */
function FlagDot(props: { cx?: number; cy?: number; payload?: { flag: Flag } }) {
  const { cx, cy, payload } = props
  if (cx == null || cy == null) return null
  const f = payload?.flag
  if (f === 'L') return <path d={`M${cx - 5},${cy - 4} L${cx + 5},${cy - 4} L${cx},${cy + 5} Z`} fill="var(--flag-low)" stroke="var(--paper)" strokeWidth={2} />
  if (f === 'H') return <path d={`M${cx - 5},${cy + 4} L${cx + 5},${cy + 4} L${cx},${cy - 5} Z`} fill="var(--flag-high)" stroke="var(--paper)" strokeWidth={2} />
  return <circle cx={cx} cy={cy} r={3.5} fill="var(--ink)" stroke="var(--paper)" strokeWidth={2} />
}

export function Legend({ items }: { items: { key: ReactNode; label: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-footnote text-ink-2">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.key}
          {i.label}
        </li>
      ))}
    </ul>
  )
}

const LineKey = ({ dashed }: { dashed?: boolean }) => (
  <svg width="18" height="6" aria-hidden>
    <line x1="0" y1="3" x2="18" y2="3" stroke={dashed ? 'var(--ink-2)' : 'var(--ink)'} strokeWidth="2" strokeDasharray={dashed ? '4 3' : undefined} />
  </svg>
)
const ShapeKey = ({ shape }: { shape: 'dot' | 'L' | 'H' | 'weigh' }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
    {shape === 'dot' && <circle cx="6" cy="6" r="3.5" fill="var(--ink)" />}
    {shape === 'weigh' && <circle cx="6" cy="6" r="3.5" fill="var(--ink-2)" />}
    {shape === 'L' && <path d="M1,2 L11,2 L6,11 Z" fill="var(--flag-low)" />}
    {shape === 'H' && <path d="M1,10 L11,10 L6,1 Z" fill="var(--flag-high)" />}
  </svg>
)

/** Values table under a chart: the readable, exact form of what's plotted. */
export function ValuesTable({ head, rows }: { head: string[]; rows: (string | null)[][] }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="pressable min-h-tap text-subhead text-accent">
        {open ? 'Hide values' : 'Show values'}
      </button>
      {open && (
        <table className="mb-2 w-full text-footnote">
          <thead>
            <tr className="border-b border-hairline text-ink-2">
              {head.map((h, i) => (
                <th key={h} scope="col" className={`py-1 font-medium ${i ? 'text-right' : 'text-left'}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="border-b border-hairline">
                {r.map((c, i) => (
                  <td key={i} className={`num py-1 ${i ? 'text-right' : ''} ${c === null ? 'text-ink-2' : ''}`}>
                    {c ?? (i ? '—' : '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}

export function nutrientSeries(days: DayPoint[], id: number) {
  const now = today()
  return days.map((d) => {
    const v = d.values[id]
    const range = d.ranges[id]
    // Today is still in progress: it can be high, but not yet low.
    let flag: Flag = v === null ? null : flagFor(v, range)
    if (d.date === now && flag === 'L') flag = null
    return { date: d.date, value: v, flag }
  })
}

/** Nutrient vs target: the reference range as a shaded band with marked edges, intake as an ink line. */
export function NutrientTrend({ days, id, unit, decimals }: { days: DayPoint[]; id: number; unit: string; decimals: number }) {
  const data = nutrientSeries(days, id)
  const range = days[days.length - 1]?.ranges[id]
  const values = data.map((d) => d.value).filter((v): v is number => v !== null)
  // Scale to intake and the target, not to a far-off upper limit (vitamin D's 100 µg
  // would flatten a 2 µg line); a limit beyond the top is simply off the chart.
  const top = niceCeil(Math.max(...values, range?.min ?? range?.max ?? 0, 1) * 1.25)
  const bandTop = Math.min(range?.max ?? top, top)
  const logged = data.filter((d) => d.value !== null)
  const lows = logged.filter((d) => d.flag === 'L').length
  const highs = logged.filter((d) => d.flag === 'H').length
  const summary = logged.length
    ? `Intake over ${data.length} days, ${logged.length} logged, against ${rangeText(range, unit, decimals).toLowerCase()}. ${lows} days below target, ${highs} above the limit. Average ${fmtValue(logged.reduce((s, d) => s + d.value!, 0) / logged.length, decimals)} ${unit}. Exact values are in the table below.`
    : `No intake logged in these ${data.length} days.`
  return (
    <>
      <Frame summary={summary}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--hairline)" />
          {range && (range.min !== undefined || range.max !== undefined) && (
            <ReferenceArea y1={range.min ?? 0} y2={bandTop} fill="var(--band)" fillOpacity={1} stroke="none" ifOverflow="hidden" />
          )}
          {range?.min !== undefined && <ReferenceLine y={range.min} stroke="var(--ink-2)" strokeWidth={1} />}
          {range?.max !== undefined && range.max <= top && <ReferenceLine y={range.max} stroke="var(--ink-2)" strokeWidth={1} />}
          <XAxis dataKey="date" {...axis} tickFormatter={dayLabel} interval="preserveStartEnd" minTickGap={28} />
          <YAxis {...axis} width={44} domain={[0, top]} ticks={[0, top / 4, top / 2, (top * 3) / 4, top]} tickFormatter={compact} />
          <Tooltip
            cursor={{ stroke: 'var(--ink-2)', strokeWidth: 1 }}
            content={({ active, payload }) => {
              const p = active && payload?.[0]?.payload
              if (!p) return null
              return (
                <TipBox
                  label={dayLabel(p.date)}
                  lines={[p.value === null ? 'nothing logged' : `${fmtValue(p.value, decimals)} ${unit}${p.flag ? ` · ${p.flag} ${p.flag === 'L' ? 'below target' : 'above limit'}` : ''}`]}
                />
              )
            }}
          />
          <Line dataKey="value" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" connectNulls={false} dot={<FlagDot />} activeDot={{ r: 5, fill: 'var(--ink)', stroke: 'var(--paper)', strokeWidth: 2 }} isAnimationActive={false} />
        </ComposedChart>
      </Frame>
      <Legend
        items={[
          { key: <ShapeKey shape="dot" />, label: 'In range' },
          { key: <ShapeKey shape="L" />, label: 'L below target' },
          { key: <ShapeKey shape="H" />, label: 'H above limit' },
          { key: <span className="inline-block h-2 w-4 border-x border-ink-2 bg-band" aria-hidden />, label: 'Target range' },
        ]}
      />
      <ValuesTable head={['Day', `Intake (${unit})`, 'Flag']} rows={data.map((d) => [dayLabel(d.date), d.value === null ? null : fmtValue(d.value, decimals), d.flag ?? ''])} />
    </>
  )
}

export function WeightTrend({ days }: { days: DayPoint[] }) {
  const data = days.map((d) => ({ date: d.date, weight: d.weight, avg: d.weightAvg }))
  const all = data.flatMap((d) => [d.weight, d.avg]).filter((v): v is number => v !== null)
  if (!all.length) return <p className="py-3 text-subhead text-ink-2">Log your weight on the Body tab to see it here.</p>
  const lo = Math.floor(Math.min(...all) - 1)
  const hi = Math.ceil(Math.max(...all) + 1)
  const weighIns = data.filter((d) => d.weight !== null)
  const lastAvg = [...data].reverse().find((d) => d.avg !== null)?.avg
  const summary = `Weight over ${data.length} days: ${weighIns.length} weigh-ins${lastAvg != null ? `, latest 7-day average ${fmtValue(lastAvg, 1)} kg` : ''}. Exact values are in the table below.`
  return (
    <>
      <Frame summary={summary}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--hairline)" />
          <XAxis dataKey="date" {...axis} tickFormatter={dayLabel} interval="preserveStartEnd" minTickGap={28} />
          <YAxis {...axis} width={44} domain={[lo, hi]} allowDecimals={false} />
          <Tooltip
            cursor={{ stroke: 'var(--ink-2)', strokeWidth: 1 }}
            content={({ active, payload }) => {
              const p = active && payload?.[0]?.payload
              if (!p) return null
              return <TipBox label={dayLabel(p.date)} lines={[p.weight === null ? 'no weigh-in' : `${fmtValue(p.weight, 1)} kg`, p.avg === null ? '' : `7-day average ${fmtValue(p.avg, 1)} kg`].filter(Boolean)} />
            }}
          />
          <Scatter dataKey="weight" fill="var(--ink-2)" stroke="var(--paper)" strokeWidth={2} isAnimationActive={false} shape={(s: { cx?: number; cy?: number }) => (s.cx == null || s.cy == null ? <g /> : <circle cx={s.cx} cy={s.cy} r={4} fill="var(--ink-2)" stroke="var(--paper)" strokeWidth={2} />)} />
          <Line dataKey="avg" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" connectNulls dot={false} isAnimationActive={false} />
        </ComposedChart>
      </Frame>
      <Legend
        items={[
          { key: <ShapeKey shape="weigh" />, label: 'Weigh-in' },
          { key: <LineKey />, label: '7-day average' },
        ]}
      />
      <ValuesTable head={['Day', 'Weight (kg)', '7-day avg']} rows={data.filter((d) => d.weight !== null || d.avg !== null).map((d) => [dayLabel(d.date), d.weight === null ? null : fmtValue(d.weight, 1), d.avg === null ? null : fmtValue(d.avg, 1)])} />
    </>
  )
}

export function EnergyTrend({ days }: { days: DayPoint[] }) {
  const data = days.map((d) => ({ date: d.date, in: d.energyIn, out: d.energyOut }))
  const all = data.flatMap((d) => [d.in, d.out]).filter((v): v is number => v !== null)
  const top = niceCeil(Math.max(...all, 1) * 1.05)
  const both = data.filter((d) => d.in !== null && d.out !== null)
  const summary = both.length
    ? `Energy in and out over ${data.length} days. On ${both.length} logged days, average in ${fmtValue(both.reduce((s, d) => s + d.in!, 0) / both.length, 0)} kcal and out ${fmtValue(both.reduce((s, d) => s + d.out!, 0) / both.length, 0)} kcal. Exact values are in the table below.`
    : `No logged days with an energy estimate in these ${data.length} days.`
  return (
    <>
      <Frame summary={summary}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--hairline)" />
          <XAxis dataKey="date" {...axis} tickFormatter={dayLabel} interval="preserveStartEnd" minTickGap={28} />
          <YAxis {...axis} width={44} domain={[0, top]} ticks={[0, top / 4, top / 2, (top * 3) / 4, top]} tickFormatter={compact} />
          <Tooltip
            cursor={{ stroke: 'var(--ink-2)', strokeWidth: 1 }}
            content={({ active, payload }) => {
              const p = active && payload?.[0]?.payload
              if (!p) return null
              const bal = p.in !== null && p.out !== null ? p.in - p.out : null
              return (
                <TipBox
                  label={dayLabel(p.date)}
                  lines={[
                    `In ${p.in === null ? 'nothing logged' : `${fmtValue(p.in, 0)} kcal`}`,
                    `Out ${p.out === null ? 'needs profile' : `${fmtValue(p.out, 0)} kcal`}`,
                    bal === null ? '' : `Balance ${bal > 0 ? '+' : ''}${fmtValue(bal, 0)} kcal`,
                  ].filter(Boolean)}
                />
              )
            }}
          />
          <Line dataKey="out" stroke="var(--ink-2)" strokeWidth={2} strokeDasharray="5 4" connectNulls dot={false} isAnimationActive={false} />
          <Line dataKey="in" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" connectNulls={false} dot={{ r: 3.5, fill: 'var(--ink)', stroke: 'var(--paper)', strokeWidth: 2 }} isAnimationActive={false} />
        </ComposedChart>
      </Frame>
      <Legend
        items={[
          { key: <LineKey />, label: 'In (eaten)' },
          { key: <LineKey dashed />, label: 'Out (BMR × activity + exercise)' },
        ]}
      />
      <ValuesTable
        head={['Day', 'In', 'Out', 'Balance']}
        rows={data.map((d) => [dayLabel(d.date), d.in === null ? null : fmtValue(d.in, 0), d.out === null ? null : fmtValue(d.out, 0), d.in !== null && d.out !== null ? fmtValue(d.in - d.out, 0) : null])}
      />
    </>
  )
}
