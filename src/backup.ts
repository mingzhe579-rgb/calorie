// Backup: a .zip holding data.json (every Dexie table plus a schemaVersion) and photos/ (M13).
// Older backups are a bare JSON file; both import. Import replaces everything (after a confirm in the UI).
import JSZip from 'jszip'
import { db, type Photo } from './db'

// 2 (M10): bodyLog rows may carry weightAt and bodyFatPct.
// 3 (M13): a photos table; in the zip its blobs are files under photos/. Older files import as they are.
// 4 (M18): a holidays table.
export const SCHEMA_VERSION = 4
const TABLES = ['diary', 'customFoods', 'recipes', 'bodyLog', 'settings', 'photos', 'holidays'] as const
type TableName = (typeof TABLES)[number]

export type Backup = {
  app: 'nutri'
  schemaVersion: number
  exportedAt: string
  tables: Record<TableName, unknown[]>
}

/** A photo row as written in data.json: the blobs are files in the zip. */
type PhotoRef = Omit<Photo, 'blob' | 'thumb'> & { file: string; thumbFile: string }

export type BackupSummary = { diary: number; customFoods: number; recipes: number; bodyLog: number; photos: number; days: number; exportedAt: string }

export function summarize(b: Backup): BackupSummary {
  const dates = new Set((b.tables.diary as { date?: string }[]).map((e) => e.date))
  return {
    diary: b.tables.diary.length,
    customFoods: b.tables.customFoods.length,
    recipes: b.tables.recipes.length,
    bodyLog: b.tables.bodyLog.length,
    photos: b.tables.photos.length,
    days: dates.size,
    exportedAt: b.exportedAt,
  }
}

/** Parse and check backup JSON. Throws an Error with a message the user can act on. */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('This file isn’t a nutri backup (it isn’t valid JSON).')
  }
  const b = data as Partial<Backup>
  if (!b || typeof b !== 'object' || b.app !== 'nutri' || typeof b.schemaVersion !== 'number' || !b.tables)
    throw new Error('This file isn’t a nutri backup.')
  if (b.schemaVersion > SCHEMA_VERSION) throw new Error('This backup is from a newer version of nutri. Update the app, then import it.')
  b.tables.photos ??= [] // before version 3
  b.tables.holidays ??= [] // before version 4
  for (const t of TABLES) {
    if (!Array.isArray(b.tables[t])) throw new Error(`The backup is missing its ${t} data.`)
  }
  return b as Backup
}

/** Every table, photos with their blobs. */
export async function makeBackup(now = new Date()): Promise<Backup> {
  const tables = {} as Backup['tables']
  for (const t of TABLES) tables[t] = await db.table(t).toArray()
  return { app: 'nutri', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), tables }
}

export async function backupToZip(b: Backup): Promise<Blob> {
  const zip = new JSZip()
  const refs: PhotoRef[] = []
  for (const { blob, thumb, ...row } of b.tables.photos as Photo[]) {
    const ref = { ...row, file: `photos/${row.id}.jpg`, thumbFile: `photos/${row.id}-thumb.jpg` }
    zip.file(ref.file, await blob.arrayBuffer(), { compression: 'STORE' }) // JPEGs don't shrink further
    zip.file(ref.thumbFile, await thumb.arrayBuffer(), { compression: 'STORE' })
    refs.push(ref)
  }
  zip.file('data.json', JSON.stringify({ ...b, tables: { ...b.tables, photos: refs } }), { compression: 'DEFLATE' })
  return new Blob([await zip.generateAsync({ type: 'arraybuffer' })], { type: 'application/zip' })
}

/** Read a backup file: the .zip, or an older bare .json. */
export async function readBackup(file: Blob): Promise<Backup> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return parseBackup(new TextDecoder().decode(bytes)) // not "PK": JSON
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(bytes)
  } catch {
    throw new Error('This zip file couldn’t be opened.')
  }
  const data = zip.file('data.json')
  if (!data) throw new Error('This zip isn’t a nutri backup (it has no data.json).')
  const b = parseBackup(await data.async('string'))
  const jpeg = async (name: string) => {
    const f = zip.file(name)
    if (!f) throw new Error(`The backup is missing ${name}.`)
    return new Blob([await f.async('arraybuffer')], { type: 'image/jpeg' })
  }
  b.tables.photos = await Promise.all(
    (b.tables.photos as PhotoRef[]).map(async ({ file, thumbFile, ...row }) => ({ ...row, blob: await jpeg(file), thumb: await jpeg(thumbFile) }) satisfies Photo),
  )
  return b
}

export const backupFileName = (now = new Date()) => `nutri-backup-${now.toISOString().slice(0, 10)}.zip`

/** Replace every table with the backup's contents, all or nothing. */
export async function restoreBackup(b: Backup) {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      await db.table(t).bulkAdd(b.tables[t])
    }
  })
}
