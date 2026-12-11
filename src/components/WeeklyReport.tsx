import { Fragment } from 'react'
import { NUTRIENTS } from '../nutrients'
import { labNumber, parseISODate, printedStamp } from '../date'
import { ageFor } from '../targets'
import { refRange, type Result } from '../labReport'
import { MIN_DAYS_FOR_INSIGHTS, type Insight, type Week } from '../weekly'
import type { Settings } from '../db'
import { displayName, Field, SECTIONS, sectionView, SupplementMark, SupplementNote } from './LabReport'
import { Num } from './Num'

// The weekly cumulative report (DESIGN.md: Weekly report), two printed pages:
// page 1 the day-by-day table with the weekly average flagged, page 2 insights.
// `forImage` lays it out flat for the Share PNG: no sideways scroll, no sticky column.

const byId = new Map(NUTRIENTS.map((n) => [n.id, n]))
const fmt = (n: number, decimals: number) => n.toLocaleString('en-SG', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
const ddmmyy = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}`
const weekday = (d: string) => parseISODate(d).toLocaleDateString('en-SG', { weekday: 'short' })

export type WeekReportData = { settings: Settings; week: Week; interpretation: string; insights: Insight[]; inProgress: boolean }

const head = 'text-caption font-semibold tracking-[0.04em] text-ink-2 uppercase'

/** A result cell: "~" outside the underline, ND when no food had a value, blank when nothing was logged. */
function Cell({ r, decimals, flagged }: { r: Result; decimals: number; flagged?: boolean }) {
  if (r.kind === 'none') return <span className="sr-only">nothing logged</span>
  if (r.kind === 'nd') return <span className="text-caption">ND</span>
  return (
    <>
      {r.estimated && (
        <>
          ~<span className="sr-only">estimated </span>
        </>
      )}
      <span className={flagged ? 'font-bold underline decoration-1 underline-offset-2' : ''}>{fmt(r.value, decimals)}</span>
    </>
  )
}

function Row({ id, week, parent, child, sticky }: { id: number; week: Week; parent?: boolean; child?: boolean; sticky: string }) {
  const n = byId.get(id)!
  const row = week.rows[id]
  const flag = row.avg.kind === 'value' ? row.avg.flag : null
  const ref = id === 1008 && row.range?.max !== undefined ? `(≈ ${fmt(row.range.max, 0)})` : refRange(row.range)
  return (
    <tr className="align-baseline">
      <th scope="row" className={`${sticky} py-1 pr-2 pl-2.5 -indent-2.5 text-left text-footnote font-normal ${sticky.includes('sticky') ? 'w-28 min-w-28' : 'whitespace-nowrap'}`}>
        {/* Inline, not flex: an empty asterisk slot must not move the row's baseline. */}
        <span className="num inline-block w-2.5 indent-0 font-bold" aria-hidden>
          {flag ? '*' : '\u00a0'}
        </span>
        <span className={`${parent ? 'font-semibold' : ''} ${child ? 'pl-3' : ''}`}>
          {displayName(n.name)}
          {week.supplements.some((s) => s.id === id) && <SupplementMark />}
          {flag && <span className="sr-only"> (weekly average {flag === 'H' ? 'above' : 'below'} reference range)</span>}
        </span>
      </th>
      {row.days.map((r, i) => (
        <td key={week.dates[i]} className={`num px-1 py-1 text-right text-footnote whitespace-nowrap ${week.days[i].holiday ? 'bg-paper-2 text-ink-2' : ''}`}>
          <Cell r={r} decimals={n.decimals} />
        </td>
      ))}
      <td className="num border-l border-hairline py-1 pr-0.5 pl-2 text-right text-footnote whitespace-nowrap">
        <Cell r={row.avg} decimals={n.decimals} flagged={flag !== null} />
      </td>
      <td className="num w-3 py-1 text-footnote font-bold" aria-hidden>
        {flag ?? ''}
      </td>
      <td className="num py-1 pr-2 pl-1 text-caption text-ink-2">{n.unit}</td>
      <td className="num py-1 text-caption whitespace-nowrap text-ink-2">{ref}</td>
    </tr>
  )
}

function Letterhead({ subtitle }: { subtitle: string }) {
  return (
    <div className="py-2 text-center">
      <p className="text-headline font-bold tracking-[0.02em]">nutri</p>
      <p className="text-footnote text-ink-2">{subtitle}</p>
    </div>
  )
}

function PageFoot({ page }: { page: number }) {
  return (
    <p className="mt-1 text-right text-caption text-ink-2">
      Page <span className="num">{page}</span> of <span className="num">2</span>
    </p>
  )
}

export function WeeklyReport({ data, now, forImage = false }: { data: WeekReportData; now: number; forImage?: boolean }) {
  const { settings, week, insights, inProgress } = data
  const sticky = forImage ? 'bg-paper' : 'sticky left-0 z-[1] bg-paper border-r border-hairline'
  const cols = 12

  return (
    <article aria-label={`Weekly report, ${ddmmyy(week.dates[0])} to ${ddmmyy(week.dates[6])}`} className="bg-paper text-ink">
      {/* Page 1 */}
      <section aria-labelledby={`wk-${week.start}`} className="border-t border-ink">
        <Letterhead subtitle="Weekly Cumulative Report" />
        <div className="flex flex-wrap justify-between gap-x-2 gap-y-1 border-y border-hairline py-2 text-caption">
          <dl className="[&_dt]:w-[3.4rem]">
            <p className="pb-0.5 text-footnote font-semibold">Patient Details</p>
            <Field label="Name">{settings.name?.trim() || <span className="text-ink-2">Not set</span>}</Field>
            <Field label="Sex">{settings.sex ? (settings.sex === 'male' ? 'Male' : 'Female') : <span className="text-ink-2">Not set</span>}</Field>
            <Field label="Age">{settings.birthYear ? <><span className="num">{ageFor(settings.birthYear)}</span> years</> : <span className="text-ink-2">Not set</span>}</Field>
          </dl>
          <dl className="[&_dt]:w-[4.9rem]">
            <p className="invisible pb-0.5 text-footnote" aria-hidden>
              &nbsp;
            </p>
            <Field label="Lab No">
              <span className="num">{labNumber(week.start)}W</span>
            </Field>
            <Field label="Period">
              <span className="num">
                {ddmmyy(week.dates[0])} – {ddmmyy(week.dates[6])}
              </span>
            </Field>
            <Field label="Days Logged">
              <span className="num">{week.logged} / 7</span>
              {week.holidays > 0 && (
                <span className="text-ink-2">
                  {' '}
                  (<span className="num">{week.holidays}</span> holiday)
                </span>
              )}
              {inProgress && <span className="text-ink-2"> (in progress)</span>}
            </Field>
            <Field label="Report Printed">
              <span className="num">{printedStamp(now)}</span>
            </Field>
          </dl>
        </div>

        <h2 id={`wk-${week.start}`} className="pt-3 pb-1 text-subhead font-bold underline decoration-1 underline-offset-2">
          WEEKLY INTAKE PROFILE
        </h2>
        {week.logged === 0 && !week.days.some((d) => d.holiday && d.logged) ? (
          <p className="pb-2 text-footnote text-ink-2">{week.holidays ? 'On holiday: no tracked days this week.' : 'No food logged this week yet.'}</p>
        ) : (
          // relative: the cells' sr-only text is absolutely positioned; it must be clipped here, not widen the page.
          <div className={forImage ? '' : 'relative overflow-x-auto overscroll-x-contain'}>
            <table className="w-max border-separate border-spacing-0">
              <thead>
                <tr className={head}>
                  <th scope="col" className={`${sticky} border-b border-hairline py-1.5 pr-2 text-left font-semibold`}>
                    <span className="pl-2.5">Analytes</span>
                  </th>
                  {week.dates.map((d, i) => (
                    <th key={d} scope="col" className={`min-w-[3.25rem] border-b border-hairline px-1 py-1.5 text-right font-semibold ${week.days[i].holiday ? 'bg-paper-2' : ''}`}>
                      {weekday(d)}
                      <span className="num block font-normal">{d.slice(8, 10)}</span>
                      {week.days[i].holiday && <span className="block font-normal normal-case tracking-normal">Holiday</span>}
                    </th>
                  ))}
                  <th scope="col" className="min-w-[3.5rem] border-b border-l border-hairline py-1.5 pr-0.5 pl-2 text-right font-semibold">
                    Wk avg
                  </th>
                  <th className="border-b border-hairline" aria-hidden />
                  <th scope="col" className="border-b border-hairline py-1.5 pr-2 pl-1 text-left font-semibold">
                    Units
                  </th>
                  <th scope="col" className="border-b border-hairline py-1.5 text-left font-semibold">
                    Ref. ranges
                  </th>
                </tr>
              </thead>
              {/* Settings → Report: hidden sections are left out; a printout has nothing to collapse. */}
              {SECTIONS.filter((s) => sectionView(data.settings, s.key) !== 'hidden').map((s) => (
                <tbody key={s.key}>
                  <tr>
                    {/* The title overhangs the row's empty cells, so the narrow sticky column never wraps it. */}
                    <th scope="colgroup" className={`${sticky} relative h-7 pr-2 text-left text-footnote font-bold uppercase`}>
                      <span className="absolute bottom-0.5 left-0 z-[2] whitespace-nowrap">{s.title}</span>
                    </th>
                    <td colSpan={cols - 1} />
                  </tr>
                  {s.lines.map((line) => (
                    <Fragment key={line.id}>
                      <Row id={line.id} week={week} parent={Boolean(line.children)} sticky={sticky} />
                      {line.children?.map((c) => <Row key={c} id={c} week={week} child sticky={sticky} />)}
                    </Fragment>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        )}

        <div className="mt-3 border-t border-hairline pt-2 text-caption leading-4 text-ink-2 [text-wrap:pretty]">
          <p>* Weekly average outside its reference range: L below, H above. Days are not flagged.</p>
          <p>A blank day had nothing logged. ND = no data for any food that day; in WK AVG, for any logged day.</p>
          <p>~ includes estimated values or foods with no data. Ranges are the week’s daily targets, averaged.</p>
          {week.holidays > 0 && <p>Shaded days were on holiday: shown, never flagged, and left out of WK AVG, the interpretation and the insights.</p>}
          <SupplementNote shares={week.supplements} perDay />
        </div>
        <p className="mt-2 text-footnote [text-wrap:pretty]">
          <span className="font-bold uppercase">Interpretation:</span> <Num>{data.interpretation}</Num>
        </p>
        <PageFoot page={1} />
      </section>

      {/* Page 2 */}
      <section aria-labelledby={`wk-${week.start}-insights`} className="mt-4 border-t border-ink">
        <Letterhead subtitle="Weekly Cumulative Report" />
        <h2 id={`wk-${week.start}-insights`} className="border-t border-hairline pt-3 pb-1 text-subhead font-bold underline decoration-1 underline-offset-2">
          INSIGHTS
        </h2>
        {insights.length === 0 ? (
          <p className="py-2 text-footnote text-ink-2">
            Too little logged for insights: <span className="num">{week.logged}</span> of <span className="num">7</span> days. They need at least{' '}
            <span className="num">{MIN_DAYS_FOR_INSIGHTS}</span>.
          </p>
        ) : (
          <dl>
            {insights.map((i) => (
              <div key={i.key} className="border-b border-hairline py-2">
                <dt className="text-footnote font-semibold">{i.title}</dt>
                <dd className="text-footnote [text-wrap:pretty]">
                  <Num>{i.text}</Num>
                </dd>
                {i.basis && (
                  <dd className="text-caption text-ink-2">
                    <Num>{i.basis}</Num>
                  </dd>
                )}
              </div>
            ))}
          </dl>
        )}
        <div className="mt-3 text-caption leading-4 text-ink-2">
          <p>Counts and averages from your log; foods are grouped by name as logged.</p>
          <PageFoot page={2} />
        </div>
        <p className="border-t border-ink pt-1 pb-2 text-center text-caption tracking-[0.04em] text-ink-2 uppercase">End of report</p>
      </section>
    </article>
  )
}
