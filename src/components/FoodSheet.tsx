import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import { estimatesFor } from '../gapfill'
import { ChevronLeft } from 'lucide-react'
import type { Food } from '../nutrients'
import { db, MEAL_LABEL, type CustomFood, type DiaryEntry, type Slot, type Recipe } from '../db'
import { scaleNutrients } from '../nutrition'
import { recipeToFood } from '../custom'
import { resolveFood, useFoods } from '../useFoods'
import { Sheet } from './Sheet'
import { AmountForm, type AmountValue } from './AmountForm'
import { SearchStep } from './SearchStep'
import { CustomFoodForm } from './CustomFoodForm'
import { RecipeForm } from './RecipeForm'
import { SupplementForm } from './SupplementForm'
import { lookupBarcode } from '../barcode'
import { entryPhotos, preparePhoto, savePhotos, type PhotoDraft } from '../photos'
import { IdentifyStep } from './IdentifyStep'
import { EstimateStep } from './EstimateStep'
import type { Guess } from '../recognize'
import { useRecognition } from './FoodRecognition'

// The camera decoder is large, so it loads only when the scanner opens.
const Scanner = lazy(() => import('./Scanner').then((m) => ({ default: m.Scanner })))

/** Barcode lookup against this phone's saved foods, then Open Food Facts. */
const findBarcode = (code: string) =>
  lookupBarcode(code, {
    cached: (c) => db.customFoods.where('barcode').equals(c).first(),
    fetchJson: async (url) => {
      const res = await fetch(url)
      if (res.status === 404) return { status: 0 }
      if (!res.ok) throw new Error(`Open Food Facts ${res.status}`)
      return res.json()
    },
    save: (food) => db.customFoods.put(food),
  })

export type SheetState =
  | { mode: 'add'; date: string; meal: Slot }
  | { mode: 'edit'; entry: DiaryEntry }
  | null

