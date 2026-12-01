import { useState } from 'react'
import { NUTRIENTS, type Per100g } from '../nutrients'
import { db, type CustomFood } from '../db'
import { fromPer100g, toPer100g } from '../custom'
import { Section } from './Screen'
import { Segmented } from './Segmented'
import { Num } from './Num'

// What a nutrition label usually lists; the rest sit behind "More nutrients".
const LABEL_IDS = [1008, 1003, 1004, 1258, 1005, 2000, 1079, 1093]
const MORE_IDS = NUTRIENTS.map((n) => n.id).filter((id) => !LABEL_IDS.includes(id))
const byId = new Map(NUTRIENTS.map((n) => [n.id, n]))

type Basis = '100g' | 'serving'
const parse = (t: string) => (t.trim() === '' ? null : Number(t.replace(',', '.')))
const text = (v: number | null | undefined) => (v == null ? '' : String(v))

/** Custom food: entered per 100 g or per serving (as on the label), stored per 100 g. */
export function CustomFoodForm({
  food,
  initialName,
  barcode,
  note,
  onSaved,
  onDeleted,
}: {
  food?: CustomFood
  initialName?: string
  barcode?: string // from a scan that found no usable product
  note?: string // why the form is showing, e.g. 'Not on Open Food Facts'
  onSaved: (f: CustomFood) => void
  onDeleted?: () => void
}) {
  const serving = food?.servings[0]
  const [name, setName] = useState(food?.name ?? initialName ?? '')
  const [basis, setBasis] = useState<Basis>('100g')
  const [servingLabel, setServingLabel] = useState(serving?.label ?? '1 serving')
  const [servingGrams, setServingGrams] = useState(text(serving?.grams))
  const [values, setValues] = useState<Record<number, string>>(() => Object.fromEntries(NUTRIENTS.map((n) => [n.id, text(food?.per100g[n.id])])))
  const [more, setMore] = useState(MORE_IDS.some((id) => food?.per100g[id] != null))

  const grams = parse(servingGrams)
  const numbers: Per100g = Object.fromEntries(NUTRIENTS.map((n) => [n.id, parse(values[n.id])]))
  const badNumber = Object.values(numbers).some((v) => v !== null && !(Number.isFinite(v) && v >= 0))
  const badServing = servingGrams.trim() !== '' && !(grams !== null && grams > 0)
  const needsServing = basis === 'serving' && !(grams !== null && grams > 0)
  const valid = name.trim() !== '' && !badNumber && !badServing && !needsServing

  // Switching basis converts what's typed, so the label's numbers carry over.
  const switchBasis = (b: Basis) => {
    if (b === basis) return
    if (grams && grams > 0) {
      const converted = b === 'serving' ? fromPer100g(numbers, grams) : toPer100g(numbers, grams)
      setValues(Object.fromEntries(NUTRIENTS.map((n) => [n.id, text(converted[n.id])])))
    }
    setBasis(b)
  }

  const save = async () => {
    const per100g = basis === 'serving' ? toPer100g(numbers, grams!) : (Object.fromEntries(NUTRIENTS.map((n) => [n.id, numbers[n.id]])) as Per100g)
    const saved: CustomFood = {
      id: food?.id ?? `custom:${crypto.randomUUID()}`,
      name: name.trim(),
      source: food?.source ?? 'custom',
      per100g,
      servings: grams && grams > 0 ? [{ label: servingLabel.trim() || '1 serving', grams }] : [],
      barcode: food?.barcode ?? barcode,
      createdAt: food?.createdAt ?? Date.now(),
    }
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
          placeholder="no data"
          aria-invalid={numbers[id] !== null && !(numbers[id]! >= 0)}
          className="num min-h-tap w-24 bg-transparent text-right text-body outline-none placeholder:font-[family-name:var(--font-text)] placeholder:text-ink-2"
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
        <h2 className="pt-1 text-title font-semibold">{food ? 'Edit custom food' : 'New custom food'}</h2>
        {note && <p className="pt-1 text-subhead text-ink-2">{note}</p>}
        {(food?.barcode ?? barcode) && (
          <p className="text-footnote text-ink-2">
            Barcode <span className="num">{food?.barcode ?? barcode}</span>
          </p>
        )}
        <Section label="Food">
          <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
            <span className="text-body">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mum's curry chicken" className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:text-ink-2" />
          </label>
          <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
            <span className="text-body">Serving</span>
            <input value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} placeholder="1 packet" className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:text-ink-2" />
            <input
              inputMode="decimal"
              value={servingGrams}
              onChange={(e) => setServingGrams(e.target.value)}
              placeholder="weight"
              aria-label="Serving weight in grams"
              aria-invalid={badServing}
              className="num min-h-tap w-16 bg-transparent text-right text-body outline-none placeholder:font-[family-name:var(--font-text)] placeholder:text-ink-2"
            />
            <span className="num w-8 text-footnote text-ink-2">g</span>
          </label>
          <p className="py-2 text-footnote text-ink-2">Serving weight is optional; with it you can log by serving.</p>
        </Section>

        <Section label="Nutrition">
          <div className="mt-3">
            <Segmented
              label="Values are"
              options={[
                { value: '100g', label: <Num>Per 100 g</Num> },
                { value: 'serving', label: 'Per serving' },
              ]}
              value={basis}
              onChange={switchBasis}
            />
          </div>
          {needsServing && <p className="pt-2 text-footnote text-ink-2">Enter the serving weight above to enter values per serving.</p>}
          {LABEL_IDS.map(row)}
          {more ? (
            MORE_IDS.map(row)
          ) : (
            <button type="button" onClick={() => setMore(true)} className="pressable min-h-tap w-full border-b border-hairline text-left text-body text-accent">
              More nutrients
            </button>
          )}
          <p className="py-2 text-footnote text-ink-2">Leave a value empty if the label doesn't list it. It's stored as no data, not zero.</p>
        </Section>
      </div>

      <div className="space-y-1 border-t border-hairline px-gutter pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button type="submit" disabled={!valid} className="pressable min-h-tap w-full rounded-md bg-accent text-headline font-semibold text-paper disabled:opacity-40">
          Save food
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
            Delete food
          </button>
        )}
      </div>
    </form>
  )
}
