import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { addDays, today } from '../date'
import { NUTRIENTS } from '../nutrients'
import { buildDays, consistentlyLow, dateRange } from '../trends'
import { Screen, Section } from '../components/Screen'
import { Segmented } from '../components/Segmented'
import { CompositionTrend, EnergyTrend, NutrientTrend, WeightTrend } from '../components/Charts'
import { RangeBar, fmtValue, rangeText } from '../components/RangeBar'
import { Num } from '../components/Num'

const RANGES = [7, 30, 90] as const
type Days = `${(typeof RANGES)[number]}`
const CHARTABLE = NUTRIENTS.filter((n) => n.id !== 1008)
const byId = new Map(NUTRIENTS.map((n) => [n.id, n]))

export function Trends() {
  const [span, setSpan] = useState<Days>('30')
  const end = today()
  const dates = useMemo(() => dateRange(end, Number(span)), [end, span])
  const data = useLiveQuery(async () => {
    const [entries, body, settings] = await Promise.all([
      // 29 days before the range too, for measured maintenance on its first days.
      db.diary.where('date').between(addDays(dates[0], -29), end, true, true).toArray(),
      db.bodyLog.toArray(),
      db.settings.get('me'),
    ])
    return { entries, body, settings: settings ?? { id: 'me' as const } }
  }, [dates, end])

  const days = useMemo(() => (data ? buildDays(dates, data.entries, data.body, data.settings) : []), [data, dates])
  const low = useMemo(() => consistentlyLow(days), [days])
  const logged = days.filter((d) => d.logged).length
  const [picked, setPicked] = useState<number | null>(null)
  const nutrientId = picked ?? low[0]?.id ?? 1093
  const nutrient = byId.get(nutrientId)!

  const avg = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x !== null)
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
  }
  const inAvg = avg(days.map((d) => d.energyIn))
  const outAvg = avg(days.filter((d) => d.logged).map((d) => d.energyOut))

  return (
    <Screen title="Trends">
      <Segmented label="Range" options={RANGES.map((r) => ({ value: `${r}` as Days, label: <Num>{`${r} days`}</Num> }))} value={span} onChange={setSpan} />
      <p className="py-2 text-footnote text-ink-2">
        <Num>{logged === 0 ? 'No days logged in this range yet.' : `${logged} of ${span} days logged. Days with nothing logged are gaps, not zeros.`}</Num>
      </p>

      {data && (
        <>
          <Section label="Consistently low">
            {logged === 0 ? (
              <p className="py-3 text-subhead text-ink-2">Log a few days of food to see which nutrients run low.</p>
            ) : low.length === 0 ? (
              <p className="py-3 text-subhead text-ink-2">No nutrient averaged under 75% of its target.</p>
            ) : (
              low.map((l) => {
                const n = byId.get(l.id)!
                return (
                  <button key={l.id} type="button" onClick={() => setPicked(l.id)} className="pressable w-full border-b border-hairline text-left">
                    <span className="grid min-h-tap grid-cols-[minmax(0,1fr)_auto_2rem_clamp(4rem,22vw,6.5rem)_1rem] items-center gap-x-2">
                      <span className="truncate text-body">{n.name}</span>
                      <span className="num text-right text-body">{fmtValue(l.average, n.decimals)}</span>
                      <span className="num text-footnote text-ink-2">{n.unit}</span>
                      <RangeBar value={l.average} range={l.range} flag="L" />
                      <span className="num text-right text-subhead font-bold text-flag-low" aria-hidden>
                        L
                      </span>
                    </span>
                    <span className="-mt-1.5 block pb-2 text-footnote text-ink-2">
                      <Num>{`Average ${Math.round(l.percent)}% of target · ${rangeText(l.range, n.unit, n.decimals)} · data on ${l.days} of ${logged} logged days`}</Num>
                      <span className="sr-only">, below target. Show on the chart.</span>
                    </span>
                  </button>
                )
              })
            )}
          </Section>

          <Section label="Nutrient vs target">
            <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
              <span className="text-body">Nutrient</span>
              <select value={nutrientId} onChange={(e) => setPicked(Number(e.target.value))} className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body text-accent outline-none">
                {CHARTABLE.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </label>
            <NutrientTrend days={days} id={nutrientId} unit={nutrient.unit} decimals={nutrient.decimals} />
          </Section>

          <Section label="Weight">
            <WeightTrend days={days} />
          </Section>

          {days.some((d) => d.fatTrend !== null) && (
            <Section label="Body composition">
              <CompositionTrend days={days} />
            </Section>
          )}

          <Section label="Energy in vs out">
            {inAvg !== null && outAvg !== null && (
              <p className="pt-2 text-footnote text-ink-2">
                <Num>{`On logged days: in ${fmtValue(inAvg, 0)} · out ${fmtValue(outAvg, 0)} · balance ${inAvg - outAvg > 0 ? '+' : ''}${fmtValue(inAvg - outAvg, 0)} kcal a day`}</Num>
              </p>
            )}
            <EnergyTrend days={days} />
          </Section>
        </>
      )}
    </Screen>
  )
}
