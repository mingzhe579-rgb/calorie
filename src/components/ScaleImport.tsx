import { useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { db } from '../db'
import { formatDay } from '../date'
import { applyImport, planImport, type ImportPlan } from '../scale'
import { Sheet } from './Sheet'
import { Segmented } from './Segmented'
import { Num } from './Num'
import { fmt } from './AmountForm'

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-h-tap items-center justify-between gap-3 border-b border-hairline">
      <span className="text-body">{label}</span>
      <span className="num text-right text-body">{value}</span>
    </div>
  )
}

/**
 * The import flow for the CSV the "nutri scale export" Shortcut makes from Apple Health: read it
 * (a file, or the clipboard on a tap), preview it in a sheet, add it. Shared by Settings → Data
 * and the Diary's weigh-in banner. `onImported` runs after readings are added.
 */
export function useScaleImport(onImported?: (days: number) => void) {
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [replace, setReplace] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const preview = async (text: string) => {
    setReplace(false)
    setPlan(planImport(text, await db.bodyLog.toArray()))
  }

  const pick = async (f: File | undefined) => {
    if (!f) return
    setMessage(null)
    try {
      await preview(await f.text())
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'That file couldn’t be read.')
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  // Read the clipboard only on this tap (iOS shows its Paste confirmation).
  const paste = async () => {
    setMessage(null)
    let text: string
    try {
      text = await navigator.clipboard.readText()
    } catch {
      setMessage('nutri couldn’t read the clipboard. Tap Paste when iOS asks, or use Import scale data in Settings with the saved file.')
      return
    }
    try {
      await preview(text)
    } catch {
      setMessage(`${text.trim() ? 'The clipboard doesn’t hold scale readings.' : 'The clipboard is empty.'} Run the “nutri scale export” Shortcut (it copies your readings), then tap Paste from Health.`)
    }
  }

  const save = async () => {
    if (!plan) return
    const n = await applyImport(plan, replace)
    setPlan(null)
    setMessage(`Added scale readings for ${days(n)}.`)
    onImported?.(n)
  }

  const writes = plan ? plan.add.length + (replace ? plan.conflicts.length : 0) : 0

  const sheet = (
    <Sheet open={plan !== null} onOpenChange={(o) => !o && setPlan(null)} title="Import scale data">
      {plan && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-gutter">
            <h2 className="text-title font-semibold">Add scale readings?</h2>
            <p className="pt-1 text-footnote text-ink-2">
              <Num>{`${formatDay(plan.from)} – ${formatDay(plan.to)}`}</Num>
            </p>
            <div className="mt-3">
              <Row label="Weight readings" value={fmt(plan.weights, 0)} />
              <Row label="Body fat readings" value={fmt(plan.bodyFats, 0)} />
              <Row label="New days" value={fmt(plan.add.length, 0)} />
              <Row label="Days already present" value={fmt(plan.present + plan.conflicts.length, 0)} />
              <Row label="Duplicates skipped" value={fmt(plan.duplicates, 0)} />
            </div>
            <p className="py-2 text-footnote text-ink-2">
              One reading a day: the earliest weight, with the body fat measured closest to it. Days that already have a weight are left as they are.
              {plan.ignored > 0 && <Num>{` ${plan.ignored} unreadable ${plan.ignored === 1 ? 'row was' : 'rows were'} ignored.`}</Num>}
            </p>
            {plan.conflicts.length > 0 && (
              <div className="pt-2">
                <p className="pb-2 text-subhead text-ink">
                  <Num>
                    {`${days(plan.conflicts.length)} ${plan.conflicts.length === 1 ? 'has' : 'have'} a weight you entered that differs from the scale (${plan.conflicts
                      .slice(0, 2)
                      .map((c) => `${fmt(c.manualKg, 1)} vs ${fmt(c.day.weightKg, 1)} kg`)
                      .join(', ')}${plan.conflicts.length > 2 ? ', …' : ''}).`}
                  </Num>
                </p>
                <Segmented
                  label="Weights you entered"
                  options={[
                    { value: 'keep', label: 'Keep mine' },
                    { value: 'replace', label: 'Use the scale' },
                  ]}
                  value={replace ? 'replace' : 'keep'}
                  onChange={(v) => setReplace(v === 'replace')}
                />
              </div>
            )}
          </div>
          <div className="space-y-1 border-t border-hairline px-gutter pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <button type="button" onClick={save} disabled={writes === 0} className="pressable min-h-tap w-full rounded-md bg-accent text-headline font-semibold text-paper disabled:opacity-40">
              {writes === 0 ? 'Nothing new to add' : `Add ${days(writes)}`}
            </button>
            <button type="button" onClick={() => setPlan(null)} className="pressable min-h-tap w-full text-body text-accent">
              Cancel
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )

  return { pick, paste, message, sheet, fileInput }
}

/** Settings → Data: import scale readings from a file or the clipboard. */
export function ScaleImport() {
  const { pick, paste, message, sheet, fileInput } = useScaleImport()
  return (
    <>
      <label className="pressable flex min-h-tap w-full cursor-pointer items-center justify-between border-b border-hairline text-body text-accent">
        Import scale data
        <ChevronRight size={20} strokeWidth={1.5} className="text-ink-2" aria-hidden />
        <input ref={fileInput} type="file" accept="text/csv,.csv" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <button type="button" onClick={paste} className="pressable flex min-h-tap w-full items-center justify-between border-b border-hairline text-left text-body text-accent">
        Paste from Health
        <ChevronRight size={20} strokeWidth={1.5} className="text-ink-2" aria-hidden />
      </button>
      {message && (
        <p className="py-2 text-footnote text-ink" aria-live="polite">
          <Num>{message}</Num>
        </p>
      )}

      {sheet}
    </>
  )
}
