import { describe, expect, it } from 'vitest'
import { bmr, driTargets, energyTarget, flagFor, percentOf, targetsFor } from './targets'
import { OMEGA_3 } from './nutrients'

const now = new Date(2026, 11, 1)
const man = { sex: 'male' as const, birthYear: 1996, heightCm: 175, weightKg: 70, activityLevel: 1.375 }

describe('energy', () => {
  it('uses Mifflin–St Jeor', () => {
    // 10×70 + 6.25×175 − 5×30 + 5 = 1648.75
    expect(bmr(man, now)).toBe(1648.75)
    expect(bmr({ ...man, sex: 'female' }, now)).toBe(1482.75)
  })
  it('multiplies by activity and applies the goal', () => {
    expect(energyTarget(man, now)).toBe(2267)
    expect(energyTarget({ ...man, goal: { kind: 'lose', kcalPerDay: 300 } }, now)).toBe(1967)
  })
  it('is null until the profile is complete', () => {
    expect(energyTarget({ ...man, weightKg: undefined }, now)).toBeNull()
  })
})

describe('DRI targets', () => {
  it('looks values up by sex and age band', () => {
    expect(driTargets('female', 30)[1089]).toEqual({ min: 18, max: 45 })
    expect(driTargets('female', 55)[1089]).toEqual({ min: 8, max: 45 })
    expect(driTargets('male', 30)[1087]).toEqual({ min: 1000, max: 2500 })
    expect(driTargets('male', 75)[1087]).toEqual({ min: 1200, max: 2000 })
    expect(driTargets('male', 30)[OMEGA_3]).toEqual({ min: 1.6 })
  })
  it('only applies upper limits that cover food intake', () => {
    const t = driTargets('male', 30)
    for (const id of [1106, 1190, 1090, 1167, 1109]) expect(t[id].max).toBeUndefined()
    expect(t[1093]).toEqual({ min: 1500, max: 2300 })
  })
})

describe('targetsFor', () => {
  it('derives protein from weight and fat ranges from energy', () => {
    const t = targetsFor(man, now)
    expect(t.ranges[1003]).toEqual({ min: 56 })
    expect(t.ranges[1004]).toEqual({ min: 50, max: 88 }) // 20–35% of 2267 kcal
    expect(t.ranges[1258]).toEqual({ max: 25 })
  })
  it('lets overrides replace a target', () => {
    expect(targetsFor({ ...man, targetOverrides: { 1093: { max: 2000 } } }, now).ranges[1093]).toEqual({ max: 2000 })
  })
  it('has no ranges without sex and birth year', () => {
    expect(targetsFor({}, now)).toEqual({ energy: null, ranges: {}, complete: false })
  })
})

describe('flags and percent', () => {
  it('flags L under the minimum and H over the maximum', () => {
    expect(flagFor(5, { min: 8, max: 45 })).toBe('L')
    expect(flagFor(20, { min: 8, max: 45 })).toBeNull()
    expect(flagFor(50, { min: 8, max: 45 })).toBe('H')
    expect(flagFor(30, { max: 25 })).toBe('H')
    expect(flagFor(3, undefined)).toBeNull()
  })
  it('measures against the minimum, or the limit when only a limit exists', () => {
    expect(percentOf(4, { min: 8 })).toBe(50)
    expect(percentOf(20, { max: 25 })).toBe(80)
    expect(percentOf(5, undefined)).toBeNull()
  })
})

import { judge } from './targets'

describe('judge', () => {
  const base = { decimals: 1, final: true, withData: 3, entries: 3 }
  it('flags H at once, even on a day in progress', () => {
    expect(judge(2400, { min: 1500, max: 2300 }, { ...base, final: false })).toBe('H')
  })
  it('flags L only once the day is over; today it is low so far', () => {
    expect(judge(5, { min: 8 }, base)).toBe('L')
    expect(judge(5, { min: 8 }, { ...base, final: false })).toBe('low')
  })
  it('does not flag a low value when under half the foods had data', () => {
    expect(judge(0, { min: 2.4 }, { ...base, withData: 1, entries: 5 })).toBe('thin')
  })
  it('compares the value as displayed', () => {
    expect(judge(55.96, { min: 56 }, base)).toBe('ok')
  })
  it('has nothing to judge without a range', () => {
    expect(judge(20, undefined, base)).toBe('none')
    expect(judge(20, { max: 25 }, base)).toBe('ok')
  })
})

import { exerciseKcal } from './targets'

describe('exercise and the day', () => {
  it('computes exercise energy as MET × kg × hours', () => {
    expect(exerciseKcal(9.8, 70, 30)).toBe(343)
    expect(exerciseKcal(4.3, 65, 45)).toBe(210)
  })
  it('adds the day’s exercise and uses the day’s weight', () => {
    expect(targetsFor(man, now, { exerciseKcal: 343 }).energy).toBe(2267 + 343)
    // 72 kg: BMR 1668.75 × 1.375 = 2294.53 → 2295; protein 0.8 × 72
    const t = targetsFor(man, now, { weightKg: 72 })
    expect(t.energy).toBe(2295)
    expect(t.ranges[1003]).toEqual({ min: 58 })
  })
})
