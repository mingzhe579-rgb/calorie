import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { ACTIVITIES, ACTIVITY_LEVELS, energyTarget, targetsFor } from './targets'
import { addDays, parseISODate } from './date'
import { exerciseBaseline, type Maintenance } from './weight'
import { addExercise } from './body'
import { db } from './db'

const now = new Date(2026, 11, 1)
const man = { sex: 'male' as const, birthYear: 1996, heightCm: 175, weightKg: 70, activityLevel: 1.2 }

describe('protein in g/kg (M16)', () => {
  it('follows body weight', () => {
    expect(targetsFor({ ...man, proteinPerKg: 1.4 }, now).ranges[1003]).toEqual({ min: 98 })
    expect(targetsFor({ ...man, proteinPerKg: 1.4 }, now, { weightKg: 72.4 }).ranges[1003]).toEqual({ min: 101 })
    expect(targetsFor(man, now).ranges[1003]).toEqual({ min: 56 }) // 0.8, the RDA, by default
  })
  it('reports its basis, unless an explicit override wins', () => {
    expect(targetsFor({ ...man, proteinPerKg: 1.4 }, now).proteinBasis).toEqual({ perKg: 1.4, weightKg: 70 })
    const t = targetsFor({ ...man, proteinPerKg: 1.4, targetOverrides: { 1003: { min: 120 } } }, now)
    expect(t.ranges[1003]).toEqual({ min: 120 })
    expect(t.proteinBasis).toBeUndefined()
  })
})

describe('activity levels and exercise (M16)', () => {
  it('describes daily life without changing the multipliers', () => {
    expect(ACTIVITY_LEVELS.map((a) => a.value)).toEqual([1.2, 1.375, 1.55, 1.725, 1.9])
    expect(ACTIVITY_LEVELS.map((a) => a.note)).toEqual([
      'mostly sitting (desk, study)',
      'on your feet some of the day',
      'on your feet most of the day',
      'physical job or duty',
      'heavy physical work',
    ])
  })
  it('lists the Compendium cycling tiers', () => {
    const cycling = ACTIVITIES.filter((a) => /Cycling|Indoor trainer/.test(a.name)).map((a) => a.met)
    expect(cycling).toEqual([4.0, 6.8, 8.0, 10.0, 12.0, 15.8, 6.8, 8.8])
  })
  it('stores a direct-kcal entry as entered', async () => {
    await addExercise('2026-12-01', { name: 'Morning ride', minutes: 95, kcal: 812.5 })
    expect((await db.bodyLog.get('2026-12-01'))?.exercise).toEqual([{ name: 'Morning ride', minutes: 95, kcal: 812.5 }])
  })
})

describe('measured maintenance spreads logged exercise (M16)', () => {
  // Made-up week: rides on Tuesday, Thursday and Saturday, the same every week.
  const ride: Record<number, number> = { 2: 600, 4: 800, 6: 1200 }
  const exerciseOn = (d: string) => ride[parseISODate(d).getDay()] ?? 0
  const m: Extract<Maintenance, { ok: true }> = { ok: true, kcal: 2500, days: 7, logged: 7, weighIns: 7, intake: 2500, trendChange: 0 }
  const p = { ...man, goal: { kind: 'lose' as const, kcalPerDay: 300 } }
  const week = Array.from({ length: 7 }, (_, i) => addDays('2026-12-07', i))
  const targets = week.map((d) => energyTarget(p, now, exerciseOn(d), exerciseBaseline(d, m, exerciseOn).baseline)!)

  it('takes the window’s average exercise out of the baseline', () => {
    expect(exerciseBaseline('2026-12-07', m, exerciseOn)).toEqual({ baseline: 2500 - 2600 / 7, averageExercise: 2600 / 7 })
  })
  it('sums over a week to 7 × measured maintenance − goal', () => {
    const sum = targets.reduce((s, t) => s + t, 0)
    expect(Math.abs(sum - 7 * (2500 - 300))).toBeLessThanOrEqual(4) // each day rounds to the kcal
  })
  it('gives ride days more than rest days', () => {
    const saturday = targets[week.findIndex((d) => parseISODate(d).getDay() === 6)]
    const monday = targets[week.findIndex((d) => parseISODate(d).getDay() === 1)]
    expect(saturday - monday).toBe(1200)
  })
})
