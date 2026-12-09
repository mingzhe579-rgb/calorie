import { useEffect, useId, useState } from 'react'
import { db, type CustomFood, type RecognitionModel } from '../db'
import { ESTIMATE_SCHEMA, ESTIMATED, estimateFood, estimatePrompt, ingredientTotals, parseEstimate, withGrams, type Ingredient } from '../estimate'
import { loadFoods } from '../foods'
import { loadGroups } from '../gapfill'
import { useBlobUrl, type PhotoDraft } from '../photos'
import { askAboutPhoto, ERROR_TEXT, RecognitionError, type Guess } from '../recognize'
import { fmt, fmtGrams } from './AmountForm'
import { Section } from './Screen'

// One request per photo and dish, even if the step is left and opened again.
const asked = new WeakMap<Blob, Map<string, Promise<Ingredient[]>>>()
const ask = (photo: Blob, guess: Guess, key: string, model: RecognitionModel) => {
  const byDish = asked.get(photo) ?? new Map<string, Promise<Ingredient[]>>()
  asked.set(photo, byDish)
  let p = byDish.get(guess.dishName)
  if (!p) {
    p = askAboutPhoto(photo, key, model, {
      prompt: estimatePrompt(guess.dishName, guess.estimatedGrams),
      schema: ESTIMATE_SCHEMA,
      // Splitting a dish into ingredients and their nutrients takes more thought than naming it.
      effort: 'medium',
      parse: (text) => parseEstimate(text, guess.estimatedGrams),
    })
    p.catch(() => byDish.delete(guess.dishName)) // a failure can be retried
    byDish.set(guess.dishName, p)
  }
  return p
}

const parse = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')))

/**
 * Claude's ingredient breakdown of a guessed dish, with editable grams and live totals. Saving
 * makes a reusable custom food tagged "Claude estimate" (SPEC.md M14); nothing is logged here.
 */
export function EstimateStep({
  photo,
  guess,
  apiKey,
  model,
  onSaved,
}: {
  photo: PhotoDraft
  guess: Guess
  apiKey: string
  model: RecognitionModel
  /** The saved food and the portion's weight, for the amount step. */
  onSaved: (food: CustomFood, grams: number) => void
}) {
  const ids = useId()
  const url = useBlobUrl(photo.thumb)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ ingredients: Ingredient[] } | { error: string } | null>(null)
  const [grams, setGrams] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let live = true
    setResult(null)
    ask(photo.blob, guess, apiKey, model).then(
      (ingredients) => {
        if (!live) return
        setResult({ ingredients })
        setGrams(ingredients.map((i) => fmtGrams(i.grams)))
      },
      (e) => live && setResult({ error: ERROR_TEXT[e instanceof RecognitionError ? e.kind : 'failed'].replace('identified', 'estimated') }),
    )
    return () => {
      live = false
    }
  }, [photo.blob, guess, apiKey, model, attempt])

  const original = result && 'ingredients' in result ? result.ingredients : null
  const numbers = grams.map(parse)
  const valid = numbers.every((g) => Number.isFinite(g) && g >= 0)
  const current = original && valid ? original.map((ing, i) => withGrams(ing, numbers[i])) : null
  const totals = current ? ingredientTotals(current) : null
  const canSave = Boolean(totals && totals.grams > 0) && !saving

  const save = async () => {
    if (!current || !totals) return
    setSaving(true)
    try {
      const [foods, groups] = await Promise.all([loadFoods(), loadGroups()])
      const food = estimateFood(guess.dishName, current, foods, groups)
      await db.customFoods.put(food)
      onSaved(food, food.servings[0].grams)
    } catch {
      setSaving(false)
      setResult({ error: 'The food database didn’t load, so the estimate couldn’t be saved.' })
    }
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSave) save()
      }}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-gutter pb-4">
        <div className="flex items-center gap-3 pt-1 pb-3">
          {url && <img src={url} alt="The meal photo" className="size-20 shrink-0 rounded-sm object-cover" />}
          <div className="min-w-0">
            <h2 className="text-title font-semibold">{guess.dishName}</h2>
            <p className="text-footnote text-ink-2" aria-live="polite">
              {!result ? 'Asking Claude for the ingredients and their nutrients.' : 'error' in result ? '' : 'Claude’s estimate. Adjust any weight.'}
            </p>
          </div>
        </div>

        {result && 'error' in result && (
          <div className="border-y border-hairline py-2" role="alert">
            <p className="text-subhead">{result.error}</p>
            <button type="button" onClick={() => setAttempt((a) => a + 1)} className="pressable min-h-tap text-body text-accent">
              Try again
            </button>
          </div>
        )}

        {original && (
          <>
            <Section label="Ingredients">
              {original.map((ing, i) => {
                const row = current?.[i]
                return (
                  <div key={i} className="flex min-h-tap items-center gap-3 border-b border-hairline py-1">
                    <span className="min-w-0 flex-1">
                      <label htmlFor={`${ids}-${i}`} className="block text-body [overflow-wrap:anywhere]">
                        {ing.name}
                      </label>
                      <span className="num block text-footnote text-ink-2">{row ? `${fmt(row.kcal, 0)} kcal` : '–'}</span>
                    </span>
                    <input
                      id={`${ids}-${i}`}
                      inputMode="decimal"
                      enterKeyHint="done"
                      autoComplete="off"
                      value={grams[i]}
                      onChange={(e) => setGrams(grams.map((g, j) => (j === i ? e.target.value : g)))}
                      onFocus={(e) => e.target.select()}
                      aria-invalid={!(Number.isFinite(numbers[i]) && numbers[i] >= 0)}
                      className="num min-h-tap w-20 rounded-md bg-paper-2 px-3 text-right text-body outline-none focus-visible:outline-2"
                    />
                    <span className="num w-3 text-footnote text-ink-2">g</span>
                  </div>
                )
              })}
            </Section>

            <Section label="Total">
              <dl aria-live="polite">
                <div className="flex min-h-tap items-center justify-between border-b border-hairline">
                  <dt className="text-body">Weight</dt>
                  <dd className="num text-body">{totals ? `${fmtGrams(totals.grams)} g` : '–'}</dd>
                </div>
                {ESTIMATED.map((m) => (
                  <div key={m.key} className="flex min-h-tap items-center justify-between border-b border-hairline">
                    <dt className="text-body">{m.label}</dt>
                    <dd className="num text-body">{totals ? `${fmt(totals[m.key], m.decimals)} ${m.unit}` : '–'}</dd>
                  </div>
                ))}
              </dl>
            </Section>
            <p className="pt-2 text-footnote text-ink-2">
              Ingredients, weights and these five nutrients are Claude’s estimates from the photo. The other nutrients are estimated from similar foods in the database. Saved to your custom foods, tagged Claude estimate.
            </p>
          </>
        )}
      </div>

      {original && (
        <div className="border-t border-hairline px-gutter pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <button type="submit" disabled={!canSave} className="pressable min-h-tap w-full rounded-md bg-accent text-headline font-semibold text-paper disabled:opacity-40">
            {saving ? 'Saving…' : 'Save and continue'}
          </button>
        </div>
      )}
    </form>
  )
}
