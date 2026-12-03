import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { db } from './db'
import { backupToZip, makeBackup, readBackup, restoreBackup } from './backup'

const KEY = 'sk-ant-api03-FAKE-test-key-0123456789'

describe('the API key and backups', () => {
  it('never appears in an exported backup, and survives restoring one', async () => {
    await db.secrets.put({ id: 'anthropicKey', value: KEY })
    await db.settings.put({ id: 'me', recognition: { enabled: true, model: 'claude-opus-5-5' } })
    await db.diary.add({ date: '2026-12-03', meal: 'lunch', foodId: 'sg:1', name: 'Laksa', grams: 604, quantity: 1, serving: null, nutrients: {}, loggedAt: 1 })

    const backup = await makeBackup()
    expect(JSON.stringify(backup)).not.toContain(KEY)
    expect(Object.keys(backup.tables)).not.toContain('secrets')

    // Every file in the zip, as text.
    const zipBlob = await backupToZip(backup)
    const zip = await JSZip.loadAsync(await zipBlob.arrayBuffer())
    for (const name of Object.keys(zip.files)) expect(await zip.files[name].async('string'), name).not.toContain(KEY)
    expect(Buffer.from(await zipBlob.arrayBuffer()).toString('latin1')).not.toContain(KEY)

    // Restoring a backup keeps this phone's key.
    await restoreBackup(await readBackup(zipBlob))
    expect((await db.secrets.get('anthropicKey'))?.value).toBe(KEY)
    expect((await db.settings.get('me'))?.recognition).toEqual({ enabled: true, model: 'claude-opus-5-5' })
  })
})
