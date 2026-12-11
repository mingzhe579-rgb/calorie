import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, saveSettings } from '../db'
import { addDays, formatDay, today } from '../date'
import { currentHoliday, resumesOn, SETTLING_DAYS, turnOff, welcomeBackDue, type Holiday } from '../holiday'
import { daysBetween } from '../weight'
import { Section } from './Screen'
import { Segmented } from './Segmented'
import { Sheet } from './Sheet'
import { FieldRow } from './Field'
import { Num } from './Num'

// Holiday mode (SPEC.md M18): Settings → Holiday mode, and the one-time Welcome back sheet.

const span = (h: Holiday) => (h.end === undefined ? `from ${formatDay(h.start)}, until turned off` : `${formatDay(h.start)} – ${formatDay(h.end)}`)
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
const DATE_INPUT = 'num min-h-tap min-w-0 flex-1 bg-transparent text-right text-body text-accent outline-none'

/** Saving a holiday that is already over: no welcome back for it, since there was no time away from the app. */
async function save(h: Holiday, now: string) {
  await db.holidays.add(h)
  if (h.end !== undefined && h.end < now) {
    const s = await db.settings.get('me')
    if (!s?.welcomeBackShownFor || s.welcomeBackShownFor < h.end) await saveSettings({ welcomeBackShownFor: h.end })
  }
}

function NewHoliday({ now }: { now: string }) {
  const [start, setStart] = useState(now)
  const [open, setOpen] = useState<'open' | 'until'>('open')
  const [end, setEnd] = useState(addDays(now, 6))
  const [label, setLabel] = useState('')
  const valid = Boolean(start) && (open === 'open' || (Boolean(end) && end >= start))
  const begin = () =>
    save({ start, ...(open === 'until' ? { end } : {}), ...(label.trim() ? { label: label.trim() } : {}) }, now)
  return (
    <>
      <FieldRow label="Starts">
        <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={DATE_INPUT} />
      </FieldRow>
      <div className="border-b border-hairline py-2">
        <Segmented
          label="Ends"
          options={[
            { value: 'open', label: 'When I turn it off' },
            { value: 'until', label: 'On a date' },
          ]}
          value={open}
          onChange={setOpen}
        />
      </div>
      {open === 'until' && (
        <FieldRow label="Last day">
          <input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={DATE_INPUT} />
        </FieldRow>
      )}
      <FieldRow label="Label">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Optional, e.g. Japan"
          enterKeyHint="done"
          className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:text-ink-2"
        />
      </FieldRow>
      <button type="button" onClick={begin} disabled={!valid} className="pressable mt-3 min-h-tap w-full rounded-md bg-accent text-headline font-semibold text-paper disabled:opacity-40">
        {start > now ? 'Schedule holiday' : 'Start holiday'}
      </button>
    </>
  )
}

