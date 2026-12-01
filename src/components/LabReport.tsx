import { Fragment, useEffect, useState } from 'react'
import { animate, useMotionValue, useReducedMotion } from 'motion/react'
import type { DiaryEntry, Settings } from '../db'
import { NUTRIENTS } from '../nutrients'
import { labNumber, printedStamp } from '../date'
import { ageFor, type DayTargets, type Range } from '../targets'
import type { Total } from '../nutrition'
import { analyte, percentText, refRange } from '../labReport'

// A printed pathology-style report of the day's intake (DESIGN.md: Lab report).
// Out of range is typographic, as on a printout: an asterisk in the margin and the
// result in bold, underlined. No colour.

const byId = new Map(NUTRIENTS.map((n) => [n.id, n]))

type Line = { id: number; children?: number[] }
const SECTIONS: { title: string; lines: Line[] }[] = [
  {
    title: 'Energy & macronutrients',
    lines: [{ id: 1008 }, { id: 1003 }, { id: 1004, children: [1258, 9001] }, { id: 1005, children: [2000, 1079] }, { id: 1253 }],
  },
  { title: 'Minerals', lines: [1093, 1092, 1087, 1089, 1090, 1095, 1091].map((id) => ({ id })) },
  { title: 'Vitamins', lines: [1106, 1162, 1114, 1109, 1185, 1165, 1166, 1167, 1175, 1178, 1190].map((id) => ({ id })) },
]

// margin * | analyte | % | result | unit | ref. range
export const GRID = 'grid grid-cols-[0.625rem_minmax(0,1fr)_2.25rem_3rem_2.375rem_5.5rem] gap-x-1'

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

export function AnalyteRow({ id, total, range, parent, child, refOverride }: { id: number; total: Total; range?: Range; parent?: boolean; child?: boolean; refOverride?: string }) {
  const n = byId.get(id)!
  const r = analyte(total, range, n.decimals)
  const flagged = r.kind === 'value' && r.flagged
  const ref = refOverride ?? refRange(range)
  return (
    <div className={`${GRID} items-baseline py-1`}>
      <span className="num text-subhead font-bold" aria-hidden>
        {flagged ? '*' : ''}
      </span>
      <span className={`text-footnote ${parent ? 'font-semibold' : ''} ${child ? 'pl-3' : ''}`}>
        {n.name}
        {flagged && <span className="sr-only"> (out of range)</span>}
      </span>
      <span className="num text-right text-caption text-ink-2">{r.kind === 'value' ? percentText(r.percent) : ''}</span>
      <span className={`num text-right text-footnote ${flagged ? 'font-bold underline decoration-1 underline-offset-2' : ''}`}>
        {r.kind === 'value' ? <AnimatedNumber value={r.value} decimals={n.decimals} /> : r.kind === 'nd' ? 'ND' : ''}
      </span>
      <span className="num text-caption text-ink-2">{n.unit}</span>
      <span className="num text-caption text-ink-2">{ref}</span>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[3.75rem_minmax(0,1fr)] gap-x-1">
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

  return (
    <section aria-labelledby="lab-title" className="mt-6 border-t border-ink">
      {/* Letterhead */}
      <div className="py-2 text-center">
        <p className="text-headline font-bold tracking-[0.02em]">nutri</p>
        <p className="text-footnote text-ink-2">Nutrient Report</p>
      </div>

      {/* Report header, two columns */}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 border-y border-hairline py-2 text-caption">
        <dl>
          <p className="pb-0.5 text-footnote font-semibold">Patient Details</p>
          <Field label="Name">{settings.name?.trim() || <span className="text-ink-2">Not set</span>}</Field>
          <Field label="Sex">{settings.sex ? (settings.sex === 'male' ? 'Male' : 'Female') : <span className="text-ink-2">Not set</span>}</Field>
          <Field label="Age">{settings.birthYear ? <span className="num">{ageFor(settings.birthYear)} years</span> : <span className="text-ink-2">Not set</span>}</Field>
          <Field label="Collected">{last === null ? <span className="text-ink-2">Not yet</span> : <span className="num">{printedStamp(last)}</span>}</Field>
        </dl>
        <dl>
          {/* same height as "Patient Details", so Lab No lines up with Name */}
          <p className="invisible pb-0.5 text-footnote" aria-hidden>
            &nbsp;
          </p>
          <Field label="Lab No">
            <span className="num">{labNumber(date)}</span>
          </Field>
          <Field label="Printed">
            <span className="num">{printedStamp(now)}</span>
          </Field>
        </dl>
      </div>

      {/* Column header */}
      {/* Column header; RESULTS spans the % column so the label never collides */}
      <div className={`${GRID} border-b border-hairline py-1.5 text-caption font-semibold tracking-[0.04em] text-ink-2 uppercase`} aria-hidden>
        <span />
        <span>Analytes</span>
        <span className="col-span-2 text-right">Results</span>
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

      {SECTIONS.map((s) => (
        <div key={s.title} className="pt-2">
          <h3 className="text-footnote font-bold uppercase">{s.title}</h3>
          {s.lines.map((line) => (
            <Fragment key={line.id}>
              <AnalyteRow
                id={line.id}
                total={totals[line.id]}
                range={line.id === 1008 ? energyRange : targets.ranges[line.id]}
                refOverride={line.id === 1008 && targets.energy !== null ? `(≈ ${fmt(targets.energy, 0)})` : undefined}
                parent={Boolean(line.children)}
              />
              {line.children?.map((c) => <AnalyteRow key={c} id={c} total={totals[c]} range={targets.ranges[c]} child />)}
            </Fragment>
          ))}
        </div>
      ))}

      {/* Footer */}
      <div className="mt-3 border-t border-hairline pt-2 pb-1 text-caption text-ink-2">
        <p>ND = no data for some foods logged. * = outside the reference range.</p>
        <p className="mt-1 flex flex-wrap justify-between gap-x-3">
          <span>
            Page <span className="num">1</span> of <span className="num">1</span>
          </span>
          <span>Reference ranges: US Dietary Reference Intakes; limits for sodium, saturated fat, sugars and cholesterol: HPB Singapore</span>
        </p>
      </div>
    </section>
  )
}
