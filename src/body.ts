import { useLiveQuery } from 'dexie-react-hooks'
import { db, type BodyLog, type Settings } from './db'
import { addDays } from './date'
import { dayTotals } from './nutrition'
import { measuredMaintenance, trendOn, type Maintenance, type Point } from './weight'

export type Exercise = BodyLog['exercise'][number]

/**
 * One day's body log, plus the weight used for energy that day: the trend weight (7-day
 * exponential average of weigh-ins on or before it); for days before the first weigh-in,
 * that first weigh-in; then the weight once kept in the Settings profile. Also the
 * measured maintenance from the days before it.
 */
export function useDayBody(date: string) {
  return useLiveQuery(async () => {
    const logs = await db.bodyLog.orderBy('date').toArray()
    const entry = logs.find((b) => b.date === date)
    const weighIns: Point[] = logs.filter((b) => b.weightKg !== undefined).map((b) => ({ date: b.date, value: b.weightKg! }))
    const legacy = (await db.settings.get('me'))?.weightKg
    // Latest day on or before this one with both a weight and body fat, for fat and lean mass.
    const paired = [...logs].reverse().find((b) => b.date <= date && b.weightKg !== undefined && b.bodyFatPct !== undefined)
    const diary = await db.diary.where('date').between(addDays(date, -29), date, true, false).toArray()
    const intake = new Map<string, number>()
    for (const d of new Set(diary.map((e) => e.date))) intake.set(d, dayTotals(diary.filter((e) => e.date === d), [1008])[1008].value ?? 0)
    const exercise = entry?.exercise ?? []
    const trend = trendOn(weighIns, date)
    return {
      entry,
      logs,
      weighIns,
      exercise,
      exerciseKcal: exercise.reduce((s, e) => s + e.kcal, 0),
      weightKg: trend ?? weighIns[0]?.value ?? legacy,
      weightSource: (trend !== null ? 'trend' : weighIns.length ? 'first' : legacy !== undefined ? 'profile' : undefined) as 'trend' | 'first' | 'profile' | undefined,
      paired,
      maintenance: measuredMaintenance(date, intake, weighIns),
    }
  }, [date])
}

export type DayBody = NonNullable<ReturnType<typeof useDayBody>>

/** True when the energy target comes from measured maintenance: switched on, and enough data. */
export const usesMeasured = (s: Pick<Settings, 'useMeasuredMaintenance'>, m: Maintenance): m is Extract<Maintenance, { ok: true }> =>
  Boolean(s.useMeasuredMaintenance && m.ok)

/** What targetsFor needs from the body log. Measured maintenance already includes usual exercise. */
export function targetInput(s: Settings, day: DayBody) {
  const m = usesMeasured(s, day.maintenance) ? day.maintenance : null
  return { weightKg: day.weightKg, exerciseKcal: m ? 0 : day.exerciseKcal, maintenanceKcal: m?.kcal }
}

async function update(date: string, change: (b: BodyLog) => BodyLog) {
  const current = (await db.bodyLog.get(date)) ?? { date, exercise: [] }
  const next = change(current)
  if (next.weightKg === undefined && next.bodyFatPct === undefined && next.exercise.length === 0) await db.bodyLog.delete(date)
  else await db.bodyLog.put(next)
}

// A weight typed in replaces an imported one, so it no longer counts as a scale reading.
export const saveWeight = (date: string, weightKg: number | undefined) => update(date, (b) => ({ ...b, weightKg, weightAt: undefined }))
export const saveBodyFat = (date: string, bodyFatPct: number | undefined) => update(date, (b) => ({ ...b, bodyFatPct }))
export const addExercise = (date: string, e: Exercise) => update(date, (b) => ({ ...b, exercise: [...b.exercise, e] }))
export const removeExercise = (date: string, index: number) => update(date, (b) => ({ ...b, exercise: b.exercise.filter((_, i) => i !== index) }))
