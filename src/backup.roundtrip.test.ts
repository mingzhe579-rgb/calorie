import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { db } from './db'
import { makeBackup, parseBackup, restoreBackup } from './backup'

describe('backup round trip', () => {
  it('exports, survives a wipe, and restores every table exactly', async () => {
    await db.diary.add({ date: '2026-12-01', meal: 'lunch', foodId: 'sg:x', name: 'Laksa', grams: 604, quantity: 1, serving: { label: '1 bowl', grams: 604 }, nutrients: { 1008: 417, 1162: null }, loggedAt: 1 })
    await db.customFoods.put({ id: 'custom:1', name: 'Milo sachet', source: 'custom', per100g: { 1008: 400 }, servings: [{ label: '1 sachet', grams: 30 }], createdAt: 2 })
    await db.recipes.put({ id: 'r1', name: 'Home chicken rice', ingredients: [{ foodId: 'usda:1', grams: 300 }], servings: 2 })
    await db.bodyLog.put({ date: '2026-12-01', weightKg: 70, exercise: [{ name: 'Jogging', minutes: 30, kcal: 245 }] })
    await db.settings.put({ id: 'me', name: 'M', sex: 'male', birthYear: 1996 })
    const before = await makeBackup(new Date('2026-12-01T12:00:00Z'))

    // "Delete the app": wipe everything.
    await Promise.all([db.diary.clear(), db.customFoods.clear(), db.recipes.clear(), db.bodyLog.clear(), db.settings.clear()])
    expect(await db.diary.count()).toBe(0)

    // Import the file as text, as the UI does.
    await restoreBackup(parseBackup(JSON.stringify(before)))
    const after = await makeBackup(new Date('2026-12-01T12:00:00Z'))
    expect(after).toEqual(before)
    expect((await db.diary.toArray())[0].nutrients[1162]).toBeNull() // null survives as null
  })
})
