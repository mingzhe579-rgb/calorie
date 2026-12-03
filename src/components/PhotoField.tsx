import { useState } from 'react'
import { Camera, ImageIcon, ScanSearch, X } from 'lucide-react'
import { preparePhoto, useBlobUrl, type PhotoDraft } from '../photos'
import { Section } from './Screen'

function Thumb({ photo, index, onRemove }: { photo: PhotoDraft; index: number; onRemove: () => void }) {
  const url = useBlobUrl(photo.thumb)
  return (
    <li className="relative size-20 shrink-0">
      {url && <img src={url} alt={`Photo ${index + 1}`} className="size-full rounded-sm object-cover" />}
      {/* The 44pt target overhangs the corner; the visible mark stays small. */}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove photo ${index + 1}`}
        className="pressable absolute -top-3 -right-3 flex size-tap items-center justify-center"
      >
        <span className="flex size-6 items-center justify-center rounded-full bg-photo-ground text-on-photo">
          <X size={14} strokeWidth={2.5} aria-hidden />
        </span>
      </button>
    </li>
  )
}

/** Amount sheet → Photos: take them with the camera or choose from the library (SPEC.md M13). */
export function PhotoField({
  photos,
  onChange,
  onBusy,
  onIdentify,
}: {
  photos: PhotoDraft[]
  onChange: (photos: PhotoDraft[]) => void
  onBusy: (busy: boolean) => void
  /** Food recognition is on: suggest foods from the first photo (M14). */
  onIdentify?: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pick = async (input: HTMLInputElement) => {
    const files = [...(input.files ?? [])]
    input.value = '' // so picking the same photo again still fires
    if (!files.length) return
    setBusy(true)
    onBusy(true)
    setError(null)
    const added: PhotoDraft[] = []
    let failed = 0
    for (const file of files) {
      try {
        added.push(await preparePhoto(file))
      } catch {
        failed++
      }
    }
    onChange([...photos, ...added])
    if (failed) setError(failed === 1 ? 'One photo couldn’t be read.' : `${failed} photos couldn’t be read.`)
    setBusy(false)
    onBusy(false)
  }

  const button = 'pressable flex min-h-tap flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-paper-2 text-subhead font-medium text-accent'
  return (
    <Section label="Photos">
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-3 border-b border-hairline pt-4 pb-3">
          {photos.map((p, i) => (
            <Thumb key={p.id ?? `new-${i}`} photo={p} index={i} onRemove={() => onChange(photos.filter((x) => x !== p))} />
          ))}
        </ul>
      )}
      <div className="flex gap-2 py-2">
        <label className={button}>
          <Camera size={18} strokeWidth={1.75} aria-hidden />
          Take photo
          <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={(e) => pick(e.target)} />
        </label>
        <label className={button}>
          <ImageIcon size={18} strokeWidth={1.75} aria-hidden />
          Choose from library
          <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => pick(e.target)} />
        </label>
      </div>
      {onIdentify && photos.length > 0 && !busy && (
        <button type="button" onClick={onIdentify} className="pressable flex min-h-tap w-full items-center gap-1.5 border-t border-hairline text-body text-accent">
          <ScanSearch size={20} strokeWidth={1.75} aria-hidden />
          {photos.length > 1 ? 'Identify food from the first photo' : 'Identify food from photo'}
        </button>
      )}
      {(busy || error) && (
        <p className="pb-2 text-footnote text-ink-2" aria-live="polite">
          {busy ? 'Preparing photos…' : error}
        </p>
      )}
    </Section>
  )
}
