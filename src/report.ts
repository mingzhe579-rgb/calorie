import { NUTRIENTS } from './nutrients'
import { dayTotals, type Nutrients } from './nutrition'
import type { DayTargets } from './targets'
import type { RowData } from './components/ResultRow'

/** Everything the report needs per nutrient: total, coverage, range, and top contributors. */
export function buildReport(
  entries: { name: string; nutrients: Nutrients }[],
  targets: DayTargets,
  final: boolean,
): Record<number, RowData> {
  const totals = dayTotals(entries, NUTRIENTS.map((n) => n.id))
  const out: Record<number, RowData> = {}
  for (const n of NUTRIENTS) {
    const contributors = entries
      .map((e) => ({ name: e.name, value: e.nutrients[n.id] ?? 0 }))
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 2)
    out[n.id] = { name: n.name, unit: n.unit, decimals: n.decimals, total: totals[n.id], range: targets.ranges[n.id], final, contributors }
  }
  return out
}
