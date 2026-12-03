import { describe, expect, it } from 'vitest'
import { buildDays, consistentlyLow, dateRange } from './trends'

const profile = { sex: 'male' as const, birthYear: 1996, heightCm: 175, activityLevel: 1.375 }

describe('dateRange', () => {
  it('lists the days ending on a date', () => {
    expect(dateRange('2026-12-01', 3)).toEqual(['2026-11-29', '2026-11-30', '2026-12-01'])
  })
})

describe('buildDays', () => {
  const dates = dateRange('2026-12-03', 3)
  const entries = [
    { date: '2026-12-01', nutrients: { 1008: 1500, 1087: 400 } },
    { date: '2026-12-01', nutrients: { 1008: 500, 1087: null } },
    { date: '2026-12-03', nutrients: { 1008: 1800, 1087: 300 } },
  ]
  const body = [{ date: '2026-12-02', weightKg: 70, exercise: [{ kcal: 343 }] }]
  const days = buildDays(dates, entries, body, profile)

  it('sums logged days and leaves unlogged days as gaps', () => {
    expect(days.map((d) => d.energyIn)).toEqual([2000, null, 1800])
    expect(days[1].values[1087]).toBeNull()
    expect(days[0].values[1087]).toBe(400)
  })
  it('estimates energy out from BMR, activity and exercise, using the weight in force', () => {
    // 2 Dec: (10×70 + 6.25×175 − 5×30 + 5) × 1.375 + 343 = 2267 + 343
    expect(days[1].energyOut).toBe(2610)
    // 1 Dec is before the first weigh-in, so the earliest weight applies
    expect(days[0].energyOut).toBe(2267)
  })
})

describe('consistentlyLow', () => {
  const dates = dateRange('2026-12-04', 4)
  const entries = dates.map((date) => ({ date, nutrients: { 1087: 500, 1089: 9, 1162: date === '2026-12-01' ? 10 : null } }))
  const days = buildDays(dates, entries, [], profile)

  it('lists nutrients averaging under 75% of target over logged days', () => {
    const low = consistentlyLow(days)
    expect(low.map((l) => l.id)).toEqual([1087]) // calcium 500 of 1000 = 50%; iron 9 of 8 is fine
    expect(low[0].percent).toBe(50)
  })
  it('skips nutrients with data on under half the logged days', () => {
    expect(consistentlyLow(days).some((l) => l.id === 1162)).toBe(false) // vitamin C on 1 of 4 days
  })
})

import { niceCeil } from './components/Charts'

describe('niceCeil', () => {
  it('rounds axis tops up to clean numbers', () => {
    expect(niceCeil(2783)).toBe(3000)
    expect(niceCeil(2400)).toBe(2500)
    expect(niceCeil(18.75)).toBe(20)
    expect(niceCeil(0.55)).toBeCloseTo(0.6)
  })
})

describe('buildDays body series', () => {
  const dates = dateRange('2026-12-05', 5)
  const body = [
    { date: '2026-12-01', weightKg: 70, bodyFatPct: 20, exercise: [] },
    { date: '2026-12-03', weightKg: 71, exercise: [] },
  ]
  const days = buildDays(dates, [], body, profile)
  it('gives the trend weight on every day from the first weigh-in, and the raw weigh-ins as points', () => {
    expect(days.map((d) => d.weight)).toEqual([70, null, 71, null, null])
    expect(days[0].weightTrend).toBe(70)
    expect(days[2].weightTrend).toBeCloseTo((0.5625 * 70 + 71) / 1.5625, 1) // 2 days back counts 0.75²
    expect(days[4].weightTrend).toBe(days[2].weightTrend) // no new weigh-ins: the trend holds
  })
  it('gives fat and lean mass only for days with both weight and body fat', () => {
    expect(days[0]).toMatchObject({ fat: 14, lean: 56, fatTrend: 14 })
    expect(days[2].fat).toBeNull()
  })
})

describe('buildDays with measured maintenance on', () => {
  it('sets the energy target from measured maintenance once there is enough data', () => {
    const dates = dateRange('2026-12-01', 1)
    const month = dateRange('2026-11-30', 30)
    const entries = month.map((date) => ({ date, nutrients: { 1008: 2000 } }))
    const body = month.map((date) => ({ date, weightKg: 70, exercise: [] })) // steady weight: maintenance = intake
    const on = buildDays(dates, entries, body, { ...profile, useMeasuredMaintenance: true })
    const off = buildDays(dates, entries, body, profile)
    expect(on[0].ranges[1004]).toEqual({ min: Math.round((0.2 * 2000) / 9), max: Math.round((0.35 * 2000) / 9) })
    expect(off[0].ranges[1004]).not.toEqual(on[0].ranges[1004])
  })
})
