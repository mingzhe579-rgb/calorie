// Trend weight, weekly rate, 4-week composition change and measured maintenance (SPEC.md M11).
// Pure functions over dated readings; dates are 'YYYY-MM-DD'.
import { addDays, parseISODate } from './date'

export type Point = { date: string; value: number }

/** 7-day exponential weighting: α = 2 / (7 + 1), so each day back counts 0.75× the one after. */
const DECAY = 1 - 2 / (7 + 1)
export const KCAL_PER_KG = 7700

export const daysBetween = (a: string, b: string) => Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000)

/**
 * The exponentially weighted average of readings on or before `date`: each reading
 * counts DECAY^(its age in days). Gaps need no filling: a missed day just ages the rest.
 * Null when nothing was logged on or before the date.
 */
export function trendOn(points: Point[], date: string): number | null {
  let sum = 0
  let weight = 0
  for (const p of points) {
    if (p.date > date) continue
    const w = DECAY ** daysBetween(p.date, date)
    sum += w * p.value
    weight += w
  }
  return weight ? sum / weight : null
}

/** kg per week: least-squares slope of the weigh-ins in the 28 days ending on `date`. Needs a week's spread. */
export function weeklyRate(weighIns: Point[], date: string): number | null {
  const start = addDays(date, -27)
  const pts = weighIns.filter((p) => p.date >= start && p.date <= date).map((p) => ({ x: daysBetween(start, p.date), y: p.value }))
  if (pts.length < 2) return null
  const xs = pts.map((p) => p.x)
  if (Math.max(...xs) - Math.min(...xs) < 7) return null
  const mx = xs.reduce((a, b) => a + b, 0) / pts.length
  const my = pts.reduce((a, p) => a + p.y, 0) / pts.length
  const sxy = pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0)
  const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0)
  return (sxy / sxx) * 7
}

/** Trend on `date` minus trend 28 days earlier; null without a reading on or before that earlier day. */
export function change4Weeks(points: Point[], date: string): number | null {
  const now = trendOn(points, date)
  const then = trendOn(points, addDays(date, -28))
  return now === null || then === null ? null : now - then
}

/** Fat and lean mass per day, from days with both a weight and a body fat %. */
export function massSeries(logs: { date: string; weightKg?: number; bodyFatPct?: number }[]) {
  const fat: Point[] = []
  const lean: Point[] = []
  for (const b of logs) {
    if (b.weightKg === undefined || b.bodyFatPct === undefined) continue
    const f = (b.weightKg * b.bodyFatPct) / 100
    fat.push({ date: b.date, value: f })
    lean.push({ date: b.date, value: b.weightKg - f })
  }
  return { fat, lean }
}

export const MIN_DAYS = 14
export const MAX_DAYS = 28
export const MIN_LOGGED = 0.8
export const MIN_WEIGH_INS = 10

export type Maintenance =
  | { ok: true; kcal: number; days: number; logged: number; weighIns: number; intake: number; trendChange: number }
  | { ok: false; days: number; logged: number; weighIns: number; moreDays: number }

/**
 * Holiday mode (M18): the skipped days (holidays and the settling days after them) are taken out
 * and the days either side closed up, as if the trip never happened. Maps each kept date on or
 * before `end` to its place on that closed-up calendar, which still ends on `end`.
 */
function closeUp(end: string, dates: string[], skip: (date: string) => boolean): Map<string, string> {
  const wanted = new Set(dates.filter((d) => d <= end))
  const out = new Map<string, string>()
  if (!wanted.size) return out
  const first = [...wanted].reduce((a, b) => (b < a ? b : a))
  let kept = 0
  for (let d = end; d >= first; d = addDays(d, -1)) {
    if (skip(d)) continue
    if (wanted.has(d)) out.set(d, addDays(end, -kept))
    kept++
  }
  return out
}

/**
 * Measured maintenance for `date`, from the days before it (today is still in progress).
 * Window: up to 28 days ending yesterday, starting no earlier than the first weigh-in, so
 * the trend at its start is real. kcal = mean intake on logged days − trend change × 7700 ÷ days.
 * Needs ≥14 days, food logged on ≥80% of them and ≥10 weigh-ins; otherwise says how many
 * more days of logging and weighing in would get there. With `skip` (M18), skipped days count
 * as neither logged nor missed, and their weigh-ins stay out of the trend.
 */
export function measuredMaintenance(date: string, intake: Map<string, number>, weighIns: Point[], skip?: (date: string) => boolean): Maintenance {
  if (skip) {
    const c = closeUp(addDays(date, -1), [...intake.keys(), ...weighIns.map((p) => p.date)], skip)
    intake = new Map([...intake].flatMap(([d, k]) => (c.has(d) ? [[c.get(d)!, k] as const] : [])))
    weighIns = weighIns.flatMap((p) => (c.has(p.date) ? [{ date: c.get(p.date)!, value: p.value }] : []))
  }
  const end = addDays(date, -1)
  const first = weighIns.reduce<string | null>((m, p) => (m === null || p.date < m ? p.date : m), null)
  const span = first === null || first > end ? 0 : Math.min(MAX_DAYS, daysBetween(first, end))
  const start = addDays(end, -span) // the trend's anchor; the window is the `span` days after it
  const inWindow = (d: string) => d > start && d <= end
  const loggedDays = [...intake.keys()].filter(inWindow)
  const logged = loggedDays.length
  const weighInCount = weighIns.filter((p) => p.date >= start && p.date <= end).length

  if (span >= MIN_DAYS && logged >= MIN_LOGGED * span && weighInCount >= MIN_WEIGH_INS) {
    const mean = loggedDays.reduce((s, d) => s + intake.get(d)!, 0) / logged
    const trendChange = trendOn(weighIns, end)! - trendOn(weighIns, start)!
    return { ok: true, kcal: Math.round(mean - (trendChange * KCAL_PER_KG) / span), days: span, logged, weighIns: weighInCount, intake: mean, trendChange }
  }
  // Assume every coming day has food logged and a weigh-in.
  let more = 0
  while (more < MAX_DAYS) {
    const n = Math.min(MAX_DAYS, span + more)
    if (n >= MIN_DAYS && Math.min(n, logged + more) >= MIN_LOGGED * n && weighInCount + more >= MIN_WEIGH_INS) break
    more++
  }
  return { ok: false, days: span, logged, weighIns: weighInCount, moreDays: Math.max(1, more) }
}

/**
 * Measured maintenance with logged exercise spread out (M16): the baseline is measured
 * maintenance minus the average daily logged exercise over the same window (the `days`
 * before `date`), so a day's maintenance is baseline + that day's exercise. Workout days
 * get more, rest days less, and over the window the total still matches measured maintenance.
 */
export function exerciseBaseline(date: string, m: Extract<Maintenance, { ok: true }>, exerciseOn: (date: string) => number, skip?: (date: string) => boolean) {
  let sum = 0
  // The same days as measured maintenance's window: the last `days` days before `date` not skipped (M18).
  for (let d = addDays(date, -1), n = 0, guard = 0; n < m.days && guard < 3660; d = addDays(d, -1), guard++) {
    if (skip?.(d)) continue
    sum += exerciseOn(d)
    n++
  }
  const averageExercise = sum / m.days
  return { baseline: m.kcal - averageExercise, averageExercise }
}
