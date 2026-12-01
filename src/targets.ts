// Daily targets: US Dietary Reference Intakes (RDA/AI as minimum, UL as maximum),
// looked up by sex and age, then the user's overrides on top.
//
// Upper limits are applied only where the DRI UL covers total intake from food.
// The ULs for vitamin A (preformed retinol), folate (folic acid), magnesium, niacin
// and vitamin E cover supplements/fortificants only, so food totals are not flagged
// against them. Sodium uses the CDRR (2,300 mg) as its upper limit.
import type { NutrientId } from './nutrients'
import { OMEGA_3 } from './nutrients'

export type Sex = 'male' | 'female'
export type Range = { min?: number; max?: number }
export type Targets = Record<NutrientId, Range>

export type Profile = {
  sex?: Sex
  birthYear?: number
  heightCm?: number
  weightKg?: number
  activityLevel?: number // multiplier on BMR
  goal?: { kind: 'maintain' | 'lose' | 'gain'; kcalPerDay: number }
  targetOverrides?: Record<NutrientId, Range>
}

export const ACTIVITY_LEVELS = [
  { value: 1.2, label: 'Sedentary', note: 'little or no exercise' },
  { value: 1.375, label: 'Light', note: 'exercise 1–3 days a week' },
  { value: 1.55, label: 'Moderate', note: 'exercise 3–5 days a week' },
  { value: 1.725, label: 'Active', note: 'exercise 6–7 days a week' },
  { value: 1.9, label: 'Very active', note: 'hard exercise or a physical job' },
] as const

export const ageFor = (birthYear: number, now = new Date()) => now.getFullYear() - birthYear

/** Mifflin–St Jeor: 10 × kg + 6.25 × cm − 5 × age + s (s = +5 male, −161 female). */
export function bmr(p: Profile, now = new Date()): number | null {
  if (!p.sex || !p.birthYear || !p.heightCm || !p.weightKg) return null
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * ageFor(p.birthYear, now) + (p.sex === 'male' ? 5 : -161)
}

export const goalAdjustment = (p: Profile) =>
  !p.goal || p.goal.kind === 'maintain' ? 0 : p.goal.kind === 'lose' ? -p.goal.kcalPerDay : p.goal.kcalPerDay

/** Energy target = BMR × activity factor + the day's logged exercise, adjusted by goal. */
export function energyTarget(p: Profile, now = new Date(), exerciseKcal = 0): number | null {
  const b = bmr(p, now)
  if (b === null || !p.activityLevel) return null
  return Math.round(b * p.activityLevel + exerciseKcal + goalAdjustment(p))
}

/** Exercise energy: MET × body weight (kg) × hours. */
export const exerciseKcal = (met: number, weightKg: number, minutes: number) => Math.round(met * weightKg * (minutes / 60))

// Compendium of Physical Activities MET values (2024 adult compendium, common activities).
export const ACTIVITIES = [
  { name: 'Walking, leisurely', met: 3.0 },
  { name: 'Walking, brisk', met: 4.3 },
  { name: 'Hiking', met: 6.0 },
  { name: 'Stair climbing', met: 8.8 },
  { name: 'Jogging', met: 7.0 },
  { name: 'Running, 10 km/h', met: 9.8 },
  { name: 'Cycling, leisurely', met: 4.0 },
  { name: 'Cycling, moderate', met: 6.8 },
  { name: 'Swimming, moderate', met: 5.8 },
  { name: 'Swimming, vigorous laps', met: 9.8 },
  { name: 'Weight training', met: 5.0 },
  { name: 'Circuit training / HIIT', met: 8.0 },
  { name: 'Yoga', met: 2.5 },
  { name: 'Badminton', met: 5.5 },
  { name: 'Basketball', met: 6.5 },
  { name: 'Football', met: 7.0 },
  { name: 'Tennis', met: 7.3 },
  { name: 'Dancing', met: 5.0 },
  { name: 'Rowing machine', met: 7.0 },
  { name: 'Elliptical trainer', met: 5.0 },
] as const

