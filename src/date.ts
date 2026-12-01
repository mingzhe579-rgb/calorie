// Diary dates are local calendar days as 'YYYY-MM-DD' (never UTC, which would
// put a 7am Singapore breakfast on the previous day).

const pad = (n: number) => String(n).padStart(2, '0')

export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const today = () => toISODate(new Date())

export function parseISODate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(date: string, days: number): string {
  const d = parseISODate(date)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

/** Lab-style report number: year and day of year, e.g. '2026-335'. */
export function reportNumber(date: string): string {
  const d = parseISODate(date)
  const start = new Date(d.getFullYear(), 0, 1)
  const day = Math.round((d.getTime() - start.getTime()) / 86_400_000) + 1
  return `${d.getFullYear()}-${String(day).padStart(3, '0')}`
}

export const formatDay = (date: string) =>
  parseISODate(date).toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export const formatTime = (ms: number) =>
  new Date(ms).toLocaleTimeString('en-SG', { hour: '2-digit', minute: '2-digit', hour12: false })
