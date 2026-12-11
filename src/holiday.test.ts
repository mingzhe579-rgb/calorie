import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { addDays } from './date'
import { currentHoliday, isHoliday, isSettling, lookback, skipsWeight, turnOff, welcomeBackDue, type Holiday } from './holiday'
import { exerciseBaseline, measuredMaintenance, type Point } from './weight'
import { buildDays, consistentlyLow } from './trends'
import { buildWeek, insights, interpretation, loggingStreak, type WeekEntry } from './weekly'
import { db } from './db'
import { backupToZip, makeBackup, parseBackup, readBackup, restoreBackup, SCHEMA_VERSION } from './backup'

// Made-up logs only (SPEC.md M18).
const days = (start: string, n: number) => Array.from({ length: n }, (_, i) => addDays(start, i))
const profile = { sex: 'male' as const, birthYear: 1996, heightCm: 175, activityLevel: 1.2 }

describe('holiday periods', () => {
  const trip: Holiday = { start: '2026-12-10', end: '2026-12-16' }
  it('covers its days, both ends inclusive; an open one runs on', () => {
    expect(isHoliday([trip], '2026-12-09')).toBe(false)
    expect(isHoliday([trip], '2026-12-10')).toBe(true)
    expect(isHoliday([trip], '2026-12-16')).toBe(true)
    expect(isHoliday([trip], '2026-12-17')).toBe(false)
    expect(isHoliday([{ start: '2026-12-10' }], '2027-03-01')).toBe(true)
    expect(currentHoliday([trip], '2026-12-12')).toBe(trip)
  })
  it('is followed by 4 settling days, which skip the weight but are not holidays', () => {
    expect(['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'].every((d) => isSettling([trip], d) && skipsWeight([trip], d))).toBe(true)
    expect(isSettling([trip], '2026-12-21')).toBe(false)
    expect(isSettling([trip], '2026-12-16')).toBe(false) // a holiday day, not settling
    expect(isSettling([{ start: '2026-12-10' }], '2026-12-30')).toBe(false) // still on holiday: nothing to settle yet
  })
  it('turning off early ends it yesterday; one not started yet is removed', () => {
    expect(turnOff({ id: 1, start: '2026-12-10' }, '2026-12-14')).toEqual({ id: 1, start: '2026-12-10', end: '2026-12-13' })
    expect(turnOff({ id: 1, start: '2026-12-10', end: '2026-12-20' }, '2026-12-14')).toEqual({ id: 1, start: '2026-12-10', end: '2026-12-13' })
    expect(turnOff({ id: 1, start: '2026-12-14' }, '2026-12-14')).toBeNull() // started today
    expect(turnOff({ id: 1, start: '2026-12-20' }, '2026-12-14')).toBeNull() // scheduled
  })
  it('loads food logs from far enough back to cover skipped days', () => {
    expect(lookback([], '2026-12-30', 29)).toBe('2026-12-01')
    expect(lookback([trip], '2026-12-30', 29)).toBe('2026-11-20') // 7 holiday + 4 settling days further back
  })
  it('welcomes back once, for a holiday that just ended', () => {
    expect(welcomeBackDue([trip], '2026-12-16', undefined)).toBeNull() // last day: still away
    expect(welcomeBackDue([trip], '2026-12-17', undefined)).toBe(trip)
    expect(welcomeBackDue([trip], '2026-12-17', '2026-12-16')).toBeNull() // already shown
    expect(welcomeBackDue([trip], '2027-01-15', undefined)).toBeNull() // long ago
    expect(welcomeBackDue([{ start: '2026-12-10' }], '2026-12-20', undefined)).toBeNull() // still on
  })
})

/**
 * A steady month: 2,300 kcal a day and a weigh-in every day, losing 0.05 kg a day. The same
 * month again with a week's holiday spliced in: unlogged meals, a 2 kg jump from travel food,
 * then 4 settling days with the weight coming back down.
 */
function months() {
  const before = days('2026-11-01', 20)
  const after = days('2026-11-21', 12)
  const steady = [...before, ...after]
  const weight = (i: number) => 72 - 0.05 * i
  const base = { intake: new Map(steady.map((d) => [d, 2300])), weighIns: steady.map((d, i) => ({ date: d, value: weight(i) })) as Point[] }
  // With the holiday: 7 holiday days + 4 settling days between the two parts.
  const shift = (d: string) => (d < '2026-11-21' ? d : addDays(d, 11))
  const holiday: Holiday = { start: '2026-11-21', end: '2026-11-27' }
  const intake = new Map([...base.intake].map(([d, k]) => [shift(d), k]))
  const weighIns = base.weighIns.map((p) => ({ date: shift(p.date), value: p.value }))
  for (const d of days('2026-11-21', 7)) {
    intake.set(d, 3800) // some days logged, and high
    weighIns.push({ date: d, value: 74 })
  }
  for (const [i, d] of days('2026-11-28', 4).entries()) weighIns.push({ date: d, value: 73.5 - 0.4 * i }) // settling
  return { base, intake, weighIns, holiday, end: { base: addDays(after[after.length - 1], 1), trip: addDays(shift(after[after.length - 1]), 1) } }
}

