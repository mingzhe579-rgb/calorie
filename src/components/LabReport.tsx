import { Fragment, useEffect, useState } from 'react'
import { animate, useMotionValue, useReducedMotion } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import { saveSettings, type DiaryEntry, type SectionView, type Settings } from '../db'
import { NUTRIENTS } from '../nutrients'
import { labNumber, printedStamp } from '../date'
import { ageFor, type DayTargets, type Range } from '../targets'
import type { Total } from '../nutrition'
import { analyte, breakdown, percentText, refRange } from '../labReport'
import { Sheet } from './Sheet'
import { amountLabel } from './DiaryRow'
import { supplementShares, type SupplementShare } from '../supplements'
import { claudeShares, isClaudeEstimate } from '../estimate'

// A printed pathology-style report of the day's intake (DESIGN.md: Lab report).
// Out of range is typographic, as on a printout: an asterisk in the margin and the
// result in bold, underlined. No colour.

const byId = new Map(NUTRIENTS.map((n) => [n.id, n]))
// Soft hyphens, so a long name breaks properly on a 320px phone.
export const displayName = (name: string) =>
  name.replace('Carbohydrate', 'Carbo\u00ADhydrate').replace('Monounsaturated', 'Mono\u00ADunsaturated').replace('Polyunsaturated', 'Poly\u00ADunsaturated')

type Line = { id: number; children?: number[] }
export const SECTIONS: { key: string; title: string; lines: Line[] }[] = [
  {
    key: 'macros',
    title: 'Energy & macronutrients',
    lines: [{ id: 1008 }, { id: 1003 }, { id: 1004, children: [1258] }, { id: 1005, children: [2000, 1079] }, { id: 1253 }],
  },
  // M17: the fat breakdown, with omega-3 moved here from under fat
  { key: 'lipids', title: 'Lipids', lines: [1257, 1292, 1293, 1269, 9001, 9002].map((id) => ({ id })) },
  { key: 'minerals', title: 'Minerals', lines: [1093, 1092, 1087, 1089, 1090, 1095, 1091, 1098, 1101, 1103].map((id) => ({ id })) },
  { key: 'vitamins', title: 'Vitamins', lines: [1106, 1162, 1114, 1109, 1185, 1165, 1166, 1167, 1175, 1178, 1190, 1170, 1180].map((id) => ({ id })) },
  { key: 'other', title: 'Other', lines: [1057, 1018, 1051].map((id) => ({ id })) },
]

/** A section's view from Settings → Report; shown unless the user chose otherwise. */
export const sectionView = (s: Pick<Settings, 'reportSections'> | undefined, key: string): SectionView => s?.reportSections?.[key] ?? 'shown'
const sectionIds = (s: (typeof SECTIONS)[number]) => s.lines.flatMap((l) => [l.id, ...(l.children ?? [])])

// margin * | analyte | % | result | L/H | unit | ref. range. Under 360px the % column
// drops (screen readers still hear it) so names keep room on a 320px phone.
export const GRID =
  'grid grid-cols-[0.625rem_minmax(0,1fr)_2.25rem_3.5rem_0.625rem_2.375rem_5.5rem] max-[359px]:grid-cols-[0.625rem_minmax(0,1fr)_3.5rem_0.625rem_2.375rem_5.5rem] gap-x-1'

const fmt = (n: number, decimals: number) => n.toLocaleString('en-SG', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

/** The number springs to its new value; the row's layout never moves. Snaps under reduced motion. */
function AnimatedNumber({ value, decimals }: { value: number; decimals: number }) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(value)
  const [text, setText] = useState(() => fmt(value, decimals))
  useEffect(() => {
    if (reduce) {
      mv.set(value)
      setText(fmt(value, decimals))
      return
    }
    const controls = animate(mv, value, { type: 'spring', stiffness: 140, damping: 24, onUpdate: (v) => setText(fmt(v, decimals)) })
    return () => controls.stop()
  }, [value, decimals, reduce, mv])
  return <>{text}</>
}

/** "†" after an analyte whose total includes supplements (M15). */
export function SupplementMark() {
  return (
    <>
      <span className="num" aria-hidden>
        {' †'}
      </span>
      <span className="sr-only"> (includes supplements)</span>
    </>
  )
}

/** "‡" after an analyte whose total includes a Claude estimate from a photo. */
function ClaudeMark() {
  return (
    <>
      <span className="num" aria-hidden>
        {' ‡'}
      </span>
      <span className="sr-only"> (includes a Claude estimate)</span>
    </>
  )
}

