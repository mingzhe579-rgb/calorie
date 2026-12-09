import { useState } from 'react'
import { EPA_DHA, NUTRIENTS, OMEGA_3 } from '../nutrients'
import { db, type CustomFood } from '../db'
import { makeSupplement, perUnit, unitOf } from '../supplements'
import { Section } from './Screen'

// What supplement labels list: vitamins, minerals (selenium, copper, manganese, choline and B5
// included, M17), omega-3 and EPA + DHA first; the rest (for a protein powder, say) behind
// "More nutrients".
const MAIN_IDS = NUTRIENTS.filter((n) => n.group === 'vitamin' || n.group === 'mineral' || n.id === OMEGA_3 || n.id === EPA_DHA).map((n) => n.id)
const MORE_IDS = NUTRIENTS.map((n) => n.id).filter((id) => !MAIN_IDS.includes(id))
const byId = new Map(NUTRIENTS.map((n) => [n.id, n]))

const parse = (t: string) => (t.trim() === '' ? null : Number(t.replace(',', '.')))

/** A supplement, entered as on its label: what one tablet (or capsule, scoop…) contains (SPEC.md M15). */
export function SupplementForm({ food, initialName, onSaved, onDeleted }: { food?: CustomFood; initialName?: string; onSaved: (f: CustomFood) => void; onDeleted?: () => void }) {
  const existing = food ? perUnit(food) : undefined
  const [name, setName] = useState(food?.name ?? initialName ?? '')
  const [unit, setUnit] = useState(food ? unitOf(food) : 'tablet')
  const [values, setValues] = useState<Record<number, string>>(() =>
    Object.fromEntries(NUTRIENTS.map((n) => [n.id, existing && existing[n.id] > 0 ? String(existing[n.id]) : ''])),
  )
  const [more, setMore] = useState(MORE_IDS.some((id) => (existing?.[id] ?? 0) > 0))

  const numbers = Object.fromEntries(NUTRIENTS.map((n) => [n.id, parse(values[n.id])])) as Record<number, number | null>
  const badNumber = Object.values(numbers).some((v) => v !== null && !(Number.isFinite(v) && v >= 0))
  const anyValue = Object.values(numbers).some((v) => v !== null && v > 0)
  const valid = name.trim() !== '' && !badNumber && anyValue

  const save = async () => {
    const saved = makeSupplement({ id: food?.id, name, unit, perUnit: numbers, createdAt: food?.createdAt })
    await db.customFoods.put(saved)
    onSaved(saved)
  }

  const row = (id: number) => {
    const n = byId.get(id)!
    return (
      <label key={id} className="flex min-h-tap items-center gap-3 border-b border-hairline">
        <span className="min-w-0 flex-1 truncate text-body">{n.name}</span>
        <input
          inputMode="decimal"
          value={values[id]}
          onChange={(e) => setValues({ ...values, [id]: e.target.value })}
          aria-invalid={numbers[id] !== null && !(numbers[id]! >= 0)}
          className="num min-h-tap w-24 bg-transparent text-right text-body outline-none"
        />
        <span className="num w-8 text-footnote text-ink-2">{n.unit}</span>
      </label>
    )
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) save()
      }}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-gutter pb-4">
        <h2 className="pt-1 text-title font-semibold">{food ? 'Edit supplement' : 'New supplement'}</h2>
        <Section label="Supplement">
          <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
            <span className="text-body">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Vitamin D3 1000 IU" className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:text-ink-2" />
          </label>
          <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
            <span className="text-body">Unit</span>
            <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="tablet" className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:text-ink-2" />
          </label>
          <p className="py-2 text-footnote text-ink-2">A tablet, capsule, softgel, scoop or drop: whatever the label counts in.</p>
        </Section>

        <Section label={`In 1 ${unit.trim() || 'tablet'}`}>
          {MAIN_IDS.map(row)}
          {more ? (
            MORE_IDS.map(row)
          ) : (
            <button type="button" onClick={() => setMore(true)} className="pressable min-h-tap w-full border-b border-hairline text-left text-body text-accent">
              More nutrients
            </button>
          )}
          <p className="py-2 text-footnote text-ink-2">
            Fill in what the label lists; the rest count as none. Labels in IU: vitamin D <span className="num">40 IU = 1 µg</span>. Folate is in µg DFE: folic acid{' '}
            <span className="num">× 1.7</span>.
          </p>
        </Section>
      </div>

      <div className="space-y-1 border-t border-hairline px-gutter pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button type="submit" disabled={!valid} className="pressable min-h-tap w-full rounded-md bg-accent text-headline font-semibold text-paper disabled:opacity-40">
          Save supplement
        </button>
        {food && onDeleted && (
          <button
            type="button"
            onClick={async () => {
              if (!window.confirm(`Delete ${food.name}? Diary entries already logged keep their values.`)) return
              await db.customFoods.delete(food.id)
              onDeleted()
            }}
            className="pressable min-h-tap w-full text-body text-danger"
          >
            Delete supplement
          </button>
        )}
      </div>
    </form>
  )
}
