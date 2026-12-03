import { describe, expect, it } from 'vitest'
import { backupFileName, parseBackup, summarize, SCHEMA_VERSION } from './backup'

const good = {
  app: 'nutri',
  schemaVersion: SCHEMA_VERSION,
  exportedAt: '2026-12-01T10:00:00.000Z',
  tables: {
    diary: [{ date: '2026-12-01' }, { date: '2026-12-01' }, { date: '2026-11-30' }],
    customFoods: [{ id: 'custom:1' }],
    recipes: [],
    bodyLog: [{ date: '2026-12-01', weightKg: 70, exercise: [] }],
    settings: [{ id: 'me' }],
  },
}

describe('parseBackup', () => {
  it('accepts a backup and summarises it', () => {
    expect(summarize(parseBackup(JSON.stringify(good)))).toEqual({ diary: 3, customFoods: 1, recipes: 0, bodyLog: 1, photos: 0, days: 2, exportedAt: good.exportedAt })
  })
  it('rejects files that are not nutri backups, with a reason', () => {
    expect(() => parseBackup('not json')).toThrow('isn’t valid JSON')
    expect(() => parseBackup(JSON.stringify({ app: 'other' }))).toThrow('isn’t a nutri backup')
    expect(() => parseBackup(JSON.stringify({ ...good, tables: { ...good.tables, diary: undefined } }))).toThrow('missing its diary')
  })
  it('refuses a backup from a newer schema', () => {
    expect(() => parseBackup(JSON.stringify({ ...good, schemaVersion: SCHEMA_VERSION + 1 }))).toThrow('newer version')
  })
})

describe('backupFileName', () => {
  it('dates the file', () => {
    expect(backupFileName(new Date('2026-12-01T10:00:00Z'))).toBe('nutri-backup-2026-12-01.zip')
  })
})

describe('older backups', () => {
  it('still imports a schemaVersion 1 file', () => {
    const v1 = { ...good, schemaVersion: 1, tables: { ...good.tables, bodyLog: [{ date: '2026-11-01', weightKg: 70, exercise: [] }] } }
    expect(parseBackup(JSON.stringify(v1)).tables.bodyLog).toHaveLength(1)
  })
})
