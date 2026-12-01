import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Plus } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, MEALS, MEAL_LABEL, type DiaryEntry, type Meal } from '../db'
import { formatTime, parseISODate, reportNumber, today } from '../date'
import { sumNutrient } from '../nutrition'
import { buildReport } from '../report'
import { targetsFor } from '../targets'
import { useDayBody } from '../body'
import { Summary } from '../components/Summary'
import { NutrientPanel } from '../components/NutrientPanel'
import { Screen, Section } from '../components/Screen'
import { DateBar } from '../components/DateBar'
import { DiaryRow } from '../components/DiaryRow'
import { FoodSheet, type SheetState } from '../components/FoodSheet'
import { fmt } from '../components/AmountForm'
import { Num } from '../components/Num'
import { Toast, type ToastState } from '../components/Toast'
import { BACKUP_DUE_DAYS, daysSince } from '../components/DataSection'

/** Report particulars in one footnote line under the date: number, specimen, last logged, name. */
function ReportLine({ date, entries, name }: { date: string; entries: DiaryEntry[]; name?: string }) {
  const last = entries.reduce<number | null>((m, e) => (m === null || e.loggedAt > m ? e.loggedAt : m), null)
  return (
    <p className="border-b border-hairline py-2 text-footnote text-ink-2">
      Report <span className="num">{reportNumber(date)}</span> · Specimen: daily intake
      {last !== null && (
        <>
          {' '}· Last logged <span className="num">{formatTime(last)}</span>
        </>
      )}
      {name?.trim() && <> · {name.trim()}</>}
    </p>
  )
}

/** After 14 days without a backup (and once there is something to lose), a one-line nudge. */
function BackupReminder({ lastBackupAt }: { lastBackupAt?: number }) {
  const hasData = useLiveQuery(async () => (await db.diary.count()) >= 5, [])
  if (!hasData || (lastBackupAt && daysSince(lastBackupAt) < BACKUP_DUE_DAYS)) return null
  return (
    <a href="#/settings" className="pressable flex min-h-tap items-center justify-between gap-3 border-b border-hairline text-footnote">
      <span className="text-ink">
        {lastBackupAt ? <Num>{`No backup for ${daysSince(lastBackupAt)} days.`}</Num> : 'Your diary isn’t backed up yet.'}
      </span>
      <span className="shrink-0 text-accent">Back up</span>
    </a>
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
  const settings = useLiveQuery(async () => (await db.settings.get('me')) ?? { id: 'me' as const })
  const body = useDayBody(date)
  const targets = useMemo(
    () => (settings && body ? targetsFor(settings, parseISODate(date), { weightKg: body.weightKg, exerciseKcal: body.exerciseKcal }) : undefined),
    [settings, body, date],
  )
  // A past day is over, so a low total is a flag; today it is only "low so far".
  const final = date < today()
  const rows = useMemo(() => (entries && targets ? buildReport(entries, targets, final) : undefined), [entries, targets, final])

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
        <ReportLine date={date} entries={entries ?? []} name={settings?.name} />
        <BackupReminder lastBackupAt={settings?.lastBackupAt} />
        {entries && rows && targets && (
          <>
            <Summary rows={rows} targets={targets} entries={entries.length} exerciseKcal={body?.exerciseKcal ?? 0} />
            <NutrientPanel rows={rows} targets={targets} final={final} />
          </>
        )}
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
