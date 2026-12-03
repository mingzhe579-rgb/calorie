import { describe, expect, it } from 'vitest'
import { addDays } from './date'
import { change4Weeks, massSeries, measuredMaintenance, trendOn, weeklyRate, type Point } from './weight'

const days = (start: string, n: number) => Array.from({ length: n }, (_, i) => addDays(start, i))

describe('trendOn (7-day exponential weighting)', () => {
  it('is the reading itself with one weigh-in, and null before any', () => {
    const pts = [{ date: '2026-11-10', value: 70 }]
    expect(trendOn(pts, '2026-11-09')).toBeNull()
    expect(trendOn(pts, '2026-11-20')).toBe(70)
  })
  it('weights recent readings more: each day back counts 0.75×', () => {
    const pts = [{ date: '2026-11-01', value: 70 }, { date: '2026-11-02', value: 72 }]
    expect(trendOn(pts, '2026-11-02')).toBeCloseTo((0.75 * 70 + 72) / 1.75, 6)
  })
  it('smooths a noisy weigh-in instead of jumping to it', () => {
    const pts: Point[] = days('2026-11-01', 14).map((date) => ({ date, value: 70 }))
    pts.push({ date: '2026-11-15', value: 72 }) // one heavy day (salt, water)
    const t = trendOn(pts, '2026-11-15')!
    expect(t).toBeGreaterThan(70.4)
    expect(t).toBeLessThan(70.6)
  })
})

describe('weeklyRate', () => {
  it('fits a line through the last 28 days of weigh-ins', () => {
    const pts = days('2026-11-01', 28).map((date, i) => ({ date, value: 72 - 0.05 * i }))
    expect(weeklyRate(pts, '2026-11-28')).toBeCloseTo(-0.35, 6)
  })
  it('needs readings at least a week apart', () => {
    expect(weeklyRate(days('2026-11-01', 5).map((date) => ({ date, value: 70 })), '2026-11-05')).toBeNull()
  })
})

describe('4-week change, split into fat and lean mass', () => {
  const logs = days('2026-10-01', 60).map((date, i) => ({ date, weightKg: 75 - 0.03 * i, bodyFatPct: 22 - 0.02 * i }))
  const { fat, lean } = massSeries(logs)
  const w = logs.map((b) => ({ date: b.date, value: b.weightKg }))
  it('splits the weight change into fat and lean that add up', () => {
    const dw = change4Weeks(w, '2026-11-29')!
    const df = change4Weeks(fat, '2026-11-29')!
    const dl = change4Weeks(lean, '2026-11-29')!
    expect(dw).toBeCloseTo(-0.84, 2)
    expect(df + dl).toBeCloseTo(dw, 6)
    expect(df).toBeLessThan(dl) // mostly fat in this made-up month
  })
  it('is null without a reading 4 weeks back', () => {
    expect(change4Weeks(w, '2026-10-20')).toBeNull()
  })
})

describe('measured maintenance', () => {
  // A synthetic month: true maintenance 2,400 kcal, eating 1,900, so losing 500 × 7 / 7700 kg a week,
  // with ±0.4 kg of day-to-day water noise on the scale.
  const start = '2026-11-01'
  const noise = [0.3, -0.2, 0.4, -0.4, 0.1, 0, -0.3, 0.2, 0.4, -0.1, -0.4, 0.3, 0, -0.2]
  const month = days(start, 31)
  const weighIns = month.map((date, i) => ({ date, value: 72 - (500 / 7700) * i + noise[i % noise.length] }))
  const intake = new Map(month.map((d) => [d, 1900]))

  it('recovers the true maintenance within a few hundred kcal', () => {
    const m = measuredMaintenance('2026-12-01', intake, weighIns)
    expect(m.ok).toBe(true)
    if (m.ok) {
      expect(m.days).toBe(28)
      expect(Math.abs(m.kcal - 2400)).toBeLessThan(200)
    }
  })
  it('uses only days before the date: today is still in progress', () => {
    const withToday = new Map(intake).set('2026-12-01', 300)
    expect(measuredMaintenance('2026-12-01', withToday, weighIns)).toEqual(measuredMaintenance('2026-12-01', intake, weighIns))
  })
  it('needs 14 days of history', () => {
    const m = measuredMaintenance('2026-11-11', intake, weighIns)
    expect(m).toMatchObject({ ok: false, days: 9, moreDays: 5 })
  })
  it('needs food logged on 80% of days', () => {
    const sparse = new Map([...intake].filter((_, i) => i % 2 === 0)) // every other day
    const m = measuredMaintenance('2026-12-01', sparse, weighIns)
    expect(m.ok).toBe(false)
    if (!m.ok) expect(m.logged).toBe(14)
  })
  it('needs 10 weigh-ins, and says how many more days', () => {
    const few = weighIns.filter((_, i) => i % 4 === 0) // 8 weigh-ins over the month
    const m = measuredMaintenance('2026-12-01', intake, few)
    expect(m).toMatchObject({ ok: false, moreDays: 3 })
  })
  it('asks for 14 days when nothing is logged yet', () => {
    expect(measuredMaintenance('2026-12-01', new Map(), [])).toMatchObject({ ok: false, days: 0, moreDays: 14 })
  })
})
