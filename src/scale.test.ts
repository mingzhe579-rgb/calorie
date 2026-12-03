import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { applyImport, dailyReadings, parseScaleCsv, planImport, sgtDate } from './scale'

// Made-up readings only; no real health data.
const CSV = `date,type,value,unit
2026-11-01T07:10:00+08:00,weight,70.2,kg
2026-11-01T07:10:00+08:00,bodyfat,0.21,%
2026-11-01T21:30:00+08:00,weight,71.0,kg
2026-11-02T06:55:00+08:00,weight,154.8,lb
2026-11-02T06:56:00+08:00,bodyfat,20.8,%
2026-11-02T20:00:00+08:00,bodyfat,22.5,%
`

describe('parseScaleCsv', () => {
  it('converts lb to kg', () => {
    const { readings } = parseScaleCsv('2026-11-02T06:55:00+08:00,weight,154.8,lb')
    expect(readings[0].value).toBeCloseTo(70.22, 2)
  })
  it('normalises body fat given as a fraction or a percent', () => {
    const { readings } = parseScaleCsv('2026-11-01T07:10:00+08:00,bodyfat,0.182,%\n2026-11-02T07:10:00+08:00,bodyfat,18.2,%')
    expect(readings.map((r) => r.value)).toEqual([18.2, 18.2])
  })
  it('skips the header, blank lines, unknown types and unreadable rows; counts exact duplicates once', () => {
    const r = parseScaleCsv('date,type,value,unit\r\n\r\n2026-11-01T07:10:00+0800,weight,70,kg\r\n2026-11-01T07:10:00+0800,weight,70,kg\r\n2026-11-01T07:10:00+08:00,steps,9000,count\r\nnot a date,weight,70,kg\r\n2026-11-01T08:00:00+08:00,weight,70,stone\r\n')
    expect(r.readings).toHaveLength(1) // '+0800' without a colon still parses
    expect(r.duplicates).toBe(1)
    expect(r.ignored).toBe(3)
  })
})

describe('dailyReadings', () => {
  it('uses Singapore dates: 7am SGT is the previous day in UTC', () => {
    expect(sgtDate(Date.parse('2026-11-01T23:30:00Z'))).toBe('2026-11-02')
    const [d] = dailyReadings(parseScaleCsv('2026-11-01T23:30:00Z,weight,70,kg').readings)
    expect(d.date).toBe('2026-11-02')
  })
  it('keeps the earliest weight of each day and pairs it with the closest body fat reading that day', () => {
    const days = dailyReadings(parseScaleCsv(CSV).readings)
    expect(days.map((d) => [d.date, d.weightKg, d.bodyFatPct])).toEqual([
      ['2026-11-01', 70.2, 21],
      ['2026-11-02', 70.22, 20.8], // 06:56 is closer to the 06:55 weigh-in than 20:00
    ])
  })
  it('never pairs a body fat reading from another day', () => {
    const [d] = dailyReadings(parseScaleCsv('2026-11-01T07:00:00+08:00,weight,70,kg\n2026-11-02T07:00:00+08:00,bodyfat,20,%').readings)
    expect(d.bodyFatPct).toBeUndefined()
  })
})

describe('import into bodyLog', () => {
  beforeEach(() => db.bodyLog.clear())

  it('adds nothing when the same file is imported twice, and only the new days from a newer file', async () => {
    expect(await applyImport(planImport(CSV, await db.bodyLog.toArray()), false)).toBe(2)
    const again = planImport(CSV, await db.bodyLog.toArray())
    expect(again.add).toHaveLength(0)
    expect(again.present).toBe(2)
    expect(await applyImport(again, false)).toBe(0)

    const newer = CSV + '2026-11-03T07:00:00+08:00,weight,69.9,kg\n'
    const plan = planImport(newer, await db.bodyLog.toArray())
    expect(plan.add.map((d) => d.date)).toEqual(['2026-11-03'])
    await applyImport(plan, false)
    expect(await db.bodyLog.count()).toBe(3)
  })

  it('never overwrites a hand-entered weight unless asked; keeps exercise on the day', async () => {
    await db.bodyLog.put({ date: '2026-11-01', weightKg: 72, exercise: [{ name: 'Jogging', minutes: 30, kcal: 245 }] })
    await db.bodyLog.put({ date: '2026-11-02', exercise: [{ name: 'Swimming', minutes: 20, kcal: 150 }] })
    const plan = planImport(CSV, await db.bodyLog.toArray())
    expect(plan.conflicts).toEqual([{ day: expect.objectContaining({ date: '2026-11-01' }), manualKg: 72 }])
    await applyImport(plan, false)
    expect((await db.bodyLog.get('2026-11-01'))!.weightKg).toBe(72)
    const nov2 = (await db.bodyLog.get('2026-11-02'))!
    expect(nov2).toMatchObject({ weightKg: 70.22, bodyFatPct: 20.8, exercise: [{ name: 'Swimming' }] })

    await applyImport(planImport(CSV, await db.bodyLog.toArray()), true)
    expect(await db.bodyLog.get('2026-11-01')).toMatchObject({ weightKg: 70.2, bodyFatPct: 21, exercise: [{ name: 'Jogging' }] })
  })

  it('refuses a file with no weights', () => {
    expect(() => planImport('date,type,value,unit\n', [])).toThrow('No weight readings')
  })
})