/** Settings → Holiday mode: start or schedule a holiday, turn it off, and see past ones. */
export function HolidayMode() {
  const holidays = useLiveQuery(() => db.holidays.orderBy('start').reverse().toArray(), [])
  const now = today()
  if (!holidays) return null
  const current = currentHoliday(holidays, now)
  const upcoming = holidays.filter((h) => h.start > now).sort((a, b) => a.start.localeCompare(b.start))[0]
  const past = holidays.filter((h) => h.end !== undefined && h.end < now)
  const stop = async (h: Holiday) => {
    const next = turnOff(h, now)
    if (next === null) await db.holidays.delete(h.id!)
    else await db.holidays.put(next)
  }

  return (
    <Section label="Holiday mode">
      {current ? (
        <div className="border-b border-hairline py-2">
          <p className="text-body">
            On holiday{current.label && <>: {current.label}</>}
          </p>
          <p className="text-footnote text-ink-2">
            <Num>{span(current)}</Num>
          </p>
          <button type="button" onClick={() => stop(current)} className="pressable min-h-tap text-body text-accent">
            Turn off holiday mode
          </button>
        </div>
      ) : upcoming ? (
        <div className="border-b border-hairline py-2">
          <p className="text-body">
            Holiday scheduled{upcoming.label && <>: {upcoming.label}</>}
          </p>
          <p className="text-footnote text-ink-2">
            <Num>{span(upcoming)}</Num>
          </p>
          <button type="button" onClick={() => db.holidays.delete(upcoming.id!)} className="pressable min-h-tap text-body text-accent">
            Cancel this holiday
          </button>
        </div>
      ) : (
        <NewHoliday now={now} />
      )}
      <p className="py-2 text-footnote text-ink-2 [text-wrap:pretty]">
        Holiday days aren’t flagged and are left out of averages, the weekly report, “consistently low” and measured maintenance; they pause your logging streak instead of breaking it. Weigh-ins during a holiday and the{' '}
        <Num>{String(SETTLING_DAYS)}</Num> days after it are kept but left out of the trend, while water weight from travel food settles. Turning holiday mode off ends it yesterday.
      </p>
      {past.length > 0 && (
        <>
          <p className="pt-2 pb-1 text-footnote font-semibold">Past holidays</p>
          {past.slice(0, 5).map((h) => (
            <div key={h.id} className="flex min-h-tap items-center justify-between gap-3 border-b border-hairline">
              <span className="min-w-0 text-subhead">
                {h.label && <span className="block">{h.label}</span>}
                <span className={h.label ? 'block text-footnote text-ink-2' : ''}>
                  <Num>{`${span(h)} · ${days(daysBetween(h.start, h.end!) + 1)}`}</Num>
                </span>
              </span>
              <button type="button" onClick={() => db.holidays.delete(h.id!)} className="pressable min-h-tap shrink-0 text-subhead text-accent">
                Remove
              </button>
            </div>
          ))}
        </>
      )}
    </Section>
  )
}

let decision: Promise<Holiday | null> | null = null

/** Whether a welcome back is due this launch: decided once, so the weekly sheet and this one agree. */
function welcomeDecision() {
  decision ??= (async () => {
    const [holidays, s] = await Promise.all([db.holidays.toArray(), db.settings.get('me')])
    return welcomeBackDue(holidays, today(), s?.welcomeBackShownFor)
  })()
  return decision
}

/** True when the Welcome back sheet shows this launch, so the weekly sheet waits its turn. */
export const welcomeBackPending = async () => (await welcomeDecision()) !== null

let checked = false // once per app launch

/** On the first open after a holiday ends: its dates, and when measured maintenance resumes. Once per holiday. */
export function WelcomeBack() {
  const [holiday, setHoliday] = useState<Holiday | null>(null)
  useEffect(() => {
    if (checked) return
    checked = true
    void welcomeDecision().then(async (due) => {
      if (!due) return
      await saveSettings({ welcomeBackShownFor: due.end })
      setHoliday(due)
    })
  }, [])
  const resumes = holiday && resumesOn(holiday)
  return (
    <Sheet open={holiday !== null} onOpenChange={(o) => !o && setHoliday(null)} title="Welcome back" fit>
      {holiday && resumes && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-gutter">
            <h2 className="text-title font-semibold">Welcome back</h2>
            <p className="pt-1 text-subhead">
              {holiday.label && <>{holiday.label}: </>}
              <Num>{`${span(holiday)} (${days(daysBetween(holiday.start, holiday.end!) + 1)})`}</Num>
            </p>
            <p className="py-3 text-footnote text-ink-2 [text-wrap:pretty]">
              <Num>
                {`Tracking is back on. The holiday is left out of your averages, the weekly report and your trend weight. Water weight from travel food and salt takes a few days to settle, so weigh-ins until ${formatDay(addDays(resumes, -1))} stay out of the trend, and measured maintenance resumes on ${formatDay(resumes)}.`}
              </Num>
            </p>
          </div>
          <div className="border-t border-hairline px-gutter pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <button type="button" onClick={() => setHoliday(null)} className="pressable min-h-tap w-full rounded-md bg-accent text-headline font-semibold text-paper">
              Done
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