/** Footer lines splitting each supplemented nutrient into food and supplements (M15). */
export function SupplementNote({ shares, perDay }: { shares: SupplementShare[]; perDay?: boolean }) {
  if (!shares.length) return null
  return (
    <div className="mt-1">
      <p>† Includes supplements{perDay ? ' (daily averages)' : ''}:</p>
      <ul>
        {shares.map((s) => {
          const n = byId.get(s.id)!
          return (
            <li key={s.id} className={`pl-2 ${s.overLimit !== null ? 'text-ink' : ''}`}>
              {n.name}{' '}
              <span className="num">
                {fmt(s.food, n.decimals)} {n.unit}
              </span>{' '}
              from food +{' '}
              <span className="num">
                {fmt(s.supplements, n.decimals)} {n.unit}
              </span>{' '}
              from supplements
              {s.overLimit !== null && (
                <>
                  , <span className="font-bold">above the <span className="num">{fmt(s.overLimit, 0)} {n.unit}</span> upper limit for supplements</span>
                </>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function AnalyteRow({
  id,
  total,
  range,
  parent,
  child,
  refOverride,
  supplemented,
  claude,
  onOpen,
}: {
  id: number
  total: Total
  range?: Range
  parent?: boolean
  child?: boolean
  refOverride?: string
  supplemented?: boolean
  claude?: boolean // includes a Claude estimate
  onOpen?: () => void // tap: the breakdown sheet
}) {
  const n = byId.get(id)!
  const r = analyte(total, range, n.decimals)
  const flagged = r.kind === 'value' && r.flag !== null
  const ref = refOverride ?? refRange(range)
  const Row = onOpen ? 'button' : 'div'
  return (
    <Row
      {...(onOpen ? { type: 'button' as const, onClick: onOpen } : {})}
      className={`${GRID} items-baseline py-1 ${onOpen ? 'pressable min-h-tap w-full content-center text-left' : ''}`}
    >
      <span className="num text-footnote font-bold" aria-hidden>
        {flagged ? '*' : ''}
      </span>
      <span className={`text-footnote hyphens-auto [overflow-wrap:anywhere] ${parent ? 'font-semibold' : ''} ${child ? 'pl-3' : ''}`}>
        {displayName(n.name)}
        {supplemented && <SupplementMark />}
        {claude && <ClaudeMark />}
        {flagged && <span className="sr-only"> ({r.kind === 'value' && r.flag === 'H' ? 'above' : 'below'} reference range)</span>}
      </span>
      {r.kind === 'nd' ? (
        <span className="num col-span-2 text-right text-footnote whitespace-nowrap max-[359px]:col-span-1">ND</span>
      ) : (
        <>
          <span className="num text-right text-caption text-ink-2 max-[359px]:sr-only">{r.kind === 'value' ? percentText(r.percent) : ''}</span>
          {/* "~" sits outside the underline: only the number is the flagged result */}
          <span className="num text-right text-footnote whitespace-nowrap">
            {r.kind === 'value' && (
              <>
                {r.estimated && (
                  <>
                    ~<span className="sr-only">estimated </span>
                  </>
                )}
                <span className={flagged ? 'font-bold underline decoration-1 underline-offset-2' : ''}>
                  <AnimatedNumber value={r.value} decimals={n.decimals} />
                </span>
              </>
            )}
          </span>
        </>
      )}
      <span className="num text-footnote font-bold" aria-hidden>
        {r.kind === 'value' ? r.flag : ''}
      </span>
      <span className="num text-caption text-ink-2">{n.unit}</span>
      <span className="num text-caption text-ink-2">{ref}</span>
    </Row>
  )
}

const STATUS = { measured: 'measured', estimated: 'estimated', none: 'no data' } as const
// A Claude-estimated food's own values are Claude's, not measured.
const statusText = (entry: DiaryEntry, status: keyof typeof STATUS) => (status === 'measured' && isClaudeEstimate(entry.foodId) ? 'Claude estimate' : STATUS[status])

/** A row's breakdown: each food's contribution to the day's total, and where its value came from. */
function Breakdown({ id, entries, onClose }: { id: number | null; entries: DiaryEntry[]; onClose: () => void }) {
  const n = id === null ? null : byId.get(id)!
  const b = id === null ? null : breakdown(entries, id)
  const approx = b !== null && b.rows.some((r) => r.status !== 'measured')
  return (
    <Sheet open={id !== null} onOpenChange={(o) => !o && onClose()} title={n ? `${n.name} by food` : 'Breakdown'} fit>
      {n && b && (
        <div className="min-h-0 overflow-y-auto px-gutter pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="flex items-baseline justify-between gap-3 pt-1">
            <h2 className="text-title font-semibold">{n.name}</h2>
            <p className="num shrink-0 text-headline">
              {b.total === null ? 'ND' : `${approx ? '~' : ''}${fmt(b.total, n.decimals)} ${n.unit}`}
            </p>
          </div>
          <ul className="mt-2 border-t border-hairline">
            {b.rows.map(({ entry, value, status }) => (
              <li key={entry.id} className="flex min-h-tap items-center gap-3 border-b border-hairline py-1">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body">{entry.name}</span>
                  <span className="num block truncate text-footnote text-ink-2">{amountLabel(entry)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="num block text-body">
                    {value === null ? '—' : `${status === 'estimated' ? '~' : ''}${fmt(value, n.decimals)} ${n.unit}`}
                  </span>
                  <span className="block text-caption text-ink-2">{statusText(entry, status)}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="py-2 text-footnote text-ink-2">
            Estimated values come from the closest food in the database with this nutrient, scaled to the food’s energy. A food with no data adds nothing, so the total may be low.
          </p>
        </div>
      )}
    </Sheet>
  )
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-1.5">
      <dt className="text-ink-2">{label}</dt>
      <dd className="min-w-0 break-words">: {children}</dd>
    </div>
  )
}

export function LabReport({
  date,
  entries,
  settings,
  totals,
  targets,
}: {
  date: string
  entries: DiaryEntry[]
  settings: Settings
  totals: Record<number, Total>
  targets: DayTargets
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  const last = entries.reduce<number | null>((m, e) => (m === null || e.loggedAt > m ? e.loggedAt : m), null)
  const energyRange = targets.energy === null ? undefined : { max: targets.energy }
  const [open, setOpen] = useState<number | null>(null)
  const shares = supplementShares(entries)
  const supplemented = new Set(shares.map((s) => s.id))
  const claude = claudeShares(entries)
  const rangeOf = (id: number) => (id === 1008 ? energyRange : targets.ranges[id])
  const hidden = SECTIONS.filter((s) => sectionView(settings, s.key) === 'hidden')
  const toggle = (key: string, collapsed: boolean) => saveSettings({ reportSections: { ...settings.reportSections, [key]: collapsed ? 'shown' : 'collapsed' } })

  return (
    <section aria-labelledby="lab-title" className="mt-6 border-t border-ink">
      {/* Letterhead */}
      <div className="py-2 text-center">
        <p className="text-headline font-bold tracking-[0.02em]">nutri</p>
        <p className="text-footnote text-ink-2">Nutrient Report</p>
      </div>

      {/* Report header, two columns */}
      <div className="flex flex-wrap justify-between gap-x-2 gap-y-1 border-y border-hairline py-2 text-caption">
        <dl className="[&_dt]:w-[3.4rem]">
          <p className="pb-0.5 text-footnote font-semibold">Patient Details</p>
          <Field label="Name">{settings.name?.trim() || <span className="text-ink-2">Not set</span>}</Field>
          <Field label="Sex">{settings.sex ? (settings.sex === 'male' ? 'Male' : 'Female') : <span className="text-ink-2">Not set</span>}</Field>
          <Field label="Age">{settings.birthYear ? <>
              <span className="num">{ageFor(settings.birthYear)}</span> years
            </> : <span className="text-ink-2">Not set</span>}</Field>
          <Field label="Collected">{last === null ? <span className="text-ink-2">Not yet</span> : <span className="num">{printedStamp(last)}</span>}</Field>
        </dl>
        <dl className="[&_dt]:w-[4.9rem]">
          {/* same height as "Patient Details", so Lab No lines up with Name */}
          <p className="invisible pb-0.5 text-footnote" aria-hidden>
            &nbsp;
          </p>
          <Field label="Lab No">
            <span className="num">{labNumber(date)}</span>
          </Field>
          <Field label="Report Printed">
            <span className="num">{printedStamp(now)}</span>
          </Field>
        </dl>
      </div>

      {/* Column header */}
      {/* Column header; RESULTS spans the % column so the label never collides */}
      <div className={`${GRID} border-b border-hairline py-1.5 text-caption font-semibold tracking-[0.04em] text-ink-2 uppercase`} aria-hidden>
        <span />
        <span>Analytes</span>
        <span className="col-span-2 text-right max-[359px]:col-span-1">Results</span>
        <span />
        <span>Units</span>
        <span>Ref. ranges</span>
      </div>

      <h2 id="lab-title" className="pt-3 pb-1 text-subhead font-bold underline decoration-1 underline-offset-2">
        DAILY INTAKE PROFILE
      </h2>
      {entries.length === 0 && <p className="pb-1 text-footnote text-ink-2">No food logged for this day yet.</p>}
      {!targets.complete && (
        <p className="pb-1 text-footnote text-ink-2">
          <a href="#/settings" className="text-accent">
            Set sex and birth year
          </a>{' '}
          for reference ranges.
        </p>
      )}

      {entries.length > 0 && SECTIONS.filter((s) => sectionView(settings, s.key) !== 'hidden').map((s) => {
        const collapsed = sectionView(settings, s.key) === 'collapsed'
        const ids = sectionIds(s)
        const flagged = ids.filter((id) => {
          const r = analyte(totals[id], rangeOf(id), byId.get(id)!.decimals)
          return r.kind === 'value' && r.flag !== null
        }).length
        return (
        <div key={s.key} className="pt-2">
          <h3>
            <button
              type="button"
              aria-expanded={!collapsed}
              onClick={() => toggle(s.key, collapsed)}
              className="pressable flex min-h-tap w-full items-center gap-1 text-left text-footnote font-bold uppercase"
            >
              <ChevronRight size={16} strokeWidth={2} aria-hidden className={`shrink-0 transition-transform motion-reduce:transition-none ${collapsed ? '' : 'rotate-90'}`} />
              {s.title}
              {collapsed && (
                <span className="ml-auto text-caption font-normal normal-case">
                  <span className="num text-ink-2">{ids.length}</span> <span className="text-ink-2">analytes</span>
                  {flagged > 0 && (
                    <>
                      <span className="text-ink-2"> · </span>
                      <span className="num font-bold">{flagged}</span> <span className="font-bold">out of range</span>
                    </>
                  )}
                </span>
              )}
            </button>
          </h3>
          {!collapsed && s.lines.map((line) => (
            <Fragment key={line.id}>
              <AnalyteRow
                id={line.id}
                total={totals[line.id]}
                range={line.id === 1008 ? energyRange : targets.ranges[line.id]}
                refOverride={line.id === 1008 && targets.energy !== null ? `(≈ ${fmt(targets.energy, 0)})` : undefined}
                parent={Boolean(line.children)}
                supplemented={supplemented.has(line.id)}
                claude={claude.ids.has(line.id)}
                onOpen={() => setOpen(line.id)}
              />
              {line.children?.map((c) => (
                <AnalyteRow key={c} id={c} total={totals[c]} range={targets.ranges[c]} child supplemented={supplemented.has(c)} claude={claude.ids.has(c)} onOpen={() => setOpen(c)} />
              ))}
            </Fragment>
          ))}
        </div>
        )
      })}

      {/* Footer */}
      <div className="mt-3 border-t border-hairline pt-2 text-caption leading-4 text-ink-2 [text-wrap:pretty]">
        {entries.length > 0 && (
          <>
            <p>* Outside the reference range: L below, H above. ND = no data for any food logged.</p>
            <p>~ includes estimated values or foods with no data; tap a row for details.</p>
            <SupplementNote shares={shares} />
            {claude.names.length > 0 && <p className="mt-1">‡ Includes a Claude estimate from a photo: {claude.names.join(', ')}.</p>}
            {hidden.length > 0 && (
              <p className="mt-1">
                Not shown: {hidden.map((s) => s.title).join(', ')} (Settings → Report).
              </p>
            )}
          </>
        )}
        {targets.proteinBasis && (
          <p className="mt-1">
            Protein target: <span className="num">{`${fmt(targets.proteinBasis.perKg, 1)} g/kg × ${fmt(targets.proteinBasis.weightKg, 1)} kg`}</span>.
          </p>
        )}
        <p className="mt-1">Reference ranges: US Dietary Reference Intakes; limits for sodium, saturated fat, sugars and cholesterol: HPB Singapore.</p>
        <p className="mt-1 text-right">
          Page <span className="num">1</span> of <span className="num">1</span>
        </p>
      </div>
      <p className="border-t border-ink pt-1 pb-2 text-center text-caption tracking-[0.04em] text-ink-2 uppercase">End of report</p>
      <Breakdown id={open} entries={entries} onClose={() => setOpen(null)} />
    </section>
  )
}
