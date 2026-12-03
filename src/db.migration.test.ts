import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'

describe('Dexie v1 → current', () => {
  it('opens a version 1 database with its body log intact, and stores body fat after', async () => {
    const v1 = new Dexie('nutri')
    v1.version(1).stores({ diary: '++id, date, foodId, loggedAt', customFoods: 'id, barcode, name', recipes: 'id, name', bodyLog: 'date', settings: 'id' })
    await v1.table('bodyLog').put({ date: '2026-11-01', weightKg: 70, exercise: [] })
    v1.close()

    const { db } = await import('./db')
    await db.open()
    expect(db.verno).toBe(3)
    expect(await db.bodyLog.get('2026-11-01')).toEqual({ date: '2026-11-01', weightKg: 70, exercise: [] })
    await db.bodyLog.update('2026-11-01', { bodyFatPct: 20.5 })
    expect((await db.bodyLog.get('2026-11-01'))!.bodyFatPct).toBe(20.5)
  })
})
