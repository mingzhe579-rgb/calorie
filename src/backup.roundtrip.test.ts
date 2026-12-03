import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { db } from './db'
import { backupToZip, makeBackup, parseBackup, readBackup, restoreBackup } from './backup'

const bytes = async (b: Blob) => Array.from(new Uint8Array(await b.arrayBuffer()))
const wipe = () => Promise.all([db.diary.clear(), db.customFoods.clear(), db.recipes.clear(), db.bodyLog.clear(), db.settings.clear(), db.photos.clear()])

async function seed() {
  const diaryId = await db.diary.add({ date: '2026-12-01', meal: 'lunch', foodId: 'sg:x', name: 'Laksa', grams: 604, quantity: 1, serving: { label: '1 bowl', grams: 604 }, nutrients: { 1008: 417, 1162: null }, loggedAt: 1 })
  await db.customFoods.put({ id: 'custom:1', name: 'Milo sachet', source: 'custom', per100g: { 1008: 400 }, servings: [{ label: '1 sachet', grams: 30 }], createdAt: 2 })
  await db.recipes.put({ id: 'r1', name: 'Home chicken rice', ingredients: [{ foodId: 'usda:1', grams: 300 }], servings: 2 })
  await db.bodyLog.put({ date: '2026-12-01', weightKg: 70, exercise: [{ name: 'Jogging', minutes: 30, kcal: 245 }] })
  await db.settings.put({ id: 'me', name: 'M', sex: 'male', birthYear: 1996 })
  // Made-up bytes standing in for JPEGs.
  await db.photos.add({ diaryId: diaryId as number, date: '2026-12-01', blob: new Blob([new Uint8Array([0xff, 0xd8, 1, 2, 3, 0, 255])], { type: 'image/jpeg' }), thumb: new Blob([new Uint8Array([0xff, 0xd8, 9])], { type: 'image/jpeg' }), createdAt: 3 })
  await db.photos.add({ diaryId: diaryId as number, date: '2026-12-01', blob: new Blob([new Uint8Array([0xff, 0xd8, 4])], { type: 'image/jpeg' }), thumb: new Blob([new Uint8Array([0xff, 0xd8, 5])], { type: 'image/jpeg' }), createdAt: 4 })
}

describe('backup round trip', () => {
  it('zips every table and the photos, survives a wipe, and restores them exactly', async () => {
    await wipe()
    await seed()
    const before = await makeBackup(new Date('2026-12-01T12:00:00Z'))
    const zip = await backupToZip(before)

    // "Delete the app": wipe everything.
    await wipe()
    expect(await db.photos.count()).toBe(0)

    await restoreBackup(await readBackup(zip))
    const after = await makeBackup(new Date('2026-12-01T12:00:00Z'))
    const strip = (b: typeof before) => ({ ...b, tables: { ...b.tables, photos: b.tables.photos.map((p) => ({ ...(p as object), blob: 0, thumb: 0 })) } })
    expect(strip(after)).toEqual(strip(before))
    expect((await db.diary.toArray())[0].nutrients[1162]).toBeNull() // null survives as null

    // Both photos of the one entry come back, byte for byte.
    const [p, q] = await db.photos.toArray()
    expect([p.diaryId, q.diaryId]).toEqual([(await db.diary.toArray())[0].id, p.diaryId])
    expect(await bytes(p.blob)).toEqual([0xff, 0xd8, 1, 2, 3, 0, 255])
    expect(await bytes(p.thumb)).toEqual([0xff, 0xd8, 9])
    expect(await bytes(q.blob)).toEqual([0xff, 0xd8, 4])
    expect(await bytes(q.thumb)).toEqual([0xff, 0xd8, 5])
    expect(p.blob.type).toBe('image/jpeg')
  })

  it('still imports an old .json backup, with no photos', async () => {
    await wipe()
    await seed()
    const old = { ...(await makeBackup()), schemaVersion: 2 }
    delete (old.tables as Partial<typeof old.tables>).photos
    const file = new Blob([JSON.stringify(old)], { type: 'application/json' })
    await restoreBackup(await readBackup(file))
    expect(await db.diary.count()).toBe(1)
    expect(await db.photos.count()).toBe(0)
  })

  it('explains a zip that is not a backup', async () => {
    const JSZip = (await import('jszip')).default
    const z = new JSZip().file('hello.txt', 'hi')
    await expect(readBackup(new Blob([await z.generateAsync({ type: 'arraybuffer' })]))).rejects.toThrow('no data.json')
    expect(() => parseBackup('{}')).toThrow('isn’t a nutri backup')
  })
})
