import Dexie, { type EntityTable } from 'dexie'
import type { Food, Serving } from './nutrients'
import type { Nutrients } from './nutrition'

// The six storage tables from SPEC.md "Data model". Bundled foods are JSON, not Dexie.

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'] as const
export type Meal = (typeof MEALS)[number]

export type DiaryEntry = {
  id?: number
  date: string // YYYY-MM-DD, local
  meal: Meal
  foodId: string
  name: string // snapshot, so history reads without the food database
  grams: number
  quantity: number
  serving: Serving | null // null = entered in grams
  nutrients: Nutrients // snapshot at log time; later data updates never rewrite it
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

export type BodyLog = { date: string; weightKg?: number; exercise: { name: string; minutes: number; kcal: number }[] }

export type Settings = {
  id: 'me'
  name?: string
  sex?: 'male' | 'female'
  birthYear?: number
  heightCm?: number
  activityLevel?: number
  targetOverrides?: Record<number, { min?: number; max?: number }>
  goal?: { kind: 'maintain' | 'lose' | 'gain'; kcalPerDay: number }
}

export const db = new Dexie('nutri') as Dexie & {
  diary: EntityTable<DiaryEntry, 'id'>
  customFoods: EntityTable<CustomFood, 'id'>
  recipes: EntityTable<Recipe, 'id'>
  bodyLog: EntityTable<BodyLog, 'date'>
  settings: EntityTable<Settings, 'id'>
}

db.version(1).stores({
  diary: '++id, date, foodId, loggedAt',
  customFoods: 'id, barcode, name',
  recipes: 'id, name',
  bodyLog: 'date',
  settings: 'id',
})

export const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' }
