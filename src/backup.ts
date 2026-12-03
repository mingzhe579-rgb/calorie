// Backup: one JSON file holding every Dexie table plus a schemaVersion.
// Import replaces everything (after a confirm in the UI).
import { db } from './db'

// 2 (M10): bodyLog rows may carry weightAt and bodyFatPct. Version 1 files import as they are.
export const SCHEMA_VERSION = 2
const TABLES = ['diary', 'customFoods', 'recipes', 'bodyLog', 'settings'] as const
type TableName = (typeof TABLES)[number]

export type Backup = {
  app: 'nutri'
  schemaVersion: number
  exportedAt: string
  tables: Record<TableName, unknown[]>
}

export type BackupSummary = { diary: number; customFoods: number; recipes: number; bodyLog: number; days: number; exportedAt: string }

export function summarize(b: Backup): BackupSummary {
  const dates = new Set((b.tables.diary as { date?: string }[]).map((e) => e.date))
  return {
    diary: b.tables.diary.length,
    customFoods: b.tables.customFoods.length,
    recipes: b.tables.recipes.length,
    bodyLog: b.tables.bodyLog.length,
    days: dates.size,
    exportedAt: b.exportedAt,
  }
}

/** Parse and check a backup file. Throws an Error with a message the user can act on. */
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
  for (const t of TABLES) {
    if (!Array.isArray(b.tables[t])) throw new Error(`The backup is missing its ${t} data.`)
  }
  return b as Backup
}

export async function makeBackup(now = new Date()): Promise<Backup> {
  const tables = {} as Backup['tables']
  for (const t of TABLES) tables[t] = await db.table(t).toArray()
  return { app: 'nutri', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), tables }
}

export const backupFileName = (now = new Date()) => `nutri-backup-${now.toISOString().slice(0, 10)}.json`

/** Replace every table with the backup's contents, all or nothing. */
export async function restoreBackup(b: Backup) {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      await db.table(t).bulkAdd(b.tables[t])
    }
  })
}
