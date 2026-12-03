import { useState } from 'react'
import { Screen } from '../components/Screen'
import { WeeklyReport } from '../components/WeeklyReport'
import { ShareReport } from '../components/ShareReport'
import { useWeekReport } from '../weeklyData'
import { weekStart } from '../weekly'
import { parseISODate } from '../date'

const short = (d: string) => parseISODate(d).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' })

/** A week's report from Trends → Weekly reports (#/week/YYYY-MM-DD, the Monday). */
export function Week({ start }: { start: string }) {
  const valid = !Number.isNaN(parseISODate(start).getTime()) && weekStart(start) === start
  const data = useWeekReport(valid ? start : '1970-01-05')
  const [now] = useState(() => Date.now())
  return (
    <Screen title="Weekly report" back={{ href: '#/trends', label: 'Trends' }} collapsedTitle={valid ? `Week of ${short(start)}` : 'Weekly report'}>
      {!valid ? (
        <p className="py-3 text-subhead text-ink-2">That week couldn’t be found.</p>
      ) : (
        data && (
          <>
            <div className="flex items-center justify-between border-b border-hairline">
              <ShareReport data={data} now={now} />
            </div>
            <div className="pt-3">
              <WeeklyReport data={data} now={now} />
            </div>
          </>
        )
      )}
    </Screen>
  )
}
