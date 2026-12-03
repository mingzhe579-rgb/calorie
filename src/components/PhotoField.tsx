import { useState } from 'react'
import { Camera, ImageIcon } from 'lucide-react'
import { preparePhoto, useBlobUrl, type PhotoChange } from '../photos'
import { Section } from './Screen'

/** Amount sheet → Photo: take one with the camera or choose from the library (SPEC.md M13). */
export function PhotoField({
  existing,
  change,
  onChange,
  onBusy,
}: {
  /** The entry's saved thumbnail, when editing. */
  existing?: Blob
  change: PhotoChange
  onChange: (c: PhotoChange) => void
  onBusy: (busy: boolean) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const thumb = change.kind === 'set' ? change.thumb : change.kind === 'keep' ? existing : undefined
  const url = useBlobUrl(thumb)

  const pick = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    input.value = '' // so picking the same photo again still fires
    if (!file) return
    setBusy(true)
    onBusy(true)
    setError(null)
    try {
      onChange({ kind: 'set', ...(await preparePhoto(file)) })
    } catch {
      setError('That photo couldn’t be read. Try another.')
    } finally {
      setBusy(false)
      onBusy(false)
    }
  }

  const button = 'pressable flex min-h-tap flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-paper-2 text-subhead font-medium text-accent'
  return (
    <Section label="Photo">
      {url && (
        <div className="flex items-center gap-3 border-b border-hairline py-2">
          <img src={url} alt="This entry’s photo" className="size-20 rounded-sm object-cover" />
          <button type="button" onClick={() => onChange({ kind: 'remove' })} className="pressable min-h-tap px-1 text-body text-danger">
            Remove photo
          </button>
        </div>
      )}
      <div className="flex gap-2 py-2">
        <label className={button}>
          <Camera size={18} strokeWidth={1.75} aria-hidden />
          {url ? 'Retake' : 'Take photo'}
          <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={(e) => pick(e.target)} />
        </label>
        <label className={button}>
          <ImageIcon size={18} strokeWidth={1.75} aria-hidden />
          Choose from library
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => pick(e.target)} />
        </label>
      </div>
      {(busy || error) && (
        <p className="pb-2 text-footnote text-ink-2" aria-live="polite">
          {busy ? 'Preparing photo…' : error}
        </p>
      )}
    </Section>
  )
}
