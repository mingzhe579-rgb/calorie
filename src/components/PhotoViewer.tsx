import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { MEAL_LABEL, type DiaryEntry, type Photo } from '../db'
import { useBlobUrl } from '../photos'
import { Num } from './Num'

/** A day's photo with the entry it belongs to. */
export type DayPhoto = { photo: Photo; entry: DiaryEntry }

/** Stop the page behind a full-screen overlay from scrolling, and close it with Escape. */
function useOverlay(onClose: () => void, active = true) {
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!active) return
    const root = document.documentElement
    const was = root.style.overflow
    root.style.overflow = 'hidden'
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', key)
    return () => {
      root.style.overflow = was
      window.removeEventListener('keydown', key)
    }
  }, [active])
}

function Slide({ item, label }: { item: DayPhoto; label: string }) {
  const url = useBlobUrl(item.photo.blob)
  return (
    <figure aria-label={label} className="flex h-full w-full shrink-0 snap-center snap-always flex-col">
      <div className="flex min-h-0 flex-1 items-center justify-center">{url && <img src={url} alt={item.entry.name} className="max-h-full max-w-full object-contain" />}</div>
      <figcaption className="px-gutter pt-3 pb-[max(16px,env(safe-area-inset-bottom))] text-center">
        <span className="block truncate text-body text-on-photo">{item.entry.name}</span>
        <span className="block text-footnote text-on-photo-2">{MEAL_LABEL[item.entry.meal]}</span>
      </figcaption>
    </figure>
  )
}

/** Full-screen photo, swiping sideways through the day's photos (SPEC.md M13). */
export function PhotoViewer({ items, start, onClose }: { items: DayPhoto[]; start: number; onClose: () => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const [index, setIndex] = useState(start)
  useOverlay(onClose)

  useLayoutEffect(() => {
    const el = scroller.current!
    el.scrollLeft = start * el.clientWidth
    closeButton.current?.focus()
  }, [start])

  const go = (i: number) => {
    const el = scroller.current!
    el.scrollTo({ left: Math.max(0, Math.min(items.length - 1, i)) * el.clientWidth, behavior: 'smooth' })
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal
      aria-label="Photos"
      className="fixed inset-0 z-50 flex flex-col bg-photo-ground text-on-photo"
      onKeyDown={(e) => (e.key === 'ArrowRight' ? go(index + 1) : e.key === 'ArrowLeft' ? go(index - 1) : undefined)}
    >
      <div className="flex items-center justify-between px-2 pt-[env(safe-area-inset-top)]">
        <button ref={closeButton} type="button" onClick={onClose} aria-label="Close" className="pressable flex size-tap items-center justify-center">
          <X size={24} strokeWidth={2} aria-hidden />
        </button>
        {items.length > 1 && (
          <span className="pr-3 text-subhead text-on-photo-2" aria-live="polite">
            <Num>{`${index + 1} of ${items.length}`}</Num>
          </span>
        )}
      </div>
      <div
        ref={scroller}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-contain [scrollbar-width:none]"
      >
        {items.map((item, i) => (
          <Slide key={item.photo.id} item={item} label={`Photo ${i + 1} of ${items.length}`} />
        ))}
      </div>
    </div>,
    document.body,
  )
}

function Tile({ item, onOpen }: { item: DayPhoto; onOpen: () => void }) {
  // The 160 px thumbnail is too soft at a third of the screen, so the grid uses the photo itself.
  const url = useBlobUrl(item.photo.blob)
  return (
    <button type="button" onClick={onOpen} className="pressable aspect-square overflow-hidden bg-paper-2">
      {url && <img src={url} alt={item.entry.name} className="size-full object-cover" />}
    </button>
  )
}

/** The day's photos as a grid; tap one to view it full screen. */
export function DayGallery({ items, title, onClose }: { items: DayPhoto[]; title: string; onClose: () => void }) {
  const [open, setOpen] = useState<number | null>(null)
  const done = useRef<HTMLButtonElement>(null)
  useOverlay(onClose, open === null)
  useEffect(() => done.current?.focus(), [])

  return createPortal(
    <div role="dialog" aria-modal aria-label={`Photos, ${title}`} className="fixed inset-0 z-45 flex flex-col bg-paper text-ink">
      <div className="flex items-center justify-between border-b border-hairline px-gutter pt-[env(safe-area-inset-top)]">
        <h2 className="py-2.5 text-headline font-semibold">
          Photos · <Num>{title}</Num>
        </h2>
        <button ref={done} type="button" onClick={onClose} className="pressable -mr-1 min-h-tap px-1 text-body font-semibold text-accent">
          Done
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-3 gap-0.5">
          {items.map((item, i) => (
            <Tile key={item.photo.id} item={item} onOpen={() => setOpen(i)} />
          ))}
        </div>
      </div>
      {open !== null && <PhotoViewer items={items} start={open} onClose={() => setOpen(null)} />}
    </div>,
    document.body,
  )
}
