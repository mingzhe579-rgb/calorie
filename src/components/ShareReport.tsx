import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Share } from 'lucide-react'
import { toBlob } from 'html-to-image'
import { shareOrDownload } from './DataSection'
import { WeeklyReport, type WeekReportData } from './WeeklyReport'

const IMAGE_MIN_WIDTH = 720 // CSS px; grows to fit the table, rendered at 2× for a sharp image

/**
 * Renders the report flat (no scroll, light theme) off screen, turns it into a PNG and
 * opens the share sheet. iOS can refuse a share that starts long after the tap; then the
 * image is kept and the next tap shares it at once.
 */
export function ShareReport({ data, now }: { data: WeekReportData; now: number }) {
  const [state, setState] = useState<'idle' | 'rendering' | 'ready' | 'error'>('idle')
  const ready = useRef<File | null>(null)
  const node = useRef<HTMLDivElement>(null)
  const name = `nutri-week-${data.week.start}.png`

  const share = async (file: File) => {
    try {
      await shareOrDownload(file)
      ready.current = null
      setState('idle')
    } catch (e) {
      // Not allowed (the tap's permission ran out while rendering): keep the image for the next tap.
      setState(e instanceof Error && e.name === 'NotAllowedError' ? 'ready' : 'error')
    }
  }

  useEffect(() => {
    if (state !== 'rendering' || !node.current) return
    let cancelled = false
    const el = node.current
    // As wide as the table (plus padding), so text wraps to it and nothing is clipped.
    el.style.width = `${Math.max(IMAGE_MIN_WIDTH, (el.querySelector('table')?.scrollWidth ?? 0) + 64)}px`
    const bg = getComputedStyle(el).backgroundColor
    toBlob(el, { pixelRatio: 2, backgroundColor: bg, width: el.scrollWidth, height: el.scrollHeight })
      .then((blob) => {
        if (cancelled) return
        if (!blob) throw new Error('empty')
        const file = new File([blob], name, { type: 'image/png' })
        ready.current = file
        return share(file)
      })
      .catch(() => !cancelled && setState('error'))
    return () => {
      cancelled = true
    }
  }, [state, name])

  const label = state === 'rendering' ? 'Preparing image…' : state === 'ready' ? 'Share image' : 'Share'
  return (
    <>
      <button
        type="button"
        disabled={state === 'rendering'}
        onClick={() => (state === 'ready' && ready.current ? share(ready.current) : setState('rendering'))}
        className="pressable flex min-h-tap items-center gap-1.5 text-body text-accent disabled:opacity-40"
      >
        <Share size={20} strokeWidth={1.75} aria-hidden />
        {label}
      </button>
      {state === 'error' && (
        <p className="text-footnote text-ink" role="status">
          The image couldn’t be made. Try again.
        </p>
      )}
      {state === 'rendering' &&
        createPortal(
          // Off screen, light theme, as wide as the table: the image reads the same on any phone.
          <div aria-hidden data-theme="light" className="pointer-events-none fixed top-0 left-[-10000px]">
            <div ref={node} className="bg-paper px-6 py-4" style={{ width: IMAGE_MIN_WIDTH }}>
              <WeeklyReport data={data} now={now} forImage />
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
