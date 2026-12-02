// Daily series for the Trends screen. Days with nothing logged are gaps (null),
// never zeros, and averages only count logged days.
import { NUTRIENTS } from './nutrients'
import { dayTotals, type Nutrients } from './nutrition'
import { addDays, parseISODate } from './date'
import { ACTIVITY_LEVELS, bmr, targetsFor, type Profile, type Range } from './targets'

export type DayInput = { date: string; nutrients: Nutrients; estimated?: Nutrients }
export type BodyInput = { date: string; weightKg?: number; exercise: { kcal: number }[] }

export type DayPoint = {
  date: string
  logged: boolean
  values: Record<number, number | null> // null: nothing logged that day, or no data
  ranges: Record<number, Range>
  energyIn: number | null
  energyOut: number | null // estimated burn: BMR × activity + exercise (no goal adjustment)
  weight: number | null // weigh-in that day
  weightAvg: number | null // 7-day moving average of weigh-ins
}

export function dateRange(end: string, days: number): string[] {
  return Array.from({ length: days }, (_, i) => addDays(end, i - days + 1))
}

/** Mean of the weigh-ins in the 7 days ending on each date (null when none). */
export function movingAverage(dates: string[], weights: Map<string, number>, window = 7): (number | null)[] {
  return dates.map((d) => {
    const inWindow = dateRange(d, window).map((x) => weights.get(x)).filter((w): w is number => w !== undefined)
    return inWindow.length ? Math.round((inWindow.reduce((a, b) => a + b, 0) / inWindow.length) * 10) / 10 : null
  })
}

export function buildDays(dates: string[], entries: DayInput[], body: BodyInput[], profile: Profile): DayPoint[] {
  const byDate = new Map<string, DayInput[]>()
  for (const e of entries) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e])
  const bodyByDate = new Map(body.map((b) => [b.date, b]))
  const weighIns = body.filter((b) => b.weightKg !== undefined).sort((a, b) => a.date.localeCompare(b.date))
  const weights = new Map(weighIns.map((b) => [b.date, b.weightKg!]))
  // The weight in force on a day: latest on or before it, else the earliest, else the profile's.
  const weightOn = (d: string) => [...weighIns].reverse().find((b) => b.date <= d)?.weightKg ?? weighIns[0]?.weightKg ?? profile.weightKg
  const avg = movingAverage(dates, weights)
  const level = ACTIVITY_LEVELS.find((a) => a.value === profile.activityLevel)?.value

  return dates.map((date, i) => {
    const day = byDate.get(date) ?? []
    const totals = dayTotals(day, NUTRIENTS.map((n) => n.id))
    const exercise = (bodyByDate.get(date)?.exercise ?? []).reduce((s, e) => s + e.kcal, 0)
    const p = { ...profile, weightKg: weightOn(date) }
    const base = bmr(p, parseISODate(date))
    const values: Record<number, number | null> = {}
    for (const n of NUTRIENTS) values[n.id] = day.length ? totals[n.id].value : null
    return {
      date,
      logged: day.length > 0,
      values,
      ranges: targetsFor(p, parseISODate(date), { exerciseKcal: exercise }).ranges,
      energyIn: day.length ? (totals[1008].value ?? 0) : null,
      energyOut: base === null || !level ? null : Math.round(base * level + exercise),
      weight: weights.get(date) ?? null,
      weightAvg: avg[i],
    }
  })
}

export type LowNutrient = { id: number; average: number; percent: number; days: number; range: Range }

/** Nutrients averaging under 75% of target over the logged days in the range. */
export function consistentlyLow(days: DayPoint[], threshold = 0.75): LowNutrient[] {
  const logged = days.filter((d) => d.logged)
  if (!logged.length) return []
  const out: LowNutrient[] = []
  for (const n of NUTRIENTS) {
    const withData = logged.filter((d) => d.values[n.id] !== null)
    // Too little data to judge: under half the logged days had a value.
    if (withData.length < logged.length / 2) continue
    const range = logged[logged.length - 1].ranges[n.id]
    if (range?.min === undefined) continue
    const average = withData.reduce((s, d) => s + d.values[n.id]!, 0) / withData.length
    if (average < range.min * threshold) out.push({ id: n.id, average, percent: (average / range.min) * 100, days: withData.length, range })
  }
  return out.sort((a, b) => a.percent - b.percent)
}
