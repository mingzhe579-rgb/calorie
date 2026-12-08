import { useRef } from 'react'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import type { DiaryEntry } from '../db'
import { useBlobUrl } from '../photos'
import { isSupplement } from '../supplements'
import { isClaudeEstimate } from '../estimate'
import { fmt, fmtGrams } from './AmountForm'

const DELETE_W = 88
const spring = { type: 'spring', stiffness: 500, damping: 40 } as const

export function amountLabel(e: DiaryEntry) {
  const g = `${fmtGrams(e.grams)} g`
  if (!e.serving) return g
  if (isSupplement(e.foodId)) {
    // units, not grams: "1 softgel", "2 tablets"
    const unit = e.serving.label.replace(/^1 /, '')
    return `${fmt(e.quantity, e.quantity % 1 ? 2 : 0)} ${e.quantity === 1 || unit.endsWith('s') ? unit : `${unit}s`}`
  }
  const q = e.quantity === 1 ? '' : `${fmt(e.quantity, e.quantity % 1 ? 2 : 0)} × `
  return `${q}${e.serving.label} · ${g}`
}

/** A diary row: tap to edit, swipe left to reveal Delete, swipe further to delete. A photo's thumbnail opens it full screen. */
export function DiaryRow({
  entry,
  thumb,
  photoCount = 0,
  onEdit,
  onDelete,
  onPhoto,
}: {
  entry: DiaryEntry
  /** The first photo's thumbnail, and how many photos the entry has. */
  thumb?: Blob
  photoCount?: number
  onEdit: () => void
  onDelete: () => void
  onPhoto?: () => void
}) {
  const thumbUrl = useBlobUrl(thumb)
  const x = useMotionValue(0)
  const dragged = useRef(false)
  const startX = useRef(0)
  const reduce = useReducedMotion()
  const settle = (to: number) => (reduce ? x.set(to) : animate(x, to, spring))
  const kcal = entry.nutrients[1008]

  return (
    <motion.li
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
      className="relative overflow-hidden border-b border-hairline"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onDelete}
        className="absolute inset-y-0 right-0 w-[88px] bg-danger text-subhead font-semibold text-paper"
      >
        Delete
      </button>
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -DELETE_W, right: 0 }}
        dragElastic={{ left: 0.5, right: 0 }}
        dragMomentum={false}
        style={{ x }}
        onDragStart={() => {
          dragged.current = true
          startX.current = x.get()
        }}
        onDragEnd={(_, info) => {
          // Where the finger took the row, counting from an already-open row too.
          const travel = startX.current + info.offset.x
          if (travel < -200 || info.velocity.x < -900) onDelete()
          else settle(travel < -DELETE_W / 2 ? -DELETE_W : 0)
        }}
        className="relative flex items-center gap-3 bg-paper"
      >
        {thumbUrl && (
          <button
            type="button"
            onClick={() => {
              if (dragged.current) return void (dragged.current = false)
              if (x.get() < 0) return settle(0)
              onPhoto?.()
            }}
            aria-label={photoCount > 1 ? `${photoCount} photos of ${entry.name}` : `Photo of ${entry.name}`}
            className="pressable relative size-tap shrink-0 overflow-hidden rounded-sm bg-paper-2"
          >
            <img src={thumbUrl} alt="" className="size-full object-cover" />
            {photoCount > 1 && (
              <span aria-hidden className="num absolute right-0 bottom-0 rounded-tl-sm bg-photo-ground px-1 text-caption text-on-photo">
                {photoCount}
              </span>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (dragged.current) return void (dragged.current = false)
            if (x.get() < 0) return settle(0) // close an open row instead of editing
            onEdit()
          }}
          className="pressable flex min-h-tap min-w-0 flex-1 items-center gap-3 py-2 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body">{entry.name}</span>
            <span className="block truncate text-footnote text-ink-2">
              <span className="num">{amountLabel(entry)}</span>
              {isClaudeEstimate(entry.foodId) && ' · Claude estimate'}
            </span>
          </span>
          {isSupplement(entry.foodId) && !kcal ? null : kcal == null ? (
            <span className="text-footnote text-ink-2">no data</span>
          ) : (
            <span className="shrink-0">
              <span className="num text-body">{fmt(kcal, 0)}</span> <span className="num text-footnote text-ink-2">kcal</span>
            </span>
          )}
        </button>
      </motion.div>
    </motion.li>
  )
}
