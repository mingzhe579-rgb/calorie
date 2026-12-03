// Daily targets: US Dietary Reference Intakes (RDA/AI as minimum, UL as maximum),
// looked up by sex and age, then the user's overrides on top.
//
// Upper limits are applied only where the DRI UL covers total intake from food.
// The ULs for vitamin A (preformed retinol), folate (folic acid), magnesium, niacin
// and vitamin E cover supplements/fortificants only, so food totals are not flagged
// against them. Limits for sodium, saturated fat, sugars and cholesterol follow
// Singapore's Health Promotion Board: sodium < 2,000 mg, saturated fat and sugars
// < 10% of energy, cholesterol < 300 mg.
import type { NutrientId } from './nutrients'

/**
 * DRI upper limits that cover supplements (and fortificants) only, for adults: judged against
 * the supplement share of a day, never food (M15). Folate is stored as DFE: the 1,000 µg
 * folic-acid limit is 1,700 µg DFE.
 */
export const SUPPLEMENT_UL: Record<NutrientId, { max: number; note?: string }> = {
  1090: { max: 350 }, // magnesium
  1167: { max: 35 }, // niacin
  1109: { max: 1000 }, // vitamin E (any supplemental alpha-tocopherol)
  1190: { max: 1700, note: '1,000 µg folic acid' }, // folate DFE
}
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
  useMeasuredMaintenance?: boolean // M11: energy from measured maintenance when there's enough data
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

/**
 * Energy target = BMR × activity factor + the day's logged exercise, adjusted by goal.
 * Given a measured maintenance instead, it's that ± goal: measured maintenance already
 * includes usual exercise, so callers pass exerciseKcal 0 with it.
 */
export function energyTarget(p: Profile, now = new Date(), exerciseKcal = 0, maintenanceKcal?: number): number | null {
  if (maintenanceKcal !== undefined) return Math.round(maintenanceKcal + exerciseKcal + goalAdjustment(p))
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
    1093: { max: 2000 }, // sodium: HPB limit
    1253: { max: 300 }, // cholesterol: HPB limit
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
 * overrides. `day` brings that day's trend weight, logged exercise and, when in use, measured maintenance.
 */
export function targetsFor(p: Profile, now = new Date(), day: { weightKg?: number; exerciseKcal?: number; maintenanceKcal?: number } = {}): DayTargets {
  p = { ...p, weightKg: day.weightKg ?? p.weightKg }
  const energy = energyTarget(p, now, day.exerciseKcal ?? 0, day.maintenanceKcal)
  let ranges: Targets = {}
  const complete = Boolean(p.sex && p.birthYear)
  if (p.sex && p.birthYear) {
    ranges = driTargets(p.sex, ageFor(p.birthYear, now))
    if (p.weightKg) ranges[1003] = { min: Math.round(0.8 * p.weightKg) } // protein RDA 0.8 g/kg
  }
  if (energy !== null) {
    ranges[1004] = { min: Math.round((0.2 * energy) / 9), max: Math.round((0.35 * energy) / 9) } // fat AMDR 20–35%
    ranges[1258] = { max: Math.round((0.1 * energy) / 9) } // saturated fat < 10% of energy (HPB)
    ranges[2000] = { max: Math.round((0.1 * energy) / 4) } // sugars < 10% of energy (HPB; applied to total sugars)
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