type Step =
  | { k: 'search'; note?: string }
  | { k: 'amount'; food: Food; grams?: number }
  | { k: 'identify'; photo: PhotoDraft }
  | { k: 'estimate'; photo: PhotoDraft; guess: Guess }
  | { k: 'custom'; food?: CustomFood; name?: string; barcode?: string; note?: string }
  | { k: 'scan' }
  | { k: 'lookup'; code: string; offline?: boolean }
  | { k: 'recipe'; recipe?: Recipe; name?: string }
  | { k: 'supplement'; food?: CustomFood; name?: string }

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
  const [editPhotos, setEditPhotos] = useState<PhotoDraft[]>([])
  // Photos (and the meal) that go with whichever food is picked after identifying a photo (M14).
  const [carry, setCarry] = useState<{ photos: PhotoDraft[]; meal?: Slot } | null>(null)
  const rec = useRecognition()

  // Reset the steps whenever the sheet opens for something new.
  useEffect(() => {
    setStep({ k: 'search' })
    setEditFood(null)
    setEditPhotos([])
    setCarry(null)
    if (state?.mode === 'edit') {
      const e = state.entry
      // Load the photos before the form, so the form starts with them.
      const photos = entryPhotos(e.id!)
      // If the food is gone, rebuild per-100 g values from the entry's own snapshot.
      const fromSnapshot = (): Food => ({
        id: e.foodId,
        name: e.name,
        source: (e.foodId.split(':')[0] as Food['source']) ?? 'custom',
        per100g: scaleNutrients(e.nutrients, 10000 / e.grams),
        est100g: e.estimated ? scaleNutrients(e.estimated, 10000 / e.grams) : undefined,
        servings: e.serving ? [e.serving] : [],
      })
      Promise.all([resolveFood(e.foodId), photos]).then(([f, p]) => {
        setEditPhotos(p)
        setEditFood(f ?? fromSnapshot())
      })
    }
  }, [state])

  const log = async (food: Food, v: AmountValue) => {
    const nutrients = scaleNutrients(food.per100g, v.grams)
    // Estimates for what the food lacks, fixed at log time like the measured snapshot.
    const est100g = await estimatesFor(food)
    const estimated = est100g ? scaleNutrients(est100g, v.grams) : undefined
    if (state?.mode === 'edit') {
      await db.diary.update(state.entry.id!, { foodId: food.id, name: food.name, meal: v.meal, quantity: v.quantity, serving: v.serving, grams: v.grams, nutrients, estimated })
      if (v.photos) await savePhotos(state.entry.id!, state.entry.date, v.photos)
      onSaved(`Saved ${food.name}`)
    } else if (state?.mode === 'add') {
      const id = await db.diary.add({
        date: state.date,
        meal: v.meal,
        foodId: food.id,
        name: food.name,
        quantity: v.quantity,
        serving: v.serving,
        grams: v.grams,
        nutrients,
        estimated,
        loggedAt: Date.now(),
      })
      if (v.photos) await savePhotos(id as number, state.date, v.photos)
      onSaved(`Added ${food.name} to ${MEAL_LABEL[v.meal]}`)
    }
    onClose()
  }

  const identify = (photos: PhotoDraft[], meal?: Slot) => {
    setCarry({ photos, meal })
    setStep({ k: 'identify', photo: photos[0] })
  }
  const identifyFile = async (file: File) => {
    try {
      identify([await preparePhoto(file)])
    } catch {
      setStep({ k: 'search', note: 'That photo couldn’t be read.' })
    }
  }
  const searchWithPhoto = useCallback((note?: string) => setStep({ k: 'search', note }), [])
  const identifyStep = (photo: PhotoDraft) =>
    rec.key && (
      <IdentifyStep
        photo={photo}
        apiKey={rec.key}
        model={rec.model}
        ready={foods.ready}
        search={foods.search}
        onPick={(food, grams) => setStep({ k: 'amount', food, grams })}
        onEstimate={(guess) => setStep({ k: 'estimate', photo, guess })}
        onSearch={searchWithPhoto}
      />
    )
  /** Claude's estimate of a guessed dish; saving it goes on to the amount, with the whole portion. */
  const estimateStep = (photo: PhotoDraft, guess: Guess) =>
    rec.key && (
      <>
        <Back label="Looks like" onClick={() => setStep({ k: 'identify', photo })} />
        <EstimateStep photo={photo} guess={guess} apiKey={rec.key} model={rec.model} onSaved={(food, grams) => setStep({ k: 'amount', food, grams })} />
      </>
    )
  const attached = (note?: string) => (carry ? { photos: carry.photos, note, onRemove: () => setCarry(null) } : undefined)
  /** Amount for a food picked after identifying: grams from the photo's estimate, the carried photos and meal. */
  const pickedInitial = (meal: Slot, grams?: number) => ({ meal: carry?.meal ?? meal, ...(grams ? { quantity: grams, serving: null } : {}) })

  const onCode = useCallback((code: string) => setStep({ k: 'lookup', code }), [])

  // Resolve a scanned code into the amount step, or a prefilled custom food form.
  useEffect(() => {
    if (step.k !== 'lookup' || step.offline) return
    let live = true
    findBarcode(step.code).then((r) => {
      if (!live) return
      if (r.kind === 'found') setStep({ k: 'amount', food: r.food })
      else if (r.kind === 'offline') setStep({ k: 'lookup', code: step.code, offline: true })
      else
        setStep({
          k: 'custom',
          barcode: step.code,
          name: r.kind === 'no-nutrition' ? r.name : undefined,
          note: r.kind === 'no-nutrition' ? 'Open Food Facts has this product but no nutrition panel. Add it from the label.' : 'This barcode isn’t on Open Food Facts yet. Add it from the label.',
        })
    })
    return () => {
      live = false
    }
  }, [step])

  const editOwn = async (f: Food) => {
    if (f.source === 'supplement') setStep({ k: 'supplement', food: await db.customFoods.get(f.id) })
    else if (f.source === 'custom' || f.source === 'off') setStep({ k: 'custom', food: await db.customFoods.get(f.id) })
    else setStep({ k: 'recipe', recipe: await db.recipes.get(f.id.slice('recipe:'.length)) })
  }

  let body: ReactNode = null
  if (state?.mode === 'add') {
    const meal = state.meal
    const toSearch = () => setStep({ k: 'search' })
    if (meal === 'supplements') {
      // Supplements: their own list and form; no meals, photos or recognition (M15).
      if (step.k === 'supplement')
        body = (
          <>
            <Back label="Supplements" onClick={toSearch} />
            <SupplementForm food={step.food} initialName={step.name} onSaved={(food) => setStep({ k: 'amount', food })} onDeleted={toSearch} />
          </>
        )
      else if (step.k === 'amount')
        body = (
          <>
            <Back label="Supplements" onClick={toSearch} />
            <AmountForm key={step.food.id} food={step.food} initial={{ meal }} hideMeal submitLabel={() => 'Add to Supplements'} onSubmit={(v) => log(step.food, v)} />
          </>
        )
      else
        body = (
          <SearchStep
            title="Add to Supplements"
            foods={foods}
            tabs={['supplements']}
            onPick={(food) => setStep({ k: 'amount', food })}
            onNew={(_, name) => setStep({ k: 'supplement', name })}
            onEdit={editOwn}
          />
        )
    } else if (step.k === 'search')
      body = (
        <SearchStep
          title={`Add to ${MEAL_LABEL[meal]}`}
          foods={foods}
          tabs={['all', 'recent', 'custom', 'recipes']}
          onPick={(food) => setStep({ k: 'amount', food })}
          onNew={(kind, name) => setStep(kind === 'recipe' ? { k: 'recipe', name } : { k: 'custom', name })}
          onEdit={editOwn}
          onScan={() => setStep({ k: 'scan' })}
          onPhoto={rec.ready ? identifyFile : undefined}
          attached={attached(step.note)}
        />
      )
    else if (step.k === 'amount')
      body = (
        <>
          <Back label="Search" onClick={toSearch} />
          <AmountForm
            key={`${step.food.id}-${step.grams}`}
            food={step.food}
            initial={pickedInitial(meal, step.grams)}
            photos={carry?.photos ?? []}
            onIdentify={rec.ready ? identify : undefined}
            submitLabel={(m) => `Add to ${MEAL_LABEL[m]}`}
            onSubmit={(v) => log(step.food, v)}
          />
        </>
      )
    else if (step.k === 'identify')
      body = (
        <>
          <Back label="Search" onClick={toSearch} />
          {identifyStep(step.photo)}
        </>
      )
    else if (step.k === 'estimate') body = estimateStep(step.photo, step.guess)
    else if (step.k === 'custom')
      body = (
        <>
          <Back label="Search" onClick={toSearch} />
          {/* saving goes straight on to logging the new food */}
          <CustomFoodForm food={step.food} initialName={step.name} barcode={step.barcode} note={step.note} onSaved={(food) => setStep({ k: 'amount', food })} onDeleted={toSearch} />
        </>
      )
    else if (step.k === 'scan')
      body = (
        <>
          <Back label="Search" onClick={toSearch} />
          <Suspense fallback={<p className="px-gutter py-3 text-subhead text-ink-2">Starting the camera…</p>}>
            <Scanner onCode={onCode} />
          </Suspense>
        </>
      )
    else if (step.k === 'lookup')
      body = (
        <>
          <Back label="Scan" onClick={() => setStep({ k: 'scan' })} />
          <div className="px-gutter py-3 text-subhead" aria-live="polite">
            {step.offline ? (
              <>
                <p className="text-ink-2">
                  Couldn’t reach Open Food Facts for <span className="num">{step.code}</span>. Check the connection and try again, or add it from the label.
                </p>
                <div className="mt-2 flex gap-4">
                  <button type="button" onClick={() => setStep({ k: 'lookup', code: step.code })} className="pressable min-h-tap text-accent">
                    Try again
                  </button>
                  <button type="button" onClick={() => setStep({ k: 'custom', barcode: step.code })} className="pressable min-h-tap text-accent">
                    Add from label
                  </button>
                </div>
              </>
            ) : (
              <p className="text-ink-2">
                Looking up <span className="num">{step.code}</span>…
              </p>
            )}
          </div>
        </>
      )
    else if (step.k === 'recipe')
      body = (
        <>
          <Back label="Search" onClick={toSearch} />
          <RecipeForm recipe={step.recipe} initialName={step.name} foods={foods} onSaved={(r) => setStep({ k: 'amount', food: recipeToFood(r, foods.lookup) })} onDeleted={toSearch} />
        </>
      )
  }

  const toEntry = () => {
    setCarry(null)
    setStep({ k: 'search' })
  }
  if (state?.mode === 'edit' && carry && step.k === 'identify')
    body = (
      <>
        <Back label="Entry" onClick={toEntry} />
        {identifyStep(step.photo)}
      </>
    )
  else if (state?.mode === 'edit' && carry && step.k === 'estimate') body = estimateStep(step.photo, step.guess)
  else if (state?.mode === 'edit' && carry && step.k === 'search')
    body = (
      <>
        <Back label="Entry" onClick={toEntry} />
        <SearchStep title="Change food" foods={foods} tabs={['all', 'recent', 'custom', 'recipes']} onPick={(food) => setStep({ k: 'amount', food })} attached={attached(step.note)} />
      </>
    )
  else if (state?.mode === 'edit' && carry && step.k === 'amount')
    body = (
      <>
        <Back label="Entry" onClick={toEntry} />
        <AmountForm
          key={`${step.food.id}-${step.grams}`}
          food={step.food}
          initial={pickedInitial(state.entry.meal, step.grams)}
          mealPicker="segments"
          photos={carry.photos}
          onIdentify={rec.ready ? identify : undefined}
          submitLabel={() => 'Save'}
          onSubmit={(v) => log(step.food, v)}
        />
      </>
    )
  else if (state?.mode === 'edit')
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
            {...(state.entry.meal === 'supplements' ? { hideMeal: true } : { photos: editPhotos, onIdentify: rec.ready ? identify : undefined })}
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
