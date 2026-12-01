import { useState } from 'react'
import { ChevronLeft, Plus, X } from 'lucide-react'
import type { Food } from '../nutrients'
import { db, type Recipe } from '../db'
import { recipeToFood, recipeTotals } from '../custom'
import type { useFoods } from '../useFoods'
import { Section } from './Screen'
import { SearchStep } from './SearchStep'
import { AmountForm, fmt, fmtGrams } from './AmountForm'
import { Num } from './Num'

type Foods = ReturnType<typeof useFoods>
type Ingredient = Recipe['ingredients'][number]

const PREVIEW = [
  { id: 1008, name: 'Energy', unit: 'kcal', decimals: 0 },
  { id: 1003, name: 'Protein', unit: 'g', decimals: 1 },
  { id: 1005, name: 'Carbohydrate', unit: 'g', decimals: 1 },
  { id: 1004, name: 'Fat', unit: 'g', decimals: 1 },
] as const

const num = (t: string) => (t.trim() === '' ? null : Number(t.replace(',', '.')))

/** Recipe builder: ingredients by weight, then divide by cooked weight or servings. */
export function RecipeForm({ recipe, initialName, foods, onSaved, onDeleted }: { recipe?: Recipe; initialName?: string; foods: Foods; onSaved: (r: Recipe) => void; onDeleted?: () => void }) {
  const [name, setName] = useState(recipe?.name ?? initialName ?? '')
  const [ingredients, setIngredients] = useState<Ingredient[]>(recipe?.ingredients ?? [])
  const [servingsText, setServingsText] = useState(String(recipe?.servings ?? 1))
  const [cookedText, setCookedText] = useState(recipe?.totalCookedGrams ? String(recipe.totalCookedGrams) : '')
  const [step, setStep] = useState<{ k: 'form' } | { k: 'pick' } | { k: 'amount'; food: Food }>({ k: 'form' })

  const servings = num(servingsText)
  const cooked = num(cookedText)
  const servingsOk = servings !== null && Number.isInteger(servings) && servings >= 1
  const cookedOk = cooked === null || cooked > 0
  const valid = name.trim() !== '' && ingredients.length > 0 && ingredients.every((i) => i.grams > 0) && servingsOk && cookedOk

  const draft: Recipe = { id: recipe?.id ?? 'draft', name: name.trim(), ingredients, servings: servingsOk ? servings! : 1, totalCookedGrams: cooked ?? undefined }
  const totals = recipeTotals(draft, foods.lookup)
  const asFood = recipeToFood(draft, foods.lookup)
  const serving = asFood.servings[0]

  if (step.k === 'pick')
    return (
      <>
        <div className="px-gutter">
          <button type="button" onClick={() => setStep({ k: 'form' })} className="pressable -ml-2 inline-flex min-h-tap items-center text-body text-accent">
            <ChevronLeft size={24} strokeWidth={2} aria-hidden />
            Recipe
          </button>
        </div>
        <SearchStep title="Add ingredient" foods={foods} tabs={['all', 'recent', 'custom']} onPick={(food) => setStep({ k: 'amount', food })} />
      </>
    )

  if (step.k === 'amount')
    return (
      <>
        <div className="px-gutter">
          <button type="button" onClick={() => setStep({ k: 'pick' })} className="pressable -ml-2 inline-flex min-h-tap items-center text-body text-accent">
            <ChevronLeft size={24} strokeWidth={2} aria-hidden />
            Search
          </button>
        </div>
        <AmountForm
          food={step.food}
          initial={{ meal: 'lunch' }}
          hideMeal
          submitLabel={() => 'Add to recipe'}
          onSubmit={(v) => {
            setIngredients([...ingredients, { foodId: step.food.id, grams: v.grams }])
            setStep({ k: 'form' })
          }}
        />
      </>
    )

  const save = async () => {
    const saved: Recipe = { ...draft, id: recipe?.id ?? crypto.randomUUID(), name: name.trim() }
    await db.recipes.put(saved)
    onSaved(saved)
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
        <h2 className="pt-1 text-title font-semibold">{recipe ? 'Edit recipe' : 'New recipe'}</h2>
        <Section label="Recipe">
          <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
            <span className="text-body">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Home chicken rice" className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:text-ink-2" />
          </label>
        </Section>

        <Section label="Ingredients" trailing={ingredients.length > 0 && <span className="num text-footnote text-ink-2">{fmtGrams(totals.rawGrams)} g raw</span>}>
          <ul>
            {ingredients.map((ing, i) => {
              const f = foods.lookup(ing.foodId)
              return (
                <li key={i} className="flex min-h-tap items-center gap-2 border-b border-hairline">
                  <span className={`min-w-0 flex-1 truncate text-body ${f ? '' : 'text-ink-2'}`}>{f?.name ?? 'Food no longer available'}</span>
                  <input
                    inputMode="decimal"
                    aria-label={`${f?.name ?? 'Ingredient'} grams`}
                    defaultValue={ing.grams}
                    onBlur={(e) => {
                      const g = num(e.target.value)
                      if (g !== null && g > 0) setIngredients(ingredients.map((x, j) => (j === i ? { ...x, grams: g } : x)))
                      else e.target.value = String(ing.grams)
                    }}
                    className="num min-h-tap w-16 bg-transparent text-right text-body outline-none"
                  />
                  <span className="num w-4 text-footnote text-ink-2">g</span>
                  <button type="button" onClick={() => setIngredients(ingredients.filter((_, j) => j !== i))} aria-label={`Remove ${f?.name ?? 'ingredient'}`} className="pressable -mr-2 grid size-11 place-items-center text-ink-2">
                    <X size={18} strokeWidth={1.75} aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
          <button type="button" onClick={() => setStep({ k: 'pick' })} className="pressable flex min-h-tap items-center gap-1.5 text-body text-accent">
            <Plus size={20} strokeWidth={2} aria-hidden />
            Add ingredient
          </button>
        </Section>

        <Section label="Yield">
          <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
            <span className="text-body">Servings</span>
            <input inputMode="numeric" value={servingsText} onChange={(e) => setServingsText(e.target.value)} aria-invalid={!servingsOk} className="num min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none" />
          </label>
          <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
            <span className="text-body">Cooked weight</span>
            <input
              inputMode="decimal"
              value={cookedText}
              onChange={(e) => setCookedText(e.target.value)}
              placeholder="optional"
              aria-invalid={!cookedOk}
              className="num min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:font-[family-name:var(--font-text)] placeholder:text-ink-2"
            />
            <span className="num w-4 text-footnote text-ink-2">g</span>
          </label>
          <p className="py-2 text-footnote text-ink-2">
            {!servingsOk ? (
              'Servings must be a whole number, 1 or more.'
            ) : (
              <Num>
                {`Weigh the cooked dish to log it by grams too. Without it, the raw total (${fmtGrams(totals.rawGrams)} g) is used. ${
                  serving ? `One serving is ${fmtGrams(serving.grams)} g.` : ''
                }`}
              </Num>
            )}
          </p>
          {totals.missing > 0 && (
            <p className="pb-2 text-footnote text-ink-2">
              <Num>{`${totals.missing} ingredient no longer in the food list; it adds weight but no nutrients.`}</Num>
            </p>
          )}
        </Section>

        {serving && (
          <Section label="One serving">
            {PREVIEW.map((n) => {
              const v = asFood.per100g[n.id]
              return (
                <div key={n.id} className="flex min-h-tap items-center justify-between border-b border-hairline">
                  <span className="text-body">{n.name}</span>
                  {v == null ? (
                    <span className="text-footnote text-ink-2">no data</span>
                  ) : (
                    <span>
                      <span className="num text-body">{fmt((v * serving.grams) / 100, n.decimals)}</span>{' '}
                      <span className="num inline-block w-8 text-footnote text-ink-2">{n.unit}</span>
                    </span>
                  )}
                </div>
              )
            })}
          </Section>
        )}
      </div>

      <div className="space-y-1 border-t border-hairline px-gutter pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button type="submit" disabled={!valid} className="pressable min-h-tap w-full rounded-md bg-accent text-headline font-semibold text-paper disabled:opacity-40">
          Save recipe
        </button>
        {recipe && onDeleted && (
          <button
            type="button"
            onClick={async () => {
              if (!window.confirm(`Delete ${recipe.name}? Diary entries already logged keep their values.`)) return
              await db.recipes.delete(recipe.id)
              onDeleted()
            }}
            className="pressable min-h-tap w-full text-body text-danger"
          >
            Delete recipe
          </button>
        )}
      </div>
    </form>
  )
}
