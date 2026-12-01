import { motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, formatDay, today } from '../date'
import { Num } from './Num'

/** Day navigation: chevrons, swipe left/right, tap the date to jump to today. */
export function DateBar({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  const reduce = useReducedMotion()
  const isToday = date === today()
  const step = (n: number) => onChange(addDays(date, n))

  return (
    <motion.div
      drag={reduce ? false : 'x'}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.25}
      dragSnapToOrigin
      onDragEnd={(_, info) => {
        if (info.offset.x > 60) step(-1)
        else if (info.offset.x < -60) step(1)
      }}
      className="flex touch-pan-y items-center justify-between border-b border-hairline"
    >
      <button type="button" onClick={() => step(-1)} aria-label="Previous day" className="pressable -ml-2 grid size-11 place-items-center text-accent">
        <ChevronLeft size={24} strokeWidth={2} aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => onChange(today())}
        disabled={isToday}
        aria-label={isToday ? undefined : 'Go to today'}
        className="pressable min-h-tap flex-1 text-center disabled:active:scale-100"
      >
        <span className="text-body">
          <Num>{formatDay(date)}</Num>
        </span>
        <span className={`block text-footnote ${isToday ? 'text-ink-2' : 'text-accent'}`}>{isToday ? 'Today' : 'Go to today'}</span>
      </button>
      <button type="button" onClick={() => step(1)} aria-label="Next day" className="pressable -mr-2 grid size-11 place-items-center text-accent">
        <ChevronRight size={24} strokeWidth={2} aria-hidden />
      </button>
    </motion.div>
  )
}