/** DRI targets for adults (19+); younger ages use the 19–30 values. */
export function driTargets(sex: Sex, age: number): Targets {
  const m = sex === 'male'
  const a = Math.max(age, 19)
  const by = <T,>(bands: [number, T][]): T => bands.find(([upTo]) => a <= upTo)![1] // [max age, value]
  return {
    1003: { min: m ? 56 : 46 }, // protein RDA (replaced by 0.8 g/kg when weight is known)
    1005: { min: 130 }, // carbohydrate RDA
    1079: { min: m ? by([[50, 38], [Infinity, 30]]) : by([[50, 25], [Infinity, 21]]) }, // fibre AI
    [OMEGA_3]: { min: m ? 1.6 : 1.1 }, // ALA AI
    1093: { min: 1500, max: 2300 }, // sodium AI, CDRR
    1092: { min: m ? 3400 : 2600 }, // potassium AI (2019)
    1087: {
      min: m ? by([[70, 1000], [Infinity, 1200]]) : by([[50, 1000], [Infinity, 1200]]),
      max: by([[50, 2500], [Infinity, 2000]]),
    }, // calcium
    1089: { min: m ? 8 : by([[50, 18], [Infinity, 8]]), max: 45 }, // iron
    1090: { min: m ? by([[30, 400], [Infinity, 420]]) : by([[30, 310], [Infinity, 320]]) }, // magnesium
    1095: { min: m ? 11 : 8, max: 40 }, // zinc
    1091: { min: 700, max: by([[70, 4000], [Infinity, 3000]]) }, // phosphorus
    1106: { min: m ? 900 : 700 }, // vitamin A RAE
    1162: { min: m ? 90 : 75, max: 2000 }, // vitamin C
    1114: { min: by([[70, 15], [Infinity, 20]]), max: 100 }, // vitamin D
    1109: { min: 15 }, // vitamin E
    1185: { min: m ? 120 : 90 }, // vitamin K AI
    1165: { min: m ? 1.2 : 1.1 }, // thiamin
    1166: { min: m ? 1.3 : 1.1 }, // riboflavin
    1167: { min: m ? 16 : 14 }, // niacin
    1175: { min: m ? by([[50, 1.3], [Infinity, 1.7]]) : by([[50, 1.3], [Infinity, 1.5]]), max: 100 }, // B6
    1178: { min: 2.4 }, // B12
    1190: { min: 400 }, // folate DFE
  }
}

export type DayTargets = { energy: number | null; ranges: Targets; complete: boolean }

/**
 * Targets for this profile on a day: DRI by sex/age, energy-based fat ranges, then
 * overrides. `day` brings that day's weight (from the body log) and logged exercise.
 */
export function targetsFor(p: Profile, now = new Date(), day: { weightKg?: number; exerciseKcal?: number } = {}): DayTargets {
  p = { ...p, weightKg: day.weightKg ?? p.weightKg }
  const energy = energyTarget(p, now, day.exerciseKcal ?? 0)
  let ranges: Targets = {}
  const complete = Boolean(p.sex && p.birthYear)
  if (p.sex && p.birthYear) {
    ranges = driTargets(p.sex, ageFor(p.birthYear, now))
    if (p.weightKg) ranges[1003] = { min: Math.round(0.8 * p.weightKg) } // protein RDA 0.8 g/kg
  }
  if (energy !== null) {
    ranges[1004] = { min: Math.round((0.2 * energy) / 9), max: Math.round((0.35 * energy) / 9) } // fat AMDR 20–35%
    ranges[1258] = { max: Math.round((0.1 * energy) / 9) } // saturated fat < 10% of energy
  }
  for (const [id, o] of Object.entries(p.targetOverrides ?? {})) ranges[Number(id)] = o
  return { energy, ranges, complete }
}

export type Flag = 'L' | 'H' | null

export function flagFor(value: number, range: Range | undefined): Flag {
  if (!range) return null
  if (range.min !== undefined && value < range.min) return 'L'
  if (range.max !== undefined && value > range.max) return 'H'
  return null
}

/** Percent of target: of the minimum, or of the limit when there is only a limit. */
export function percentOf(value: number, range: Range | undefined): number | null {
  const ref = range?.min ?? range?.max
  return ref ? (value / ref) * 100 : null
}

/**
 * How a total reads against its range. H shows as soon as it happens (an upper
 * limit can't be un-exceeded). Under target is only a flag once the day is over;
 * on today it is "low so far". With data for under half the foods, a low reading
 * is "thin" rather than a flag. Values are compared as displayed, so 55.96 g shown
 * as "56.0" against a 56 g target is not low.
 */
export type Judgement = 'H' | 'L' | 'low' | 'thin' | 'ok' | 'none'

export function judge(
  value: number,
  range: Range | undefined,
  { decimals, final, withData, entries }: { decimals: number; final: boolean; withData: number; entries: number },
): Judgement {
  if (!range || (range.min === undefined && range.max === undefined)) return 'none'
  const shown = Number(value.toFixed(decimals))
  if (range.max !== undefined && shown > range.max) return 'H'
  if (range.min !== undefined && shown < range.min) {
    if (entries > 0 && withData / entries < 0.5) return 'thin'
    return final ? 'L' : 'low'
  }
  return 'ok'
}

export const flagOf = (j: Judgement): Flag => (j === 'H' || j === 'L' ? j : null)
