// Weekly report (SPEC.md M12): Mon–Sun weeks in Singapore time, the cumulative table,
// a rule-based interpretation line, and insights computed from the logs.
import { addDays, parseISODate } from './date'
import { NUTRIENTS } from './nutrients'
import { analyte, type Result } from './labReport'
import { buildDays, type BodyInput, type DayInput, type DayPoint } from './trends'
import type { Profile, Range } from './targets'
import { massSeries, trendOn, type Point } from './weight'
import { sgtDate, sgtTime } from './scale'
import { MEALS, MEAL_LABEL, SLOTS, type Slot } from './db'
import { isSupplement, supplementShares, type SupplementShare } from './supplements'
import { isHoliday, skipsWeight, type Holiday } from './holiday'

export type WeekEntry = DayInput & { foodId: string; name: string; meal: Slot; loggedAt: number }

const byId = new Map(NUTRIENTS.map((n) => [n.id, n]))
const fmt = (n: number, d = 0) => n.toLocaleString('en-SG', { minimumFractionDigits: d, maximumFractionDigits: d })
const signed = (n: number, d = 1) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${fmt(Math.abs(n), d)}`
export const dayLabel = (d: string) => parseISODate(d).toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short' })

/** Today in Singapore, whatever the device clock's zone. */
export const sgtToday = (now = Date.now()) => sgtDate(now)
/** The Monday on or before a date. */
export const weekStart = (date: string) => addDays(date, -((parseISODate(date).getDay() + 6) % 7))
export const weekDates = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i))

export type WeekRow = {
  id: number
  days: Result[] // one per day, Mon–Sun; kind 'none' when nothing was logged
  avg: Result // over logged days; ND when any logged day was ND for it
  range?: Range // the days' reference ranges, averaged
  lowDays: number
  highDays: number
}

export type Week = {
  start: string
  dates: string[]
  end: string // last day that counts: Sunday, or today in the current week
  days: DayPoint[]
  entries: WeekEntry[]
  logged: number // days with food logged, holidays left out
  holidays: number // holiday days in the week, up to its last day that counts (M18)
  rows: Record<number, WeekRow>
  /** Where supplements contributed: daily averages over logged days, food vs supplements (M15). */
  supplements: SupplementShare[]
}

const dayRange = (d: DayPoint, id: number): Range | undefined => (id === 1008 ? (d.energyTarget === null ? undefined : { max: d.energyTarget }) : d.ranges[id])

function mean(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0) / xs.length
}

/** Average of the days' ranges; a bound is kept only when every day has it. */
function averageRange(ranges: (Range | undefined)[]): Range | undefined {
  const mins = ranges.map((r) => r?.min)
  const maxes = ranges.map((r) => r?.max)
  const out: Range = {}
  if (mins.length && mins.every((m) => m !== undefined)) out.min = Math.round(mean(mins as number[]) * 10) / 10
  if (maxes.length && maxes.every((m) => m !== undefined)) out.max = Math.round(mean(maxes as number[]) * 10) / 10
  if (out.max !== undefined && ranges.every((r) => r?.strictMax)) out.strictMax = true
  return out.min === undefined && out.max === undefined ? undefined : out
}

export function buildWeek(start: string, entries: WeekEntry[], body: BodyInput[], profile: Profile, today: string, holidays: Holiday[] = []): Week {
  const dates = weekDates(start)
  const end = dates[6] < today ? dates[6] : today
  // entries may reach back before the week, for measured maintenance; days come from the week only.
  const days = buildDays(dates, entries, body, profile, holidays)
  // Holiday days (M18) are left out of the averages, flags, interpretation and insights.
  const inWeek = entries.filter((e) => e.date >= dates[0] && e.date <= dates[6] && !isHoliday(holidays, e.date))
  const counts = (d: DayPoint) => d.logged && !d.holiday
  const loggedDays = days.filter(counts)
  const rows: Record<number, WeekRow> = {}
  for (const n of NUTRIENTS) {
    // A holiday day's cell shows its total, never a flag.
    const results = days.map((d) => analyte(d.totals[n.id], d.holiday ? undefined : dayRange(d, n.id), n.decimals))
    const logged = results.filter((_, i) => counts(days[i]))
    const range = averageRange(loggedDays.map((d) => dayRange(d, n.id)))
    let avg: Result = { kind: 'none' }
    // Averaged over the logged days with a value; "~" if any day leaned on an estimate or had none.
    const valued = logged.filter((r) => r.kind === 'value')
    if (logged.length && !valued.length) avg = { kind: 'nd' }
    else if (valued.length) {
      const estimated = valued.length < logged.length || valued.some((r) => r.estimated)
      avg = analyte({ value: mean(valued.map((r) => r.value)), withData: 1, entries: 1, estimated }, range, n.decimals)
    }
    rows[n.id] = {
      id: n.id,
      days: results,
      avg,
      range,
      lowDays: logged.filter((r) => r.kind === 'value' && r.flag === 'L').length,
      highDays: logged.filter((r) => r.kind === 'value' && r.flag === 'H').length,
    }
  }
  const holidayDays = days.filter((d) => d.holiday && d.date <= end).length
  return { start, dates, end, days, entries: inWeek, logged: loggedDays.length, holidays: holidayDays, rows, supplements: supplementShares(inWeek, loggedDays.length || 1) }
}

export const PERSISTENT_DAYS = 4

/** "2 holiday days excluded." (M18) */
export const holidayNote = (w: Pick<Week, 'holidays'>) => `${w.holidays} holiday ${w.holidays === 1 ? 'day' : 'days'} excluded.`

/** The report's Interpretation line, from rules: nutrients low or high on 4+ days, and days logged. */
export function interpretation(w: Week): string {
  const list = (key: 'lowDays' | 'highDays') =>
    NUTRIENTS.map((n) => w.rows[n.id])
      .filter((r) => r[key] >= PERSISTENT_DAYS)
      .sort((a, b) => b[key] - a[key])
      .map((r) => `${byId.get(r.id)!.name} (${r[key]} days)`)
  const low = list('lowDays')
  const high = list('highDays')
  const parts: string[] = []
  if (low.length) parts.push(`Below range on ${PERSISTENT_DAYS} or more days: ${low.join(', ')}.`)
  if (high.length) parts.push(`Above range on ${PERSISTENT_DAYS} or more days: ${high.join(', ')}.`)
  if (!low.length && !high.length && w.logged) parts.push(`No nutrient was out of range on ${PERSISTENT_DAYS} or more days.`)
  parts.push(`${w.logged} of 7 days logged.`)
  if (w.holidays) parts.push(holidayNote(w))
  return parts.join(' ')
}

const amount = (e: WeekEntry, id: number) => e.nutrients[id] ?? e.estimated?.[id] ?? 0

export type Contributor = { foodId: string; name: string; amount: number; percent: number }

/** Every food's share of the week's total for a nutrient, largest first (shares add to 100). */
export function contributors(entries: WeekEntry[], id: number): Contributor[] {
  const byFood = new Map<string, Contributor>()
  for (const e of entries) {
    const a = amount(e, id)
    if (a <= 0) continue
    const c = byFood.get(e.foodId) ?? { foodId: e.foodId, name: e.name, amount: 0, percent: 0 }
    c.amount += a
    byFood.set(e.foodId, c)
  }
  const total = [...byFood.values()].reduce((s, c) => s + c.amount, 0)
  return [...byFood.values()].map((c) => ({ ...c, percent: (c.amount / total) * 100 })).sort((a, b) => b.amount - a.amount)
}

// Micronutrients for the "unsung hero": minerals, vitamins and fibre.
const MICROS = [1079, 1093, 1092, 1087, 1089, 1090, 1095, 1091, 1106, 1162, 1114, 1109, 1185, 1165, 1166, 1167, 1175, 1178, 1190]
const DRINK = /\b(kopi|teh|coffee|tea|milo|juice|soda|drink|latte|beverage|bubble tea|smoothie|beer|wine)\b/i
export const isDrink = (name: string) => DRINK.test(name)

export type Insight = { key: string; title: string; text: string; basis?: string }

export const MIN_DAYS_FOR_INSIGHTS = 3

/** How far a weekly average sits outside its range, as a fraction of the bound it crossed. */
function distance(r: WeekRow): number {
  if (r.avg.kind !== 'value' || r.avg.flag === null || !r.range) return 0
  return r.avg.flag === 'L' ? (r.range.min! - r.avg.value) / r.range.min! : (r.avg.value - r.range.max!) / r.range.max!
}

export function insights(
  w: Week,
  ctx: { prev?: Week; priorFoodIds: Set<string>; loggedDates: Set<string>; body: BodyInput[]; holidays?: Holiday[] },
): Insight[] {
  const out: Insight[] = []
  const holidays = ctx.holidays ?? []
  const basis = w.logged < 7 ? `Based on ${w.logged} of 7 days.${w.holidays ? ` ${holidayNote(w)}` : ''}` : undefined

  if (w.logged >= MIN_DAYS_FOR_INSIGHTS) {
    // Top 3 contributors for the most out-of-range nutrient (energy has a target, not a range).
    const worst = NUTRIENTS.filter((n) => n.id !== 1008)
      .map((n) => w.rows[n.id])
      .filter((r) => distance(r) > 0)
      .sort((a, b) => distance(b) - distance(a))[0]
    if (worst) {
      const top = contributors(w.entries, worst.id)
      if (top.length >= 2) {
        const n = byId.get(worst.id)!
        const avg = worst.avg as Extract<Result, { kind: 'value' }>
        out.push({
          key: 'contributors',
          title: `Top sources of ${n.name.toLowerCase()}`,
          text: `${n.name} averaged ${fmt(avg.value, n.decimals)} ${n.unit} a day (${avg.flag === 'L' ? 'below' : 'above'} range). ${top
            .slice(0, 3)
            .map((c) => `${c.name} ${c.percent < 0.5 ? '< 1' : fmt(c.percent)} %`)
            .join(', ')} of the week's total.`,
          basis,
        })
      }
    }

    // Unsung hero: biggest share of micronutrients relative to its share of energy.
    const kcal = contributors(w.entries, 1008)
    const totalKcal = kcal.reduce((s, c) => s + c.amount, 0)
    if (kcal.length >= 3 && totalKcal > 0) {
      const shares = MICROS.map((id) => ({ id, list: contributors(w.entries, id) })).filter((m) => m.list.length)
      let best: { name: string; kcalShare: number; microShare: number; ratio: number } | null = null
      for (const c of kcal) {
        const kcalShare = c.amount / totalKcal
        if (kcalShare < 0.02 || !shares.length) continue
        const microShare = mean(shares.map((m) => (m.list.find((x) => x.foodId === c.foodId)?.percent ?? 0) / 100))
        const ratio = microShare / kcalShare
        if (ratio >= 1.5 && (!best || ratio > best.ratio)) best = { name: c.name, kcalShare, microShare, ratio }
      }
      if (best)
        out.push({
          key: 'hero',
          title: 'Unsung hero',
          text: `${best.name}: ${fmt(best.kcalShare * 100)} % of the week's kcal, ${fmt(best.microShare * 100)} % of its vitamins, minerals and fibre on average (${fmt(best.ratio, 1)}×).`,
          basis,
        })
    }

    // Counts by kind of food. Supplements aren't food here (M15).
    const foods = w.entries.filter((e) => !isSupplement(e.foodId))
    const drinks = foods.filter((e) => isDrink(e.name)).length
    const hawker = foods.filter((e) => e.foodId.startsWith('sg:')).length
    const home = foods.filter((e) => e.foodId.startsWith('custom:') || e.foodId.startsWith('recipe:')).length
    const fresh = new Map<string, string>()
    for (const e of foods) if (!ctx.priorFoodIds.has(e.foodId)) fresh.set(e.foodId, e.name)
    const newNames = [...fresh.values()]
    out.push({
      key: 'counts',
      title: 'What was logged',
      text: `${foods.length} entries: ${drinks} ${drinks === 1 ? 'drink' : 'drinks'}, ${hawker} hawker ${hawker === 1 ? 'dish' : 'dishes'} (SG FoodID), ${home} home or custom. ${
        newNames.length ? `${newNames.length} new ${newNames.length === 1 ? 'food' : 'foods'} first logged this week: ${newNames.slice(0, 3).join(', ')}${newNames.length > 3 ? ', …' : ''}.` : 'No foods logged for the first time.'
      }`,
      basis,
    })

    // Weekend vs weekday energy.
    const kcalOf = (d: DayPoint) => d.energyIn ?? 0
    const loggedDays = w.days.filter((d) => d.logged && !d.holiday)
    const weekend = loggedDays.filter((d) => [0, 6].includes(parseISODate(d.date).getDay()))
    const weekday = loggedDays.filter((d) => ![0, 6].includes(parseISODate(d.date).getDay()))
    if (weekend.length && weekday.length)
      out.push({
        key: 'weekend',
        title: 'Weekdays and weekend',
        text: `Weekdays ${fmt(mean(weekday.map(kcalOf)))} kcal a day (${weekday.length} ${weekday.length === 1 ? 'day' : 'days'}); weekend ${fmt(mean(weekend.map(kcalOf)))} kcal a day (${weekend.length} ${weekend.length === 1 ? 'day' : 'days'}).`,
        basis,
      })

    // Protein by meal.
    const protein = w.entries.reduce((s, e) => s + amount(e, 1003), 0)
    if (protein > 0)
      out.push({
        key: 'protein',
        title: 'Protein by meal',
        // Supplements join the split only when they supplied protein (a protein powder).
        text: `${SLOTS.map((m) => [m, w.entries.filter((e) => e.meal === m).reduce((s, e) => s + amount(e, 1003), 0)] as const)
          .filter(([m, g]) => (MEALS as readonly string[]).includes(m) || g > 0)
          .map(([m, g]) => `${MEAL_LABEL[m]} ${fmt((g / protein) * 100)} %`)
          .join(', ')}.`,
        basis,
      })

    // Latest food logged, counting only entries logged on their own day (or before 4 am after it), not backfills.
    const late = foods
      .map((e) => ({ e, mins: (e.loggedAt - Date.parse(`${e.date}T00:00:00+08:00`)) / 60000 }))
      .filter((x) => x.mins >= 0 && x.mins < 28 * 60)
      .sort((a, b) => b.mins - a.mins)[0]
    if (late) out.push({ key: 'latest', title: 'Latest food logged', text: `${sgtTime(late.e.loggedAt)}, ${late.e.name} (${dayLabel(late.e.date)}).`, basis })

    // Best day: most nutrients in range.
    const ranged = NUTRIENTS.filter((n) => n.id !== 1008)
    const scored = loggedDays.map((d, i) => ({
      d,
      i,
      inRange: ranged.filter((n) => {
        const r = w.rows[n.id].days[w.days.indexOf(d)]
        return dayRange(d, n.id) && r.kind === 'value' && r.flag === null
      }).length,
      outOf: ranged.filter((n) => dayRange(d, n.id)).length,
    }))
    const best = scored.sort((a, b) => b.inRange - a.inRange || a.i - b.i)[0]
    if (loggedDays.length >= 2 && best.inRange > 0)
      out.push({ key: 'best', title: 'Best day', text: `${dayLabel(best.d.date)}: ${best.inRange} of ${best.outOf} nutrients in range.`, basis })

    // Changes vs last week.
    const prev = ctx.prev
    if (prev && prev.logged >= MIN_DAYS_FOR_INSIGHTS) {
      const changes = NUTRIENTS.flatMap((n) => {
        const a = w.rows[n.id].avg
        const b = prev.rows[n.id].avg
        if (a.kind !== 'value' || b.kind !== 'value' || b.value <= 0) return []
        const pct = ((a.value - b.value) / b.value) * 100
        return Math.abs(pct) >= 1 ? [{ name: n.name, pct }] : []
      })
      const up = changes.filter((c) => c.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, 2)
      const down = changes.filter((c) => c.pct < 0).sort((a, b) => a.pct - b.pct).slice(0, 2)
      const list = (xs: typeof up) => xs.map((c) => `${c.name} ${signed(c.pct, 0)} %`).join(', ')
      if (up.length || down.length)
        out.push({
          key: 'changes',
          title: 'Compared with last week',
          text: [up.length && `Up: ${list(up)}.`, down.length && `Down: ${list(down)}.`].filter(Boolean).join(' ') + ' Daily averages.',
          basis: w.logged < 7 || prev.logged < 7 ? `Based on ${w.logged} of 7 days this week and ${prev.logged} of 7 last week.` : undefined,
        })
    }
  }

  // Logging streak, to the week's last day (in the current week, today may not be logged yet).
  const s = loggingStreak(w.end, ctx.loggedDates, holidays)
  if (s.days >= 2)
    out.push({
      key: 'streak',
      title: 'Logging streak',
      text: `${s.days} days in a row, to ${dayLabel(s.last!)}${s.paused ? `, paused for ${s.paused} holiday ${s.paused === 1 ? 'day' : 'days'}` : ''}.`,
    })

  // Trend weight over the week, and the fat/lean split when body fat exists.
  // Weigh-ins on holiday and settling days stay out of the trend (M18).
  const trendBody = ctx.body.filter((b) => !skipsWeight(holidays, b.date))
  const weighIns: Point[] = trendBody.filter((b) => b.weightKg !== undefined).map((b) => ({ date: b.date, value: b.weightKg! }))
  const before = addDays(w.start, -1)
  const t0 = trendOn(weighIns, before)
  const t1 = trendOn(weighIns, w.end)
  if (t0 !== null && t1 !== null && weighIns.some((p) => p.date >= w.start && p.date <= w.end)) {
    const mass = massSeries(trendBody)
    const f0 = trendOn(mass.fat, before)
    const f1 = trendOn(mass.fat, w.end)
    const l0 = trendOn(mass.lean, before)
    const l1 = trendOn(mass.lean, w.end)
    const split = f0 !== null && f1 !== null && l0 !== null && l1 !== null ? ` Fat mass ${signed(f1 - f0)} kg, lean mass ${signed(l1 - l0)} kg.` : ''
    out.push({ key: 'weight', title: 'Trend weight', text: `${fmt(t0, 1)} → ${fmt(t1, 1)} kg (${signed(t1 - t0)} kg).${split}` })
  }
  return out
}

/**
 * Days logged in a row up to `end` (which may not be logged yet: then from the day before).
 * Holiday days pause the streak (M18): they neither count nor break it.
 */
export function loggingStreak(end: string, loggedDates: Set<string>, holidays: Holiday[] = []) {
  let d = loggedDates.has(end) || isHoliday(holidays, end) ? end : addDays(end, -1)
  let days = 0
  let paused = 0
  let pending = 0 // holiday days since the last logged day; a pause only if the run goes on past them
  let last: string | null = null
  for (;;) {
    if (isHoliday(holidays, d)) {
      if (days) pending++
    } else if (loggedDates.has(d)) {
      days++
      last ??= d
      paused += pending
      pending = 0
    } else break
    d = addDays(d, -1)
  }
  return { days, last, paused }
}
