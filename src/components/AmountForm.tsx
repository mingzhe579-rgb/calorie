import { useId, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Food, Serving } from '../nutrients'
import { MEALS, MEAL_LABEL, type Slot } from '../db'
import { scaleNutrients } from '../nutrition'
import { SOURCE_LABEL } from '../foods'
import { Segmented } from './Segmented'
import { Section } from './Screen'
import { PhotoField } from './PhotoField'
import { isSupplement } from '../supplements'
import type { PhotoDraft } from '../photos'

export type AmountValue = { meal: Slot; quantity: number; serving: Serving | null; grams: number; photos?: PhotoDraft[] }

const PREVIEW = [
  { id: 1008, name: 'Energy', unit: 'kcal', decimals: 0 },
  { id: 1003, name: 'Protein', unit: 'g', decimals: 1 },
  { id: 1005, name: 'Carbohydrate', unit: 'g', decimals: 1 },
  { id: 1004, name: 'Fat', unit: 'g', decimals: 1 },
  { id: 1079, name: 'Fibre', unit: 'g', decimals: 1 },
  { id: 1093, name: 'Sodium', unit: 'mg', decimals: 0 },
] as const

const GRAMS = -1 // select value for "grams" instead of a serving

export const fmt = (n: number, decimals: number) =>
  n.toLocaleString('en-SG', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

/** Grams to one decimal, without a trailing .0: 361.004 → '361', 119.6 → '119.6'. */
export const fmtGrams = (g: number) => fmt(g, Math.round(g * 10) % 10 ? 1 : 0)

/** Amount sheet body: serving picker or grams, meal, live nutrient preview. */
export function AmountForm({
  food,
  initial,
  mealPicker = 'line',
  hideMeal = false,
  photos: initialPhotos,
  onIdentify,
  submitLabel,
  onSubmit,
}: {
  food: Food
  initial: { meal: Slot; quantity?: number; serving?: Serving | null }
  /** 'line': the meal was chosen by the entry point, so show it as one row that expands. */
  mealPicker?: 'line' | 'segments'
  /** Picking an ingredient for a recipe: amount only, no meal. */
  hideMeal?: boolean
  /** Diary entries can carry photos; `photos` are the saved ones when editing. Omit for recipe ingredients. */
  photos?: PhotoDraft[]
  /** Food recognition is on: identify the food from the photos, keeping them and the meal (M14). */
  onIdentify?: (photos: PhotoDraft[], meal: Slot) => void
  submitLabel: (meal: Slot) => string
  onSubmit: (v: AmountValue) => void
}) {
  const ids = useId()
  const servings = food.servings
  // Supplements count in units (tablets), never grams (M15).
  const unitsOnly = isSupplement(food)
  const startIndex = initial.serving
    ? Math.max(0, servings.findIndex((s) => s.label === initial.serving!.label && s.grams === initial.serving!.grams))
    : initial.serving === null || !servings.length
      ? GRAMS
      : 0
  const [servingIndex, setServingIndex] = useState(startIndex)
  const [qtyText, setQtyText] = useState(String(initial.quantity ?? (startIndex === GRAMS ? 100 : 1)))
  const [meal, setMeal] = useState<Slot>(initial.meal)
  const [showMeals, setShowMeals] = useState(mealPicker === 'segments')
  const [photos, setPhotos] = useState(initialPhotos)
  const [preparing, setPreparing] = useState(false)

  const quantity = Number(qtyText.replace(',', '.'))
  const valid = Number.isFinite(quantity) && quantity > 0
  const serving = servingIndex === GRAMS ? null : servings[servingIndex]
  const grams = valid ? Math.round((serving ? quantity * serving.grams : quantity) * 10) / 10 : 0
  const preview = scaleNutrients(food.per100g, grams)
  const previewEst = food.est100g ? scaleNutrients(food.est100g, grams) : {}

  const changeUnit = (i: number) => {
    // Switching between grams and servings resets to a sensible amount.
    if ((i === GRAMS) !== (servingIndex === GRAMS)) setQtyText(i === GRAMS ? String(grams || 100) : '1')
    setServingIndex(i)
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid && !preparing) onSubmit({ meal, quantity, serving, grams, photos })
      }}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-gutter pb-4">
        <h2 className="pt-1 text-title font-semibold">{food.name}</h2>
        <p className="text-footnote text-ink-2">{SOURCE_LABEL[food.source]}</p>

        <Section label="Amount">
          <div className="flex items-center gap-2 border-b border-hairline py-2">
            <label htmlFor={`${ids}-qty`} className="sr-only">
              Quantity
            </label>
            <input
              id={`${ids}-qty`}
              inputMode="decimal"
              enterKeyHint="done"
              autoComplete="off"
              value={qtyText}
              onChange={(e) => setQtyText(e.target.value)}
              onFocus={(e) => e.target.select()}
              aria-invalid={!valid}
              aria-describedby={`${ids}-grams`}
              className="num min-h-tap w-24 rounded-md bg-paper-2 px-3 text-right text-body outline-none focus-visible:outline-2"
            />
            <label htmlFor={`${ids}-unit`} className="sr-only">
              Unit
            </label>
            <select
              id={`${ids}-unit`}
              value={servingIndex}
              onChange={(e) => changeUnit(Number(e.target.value))}
              className="min-h-tap min-w-0 flex-1 truncate rounded-md bg-paper-2 px-3 text-body text-ink"
            >
              {servings.map((s, i) => (
                <option key={i} value={i}>
                  {s.label} ({fmtGrams(s.grams)} g)
                </option>
              ))}
              {!unitsOnly && <option value={GRAMS}>grams</option>}
            </select>
          </div>
          <p id={`${ids}-grams`} className="py-2 text-footnote text-ink-2">
            {!valid ? 'Enter an amount above 0' : unitsOnly ? null : <span className="num">= {fmtGrams(grams)} g</span>}
          </p>
        </Section>

        {hideMeal ? null : showMeals ? (
          <Section label="Meal">
            <div className="mt-3">
              <Segmented label="Meal" options={MEALS.map((m) => ({ value: m, label: MEAL_LABEL[m] }))} value={meal} onChange={setMeal} />
            </div>
          </Section>
        ) : (
          <button
            type="button"
            onClick={() => setShowMeals(true)}
            className="pressable flex min-h-tap w-full items-center justify-between border-b border-hairline text-left"
          >
            <span className="text-body">Meal</span>
            <span className="flex items-center gap-0.5 text-body text-accent">
              {MEAL_LABEL[meal]}
              <ChevronRight size={20} strokeWidth={1.5} className="text-ink-2" aria-hidden />
            </span>
          </button>
        )}

        {photos && <PhotoField photos={photos} onChange={setPhotos} onBusy={setPreparing} onIdentify={onIdentify && (() => onIdentify(photos, meal))} />}

        <Section label="This amount">
          {PREVIEW.map((n) => {
            const measured = valid ? preview[n.id] : undefined
            const est = measured === null ? (previewEst[n.id] ?? null) : null
            const v = measured === null ? est : measured
            return (
              <div key={n.id} className="flex min-h-tap items-center justify-between border-b border-hairline">
                <span className="text-body">{n.name}</span>
                {v === undefined ? null : v === null ? (
                  <span className="text-footnote text-ink-2">no data</span>
                ) : (
                  <span>
                    <span className="num text-body">
                      {est !== null && (
                        <>
                          ~<span className="sr-only">estimated </span>
                        </>
                      )}
                      {fmt(v, n.decimals)}
                    </span>{' '}
                    <span className="num inline-block w-8 text-footnote text-ink-2">{n.unit}</span>
                  </span>
                )}
              </div>
            )
          })}
        </Section>
      </div>

      <div className="border-t border-hairline px-gutter pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button
          type="submit"
          disabled={!valid || preparing}
          className="pressable min-h-tap w-full rounded-md bg-accent text-headline font-semibold text-paper disabled:opacity-40"
        >
          {submitLabel(meal)}
        </button>
      </div>
    </form>
  )
}
