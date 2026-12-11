import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { addDays } from './date'
import { isHoliday, lookback } from './holiday'
import { buildWeek, insights, interpretation, sgtToday, weekDates, weekStart } from './weekly'

/** Everything a week's report needs, live from the database. */
export function useWeekReport(start: string) {
  return useLiveQuery(async () => {
    const today = sgtToday()
    // The week, the one before it (for changes), and 29 days before that (measured maintenance).
    const holidays = await db.holidays.toArray()
    const [entries, body, settings, dates, prior] = await Promise.all([
      db.diary.where('date').between(lookback(holidays, addDays(start, -7), 29), addDays(start, 6), true, true).toArray(),
      db.bodyLog.toArray(),
      db.settings.get('me'),
      db.diary.orderBy('date').uniqueKeys(),
      db.diary.where('date').below(start).toArray(),
    ])
    const s = settings ?? { id: 'me' as const }
    const week = buildWeek(start, entries, body, s, today, holidays)
    const prev = buildWeek(addDays(start, -7), entries, body, s, today, holidays)
    return {
      settings: s,
      week,
      interpretation: interpretation(week),
      insights: insights(week, { prev, priorFoodIds: new Set(prior.map((e) => e.foodId)), loggedDates: new Set(dates as string[]), body, holidays }),
      inProgress: weekStart(today) === start,
    }
  }, [start])
}

/** Weeks with food logged, newest first; the current week leads while it's in progress. Holiday days aren't counted as logged (M18). */
export function useWeekList() {
  return useLiveQuery(async () => {
    const dates = (await db.diary.orderBy('date').uniqueKeys()) as string[]
    const holidays = await db.holidays.toArray()
    const today = sgtToday()
    const counts = new Map<string, number>()
    for (const d of dates) counts.set(weekStart(d), (counts.get(weekStart(d)) ?? 0) + (isHoliday(holidays, d) ? 0 : 1))
    const current = weekStart(today)
    return [...counts.entries()]
      .filter(([start]) => start <= current)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([start, logged]) => ({
        start,
        logged,
        holidays: weekDates(start).filter((d) => d <= today && isHoliday(holidays, d)).length,
        inProgress: start === current,
      }))
  })
}
