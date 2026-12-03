import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { deletePhotosBefore, formatBytes, olderThan, photoStorage } from '../photos'
import { parseISODate, today } from '../date'
import { Section } from './Screen'
import { Segmented } from './Segmented'
import { Sheet } from './Sheet'
import { Num } from './Num'

const AGES = [
  { value: '3', label: '3 months' },
  { value: '6', label: '6 months' },
  { value: '12', label: '12 months' },
] as const
type Age = (typeof AGES)[number]['value']

/** Settings → Photos: storage used, and clearing out old photos (SPEC.md M13). */
export function PhotoStorage() {
  const [age, setAge] = useState<Age>('6')
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const cut = olderThan(Number(age), today())
  const all = useLiveQuery(() => photoStorage())
  const old = useLiveQuery(() => photoStorage(cut), [cut])

  const remove = async () => {
    const n = await deletePhotosBefore(cut)
    setConfirming(false)
    setMessage(`Deleted ${n} ${n === 1 ? 'photo' : 'photos'}.`)
  }
  const plural = (n: number) => `${n} ${n === 1 ? 'photo' : 'photos'}`

  return (
    <Section label="Photos">
      <div className="flex min-h-tap items-center justify-between border-b border-hairline text-body">
        Storage used
        <span className="text-ink-2">{all && <Num>{`${formatBytes(all.bytes)} · ${plural(all.count)}`}</Num>}</span>
      </div>
      <div className="border-b border-hairline py-2">
        <p className="pb-2 text-subhead text-ink-2">Delete photos older than</p>
        <Segmented label="Delete photos older than" options={AGES} value={age} onChange={(v) => (setAge(v), setMessage(null))} />
        <button
          type="button"
          disabled={!old?.count}
          onClick={() => setConfirming(true)}
          className="pressable mt-1 min-h-tap w-full text-left text-body text-danger disabled:text-ink-2"
        >
          {old?.count ? <Num>{`Delete ${plural(old.count)} (${formatBytes(old.bytes)})…`}</Num> : 'No photos that old'}
        </button>
      </div>
      {message && (
        <p className="py-2 text-footnote text-ink-2" aria-live="polite">
          <Num>{message}</Num>
        </p>
      )}

      <Sheet open={confirming} onOpenChange={setConfirming} title="Delete old photos">
        <div className="flex flex-1 flex-col px-gutter">
          <h2 className="text-title font-semibold">Delete old photos?</h2>
          <p className="pt-2 text-subhead text-ink">
            <Num>{`${plural(old?.count ?? 0)} from before ${parseISODate(cut).toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' })} will be deleted. The diary entries stay. This can’t be undone, so back up first if you want to keep them.`}</Num>
          </p>
          <div className="mt-auto space-y-1 pt-4 pb-[max(12px,env(safe-area-inset-bottom))]">
            <button type="button" onClick={remove} className="pressable min-h-tap w-full rounded-md bg-danger text-headline font-semibold text-paper">
              Delete photos
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="pressable min-h-tap w-full text-body text-accent">
              Cancel
            </button>
          </div>
        </div>
      </Sheet>
    </Section>
  )
}
