import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronRight, Plus, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, MEAL_LABEL, SLOTS, type DiaryEntry, type Photo, type Slot } from '../db'
import { parseISODate, today } from '../date'
import { dayTotals, sumNutrient } from '../nutrition'
import { NUTRIENTS } from '../nutrients'
import { targetsFor } from '../targets'
import { targetInput, useDayBody } from '../body'
import { Summary } from '../components/Summary'
import { LabReport } from '../components/LabReport'
import { Screen, Section } from '../components/Screen'
import { DateBar } from '../components/DateBar'
import { DiaryRow } from '../components/DiaryRow'
import { FoodSheet, type SheetState } from '../components/FoodSheet'
import { fmt } from '../components/AmountForm'
import { Num } from '../components/Num'
import { Toast, type ToastState } from '../components/Toast'
import { BACKUP_DUE_DAYS, daysSince } from '../components/DataSection'
import { DayGallery, PhotoViewer, type DayPhoto } from '../components/PhotoViewer'
import { useScaleImport } from '../components/ScaleImport'
import { bannerDoneOn, markBannerDone, sgToday, showWeighInBanner } from '../weighIn'
import { isHoliday, type Holiday } from '../holiday'
import type { DayTargets } from '../targets'

/**
 * While today (Singapore) has no weight: a slim row offering Paste from Health. Gone for the day
 * once dismissed or used for an import. The clipboard is read only on the button's tap.
 */
