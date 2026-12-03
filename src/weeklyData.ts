import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { addDays } from './date'
import { buildWeek, insights, interpretation, sgtToday, weekStart } from './weekly'

/** Everything a week's report needs, live from the database. */
export function useWeekReport(start: string) {
  return useLiveQuery(async () => {
    const today = sgtToday()
    // The week, the one before it (for changes), and 29 days before that (measured maintenance).
    const [entries, body, settings, dates, prior] = await Promise.all([
      db.diary.where('date').between(addDays(start, -36), addDays(start, 6), true, true).toArray(),
      db.bodyLog.toArray(),
      db.settings.get('me'),
      db.diary.orderBy('date').uniqueKeys(),
      db.diary.where('date').below(start).toArray(),
    ])
    const s = settings ?? { id: 'me' as const }
    const week = buildWeek(start, entries, body, s, today)
    const prev = buildWeek(addDays(start, -7), entries, body, s, today)
    return {
      settings: s,
      week,
      interpretation: interpretation(week),
      insights: insights(week, { prev, priorFoodIds: new Set(prior.map((e) => e.foodId)), loggedDates: new Set(dates as string[]), body }),
      inProgress: weekStart(today) === start,
    }
  }, [start])
}

/** Weeks with food logged, newest first; the current week leads while it's in progress. */
export function useWeekList() {
  return useLiveQuery(async () => {
    const dates = (await db.diary.orderBy('date').uniqueKeys()) as string[]
    const counts = new Map<string, number>()
    for (const d of dates) counts.set(weekStart(d), (counts.get(weekStart(d)) ?? 0) + 1)
    const current = weekStart(sgtToday())
    return [...counts.entries()]
      .filter(([start]) => start <= current)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([start, logged]) => ({ start, logged, inProgress: start === current }))
  })
}
