// Scale readings exported from Apple Health by the "nutri scale export" Shortcut (SPEC.md M10).
// CSV: date,type,value,unit. One reading per day goes into bodyLog.
import { db, type BodyLog } from './db'

export type Reading = { at: number; type: 'weight' | 'bodyfat'; value: number } // weight in kg, body fat in %
export type ScaleDay = { date: string; weightKg: number; weightAt: number; bodyFatPct?: number }

const LB = 0.45359237
const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places

/** The calendar day in Singapore (UTC+8 all year, no daylight saving). */
export const sgtDate = (ms: number) => new Date(ms + 8 * 3_600_000).toISOString().slice(0, 10)

/** A reading's clock time in Singapore, 'HH:MM', to match the day it's filed under. */
export const sgtTime = (ms: number) => new Date(ms + 8 * 3_600_000).toISOString().slice(11, 16)

/** ISO 8601 with offset. Also takes '+0800' (no colon), which Safari's Date.parse refuses. */
function parseDate(s: string): number {
  return Date.parse(s.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'))
}

function weightKg(value: number, unit: string): number | null {
  if (unit === '' || unit === 'kg') return value
  if (['lb', 'lbs', 'pound', 'pounds'].includes(unit)) return value * LB
  return null
}

/**
 * Parse the CSV. Tolerant: kg or lb, body fat as a fraction (0.182) or percent (18.2);
 * the header, blank lines, unknown types and unreadable rows are skipped.
 * Identical readings (same type and time) count once.
 */
export function parseScaleCsv(text: string): { readings: Reading[]; ignored: number; duplicates: number } {
  const readings: Reading[] = []
  const seen = new Set<string>()
  let ignored = 0
  let duplicates = 0
  for (const line of text.split(/\r?\n/)) {
    const cells = line.split(',').map((c) => c.trim())
    if (cells.every((c) => c === '') || cells[0].toLowerCase() === 'date') continue
    const [date, rawType = '', rawValue = '', rawUnit = ''] = cells
    const at = parseDate(date)
    const value = Number(rawValue)
    const type = rawType.toLowerCase().replace(/[^a-z]/g, '')
    const unit = rawUnit.toLowerCase()
    let reading: Reading | null = null
    if (Number.isFinite(at) && Number.isFinite(value) && value > 0) {
      if (type === 'weight') {
        const kg = weightKg(value, unit)
        if (kg !== null) reading = { at, type, value: round(kg, 2) }
      } else if (type === 'bodyfat') reading = { at, type, value: round(value <= 1 ? value * 100 : value, 1) }
    }
    if (!reading) {
      ignored++
      continue
    }
    const key = `${reading.type}@${reading.at}`
    if (seen.has(key)) {
      duplicates++
      continue
    }
    seen.add(key)
    readings.push(reading)
  }
  return { readings, ignored, duplicates }
}

/** One reading per Singapore day: the earliest weight, and the body fat reading closest in time to it that day. */
export function dailyReadings(readings: Reading[]): ScaleDay[] {
  const days = new Map<string, ScaleDay>()
  for (const r of readings) {
    if (r.type !== 'weight') continue
    const date = sgtDate(r.at)
    const d = days.get(date)
    if (!d || r.at < d.weightAt) days.set(date, { date, weightKg: r.value, weightAt: r.at })
  }
  for (const d of days.values()) {
    let best: Reading | undefined
    for (const r of readings)
      if (r.type === 'bodyfat' && sgtDate(r.at) === d.date && (!best || Math.abs(r.at - d.weightAt) < Math.abs(best.at - d.weightAt))) best = r
    if (best) d.bodyFatPct = best.value
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export type ImportPlan = {
  weights: number
  bodyFats: number
  duplicates: number
  ignored: number
  from: string
  to: string
  add: ScaleDay[] // days with no weight yet
  present: number // days that already have this weight (imported before, or typed in the same)
  conflicts: { day: ScaleDay; manualKg: number }[] // days with a different weight typed in by hand
}

/** What an import would do, given what's already logged. Only days without a weight are added. */
export function planImport(text: string, existing: BodyLog[]): ImportPlan {
  const { readings, ignored, duplicates } = parseScaleCsv(text)
  const days = dailyReadings(readings)
  if (!days.length) throw new Error('No weight readings found. Pick the scale.csv that the “nutri scale export” Shortcut saves.')
  const byDate = new Map(existing.map((b) => [b.date, b]))
  const plan: ImportPlan = {
    weights: readings.filter((r) => r.type === 'weight').length,
    bodyFats: readings.filter((r) => r.type === 'bodyfat').length,
    duplicates,
    ignored,
    from: days[0].date,
    to: days[days.length - 1].date,
    add: [],
    present: 0,
    conflicts: [],
  }
  for (const day of days) {
    const b = byDate.get(day.date)
    if (b?.weightKg === undefined) plan.add.push(day)
    else if (b.weightAt !== undefined || Math.abs(b.weightKg - day.weightKg) < 0.05) plan.present++
    else plan.conflicts.push({ day, manualKg: b.weightKg })
  }
  return plan
}

/** Save the plan. Hand-entered weights are replaced only when the person chose to. Returns days written. */
export async function applyImport(plan: ImportPlan, replaceManual: boolean): Promise<number> {
  const days = [...plan.add, ...(replaceManual ? plan.conflicts.map((c) => c.day) : [])]
  await db.transaction('rw', db.bodyLog, async () => {
    for (const d of days) {
      const b: BodyLog = (await db.bodyLog.get(d.date)) ?? { date: d.date, exercise: [] }
      await db.bodyLog.put({ ...b, weightKg: d.weightKg, weightAt: d.weightAt, bodyFatPct: d.bodyFatPct ?? b.bodyFatPct })
    }
  })
  return days.length
}