function WeighInBanner({ holidays, onImported }: { holidays: Holiday[] | undefined; onImported: (days: number) => void }) {
  const [day, setDay] = useState(sgToday)
  const [doneOn, setDoneOn] = useState(bannerDoneOn)
  // Back from the background on a new day: look again.
  useEffect(() => {
    const look = () => {
      if (document.visibilityState !== 'visible') return
      setDay(sgToday())
      setDoneOn(bannerDoneOn())
    }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
  const hasWeight = useLiveQuery(async () => (await db.bodyLog.get(day))?.weightKg != null, [day])
  const done = () => {
    markBannerDone(day)
    setDoneOn(day)
  }
  const { paste, message, sheet } = useScaleImport((n) => {
    done()
    onImported(n)
  })
  return (
    <>
      {/* No nudge to weigh in on holiday (M18). */}
      {holidays && !isHoliday(holidays, day) && showWeighInBanner(day, hasWeight, doneOn) && (
        <div className="border-b border-hairline">
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 text-footnote text-ink">No weigh-in today.</p>
            <button type="button" onClick={paste} className="pressable min-h-tap shrink-0 text-footnote text-accent">
              Paste from Health
            </button>
            <button type="button" onClick={done} aria-label="Dismiss for today" className="pressable -mr-3 grid size-tap shrink-0 place-items-center text-ink-2">
              <X size={18} strokeWidth={1.5} aria-hidden />
            </button>
          </div>
          {message && (
            <p className="pb-2 text-footnote text-ink" aria-live="polite">
              <Num>{message}</Num>
            </p>
          )}
        </div>
      )}
      {sheet}
    </>
  )
}

/** In place of the energy ring on a holiday day (M18): logging still works, but nothing is measured against targets. */
function HolidayBanner() {
  return (
    <div className="border-b border-hairline py-3">
      <p className="text-body font-semibold">Holiday: not tracking</p>
      <p className="text-footnote text-ink-2">
        You can still log food or photos. Nothing is flagged, no targets are shown, and this day is left out of averages and measured maintenance.{' '}
        <a href="#/settings" className="text-accent">
          Holiday mode
        </a>
      </p>
    </div>
  )
}

/** No targets and no ranges: the lab report prints results without flags. */
const NO_TARGETS: DayTargets = { energy: null, ranges: {}, complete: true }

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
  photos,
  todays,
  onAdd,
  onEdit,
  onDelete,
  onCopy,
  onPhoto,
}: {
  date: string
  meal: Slot
  entries: DiaryEntry[]
  photos: Map<number, Photo[]>
  todays: DiaryEntry[] | undefined
  onAdd: () => void
  onEdit: (e: DiaryEntry) => void
  onDelete: (e: DiaryEntry) => void
  onCopy: (entries: DiaryEntry[]) => void
  onPhoto: (e: DiaryEntry) => void
}) {
  const kcal = sumNutrient(entries, 1008)
  const canCopy = date !== today() && entries.length > 0 && todays !== undefined
  const copied = canCopy && alreadyCopied(entries, todays)
  return (
    <Section
      label={MEAL_LABEL[meal]}
      trailing={
        entries.length > 0 &&
        !(meal === 'supplements' && !kcal) &&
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
            <DiaryRow key={e.id} entry={e} thumb={photos.get(e.id!)?.[0].thumb} photoCount={photos.get(e.id!)?.length} onEdit={() => onEdit(e)} onDelete={() => onDelete(e)} onPhoto={() => onPhoto(e)} />
          ))}
        </AnimatePresence>
      </ul>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onAdd} className="pressable -ml-0.5 flex min-h-tap items-center gap-1.5 text-body text-accent">
          <Plus size={20} strokeWidth={2} aria-hidden />
          {meal === 'supplements' ? 'Add supplement' : 'Add food'}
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
  const dayPhotos = useLiveQuery(() => db.photos.where('date').equals(date).sortBy('createdAt'), [date])
  const [viewing, setViewing] = useState<number | null>(null)
  const [gallery, setGallery] = useState(false)
  const body = useDayBody(date)
  const holidays = useLiveQuery(() => db.holidays.toArray(), [])
  const onHoliday = holidays !== undefined && isHoliday(holidays, date)
  const targets = useMemo(
    () => (settings && body ? targetsFor(settings, parseISODate(date), targetInput(settings, body)) : undefined),
    [settings, body, date],
  )
  const totals = useMemo(() => (entries ? dayTotals(entries, NUTRIENTS.map((n) => n.id)) : undefined), [entries])
  const photoByEntry = useMemo(() => {
    const m = new Map<number, Photo[]>()
    for (const p of dayPhotos ?? []) m.set(p.diaryId, [...(m.get(p.diaryId) ?? []), p])
    return m
  }, [dayPhotos])
  // The day's photos in diary order: by meal, then as logged, then as added.
  const photoList = useMemo<DayPhoto[]>(
    () => SLOTS.flatMap((m) => (entries ?? []).filter((e) => e.meal === m)).flatMap((entry) => (photoByEntry.get(entry.id!) ?? []).map((photo) => ({ entry, photo }))),
    [entries, photoByEntry],
  )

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

  const add = (meal: Slot) => {
    keyboardProxy.current?.focus() // inside the tap, so iOS raises the keyboard for search
    setSheet({ mode: 'add', date, meal })
  }

  const remove = async (e: DiaryEntry) => {
    // The entry's photos go with it, and come back with Undo.
    const photos = await db.transaction('rw', db.diary, db.photos, async () => {
      const ps = await db.photos.where('diaryId').equals(e.id!).toArray()
      await db.photos.bulkDelete(ps.map((p) => p.id!))
      await db.diary.delete(e.id!)
      return ps
    })
    notify(`Deleted ${e.name}`, () =>
      db.transaction('rw', db.diary, db.photos, async () => {
        await db.diary.put(e)
        await db.photos.bulkPut(photos)
      }),
    )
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
      <WeighInBanner holidays={holidays} onImported={(n) => notify(`Added scale readings for ${n} ${n === 1 ? 'day' : 'days'}`)} />
      <DateBar date={date} onChange={changeDate} />
      <motion.div
        key={date}
        initial={reduce ? false : { opacity: 0, x: dir * 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <BackupReminder lastBackupAt={settings?.lastBackupAt} />
        {onHoliday && <HolidayBanner />}
        {entries && totals && targets && !onHoliday && (
          <Summary kcal={totals[1008].value} entries={entries.length} target={targets.energy} exerciseKcal={body && settings ? targetInput(settings, body).exerciseKcal : 0} />
        )}
        {entries &&
          SLOTS.map((meal) => (
            <MealSection
              key={meal}
              date={date}
              meal={meal}
              entries={entries.filter((e) => e.meal === meal)}
              photos={photoByEntry}
              todays={todays}
              onAdd={() => add(meal)}
              onEdit={(entry) => setSheet({ mode: 'edit', entry })}
              onDelete={remove}
              onCopy={copy}
              onPhoto={(entry) => setViewing(photoList.findIndex((p) => p.entry.id === entry.id))}
            />
          ))}
        {photoList.length > 0 && (
          <button
            type="button"
            onClick={() => setGallery(true)}
            className="pressable mt-6 flex min-h-tap w-full items-center justify-between border-y border-hairline text-left text-body"
          >
            Photos of the day
            <span className="flex items-center gap-0.5 text-ink-2">
              <Num>{String(photoList.length)}</Num>
              <ChevronRight size={20} strokeWidth={1.5} aria-hidden />
            </span>
          </button>
        )}
        {/* The day's printout follows the meals, so logging stays near the top. */}
        {entries && totals && targets && settings && <LabReport date={date} entries={entries} settings={settings} totals={totals} targets={onHoliday ? NO_TARGETS : targets} />}
      </motion.div>
      <FoodSheet state={sheet} onClose={() => setSheet(null)} onSaved={(m) => notify(m)} onDelete={remove} />
      <Toast toast={toast} onDone={() => setToast(null)} />
      {viewing !== null && viewing >= 0 && <PhotoViewer items={photoList} start={viewing} onClose={() => setViewing(null)} />}
      {gallery && <DayGallery items={photoList} title={dayLabel} onClose={() => setGallery(false)} />}
    </Screen>
  )
}
