import { useEffect, useState, type ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import type { Food } from '../nutrients'
import { db, MEAL_LABEL, type CustomFood, type DiaryEntry, type Meal, type Recipe } from '../db'
import { scaleNutrients } from '../nutrition'
import { recipeToFood } from '../custom'
import { resolveFood, useFoods } from '../useFoods'
import { Sheet } from './Sheet'
import { AmountForm, type AmountValue } from './AmountForm'
import { SearchStep } from './SearchStep'
import { CustomFoodForm } from './CustomFoodForm'
import { RecipeForm } from './RecipeForm'

export type SheetState =
  | { mode: 'add'; date: string; meal: Meal }
  | { mode: 'edit'; entry: DiaryEntry }
  | null

type Step =
  | { k: 'search' }
  | { k: 'amount'; food: Food }
  | { k: 'custom'; food?: CustomFood; name?: string }
  | { k: 'recipe'; recipe?: Recipe; name?: string }

function Back({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div className="px-gutter">
      <button type="button" onClick={onClick} className="pressable -ml-2 inline-flex min-h-tap items-center text-body text-accent">
        <ChevronLeft size={24} strokeWidth={2} aria-hidden />
        {label}
      </button>
    </div>
  )
}

/** Add-food sheet (search → amount, plus creating custom foods and recipes) and edit-entry sheet. */
export function FoodSheet({
  state,
  onClose,
  onSaved,
  onDelete,
}: {
  state: SheetState
  onClose: () => void
  onSaved: (message: string) => void
  onDelete: (entry: DiaryEntry) => void
}) {
  const foods = useFoods()
  const [step, setStep] = useState<Step>({ k: 'search' })
  const [editFood, setEditFood] = useState<Food | null>(null)

  // Reset the steps whenever the sheet opens for something new.
  useEffect(() => {
    setStep({ k: 'search' })
    setEditFood(null)
    if (state?.mode === 'edit') {
      const e = state.entry
      // If the food is gone, rebuild per-100 g values from the entry's own snapshot.
      const fromSnapshot = (): Food => ({
        id: e.foodId,
        name: e.name,
        source: (e.foodId.split(':')[0] as Food['source']) ?? 'custom',
        per100g: scaleNutrients(e.nutrients, 10000 / e.grams),
        servings: e.serving ? [e.serving] : [],
      })
      resolveFood(e.foodId).then((f) => setEditFood(f ?? fromSnapshot()))
    }
  }, [state])

  const log = async (food: Food, v: AmountValue) => {
    const nutrients = scaleNutrients(food.per100g, v.grams)
    if (state?.mode === 'edit') {
      await db.diary.update(state.entry.id!, { meal: v.meal, quantity: v.quantity, serving: v.serving, grams: v.grams, nutrients })
      onSaved(`Saved ${food.name}`)
    } else if (state?.mode === 'add') {
      await db.diary.add({
        date: state.date,
        meal: v.meal,
        foodId: food.id,
        name: food.name,
        quantity: v.quantity,
        serving: v.serving,
        grams: v.grams,
        nutrients,
        loggedAt: Date.now(),
      })
      onSaved(`Added ${food.name} to ${MEAL_LABEL[v.meal]}`)
    }
    onClose()
  }

  const editOwn = async (f: Food) => {
    if (f.source === 'custom') setStep({ k: 'custom', food: await db.customFoods.get(f.id) })
    else setStep({ k: 'recipe', recipe: await db.recipes.get(f.id.slice('recipe:'.length)) })
  }

  let body: ReactNode = null
  if (state?.mode === 'add') {
    const meal = state.meal
    const toSearch = () => setStep({ k: 'search' })
    if (step.k === 'search')
      body = (
        <SearchStep
          title={`Add to ${MEAL_LABEL[meal]}`}
          foods={foods}
          tabs={['all', 'recent', 'custom', 'recipes']}
          onPick={(food) => setStep({ k: 'amount', food })}
          onNew={(kind, name) => setStep(kind === 'custom' ? { k: 'custom', name } : { k: 'recipe', name })}
          onEdit={editOwn}
        />
      )
    else if (step.k === 'amount')
      body = (
        <>
          <Back label="Search" onClick={toSearch} />
          <AmountForm key={step.food.id} food={step.food} initial={{ meal }} submitLabel={(m) => `Add to ${MEAL_LABEL[m]}`} onSubmit={(v) => log(step.food, v)} />
        </>
      )
    else if (step.k === 'custom')
      body = (
        <>
          <Back label="Search" onClick={toSearch} />
          {/* saving goes straight on to logging the new food */}
          <CustomFoodForm food={step.food} initialName={step.name} onSaved={(food) => setStep({ k: 'amount', food })} onDeleted={toSearch} />
        </>
      )
    else
      body = (
        <>
          <Back label="Search" onClick={toSearch} />
          <RecipeForm recipe={step.recipe} initialName={step.name} foods={foods} onSaved={(r) => setStep({ k: 'amount', food: recipeToFood(r, foods.lookup) })} onDeleted={toSearch} />
        </>
      )
  }

  if (state?.mode === 'edit')
    body = (
      <>
        <div className="flex items-center justify-between px-gutter">
          <button type="button" onClick={onClose} className="pressable -ml-1 min-h-tap px-1 text-body text-accent">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onDelete(state.entry)
              onClose()
            }}
            className="pressable -mr-1 min-h-tap px-1 text-body text-danger"
          >
            Delete
          </button>
        </div>
        {editFood ? (
          <AmountForm
            food={editFood}
            initial={{ meal: state.entry.meal, quantity: state.entry.quantity, serving: state.entry.serving }}
            mealPicker="segments"
            submitLabel={() => 'Save'}
            onSubmit={(v) => log(editFood, v)}
          />
        ) : (
          <p className="px-gutter py-3 text-subhead text-ink-2">Loading…</p>
        )}
      </>
    )

  return (
    <Sheet open={state !== null} onOpenChange={(o) => !o && onClose()} title={state?.mode === 'edit' ? 'Edit entry' : 'Add food'}>
      {body}
    </Sheet>
  )
}