describe('measured maintenance skips holiday and settling days', () => {
  const m = months()
  const skip = (d: string) => skipsWeight([m.holiday], d)

  it('a holiday week leaves measured maintenance unchanged', () => {
    const without = measuredMaintenance(m.end.base, m.base.intake, m.base.weighIns)
    const withTrip = measuredMaintenance(m.end.trip, m.intake, m.weighIns, skip)
    expect(without.ok).toBe(true)
    expect(withTrip).toEqual(without)
  })
  it('would be thrown off if the holiday counted', () => {
    const counted = measuredMaintenance(m.end.trip, m.intake, m.weighIns)
    const without = measuredMaintenance(m.end.base, m.base.intake, m.base.weighIns)
    expect(counted.ok && without.ok && Math.abs(counted.kcal - without.kcal)).toBeGreaterThan(100)
  })
  it('includes the 4 settling days in what is skipped', () => {
    // Skipping only the holiday lets the settling weigh-ins (water weight) into the trend.
    const holidayOnly = measuredMaintenance(m.end.trip, m.intake, m.weighIns, (d) => isHoliday([m.holiday], d))
    const without = measuredMaintenance(m.end.base, m.base.intake, m.base.weighIns)
    expect(holidayOnly).not.toEqual(without)
  })
  it('spreads exercise over the same kept days', () => {
    const r = measuredMaintenance(m.end.trip, m.intake, m.weighIns, skip)
    if (!r.ok) throw new Error('expected enough data')
    // 300 kcal on every kept day, 2000 on holiday days: the average stays 300.
    const b = exerciseBaseline(m.end.trip, r, (d) => (isHoliday([m.holiday], d) ? 2000 : 300), skip)
    expect(b.averageExercise).toBe(300)
  })
  it('is unchanged with no holidays', () => {
    expect(measuredMaintenance(m.end.base, m.base.intake, m.base.weighIns, () => false)).toEqual(measuredMaintenance(m.end.base, m.base.intake, m.base.weighIns))
  })
})

describe('trend weight and Trends', () => {
  const trip: Holiday = { start: '2026-12-03', end: '2026-12-05' }
  const body = days('2026-12-01', 10).map((d) => ({ date: d, weightKg: isHoliday([trip], d) || isSettling([trip], d) ? 75 : 70, exercise: [] }))
  const entries = days('2026-12-01', 10).map((d) => ({ date: d, nutrients: { 1008: isHoliday([trip], d) ? 4000 : 2000, 1162: isHoliday([trip], d) ? 0 : 200 } }))

  it('leaves holiday and settling weigh-ins out of the trend, but keeps them charted', () => {
    const out = buildDays(days('2026-12-01', 10), entries, body, profile, [trip])
    expect(out.every((d) => d.weightTrend === 70)).toBe(true)
    expect(out.find((d) => d.date === '2026-12-04')).toMatchObject({ weight: 75, holiday: true, weightSkipped: true })
    expect(out.find((d) => d.date === '2026-12-07')).toMatchObject({ weight: 75, holiday: false, weightSkipped: true })
    expect(out.find((d) => d.date === '2026-12-10')).toMatchObject({ weightSkipped: false })
    // Without the holiday, the 75 kg readings pull the trend up.
    expect(buildDays(days('2026-12-01', 10), entries, body, profile).some((d) => d.weightTrend! > 71)).toBe(true)
  })
  it('leaves holiday days out of "consistently low"', () => {
    // Vitamin C 80 mg on tracked days (89% of the 90 mg RDA), none on the 3 holiday days.
    const c = days('2026-12-01', 10).map((d) => ({ date: d, nutrients: { 1008: 2000, 1162: isHoliday([trip], d) ? 0 : 80 } }))
    expect(consistentlyLow(buildDays(days('2026-12-01', 10), c, body, profile, [trip])).some((l) => l.id === 1162)).toBe(false)
    // Counted, the holiday zeros pull the average to 56 mg, under 75% of target.
    expect(consistentlyLow(buildDays(days('2026-12-01', 10), c, body, profile)).some((l) => l.id === 1162)).toBe(true)
  })
})

