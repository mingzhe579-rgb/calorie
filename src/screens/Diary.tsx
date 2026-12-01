import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Plus } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, MEALS, MEAL_LABEL, type DiaryEntry, type Meal } from '../db'
import { formatTime, parseISODate, reportNumber, today } from '../date'
import { sumNutrient } from '../nutrition'
import { Screen, Section } from '../components/Screen'
import { DateBar } from '../components/DateBar'
import { DiaryRow } from '../components/DiaryRow'
import { FoodSheet, type SheetState } from '../components/FoodSheet'
import { fmt } from '../components/AmountForm'
import { Num } from '../components/Num'
import { Toast, type ToastState } from '../components/Toast'

/** The day's result first (energy total), then the report particulars in one footnote line. */
function ReportHeader({ date, entries, name }: { date: string; entries: DiaryEntry[]; name?: string }) {
  const kcal = sumNutrient(entries, 1008)
  const withData = entries.filter((e) => e.nutrients[1008] != null).length
  const last = entries.reduce<number | null>((m, e) => (m === null || e.loggedAt > m ? e.loggedAt : m), null)
  return (
    <div className="border-b border-hairline py-3">
      <div className="flex items-baseline justify-between">
        <span className="text-headline font-semibold">Energy</span>
        {entries.length > 0 && kcal === null ? (
          <span className="text-subhead text-ink-2">no data</span>
        ) : (
          <span>
            <span className="num text-title font-semibold">{fmt(kcal ?? 0, 0)}</span>{' '}
            <span className="num inline-block w-8 text-footnote text-ink-2">kcal</span>
          </span>
        )}
      </div>
      {withData < entries.length && (
        <p className="text-footnote text-ink-2">
          <Num>{`${withData} of ${entries.length} foods had energy data`}</Num>
        </p>
      )}
      <p className="mt-1 text-footnote text-ink-2">
        Report <span className="num">{reportNumber(date)}</span> · Specimen: daily intake
        {last !== null && (
          <>
            {' '}· Last logged <span className="num">{formatTime(last)}</span>
          </>
        )}
        {name?.trim() && <> · {name.trim()}</>}
      </p>
    </div>
  )
}

/** Today already holds a copy of every entry (same food, amount and meal). */
function alreadyCopied(source: DiaryEntry[], todays: DiaryEntry[]) {
  return source.every((s) => todays.some((t) => t.meal === s.meal && t.foodId === s.foodId && t.grams === s.grams))
}

function MealSection({
  date,
  meal,
  entries,
  todays,
  onAdd,
  onEdit,
  onDelete,
  onCopy,
}: {
  date: string
  meal: Meal
  entries: DiaryEntry[]
  todays: DiaryEntry[] | undefined
  onAdd: () => void
  onEdit: (e: DiaryEntry) => void
  onDelete: (e: DiaryEntry) => void
  onCopy: (entries: DiaryEntry[]) => void
}) {
  const kcal = sumNutrient(entries, 1008)
  const canCopy = date !== today() && entries.length > 0 && todays !== undefined
  const copied = canCopy && alreadyCopied(entries, todays)
  return (
    <Section
      label={MEAL_LABEL[meal]}
      trailing={
        entries.length > 0 &&
        (kcal == null ? (
          <span className="text-footnote text-ink-2">no data</span>
        ) : (
          <span className="num text-subhead">
            {fmt(kcal, 0)} <span className="text-footnote text-ink-2">kcal</span>
          </span>
        ))
      }
    >
      <ul>
        <AnimatePresence initial={false}>
          {entries.map((e) => (
            <DiaryRow key={e.id} entry={e} onEdit={() => onEdit(e)} onDelete={() => onDelete(e)} />
          ))}
        </AnimatePresence>
      </ul>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onAdd} className="pressable -ml-0.5 flex min-h-tap items-center gap-1.5 text-body text-accent">
          <Plus size={20} strokeWidth={2} aria-hidden />
          Add food
        </button>
        {canCopy && (
          <button
            type="button"
            onClick={() => onCopy(entries)}
            disabled={copied}
            className="pressable min-h-tap text-subhead text-accent disabled:text-ink-2 disabled:active:scale-100"
          >
            {copied ? 'Copied to today' : 'Copy to today'}
          </button>
        )}
      </div>
    </Section>
  )
}

export function Diary() {
  const [date, setDate] = useState(today)
  const [dir, setDir] = useState(0)
  const [sheet, setSheet] = useState<SheetState>(null)
  const [toast, setToast] = useState<ToastState>(null)
  const keyboardProxy = useRef<HTMLInputElement>(null)
  const reduce = useReducedMotion()
  const entries = useLiveQuery(() => db.diary.where('date').equals(date).sortBy('loggedAt'), [date])
  const todays = useLiveQuery(() => (date === today() ? [] : db.diary.where('date').equals(today()).toArray()), [date])
  const settings = useLiveQuery(() => db.settings.get('me'))

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.undo ? 5000 : 2500)
    return () => clearTimeout(t)
  }, [toast])

  const notify = (message: string, undo?: () => void) => setToast({ id: Date.now(), message, undo })

  const changeDate = (d: string) => {
    setDir(d > date ? 1 : -1)
    setDate(d)
  }

  const add = (meal: Meal) => {
    keyboardProxy.current?.focus() // inside the tap, so iOS raises the keyboard for search
    setSheet({ mode: 'add', date, meal })
  }

  const remove = async (e: DiaryEntry) => {
    await db.diary.delete(e.id!)
    notify(`Deleted ${e.name}`, () => db.diary.put(e))
  }

  const copy = async (source: DiaryEntry[]) => {
    const now = Date.now()
    const ids = await db.diary.bulkAdd(
      source.map(({ id: _id, ...e }) => ({ ...e, date: today(), loggedAt: now })),
      { allKeys: true },
    )
    notify(`Copied ${source.length} to today`, () => db.diary.bulkDelete(ids))
  }

  const dayLabel = parseISODate(date).toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <Screen
      title="Diary"
      collapsedTitle={
        date === today() ? undefined : (
          <>
            Diary · <Num>{dayLabel}</Num>
          </>
        )
      }
    >
      <input ref={keyboardProxy} aria-hidden tabIndex={-1} className="pointer-events-none fixed top-0 left-0 size-px opacity-0" />
      <DateBar date={date} onChange={changeDate} />
      <motion.div
        key={date}
        initial={reduce ? false : { opacity: 0, x: dir * 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <ReportHeader date={date} entries={entries ?? []} name={settings?.name} />
        {entries &&
          MEALS.map((meal) => (
            <MealSection
              key={meal}
              date={date}
              meal={meal}
              entries={entries.filter((e) => e.meal === meal)}
              todays={todays}
              onAdd={() => add(meal)}
              onEdit={(entry) => setSheet({ mode: 'edit', entry })}
              onDelete={remove}
              onCopy={copy}
            />
          ))}
      </motion.div>
      <FoodSheet state={sheet} onClose={() => setSheet(null)} onSaved={(m) => notify(m)} onDelete={remove} />
      <Toast toast={toast} onDone={() => setToast(null)} />
    </Screen>
  )
}
