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

/** Lab number for a day's report: 'YY-MMDD', e.g. '26-1202' for 2 Dec 2026. */
export const labNumber = (date: string) => `${date.slice(2, 4)}-${date.slice(5, 7)}${date.slice(8, 10)}`

/** Printed-report timestamp: 'DD/MM/YY HH:MM'. */
export function printedStamp(ms: number): string {
  const d = new Date(ms)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const formatDay = (date: string) =>
  parseISODate(date).toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export const formatTime = (ms: number) =>
  new Date(ms).toLocaleTimeString('en-SG', { hour: '2-digit', minute: '2-digit', hour12: false })
