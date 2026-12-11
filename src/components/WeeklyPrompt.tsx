import { useEffect, useState } from 'react'
import { db, saveSettings } from '../db'
import { addDays } from '../date'
import { sgtToday, weekDates, weekStart } from '../weekly'
import { isHoliday } from '../holiday'
import { welcomeBackPending } from './HolidayMode'
import { useWeekReport } from '../weeklyData'
import { Sheet } from './Sheet'
import { WeeklyReport } from './WeeklyReport'
import { ShareReport } from './ShareReport'

let checked = false // once per app launch (and once under React's double-run in development)

/** On the first open of a new week (usually Monday), last week's report as a sheet, once. */
export function WeeklyPrompt() {
  const [start, setStart] = useState<string | null>(null)
  useEffect(() => {
    if (checked) return
    checked = true
    const last = addDays(weekStart(sgtToday()), -7)
    void (async () => {
      const s = await db.settings.get('me')
      if (s?.weeklyReportShownFor && s.weeklyReportShownFor >= last) return
      if (await welcomeBackPending()) return // one sheet at a time: the weekly report waits for the next open (M18)
      const entries = await db.diary.where('date').between(last, addDays(last, 6), true, true).toArray()
      const holidays = await db.holidays.toArray()
      await saveSettings({ weeklyReportShownFor: last })
      // Not for a week spent wholly on holiday (M18); food logged on holiday days doesn't count either.
      const allHoliday = weekDates(last).every((d) => isHoliday(holidays, d))
      if (!allHoliday && entries.some((e) => !isHoliday(holidays, e.date))) setStart(last)
    })()
  }, [])

  return (
    <Sheet open={start !== null} onOpenChange={(o) => !o && setStart(null)} title="Last week’s report">
      {start && <Body start={start} onDone={() => setStart(null)} />}
    </Sheet>
  )
}

function Body({ start, onDone }: { start: string; onDone: () => void }) {
  const data = useWeekReport(start)
  const [now] = useState(() => Date.now())
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-hairline px-gutter">
        {data ? <ShareReport data={data} now={now} /> : <span />}
        <button type="button" onClick={onDone} className="pressable min-h-tap px-1 text-body font-semibold text-accent">
          Done
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-gutter pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
        <h2 className="pb-2 text-title font-semibold">Last week’s report</h2>
        {data && <WeeklyReport data={data} now={now} />}
        <p className="pt-3 text-footnote text-ink-2">
          Past weeks are in Trends under Weekly reports.
        </p>
      </div>
    </div>
  )
}
