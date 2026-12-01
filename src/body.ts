import { useLiveQuery } from 'dexie-react-hooks'
import { db, type BodyLog } from './db'

export type Exercise = BodyLog['exercise'][number]

/**
 * One day's body log, plus the weight in force that day: the latest weight logged
 * on or before it; for days before the first weigh-in, the earliest one; then the
 * weight once kept in the Settings profile.
 */
export function useDayBody(date: string) {
  return useLiveQuery(async () => {
    const entry = await db.bodyLog.get(date)
    const lastWeight = await db.bodyLog
      .where('date')
      .belowOrEqual(date)
      .reverse()
      .filter((b) => b.weightKg !== undefined)
      .first()
    const firstAfter = lastWeight
      ? undefined
      : await db.bodyLog
          .where('date')
          .above(date)
          .filter((b) => b.weightKg !== undefined)
          .first()
    const legacy = (await db.settings.get('me'))?.weightKg
    const exercise = entry?.exercise ?? []
    return {
      entry,
      exercise,
      exerciseKcal: exercise.reduce((s, e) => s + e.kcal, 0),
      weightKg: lastWeight?.weightKg ?? firstAfter?.weightKg ?? legacy,
      weightDate: lastWeight?.date ?? firstAfter?.date ?? (legacy !== undefined ? 'profile' : undefined),
    }
  }, [date])
}

async function update(date: string, change: (b: BodyLog) => BodyLog) {
  const current = (await db.bodyLog.get(date)) ?? { date, exercise: [] }
  const next = change(current)
  if (next.weightKg === undefined && next.exercise.length === 0) await db.bodyLog.delete(date)
  else await db.bodyLog.put(next)
}

export const saveWeight = (date: string, weightKg: number | undefined) => update(date, (b) => ({ ...b, weightKg }))
export const addExercise = (date: string, e: Exercise) => update(date, (b) => ({ ...b, exercise: [...b.exercise, e] }))
export const removeExercise = (date: string, index: number) => update(date, (b) => ({ ...b, exercise: b.exercise.filter((_, i) => i !== index) }))
