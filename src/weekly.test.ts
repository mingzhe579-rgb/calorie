import { describe, expect, it } from 'vitest'
import { buildWeek, contributors, insights, interpretation, isDrink, sgtToday, weekDates, weekStart, type WeekEntry } from './weekly'

// Made-up logs only.
const profile = { sex: 'male' as const, birthYear: 1996, heightCm: 175, activityLevel: 1.375 }
const MON = '2026-11-23'
let t = 0
const entry = (date: string, name: string, foodId: string, nutrients: Record<number, number | null>, meal: WeekEntry['meal'] = 'lunch', estimated?: Record<number, number>): WeekEntry => ({
  date,
  name,
  foodId,
  meal,
  nutrients,
  estimated,
  loggedAt: Date.parse(`${date}T12:00:00+08:00`) + t++ * 60000,
})
const full = (kcal: number, extra: Record<number, number | null> = {}) => ({ 1008: kcal, 1003: 30, 1093: 900, 1162: 30, 1087: 300, ...extra })

describe('week boundaries (Asia/Singapore, Mon–Sun)', () => {
  it('starts weeks on Monday', () => {
    expect(weekStart('2026-11-26')).toBe(MON) // Thursday
    expect(weekStart('2026-11-29')).toBe(MON) // Sunday is the last day
    expect(weekStart(MON)).toBe(MON)
    expect(weekDates(MON)).toEqual(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'])
  })
  it('turns the week at midnight in Singapore, not UTC', () => {
    expect(weekStart(sgtToday(Date.parse('2026-11-29T23:30:00+08:00')))).toBe(MON) // still Sunday in SG (15:30 UTC)
    expect(weekStart(sgtToday(Date.parse('2026-11-30T00:30:00+08:00')))).toBe('2026-11-30') // Monday in SG, Sunday in UTC
  })
})

describe('contributors', () => {
  it('gives each food its share of the weekly total; shares add to 100', () => {
    const es = [
      entry(MON, 'Laksa', 'sg:1', { 1093: 3000 }),
      entry('2026-11-24', 'Laksa', 'sg:1', { 1093: 3000 }),
      entry(MON, 'Kopi', 'sg:2', { 1093: 50 }),
      entry(MON, 'Banana', 'usda:1', { 1093: null }, 'snacks', { 1093: 1 }),
      entry(MON, 'Water', 'usda:2', { 1093: 0 }),
    ]
    const c = contributors(es, 1093)
    expect(c.map((x) => x.name)).toEqual(['Laksa', 'Kopi', 'Banana']) // grouped, largest first, zeros dropped
    expect(c.reduce((s, x) => s + x.percent, 0)).toBeCloseTo(100, 10)
    expect(c[0].percent).toBeCloseTo((6000 / 6051) * 100, 6)
  })
})

describe('buildWeek', () => {
  const es = [
    entry('2026-11-23', 'Chicken rice', 'sg:1', full(600, { 1162: null }), 'lunch', { 1162: 4 }),
    entry('2026-11-24', 'Laksa', 'sg:2', full(700, { 1093: 3000 })),
    entry('2026-11-25', 'Laksa', 'sg:2', full(700, { 1093: 3000 })),
    entry('2026-11-26', 'Laksa', 'sg:2', full(700, { 1093: 3000, 1087: null })),
    entry('2026-11-27', 'Laksa', 'sg:2', full(700, { 1093: 3000 })),
  ]
  const w = buildWeek(MON, es, [], profile, '2026-12-03')

  it('averages over logged days only; unlogged days are blank, not zero', () => {
    expect(w.logged).toBe(5)
    expect(w.rows[1003].days[5]).toEqual({ kind: 'none' })
    expect(w.rows[1003].avg).toMatchObject({ kind: 'value', value: 30 })
  })
  it('keeps the daily rules in day cells: "~" for estimates, ND when no food has a value', () => {
    expect(w.rows[1162].days[0]).toMatchObject({ kind: 'value', estimated: true })
    expect(w.rows[1087].days[3]).toEqual({ kind: 'nd' })
    // Averaged over the 4 days with a value, and "~" because one logged day had none.
    expect(w.rows[1087].avg).toMatchObject({ kind: 'value', estimated: true })
    expect(w.rows[1162].avg).toMatchObject({ kind: 'value', estimated: true })
  })
  it('flags the weekly average and counts low and high days', () => {
    expect(w.rows[1093].avg).toMatchObject({ kind: 'value', value: 2580, flag: 'H' })
    expect(w.rows[1093].highDays).toBe(4)
    expect(w.rows[1162].lowDays).toBe(5)
  })
  it('writes the interpretation from the 4-of-7-days rule', () => {
    const text = interpretation(w)
    expect(text).toContain('Below range on 4 or more days: ')
    expect(text).toContain('Vitamin C (5 days)')
    expect(text).toContain('Above range on 4 or more days: Sodium (4 days)')
    expect(text).toContain('5 of 7 days logged.')
  })
})

describe('insights', () => {
  const ctx = { priorFoodIds: new Set(['sg:2']), loggedDates: new Set<string>(), body: [] }

  it('hides food insights when fewer than 3 days are logged', () => {
    const w = buildWeek(MON, [entry(MON, 'Laksa', 'sg:2', full(700)), entry('2026-11-24', 'Laksa', 'sg:2', full(700))], [], profile, '2026-12-03')
    expect(insights(w, ctx)).toEqual([])
  })

  it('states its basis when the week is incomplete, and counts drinks, hawker and new foods', () => {
    const es = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-28'].flatMap((d) => [
      entry(d, 'Laksa', 'sg:2', full(700, { 1093: 3200 })),
      entry(d, 'Kopi-O', 'sg:9', full(60, { 1093: 10 }), 'breakfast'),
    ])
    const w = buildWeek(MON, es, [], profile, '2026-12-03')
    const list = insights(w, ctx)
    const counts = list.find((i) => i.key === 'counts')!
    expect(counts.text).toContain('8 entries: 4 drinks, 8 hawker dishes')
    expect(counts.text).toContain('1 new food first logged this week: Kopi-O')
    expect(counts.basis).toBe('Based on 4 of 7 days.')
    expect(list.find((i) => i.key === 'contributors')!.text).toBe("Sodium averaged 3,210 mg a day (above range). Laksa 100 %, Kopi-O < 1 % of the week's total.")
    expect(list.find((i) => i.key === 'weekend')!.text).toContain('weekend 760 kcal a day (1 day)')
  })

  it('finds the unsung hero: a small share of kcal with a big share of micronutrients', () => {
    const es = ['2026-11-23', '2026-11-24', '2026-11-25'].flatMap((d) => [
      entry(d, 'Nasi lemak', 'sg:3', { 1008: 800, 1003: 20, 1087: 100, 1089: 2 }),
      entry(d, 'Spinach', 'usda:5', { 1008: 40, 1003: 3, 1087: 200, 1089: 3 }),
      entry(d, 'Teh', 'sg:4', { 1008: 160, 1003: 2, 1087: 50, 1089: 0.2 }),
    ])
    const hero = insights(buildWeek(MON, es, [], profile, '2026-12-03'), ctx).find((i) => i.key === 'hero')!
    expect(hero.text).toMatch(/^Spinach: 4 % of the week's kcal/)
  })

  it('compares with last week only when last week has enough days', () => {
    const week = (start: string, sodium: number, days: number) =>
      buildWeek(start, weekDates(start).slice(0, days).map((d) => entry(d, 'Laksa', 'sg:2', full(700, { 1093: sodium }))), [], profile, '2026-12-03')
    const cur = week(MON, 2000, 7)
    expect(insights(cur, { ...ctx, prev: week('2026-11-16', 2500, 7) }).find((i) => i.key === 'changes')!.text).toBe('Down: Sodium −20 %. Daily averages.')
    expect(insights(cur, { ...ctx, prev: week('2026-11-16', 2500, 2) }).find((i) => i.key === 'changes')).toBeUndefined()
  })

  it('counts the logging streak back from the week’s last day', () => {
    const w = buildWeek(MON, [], [], profile, '2026-12-03')
    const dates = new Set(['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-20'])
    expect(insights(w, { ...ctx, loggedDates: dates }).find((i) => i.key === 'streak')!.text).toBe('4 days in a row, to Sun, 29 Nov.')
  })

  it('reports trend weight over the week with the fat and lean split', () => {
    const body = ['2026-11-16', '2026-11-22', '2026-11-29'].map((date, i) => ({ date, weightKg: 72 - i * 0.5, bodyFatPct: 20, exercise: [] }))
    const w = buildWeek(MON, [], body, profile, '2026-12-03')
    expect(insights(w, { ...ctx, body }).find((i) => i.key === 'weight')!.text).toMatch(/kg \(−.* kg\)\. Fat mass −.* kg, lean mass −.* kg\.$/)
  })
})

describe('isDrink', () => {
  it('matches drink words, not words that contain them', () => {
    expect(['Kopi C', 'Teh tarik', 'Iced lemon tea', 'Orange juice', 'Bubble tea'].every(isDrink)).toBe(true)
    expect(['Beef steak', 'Chicken rice', 'Tealeaf egg'].some(isDrink)).toBe(false)
  })
})
