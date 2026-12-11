import Dexie, { type EntityTable } from 'dexie'
import type { Food, Serving } from './nutrients'
import type { Nutrients } from './nutrition'
import type { Profile } from './targets'
import type { Holiday } from './holiday'

// The storage tables from SPEC.md "Data model". Bundled foods are JSON, not Dexie.

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'] as const
export type Meal = (typeof MEALS)[number]
/** Diary sections: the meals, then supplements (M15). */
export const SLOTS = [...MEALS, 'supplements'] as const
export type Slot = (typeof SLOTS)[number]

export type DiaryEntry = {
  id?: number
  date: string // YYYY-MM-DD, local
  meal: Slot
  foodId: string
  name: string // snapshot, so history reads without the food database
  grams: number
  quantity: number
  serving: Serving | null // null = entered in grams
  nutrients: Nutrients // measured values, snapshot at log time; later data updates never rewrite it
  estimated?: Nutrients // estimates for nutrients the food's source left blank (snapshot too)
  loggedAt: number
}

export type CustomFood = Food & { barcode?: string; createdAt: number }

export type Recipe = {
  id: string
  name: string
  ingredients: { foodId: string; grams: number }[]
  totalCookedGrams?: number
  servings: number
}

export type BodyLog = {
  date: string
  weightKg?: number
  weightAt?: number // time of the scale reading, when the weight was imported (absent = typed in)
  bodyFatPct?: number
  exercise: { name: string; minutes: number; kcal: number }[]
}

/** A diary entry's photo (M13): the resized JPEG and a 160 px thumbnail. An entry can have several. */
export type Photo = { id?: number; diaryId: number; date: string; blob: Blob; thumb: Blob; createdAt: number }

/** Device-only secrets (M14): never part of a backup, and kept when one is restored. */
export type Secret = { id: 'anthropicKey'; value: string }

// Single row. Weight lives here until M6 adds the daily body log.
/** How a lab report section shows (M17, Settings → Report). Display only: totals and flags never change. */
export type SectionView = 'shown' | 'collapsed' | 'hidden'

export type Settings = { id: 'me'; reportSections?: Record<string, SectionView>; name?: string; lastBackupAt?: number; weeklyReportShownFor?: string /* Monday of the last week shown in the weekly sheet */; recognition?: Recognition; estimatesBackfilled?: number /* gap-fill backfill done (once) */; nutrientsBackfilled?: number /* 17: the M17 nutrients were added to old entries */; activityNoticeShown?: boolean /* M16 one-time notice */; welcomeBackShownFor?: string /* M18: end date of the last holiday welcomed back */ } & Profile

/** Food recognition from photos (M14). The API key itself is in `secrets`, never here. */
export type Recognition = { enabled: boolean; model: RecognitionModel }
export const RECOGNITION_MODELS = ['claude-opus-5-5', 'claude-haiku-5-5'] as const
export type RecognitionModel = (typeof RECOGNITION_MODELS)[number]

export const db = new Dexie('nutri') as Dexie & {
  diary: EntityTable<DiaryEntry, 'id'>
  customFoods: EntityTable<CustomFood, 'id'>
  recipes: EntityTable<Recipe, 'id'>
  bodyLog: EntityTable<BodyLog, 'date'>
  settings: EntityTable<Settings, 'id'>
  photos: EntityTable<Photo, 'id'>
  secrets: EntityTable<Secret, 'id'>
  holidays: EntityTable<Holiday, 'id'>
}

db.version(1).stores({
  diary: '++id, date, foodId, loggedAt',
  customFoods: 'id, barcode, name',
  recipes: 'id, name',
  bodyLog: 'date',
  settings: 'id',
})

// v2 (M10): bodyLog rows gain optional weightAt and bodyFatPct. No index changes, so no data moves.
db.version(2).stores({
  diary: '++id, date, foodId, loggedAt',
  customFoods: 'id, barcode, name',
  recipes: 'id, name',
  bodyLog: 'date',
  settings: 'id',
})

// v3 (M13): a photos table, keyed to diary entries.
db.version(3).stores({
  diary: '++id, date, foodId, loggedAt',
  customFoods: 'id, barcode, name',
  recipes: 'id, name',
  bodyLog: 'date',
  settings: 'id',
  photos: '++id, diaryId, date, createdAt',
})

// v4 (M14): secrets, outside the backup's tables.
db.version(4).stores({
  diary: '++id, date, foodId, loggedAt',
  customFoods: 'id, barcode, name',
  recipes: 'id, name',
  bodyLog: 'date',
  settings: 'id',
  photos: '++id, diaryId, date, createdAt',
  secrets: 'id',
})

// v5 (M18): holiday periods.
db.version(5).stores({
  diary: '++id, date, foodId, loggedAt',
  customFoods: 'id, barcode, name',
  recipes: 'id, name',
  bodyLog: 'date',
  settings: 'id',
  photos: '++id, diaryId, date, createdAt',
  secrets: 'id',
  holidays: '++id, start',
})

export const MEAL_LABEL: Record<Slot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks', supplements: 'Supplements' }

/** The settings row, and a merge-save for it. */
export async function saveSettings(patch: Partial<Settings>) {
  const current = (await db.settings.get('me')) ?? { id: 'me' as const }
  await db.settings.put({ ...current, ...patch, id: 'me' })
}
