// Daily series for the Trends screen. Days with nothing logged are gaps (null),
// never zeros, and averages only count logged days.
import { NUTRIENTS } from './nutrients'
import { dayTotals, type Nutrients, type Total } from './nutrition'
import { addDays, parseISODate } from './date'
import { ACTIVITY_LEVELS, bmr, targetsFor, type Profile, type Range } from './targets'
import { exerciseBaseline, massSeries, measuredMaintenance, trendOn, type Point } from './weight'
import { isHoliday, skipsWeight, type Holiday } from './holiday'

export type DayInput = { date: string; nutrients: Nutrients; estimated?: Nutrients }
export type BodyInput = { date: string; weightKg?: number; bodyFatPct?: number; exercise: { kcal: number }[] }

export type DayPoint = {
  date: string
  logged: boolean
  holiday: boolean // M18: a holiday day, left out of averages and flags
  weightSkipped: boolean // M18: a holiday or settling day, whose weigh-in stays out of the trend
  values: Record<number, number | null> // null: nothing logged that day, or no data
  totals: Record<number, Total> // with coverage and estimates, for report cells
  ranges: Record<number, Range>
  energyTarget: number | null // the day's energy target (formula or measured, as on the Diary)
  energyIn: number | null
  energyOut: number | null // estimated burn: BMR × activity + exercise (no goal adjustment)
  weight: number | null // weigh-in that day
  weightTrend: number | null // 7-day exponentially weighted average of weigh-ins
  fat: number | null // fat mass that day (weight × body fat %), when both were logged
  fatTrend: number | null
  lean: number | null
  leanTrend: number | null
}

export function dateRange(end: string, days: number): string[] {
  return Array.from({ length: days }, (_, i) => addDays(end, i - days + 1))
}

export function buildDays(dates: string[], entries: DayInput[], body: BodyInput[], profile: Profile, holidays: Holiday[] = []): DayPoint[] {
  const byDate = new Map<string, DayInput[]>()
  for (const e of entries) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e])
  const bodyByDate = new Map(body.map((b) => [b.date, b]))
  const weighIns: Point[] = body.filter((b) => b.weightKg !== undefined).map((b) => ({ date: b.date, value: b.weightKg! })).sort((a, b) => a.date.localeCompare(b.date))
  const weights = new Map(weighIns.map((p) => [p.date, p.value]))
  // Weigh-ins on holiday and settling days are charted but left out of every trend (M18).
  const skip = (d: string) => skipsWeight(holidays, d)
  const trendIns = weighIns.filter((p) => !skip(p.date))
  // The weight used for energy on a day: its trend weight, else the first weigh-in, else the profile's.
  const weightOn = (d: string) => trendOn(trendIns, d) ?? weighIns[0]?.value ?? profile.weightKg
  const mass = massSeries(body)
  const trendMass = massSeries(body.filter((b) => !skip(b.date)))
  const fats = new Map(mass.fat.map((p) => [p.date, p.value]))
  const leans = new Map(mass.lean.map((p) => [p.date, p.value]))
  const level = ACTIVITY_LEVELS.find((a) => a.value === profile.activityLevel)?.value
  // Energy eaten per logged day, over every entry given (callers pass 29 days before the range too).
  const intake = new Map<string, number>()
  for (const [d, list] of byDate) intake.set(d, dayTotals(list, [1008])[1008].value ?? 0)
  const round1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10)

  return dates.map((date) => {
    const day = byDate.get(date) ?? []
    const totals = dayTotals(day, NUTRIENTS.map((n) => n.id))
    const exercise = (bodyByDate.get(date)?.exercise ?? []).reduce((s, e) => s + e.kcal, 0)
    const p = { ...profile, weightKg: weightOn(date) }
    const base = bmr(p, parseISODate(date))
    const m = profile.useMeasuredMaintenance ? measuredMaintenance(date, intake, weighIns, skip) : null
    // Measured mode spreads logged exercise: baseline + this day's exercise (M16).
    const energyInput = m?.ok
      ? { exerciseKcal: exercise, maintenanceKcal: exerciseBaseline(date, m, (d) => (bodyByDate.get(d)?.exercise ?? []).reduce((s, e) => s + e.kcal, 0), skip).baseline }
      : { exerciseKcal: exercise }
    const values: Record<number, number | null> = {}
    for (const n of NUTRIENTS) values[n.id] = day.length ? totals[n.id].value : null
    return {
      date,
      logged: day.length > 0,
      holiday: isHoliday(holidays, date),
      weightSkipped: skip(date),
      values,
      totals,
      ...(({ ranges, energy }) => ({ ranges, energyTarget: energy }))(targetsFor(p, parseISODate(date), energyInput)),
      energyIn: day.length ? (totals[1008].value ?? 0) : null,
      energyOut: base === null || !level ? null : Math.round(base * level + exercise),
      weight: weights.get(date) ?? null,
      weightTrend: round1(trendOn(trendIns, date)),
      fat: round1(fats.get(date) ?? null),
      fatTrend: round1(trendOn(trendMass.fat, date)),
      lean: round1(leans.get(date) ?? null),
      leanTrend: round1(trendOn(trendMass.lean, date)),
    }
  })
}

export type LowNutrient = { id: number; average: number; percent: number; days: number; range: Range }

/** Nutrients averaging under 75% of target over the logged days in the range, holidays left out (M18). */
export function consistentlyLow(days: DayPoint[], threshold = 0.75): LowNutrient[] {
  const logged = days.filter((d) => d.logged && !d.holiday)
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
