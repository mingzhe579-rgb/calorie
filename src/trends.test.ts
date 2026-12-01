import { describe, expect, it } from 'vitest'
import { buildDays, consistentlyLow, dateRange, movingAverage } from './trends'

const profile = { sex: 'male' as const, birthYear: 1996, heightCm: 175, activityLevel: 1.375 }

describe('dateRange', () => {
  it('lists the days ending on a date', () => {
    expect(dateRange('2026-12-01', 3)).toEqual(['2026-11-29', '2026-11-30', '2026-12-01'])
  })
})

describe('movingAverage', () => {
  it('averages weigh-ins in the trailing 7 days and skips days without any', () => {
    const dates = dateRange('2026-12-10', 10)
    const w = new Map([['2026-12-01', 70], ['2026-12-03', 71], ['2026-12-09', 69]])
    const avg = movingAverage(dates, w)
    expect(avg[0]).toBe(70) // 1 Dec: only itself
    expect(avg[2]).toBe(70.5) // 3 Dec: 70 and 71
    expect(avg[8]).toBe(70) // 9 Dec: 71 (3 Dec) and 69
    expect(avg[9]).toBe(69) // 10 Dec: 3 Dec has left the window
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
