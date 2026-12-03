import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, X } from 'lucide-react'
import { db, type BodyLog } from '../db'
import { formatDay, parseISODate, today } from '../date'
import { sgtTime } from '../scale'
import { addExercise, removeExercise, saveBodyFat, saveWeight, useDayBody } from '../body'
import { ACTIVITIES, ACTIVITY_LEVELS, bmr, energyTarget, exerciseKcal, goalAdjustment } from '../targets'
import { Screen, Section } from '../components/Screen'
import { DateBar } from '../components/DateBar'
import { NumberField } from '../components/Field'
import { Sheet } from '../components/Sheet'
import { Num } from '../components/Num'
import { fmt } from '../components/AmountForm'

function AddExercise({ weightKg, onAdd }: { weightKg?: number; onAdd: (e: { name: string; minutes: number; kcal: number }) => void }) {
  const [index, setIndex] = useState(1)
  const [minutesText, setMinutesText] = useState('30')
  const minutes = Number(minutesText)
  const okMinutes = Number.isFinite(minutes) && minutes > 0 && minutes <= 1440
  const activity = ACTIVITIES[index]
  const kcal = weightKg && okMinutes ? exerciseKcal(activity.met, weightKg, minutes) : null

  return (
    <form
      className="flex flex-1 flex-col px-gutter"
      onSubmit={(e) => {
        e.preventDefault()
        if (kcal !== null) onAdd({ name: activity.name, minutes, kcal })
      }}
    >
      <h2 className="text-title font-semibold">Add exercise</h2>
      <Section label="Activity">
        <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
          <span className="sr-only">Activity</span>
          <select value={index} onChange={(e) => setIndex(Number(e.target.value))} className="min-h-tap min-w-0 flex-1 bg-transparent text-body text-accent outline-none">
            {ACTIVITIES.map((a, i) => (
              <option key={a.name} value={i}>
                {a.name} · MET {a.met}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
          <span className="text-body">Duration</span>
          <input inputMode="numeric" value={minutesText} onChange={(e) => setMinutesText(e.target.value)} aria-invalid={!okMinutes} className="num min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none" />
          <span className="num w-8 text-footnote text-ink-2">min</span>
        </label>
        <p className="py-2 text-footnote text-ink-2">
          {!weightKg ? (
            'Log your weight first: exercise energy depends on it.'
          ) : kcal === null ? (
            'Enter minutes above 0.'
          ) : (
            <Num>{`${fmt(kcal, 0)} kcal = MET ${activity.met} × ${fmt(weightKg, 1)} kg × ${fmt(minutes / 60, 2)} h`}</Num>
          )}
        </p>
      </Section>
      <div className="mt-auto pt-4 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button type="submit" disabled={kcal === null} className="pressable min-h-tap w-full rounded-md bg-accent text-headline font-semibold text-paper disabled:opacity-40">
          Add exercise
        </button>
      </div>
    </form>
  )
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex min-h-tap items-center justify-between gap-3 border-b border-hairline">
      <span className={strong ? 'text-headline font-semibold' : 'text-body'}>
        <Num>{label}</Num>
      </span>
      <span className={`num text-right ${strong ? 'text-title font-semibold' : 'text-body'}`}>{value}</span>
    </div>
  )
}

const COMP_GRID = 'grid grid-cols-[minmax(0,1fr)_4.5rem_2.375rem] gap-x-1'

function CompRow({ label, value, decimals, unit }: { label: string; value: number | null; decimals: number; unit: string }) {
  return (
    <div className={`${COMP_GRID} items-baseline py-1`}>
      <span className="text-footnote">{label}</span>
      <span className="num text-right text-footnote">{value === null ? 'ND' : fmt(value, decimals)}</span>
      <span className="num text-caption text-ink-2">{unit}</span>
    </div>
  )
}

/** Latest weight, body fat, fat mass and lean mass, in the lab report's row style. */
function Composition({ weightKg, weightDate, paired }: { weightKg?: number; weightDate?: string; paired?: BodyLog }) {
  if (weightKg === undefined) return null
  const fatKg = paired ? (paired.weightKg! * paired.bodyFatPct!) / 100 : null
  const sameDay = paired?.date === weightDate
  const when = (d?: string) => (d === undefined || d === 'profile' ? 'your profile' : formatDay(d))
  return (
    <Section label="Body composition">
      <div className={`${COMP_GRID} border-b border-hairline py-1.5 text-caption font-semibold tracking-[0.04em] text-ink-2 uppercase`}>
        <span>Analytes</span>
        <span className="text-right">Results</span>
        <span>Units</span>
      </div>
      <div className="py-1">
        <CompRow label="Weight" value={weightKg} decimals={1} unit="kg" />
        <CompRow label="Body fat" value={paired?.bodyFatPct ?? null} decimals={1} unit="%" />
        <CompRow label="Fat mass" value={fatKg} decimals={1} unit="kg" />
        <CompRow label="Lean mass" value={fatKg === null ? null : paired!.weightKg! - fatKg} decimals={1} unit="kg" />
      </div>
      <p className="border-t border-hairline py-2 text-footnote text-ink-2">
        {!paired ? (
          'ND = no body fat reading yet. Enter it above, or import scale data in Settings.'
        ) : sameDay ? (
          <Num>{`Collected ${when(weightDate)}. Fat mass = weight × body fat %; lean mass is the rest.`}</Num>
        ) : (
          <Num>{`Weight from ${when(weightDate)}. Body fat, fat and lean mass from ${formatDay(paired.date)}, with that day’s ${fmt(paired.weightKg!, 1)} kg.`}</Num>
        )}
      </p>
    </Section>
  )
}

export function Body() {
  const [date, setDate] = useState(today)
  const [adding, setAdding] = useState(false)
  const day = useDayBody(date)
  const settings = useLiveQuery(async () => (await db.settings.get('me')) ?? { id: 'me' as const })
  if (!day || !settings) return <Screen title="Body">{null}</Screen>

  const when = parseISODate(date)
  const profile = { ...settings, weightKg: day.weightKg }
  const base = bmr(profile, when)
  const target = energyTarget(profile, when, day.exerciseKcal)
  const level = ACTIVITY_LEVELS.find((a) => a.value === settings.activityLevel)
  const goal = goalAdjustment(settings)
  const k = (n: number) => `${fmt(n, 0)} kcal`

  return (
    <Screen title="Body">
      <DateBar date={date} onChange={setDate} />

      <Section label="Weight">
        <NumberField key={date} label="Weight" unit="kg" value={day.entry?.weightKg} onSave={(kg) => saveWeight(date, kg)} />
        <NumberField key={`${date}-fat`} label="Body fat" unit="%" value={day.entry?.bodyFatPct} onSave={(pct) => saveBodyFat(date, pct)} />
        <p className="py-2 text-footnote text-ink-2">
          {day.entry?.weightAt !== undefined ? (
            <Num>{`From the scale at ${sgtTime(day.entry.weightAt)}.`}</Num>
          ) : day.entry?.weightKg !== undefined ? (
            'Logged for this day.'
          ) : day.weightKg !== undefined ? (
            <Num>{`Using ${fmt(day.weightKg, 1)} kg from ${day.weightDate === 'profile' ? 'your profile' : formatDay(day.weightDate!)} until you log one for this day.`}</Num>
          ) : (
            'Log your weight to get an energy target.'
          )}
        </p>
      </Section>

      <Composition weightKg={day.weightKg} weightDate={day.weightDate} paired={day.paired} />

      <Section label="Exercise" trailing={day.exercise.length > 0 && <span className="num text-subhead">{k(day.exerciseKcal)}</span>}>
        <ul>
          {day.exercise.map((e, i) => (
            <li key={i} className="flex min-h-tap items-center gap-2 border-b border-hairline">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body">{e.name}</span>
                <span className="num block text-footnote text-ink-2">{e.minutes} min</span>
              </span>
              <span className="num text-body">{fmt(e.kcal, 0)}</span>
              <span className="num w-8 text-footnote text-ink-2">kcal</span>
              <button type="button" onClick={() => removeExercise(date, i)} aria-label={`Remove ${e.name}`} className="pressable -mr-2 grid size-11 place-items-center text-ink-2">
                <X size={18} strokeWidth={1.75} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setAdding(true)} className="pressable flex min-h-tap items-center gap-1.5 text-body text-accent">
          <Plus size={20} strokeWidth={2} aria-hidden />
          Add exercise
        </button>
      </Section>

      <Section label="Energy target">
        {base === null || !level ? (
          <p className="py-3 text-subhead text-ink-2">
            {day.weightKg === undefined ? 'Log your weight above, and ' : ''}
            <a href="#/settings" className="text-accent">
              set sex, birth year, height and activity
            </a>{' '}
            in Settings.
          </p>
        ) : (
          <>
            <Line label="BMR (Mifflin–St Jeor)" value={k(base)} />
            <Line label={`× ${level.label} (${level.value})`} value={k(base * level.value)} />
            <Line label="+ Exercise" value={k(day.exerciseKcal)} />
            {goal !== 0 && <Line label={goal < 0 ? '− Goal: lose' : '+ Goal: gain'} value={k(Math.abs(goal))} />}
            <Line label="Target" value={k(target!)} strong />
            <p className="py-2 text-footnote text-ink-2">
              <Num>{`BMR = 10 × ${fmt(day.weightKg!, 1)} kg + 6.25 × ${fmt(settings.heightCm!, 0)} cm − 5 × age + ${settings.sex === 'male' ? '5' : '(−161)'}. Activity covers everyday movement; logged exercise adds on top.`}</Num>
            </p>
          </>
        )}
      </Section>

      <Sheet open={adding} onOpenChange={setAdding} title="Add exercise">
        {adding && (
          <AddExercise
            weightKg={day.weightKg}
            onAdd={async (e) => {
              await addExercise(date, e)
              setAdding(false)
            }}
          />
        )}
      </Sheet>
    </Screen>
  )
}