describe('weekly report with holiday days', () => {
  const MON = '2026-11-23'
  const trip: Holiday = { start: '2026-11-26', end: '2026-11-29' } // Thu–Sun
  let t = 0
  const entry = (date: string, kcal: number, vitC: number): WeekEntry => ({ date, name: 'Plate', foodId: 'sg:1', meal: 'lunch', nutrients: { 1008: kcal, 1162: vitC }, loggedAt: Date.parse(`${date}T12:00:00+08:00`) + t++ })
  // Mon–Wed tracked with plenty of vitamin C; the holiday days have none.
  const es = [entry(MON, 2000, 200), entry('2026-11-24', 2000, 200), entry('2026-11-25', 2000, 200), entry('2026-11-26', 3500, 0), entry('2026-11-27', 3500, 0), entry('2026-11-28', 3500, 0), entry('2026-11-29', 3500, 0)]
  const w = buildWeek(MON, es, [], profile, '2026-12-10', [trip])

  it('averages, flags and counts only tracked days', () => {
    expect(w.logged).toBe(3)
    expect(w.holidays).toBe(4)
    const vitC = w.rows[1162]
    expect(vitC.avg).toMatchObject({ kind: 'value', value: 200, flag: null })
    expect(vitC.lowDays).toBe(0) // four 0 mg holiday days, none counted
    expect(vitC.days[4]).toMatchObject({ kind: 'value', value: 0, flag: null }) // shown, never flagged
    expect(w.rows[1008].avg).toMatchObject({ value: 2000 })
    expect(w.entries).toHaveLength(3)
  })
  it('says the holiday days were excluded', () => {
    expect(interpretation(w)).toContain('3 of 7 days logged. 4 holiday days excluded.')
    const list = insights(w, { priorFoodIds: new Set(), loggedDates: new Set(es.map((e) => e.date)), body: [], holidays: [trip] })
    expect(list.find((i) => i.key === 'counts')?.basis).toBe('Based on 3 of 7 days. 4 holiday days excluded.')
  })
  it('without the holiday, the same week flags vitamin C', () => {
    const plain = buildWeek(MON, es, [], profile, '2026-12-10')
    expect(plain.rows[1162].lowDays).toBe(4)
    expect(interpretation(plain)).not.toContain('holiday')
  })
})

describe('logging streak', () => {
  const trip: Holiday = { start: '2026-12-04', end: '2026-12-08' }
  const logged = new Set([...days('2026-12-01', 3), ...days('2026-12-09', 3)]) // 1–3 and 9–11; 4–8 away, nothing logged

  it('pauses over a holiday instead of resetting', () => {
    expect(loggingStreak('2026-12-11', logged, [trip])).toEqual({ days: 6, last: '2026-12-11', paused: 5 })
    expect(loggingStreak('2026-12-11', logged)).toEqual({ days: 3, last: '2026-12-11', paused: 0 }) // without it: reset
  })
  it('carries on through a holiday still under way', () => {
    expect(loggingStreak('2026-12-06', logged, [trip])).toEqual({ days: 3, last: '2026-12-03', paused: 0 })
  })
  it('does not count food logged on holiday days', () => {
    const withTripLogs = new Set([...logged, '2026-12-05'])
    expect(loggingStreak('2026-12-11', withTripLogs, [trip]).days).toBe(6)
  })
  it('a holiday before the streak began is not a pause', () => {
    const later = new Set(days('2026-12-09', 3))
    expect(loggingStreak('2026-12-11', later, [trip])).toEqual({ days: 3, last: '2026-12-11', paused: 0 })
  })
})

describe('backup with holidays', () => {
  const wipe = () => Promise.all([db.diary.clear(), db.customFoods.clear(), db.recipes.clear(), db.bodyLog.clear(), db.settings.clear(), db.photos.clear(), db.holidays.clear()])

  it('round-trips the holidays table', async () => {
    await wipe()
    await db.holidays.bulkAdd([{ start: '2026-11-21', end: '2026-11-27', label: 'Japan' }, { start: '2026-12-20' }])
    const before = await makeBackup(new Date('2026-12-01T12:00:00Z'))
    expect(before.schemaVersion).toBe(SCHEMA_VERSION)
    const zip = await backupToZip(before)
    await wipe()
    await restoreBackup(await readBackup(zip))
    expect(await db.holidays.toArray()).toEqual(before.tables.holidays)
    expect(await db.holidays.count()).toBe(2)
  })
  it('still imports a backup from before holidays', async () => {
    await wipe()
    await db.holidays.add({ start: '2026-12-01' })
    const old = { ...(await makeBackup()), schemaVersion: 3 }
    delete (old.tables as Partial<typeof old.tables>).holidays
    const b = parseBackup(JSON.stringify(old))
    expect(b.tables.holidays).toEqual([])
    await restoreBackup(b)
    expect(await db.holidays.count()).toBe(0) // replaced, like every other table
  })
})
