import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { db, saveSettings } from '../db'
import { backupFileName, backupToZip, makeBackup, readBackup, restoreBackup, summarize, type Backup } from '../backup'
import { Section } from './Screen'
import { Sheet } from './Sheet'
import { Num } from './Num'
import { ScaleImport } from './ScaleImport'

export const BACKUP_DUE_DAYS = 14
const DAY = 86_400_000
export const daysSince = (ms: number, now = Date.now()) => Math.floor((now - ms) / DAY)

/** Hand the file to the iOS share sheet (Save to Files, AirDrop, …), or download it elsewhere. */
export async function shareOrDownload(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name })
      return true
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return false // closed the share sheet
      throw e
    }
  }
  const url = URL.createObjectURL(file)
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

function lastBackupText(at?: number) {
  if (!at) return 'Never backed up.'
  const d = daysSince(at)
  return `Last backup ${d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`}.`
}

export function DataSection() {
  const settings = useLiveQuery(() => db.settings.get('me'))
  const counts = useLiveQuery(async () => ({ diary: await db.diary.count() }))
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState<Backup | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(null))
  }, [])

  const backUp = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const now = new Date()
      const backup = await makeBackup(now)
      const file = new File([await backupToZip(backup)], backupFileName(now), { type: 'application/zip' })
      if (await shareOrDownload(file)) {
        await saveSettings({ lastBackupAt: now.getTime() })
        setMessage(`Saved ${file.name}.`)
      }
    } catch {
      setMessage('The backup couldn’t be saved. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const pick = async (f: File | undefined) => {
    if (!f) return
    setMessage(null)
    try {
      setPending(await readBackup(f))
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'That file couldn’t be read.')
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const restore = async () => {
    if (!pending) return
    await restoreBackup(pending)
    // The restored data was backed up when it was exported.
    await saveSettings({ lastBackupAt: Date.parse(pending.exportedAt) })
    const s = summarize(pending)
    setPending(null)
    setMessage(`Restored ${s.diary} diary ${s.diary === 1 ? 'entry' : 'entries'} over ${s.days} ${s.days === 1 ? 'day' : 'days'}.`)
  }

  const due = !settings?.lastBackupAt || daysSince(settings.lastBackupAt) >= BACKUP_DUE_DAYS
  const summary = pending && summarize(pending)

  return (
    <Section label="Data">
      <button type="button" onClick={backUp} disabled={busy} className="pressable flex min-h-tap w-full items-center justify-between border-b border-hairline text-left text-body text-accent disabled:opacity-40">
        Back up now
        <ChevronRight size={20} strokeWidth={1.5} className="text-ink-2" aria-hidden />
      </button>
      <label className="pressable flex min-h-tap w-full cursor-pointer items-center justify-between border-b border-hairline text-body text-accent">
        Restore from a backup
        <ChevronRight size={20} strokeWidth={1.5} className="text-ink-2" aria-hidden />
        <input ref={fileInput} type="file" accept=".zip,application/zip,application/json,.json" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <ScaleImport />
      <p className={`py-2 text-footnote ${due && (counts?.diary ?? 0) > 0 ? 'text-ink' : 'text-ink-2'}`} aria-live="polite">
        <Num>{message ?? lastBackupText(settings?.lastBackupAt)}</Num>{' '}
        {!message && due && (counts?.diary ?? 0) > 0 && 'Back up every two weeks; deleting the app deletes its data.'}
      </p>
      <p className="pb-2 text-footnote text-ink-2">
        {persisted === true
          ? 'Storage is persistent: the browser won’t clear it to free space.'
          : persisted === false
            ? 'Storage may be cleared by the browser if space runs low. Use nutri from the home screen and keep backups.'
            : 'Use nutri from the home screen; a Safari tab keeps separate data.'}
      </p>

      <Sheet open={pending !== null} onOpenChange={(o) => !o && setPending(null)} title="Restore backup">
        {summary && (
          <div className="flex flex-1 flex-col px-gutter">
            <h2 className="text-title font-semibold">Replace all data?</h2>
            <p className="pt-2 text-subhead text-ink-2">
              <Num>
                {`This backup from ${new Date(summary.exportedAt).toLocaleString('en-SG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} has ${summary.diary} diary ${summary.diary === 1 ? 'entry' : 'entries'} over ${summary.days} ${summary.days === 1 ? 'day' : 'days'}, ${summary.customFoods} custom foods, ${summary.recipes} recipes, ${summary.bodyLog} body-log days and ${summary.photos} ${summary.photos === 1 ? 'photo' : 'photos'}.`}
              </Num>
            </p>
            <p className="pt-2 text-subhead text-ink">Everything on this phone now is replaced. This can’t be undone, so back up first if you might need it.</p>
            <div className="mt-auto space-y-1 pt-4 pb-[max(12px,env(safe-area-inset-bottom))]">
              <button type="button" onClick={restore} className="pressable min-h-tap w-full rounded-md bg-danger text-headline font-semibold text-paper">
                Replace all data
              </button>
              <button type="button" onClick={() => setPending(null)} className="pressable min-h-tap w-full text-body text-accent">
                Cancel
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </Section>
  )
}
