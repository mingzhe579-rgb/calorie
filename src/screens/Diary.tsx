import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Plus } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, MEALS, MEAL_LABEL, type DiaryEntry, type Meal } from '../db'
import { formatTime, reportNumber, today } from '../date'
import { sumNutrient } from '../nutrition'
import { Screen, Section } from '../components/Screen'
import { DateBar } from '../components/DateBar'
import { DiaryRow } from '../components/DiaryRow'
import { FoodSheet, type SheetState } from '../components/FoodSheet'
import { fmt } from '../components/AmountForm'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-footnote text-ink-2">{label}</dt>
      <dd className="truncate text-subhead">{children}</dd>
    </div>
  )
}

/** The lab-form header: specimen, patient, last-logged time, report number. */
function ReportHeader({ date, entries, name }: { date: string; entries: DiaryEntry[]; name?: string }) {
  const last = entries.reduce<number | null>((m, e) => (m === null || e.loggedAt > m ? e.loggedAt : m), null)
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-hairline py-3">
      <Field label="Specimen">Daily intake</Field>
      <Field label="Report no.">
        <span className="num">{reportNumber(date)}</span>
      </Field>
      <Field label="Patient">{name?.trim() || <span className="text-ink-2">Not set</span>}</Field>
      <Field label="Last logged">{last === null ? <span className="text-ink-2">Nothing yet</span> : <span className="num">{formatTime(last)}</span>}</Field>
    </dl>
  )
}

function CopyToToday({ entries }: { entries: DiaryEntry[] }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])

  const copy = async () => {
    const now = Date.now()
    await db.diary.bulkAdd(entries.map(({ id: _id, ...e }, i) => ({ ...e, date: today(), loggedAt: now + i })))
    setCopied(true)
  }
  return (
    <button type="button" onClick={copy} disabled={copied} className="pressable min-h-tap text-subhead text-accent disabled:text-ink-2">
      {copied ? `Copied ${entries.length} to today` : 'Copy to today'}
    </button>
  )
}

function MealSection({
  date,
  meal,
  entries,
  onAdd,
  onEdit,
}: {
  date: string
  meal: Meal
  entries: DiaryEntry[]
  onAdd: () => void
  onEdit: (e: DiaryEntry) => void
}) {
  const kcal = sumNutrient(entries, 1008)
  return (
    <Section
      label={MEAL_LABEL[meal]}
      trailing={
        entries.length > 0 && (
          <span className="text-footnote text-ink-2">
            {kcal == null ? 'no data' : <span className="num">{fmt(kcal, 0)} kcal</span>}
          </span>
        )
      }
    >
      <ul>
        <AnimatePresence initial={false}>
          {entries.map((e) => (
            <DiaryRow key={e.id} entry={e} onEdit={() => onEdit(e)} onDelete={() => db.diary.delete(e.id!)} />
          ))}
        </AnimatePresence>
      </ul>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onAdd} className="pressable -ml-0.5 flex min-h-tap items-center gap-1.5 text-body text-accent">
          <Plus size={20} strokeWidth={2} aria-hidden />
          Add food
        </button>
        {date !== today() && entries.length > 0 && <CopyToToday entries={entries} />}
      </div>
    </Section>
  )
}

export function Diary() {
  const [date, setDate] = useState(today)
  const [dir, setDir] = useState(0)
  const [sheet, setSheet] = useState<SheetState>(null)
  const reduce = useReducedMotion()
  const entries = useLiveQuery(() => db.diary.where('date').equals(date).sortBy('loggedAt'), [date])
  const settings = useLiveQuery(() => db.settings.get('me'))

  const changeDate = (d: string) => {
    setDir(d > date ? 1 : -1)
    setDate(d)
  }

  return (
    <Screen title="Diary">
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
              onAdd={() => setSheet({ mode: 'add', date, meal })}
              onEdit={(entry) => setSheet({ mode: 'edit', entry })}
            />
          ))}
      </motion.div>
      <FoodSheet state={sheet} onClose={() => setSheet(null)} />
    </Screen>
  )
}
