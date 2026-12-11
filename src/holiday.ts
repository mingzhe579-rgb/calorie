// Holiday mode (SPEC.md M18): periods when tracking is paused. Holiday days are skipped by the
// calculations, not just hidden: measured maintenance, weekly averages and flags, Trends averages,
// the "consistently low" list and the trend weight all leave them out, and they pause the
// logging streak instead of breaking it. Pure functions; dates are 'YYYY-MM-DD'.
import { addDays } from './date'

/** A holiday period, both ends inclusive. No end: on until turned off. */
export type Holiday = { id?: number; start: string; end?: string; label?: string }

/** Water weight from travel food and salt settles over several days after a trip. */
export const SETTLING_DAYS = 4

export const isHoliday = (holidays: Holiday[], date: string) => holidays.some((h) => date >= h.start && (h.end === undefined || date <= h.end))

/** In one of the settling days just after a holiday ended (and not itself a holiday). */
export const isSettling = (holidays: Holiday[], date: string) =>
  !isHoliday(holidays, date) && holidays.some((h) => h.end !== undefined && date > h.end && date <= addDays(h.end, SETTLING_DAYS))

/** Left out of measured maintenance and the trend weight: a holiday day or a settling day. */
export const skipsWeight = (holidays: Holiday[], date: string) => isHoliday(holidays, date) || isSettling(holidays, date)

/** The holiday covering `today`, if any. */
export const currentHoliday = (holidays: Holiday[], today: string) => holidays.find((h) => today >= h.start && (h.end === undefined || today <= h.end))

/**
 * Turning holiday mode off: the period now ends yesterday. A period that hadn't started by
 * yesterday is removed instead (null). One that already ended earlier is left as it is.
 */
export function turnOff(h: Holiday, today: string): Holiday | null {
  const yesterday = addDays(today, -1)
  if (h.start > yesterday) return null
  if (h.end !== undefined && h.end <= yesterday) return h
  return { ...h, end: yesterday }
}

/**
 * The earliest date to load food logs from so that `days` days before `date` are not skipped:
 * measured maintenance closes up holidays, so its window reaches back past them (M18).
 */
export function lookback(holidays: Holiday[], date: string, days: number): string {
  let d = date
  for (let kept = 0, guard = 0; kept < days && guard < 3660; guard++) {
    d = addDays(d, -1)
    if (!skipsWeight(holidays, d)) kept++
  }
  return d
}

/** Holidays whose welcome back is due: ended before today, within the last 14 days, and after the last one shown. */
export function welcomeBackDue(holidays: Holiday[], today: string, shownFor: string | undefined): Holiday | null {
  const ended = holidays
    .filter((h) => h.end !== undefined && h.end < today && h.end >= addDays(today, -14) && (shownFor === undefined || h.end > shownFor))
    .sort((a, b) => b.end!.localeCompare(a.end!))
  return ended[0] ?? null
}

/** The first day measured maintenance counts again after a holiday. */
export const resumesOn = (h: Holiday) => addDays(h.end!, SETTLING_DAYS + 1)
