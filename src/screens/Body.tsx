import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, X } from 'lucide-react'
import { db, saveSettings } from '../db'
import { addDays, formatDay, parseISODate, today } from '../date'
import { sgtTime } from '../scale'
import { addExercise, removeExercise, saveBodyFat, saveWeight, targetInput, useDayBody, usesMeasured, type DayBody } from '../body'
import { change4Weeks, massSeries, trendOn, weeklyRate } from '../weight'
import { MaintenanceCompare } from '../components/Maintenance'
import { ACTIVITIES, ACTIVITY_LEVELS, bmr, energyTarget, exerciseKcal, goalAdjustment } from '../targets'
import { Screen, Section } from '../components/Screen'
import { DateBar } from '../components/DateBar'
import { NumberField } from '../components/Field'
import { Sheet } from '../components/Sheet'
import { Segmented } from '../components/Segmented'
import { Num } from '../components/Num'
import { fmt } from '../components/AmountForm'

function AddExercise({ weightKg, onAdd }: { weightKg?: number; onAdd: (e: { name: string; minutes: number; kcal: number }) => void }) {
  const [mode, setMode] = useState<'activity' | 'direct'>('activity')
  const [index, setIndex] = useState(1)
  const [minutesText, setMinutesText] = useState('30')
  const [name, setName] = useState('')
  const [kcalText, setKcalText] = useState('')
  const minutes = Number(minutesText)
  const okMinutes = Number.isFinite(minutes) && minutes > 0 && minutes <= 1440
  const activity = ACTIVITIES[index]
  const typed = kcalText.trim() === '' ? NaN : Number(kcalText.replace(',', '.'))
  const okTyped = Number.isFinite(typed) && typed > 0 && typed <= 10000
  // Direct entries (a watch or bike computer's number) are stored as entered (M16).
  const kcal = mode === 'direct' ? (okTyped && okMinutes ? typed : null) : weightKg && okMinutes ? exerciseKcal(activity.met, weightKg, minutes) : null
  const entryName = mode === 'direct' ? name.trim() || 'Exercise' : activity.name

  return (
    <form
      className="flex flex-1 flex-col px-gutter"
      onSubmit={(e) => {
        e.preventDefault()
        if (kcal !== null) onAdd({ name: entryName, minutes, kcal })
      }}
    >
      <h2 className="text-title font-semibold">Add exercise</h2>
      <div className="pt-3">
        <Segmented
          label="How to count it"
          options={[
            { value: 'activity', label: 'Pick an activity' },
            { value: 'direct', label: 'Enter kcal directly' },
          ]}
          value={mode}
          onChange={setMode}
        />
      </div>
      <Section label={mode === 'direct' ? 'From your watch' : 'Activity'}>
        {mode === 'direct' ? (
          <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
            <span className="text-body">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Morning ride" className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:text-ink-2" />
          </label>
        ) : (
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
        )}
        <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
          <span className="text-body">Duration</span>
          <input inputMode="numeric" value={minutesText} onChange={(e) => setMinutesText(e.target.value)} aria-invalid={!okMinutes} className="num min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none" />
          <span className="num w-8 text-footnote text-ink-2">min</span>
        </label>
        {mode === 'direct' && (
          <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
            <span className="text-body">Energy</span>
            <input inputMode="decimal" value={kcalText} onChange={(e) => setKcalText(e.target.value)} aria-invalid={kcalText.trim() !== '' && !okTyped} className="num min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none" />
            <span className="num w-8 text-footnote text-ink-2">kcal</span>
          </label>
        )}
        <p className="py-2 text-footnote text-ink-2">
          {mode === 'direct' ? (
            'Use the active calories your watch or bike computer reports (not total), so resting burn isn’t counted twice. Stored as entered.'
          ) : !weightKg ? (
            'Log your weight first: exercise energy depends on it.'
          ) : kcal === null ? (
            'Enter minutes above 0.'
          ) : (
            <Num>{`${fmt(kcal, 0)} kcal = (MET ${activity.met} − 1) × ${fmt(weightKg, 1)} kg × ${fmt(minutes / 60, 2)} h. The 1 MET of resting burn is already in your baseline.`}</Num>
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

const COMP_GRID = 'grid grid-cols-[minmax(0,1fr)_4.5rem_3rem] gap-x-2'

function CompRow({ label, value, decimals, unit, signed, parent, child }: { label: string; value?: number | null; decimals?: number; unit?: string; signed?: boolean; parent?: boolean; child?: boolean }) {
  const text = value == null ? (value === null ? 'ND' : '') : `${signed && value > 0 ? '+' : ''}${fmt(value, decimals ?? 1).replace('-', '−')}`
  return (
    <div className={`${COMP_GRID} items-baseline py-1`}>
      <span className={`text-footnote ${parent ? 'font-semibold' : ''} ${child ? 'pl-3' : ''}`}>{label}</span>
      <span className="num text-right text-footnote">{text}</span>
      <span className="num text-caption text-ink-2">{value === undefined ? '' : unit}</span>
    </div>
  )
}

/**
 * Trend weight, weekly rate, latest body fat with fat and lean mass, and the change over
 * 4 weeks split into fat and lean, in the lab report's row style.
 */
function Composition({ date, day }: { date: string; day: DayBody }) {
  if (!day.logs.some((b) => b.weightKg !== undefined)) return null
  const trend = trendOn(day.weighIns, date)
  const { paired } = day
  const fatKg = paired ? (paired.weightKg! * paired.bodyFatPct!) / 100 : null
  const mass = massSeries(day.trendLogs)
  const dWeight = change4Weeks(day.weighIns, date)
  const dFat = change4Weeks(mass.fat, date)
  const dLean = change4Weeks(mass.lean, date)
  const notes: string[] = []
  if (trend === null) notes.push('No weigh-in on or before this day yet.')
  else notes.push('Trend weight: a 7-day exponentially weighted average of weigh-ins; it drives BMR and exercise energy. Weekly rate: a line fitted to the last 28 days.')
  // M18: weigh-ins on holiday and settling days are kept but not trended.
  if (day.logs.some((b) => b.weightKg !== undefined && b.date <= date && !day.trendLogs.includes(b)))
    notes.push('Weigh-ins during a holiday and the 4 days after it are left out of the trend.')
  if (paired) notes.push(`Body fat from ${formatDay(paired.date)}, with that day’s ${fmt(paired.weightKg!, 1)} kg.`)
  else notes.push('No body fat reading yet: enter it above or import scale data in Settings.')
  if (dWeight === null) notes.push('4-week change needs a weigh-in from 4 weeks before.')
  else if (paired && dFat === null) notes.push('The fat and lean split needs a body fat reading from 4 weeks before.')
  return (
    <Section label="Body composition">
      <div className={`${COMP_GRID} border-b border-hairline py-1.5 text-caption font-semibold tracking-[0.04em] text-ink-2 uppercase`}>
        <span>Analytes</span>
        <span className="text-right">Results</span>
        <span>Units</span>
      </div>
      <div className="py-1">
        <CompRow label="Trend weight" value={trend} unit="kg" />
        <CompRow label="Weekly rate" value={weeklyRate(day.weighIns, date)} decimals={2} unit="kg/wk" signed />
        <CompRow label="Body fat" value={paired?.bodyFatPct ?? null} unit="%" />
        <CompRow label="Fat mass" value={fatKg} unit="kg" />
        <CompRow label="Lean mass" value={fatKg === null ? null : paired!.weightKg! - fatKg} unit="kg" />
        <CompRow label="Change over 4 weeks" parent />
        <CompRow label="Weight" value={dWeight === null ? null : dWeight} unit="kg" signed child />
        <CompRow label="Fat mass" value={dFat} unit="kg" signed child />
        <CompRow label="Lean mass" value={dLean} unit="kg" signed child />
      </div>
      <p className="border-t border-hairline py-2 text-footnote text-ink-2">
        <Num>{notes.join(' ')}</Num>
      </p>
    </Section>
  )
}

/**
 * Once (M16): activity levels used to describe workouts, so someone who picked Moderate or higher
 * and also logs exercise was counting it twice.
 */
function ActivityNotice({ level, logs }: { level?: number; logs: DayBody['logs'] }) {
  const since = addDays(today(), -14)
  if (!level || level < 1.55 || !logs.some((b) => b.date > since && b.exercise.length > 0)) return null
  const done = () => saveSettings({ activityNoticeShown: true })
  return (
    <div className="border-b border-hairline py-2">
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 pt-1 text-footnote text-ink">Your activity level may already include your workouts. Since you log them, Sedentary or Light is probably right.</p>
        <button type="button" onClick={done} aria-label="Dismiss" className="pressable -mt-2 -mr-3 grid size-tap shrink-0 place-items-center text-ink-2">
          <X size={18} strokeWidth={1.5} aria-hidden />
        </button>
      </div>
      <a href="#/settings" onClick={done} className="pressable flex min-h-tap items-center text-footnote text-accent">
        Change activity level
      </a>
    </div>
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
  const input = targetInput(settings, day)
  const target = energyTarget(profile, when, input.exerciseKcal, input.maintenanceKcal)
  const measured = usesMeasured(settings, day.maintenance) ? day.maintenance : null
  const level = ACTIVITY_LEVELS.find((a) => a.value === settings.activityLevel)
  const goal = goalAdjustment(settings)
  const k = (n: number) => `${fmt(n, 0)} kcal`

  return (
    <Screen title="Body">
      {!settings.activityNoticeShown && <ActivityNotice level={settings.activityLevel} logs={day.logs} />}
      <DateBar date={date} onChange={setDate} />

      <Section label="Weight">
        <NumberField key={date} label="Weight" unit="kg" value={day.entry?.weightKg} onSave={(kg) => saveWeight(date, kg)} />
        <NumberField key={`${date}-fat`} label="Body fat" unit="%" value={day.entry?.bodyFatPct} onSave={(pct) => saveBodyFat(date, pct)} />
        <p className="py-2 text-footnote text-ink-2">
          <Num>
            {day.weightKg === undefined
              ? 'Log your weight to get an energy target.'
              : `${
                  day.entry?.weightAt !== undefined
                    ? `From the scale at ${sgtTime(day.entry.weightAt)}. `
                    : day.entry?.weightKg !== undefined
                      ? 'Logged for this day. '
                      : 'No weigh-in this day. '
                }${
                  day.weightSource === 'trend'
                    ? `Energy uses the trend weight, ${fmt(day.weightKg, 1)} kg.`
                    : day.weightSource === 'first'
                      ? `Energy uses your first weigh-in, ${fmt(day.weightKg, 1)} kg.`
                      : `Energy uses ${fmt(day.weightKg, 1)} kg from your profile.`
                }`}
          </Num>
        </p>
      </Section>

      <Composition date={date} day={day} />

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
        {(base === null || !level) && !measured ? (
          <p className="py-3 text-subhead text-ink-2">
            {day.weightKg === undefined ? 'Log your weight above, and ' : ''}
            <a href="#/settings" className="text-accent">
              set sex, birth year, height and activity
            </a>{' '}
            in Settings.
          </p>
        ) : (
          <>
            <MaintenanceCompare formula={base !== null && level ? Math.round(base * level.value) : null} maintenance={day.maintenance} measuredInUse={measured !== null} />
            {measured ? (
              <>
                <Line label="Measured maintenance" value={k(measured.kcal)} />
                <Line label="− Average logged exercise" value={k(day.spread!.averageExercise)} />
                <Line label="+ This day’s exercise" value={k(day.exerciseKcal)} />
                {goal !== 0 && <Line label={goal < 0 ? '− Goal: lose' : '+ Goal: gain'} value={k(Math.abs(goal))} />}
                <Line label="Target" value={k(target!)} strong />
                <p className="py-2 text-footnote text-ink-2">
                  <Num>{`Measured maintenance = average intake ${fmt(measured.intake, 0)} kcal on ${measured.logged} logged days − trend change ${measured.trendChange > 0 ? '+' : '−'}${fmt(Math.abs(measured.trendChange), 2)} kg × 7,700 kcal ÷ ${measured.days} days. It already includes the exercise you logged in those days, ${fmt(day.spread!.averageExercise, 0)} kcal a day on average, so that comes out and this day’s exercise goes back in: workout days get more, rest days less, and over the ${measured.days} days it adds up to measured maintenance. Activity level isn’t used.`}</Num>
                </p>
              </>
            ) : (
              <>
                <Line label="BMR (Mifflin–St Jeor)" value={k(base!)} />
                <Line label={`× ${level!.label} (${level!.value})`} value={k(base! * level!.value)} />
                <Line label="+ Exercise" value={k(day.exerciseKcal)} />
                {goal !== 0 && <Line label={goal < 0 ? '− Goal: lose' : '+ Goal: gain'} value={k(Math.abs(goal))} />}
                <Line label="Target" value={k(target!)} strong />
                <p className="py-2 text-footnote text-ink-2">
                  <Num>{`BMR = 10 × ${fmt(day.weightKg!, 1)} kg (trend weight) + 6.25 × ${fmt(settings.heightCm!, 0)} cm − 5 × age + ${settings.sex === 'male' ? '5' : '(−161)'}. Activity covers daily life without workouts; logged exercise adds on top, at net MET (MET − 1, as resting burn is already in BMR).${settings.useMeasuredMaintenance ? ' Measured maintenance takes over once there’s enough data.' : ''}`}</Num>
                </p>
              </>
            )}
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
