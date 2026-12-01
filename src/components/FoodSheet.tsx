import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, Search } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Food } from '../nutrients'
import { db, MEAL_LABEL, type DiaryEntry, type Meal } from '../db'
import { loadFoods, searchFoods, SOURCE_LABEL } from '../foods'
import { scaleNutrients } from '../nutrition'
import { Segmented } from './Segmented'
import { Sheet } from './Sheet'
import { AmountForm, fmt, type AmountValue } from './AmountForm'
import { Num } from './Num'

type FoodDb = Awaited<ReturnType<typeof loadFoods>>

function useFoodDb() {
  const [state, setState] = useState<{ db?: FoodDb; error?: boolean }>({})
  const load = () => {
    setState({})
    loadFoods().then((db) => setState({ db }), () => setState({ error: true }))
  }
  useEffect(load, [])
  return { ...state, retry: load }
}

/** Distinct recently logged foods, newest first. */
function useRecent(foods: FoodDb | undefined) {
  return useLiveQuery(async () => {
    if (!foods) return []
    const seen = new Set<string>()
    const out: Food[] = []
    await db.diary.orderBy('loggedAt').reverse().until(() => out.length >= 40).each((e) => {
      const f = foods.byId.get(e.foodId)
      if (f && !seen.has(f.id)) seen.add(f.id) && out.push(f)
    })
    return out
  }, [foods])
}

function FoodRow({ food, onPick }: { food: Food; onPick: () => void }) {
  // Energy for the default serving, which is how hawker food is thought of ('643 kcal · 1 plate').
  const per100 = food.per100g[1008]
  const serving = food.servings[0] ?? { label: '100 g', grams: 100 }
  const kcal = per100 == null ? null : (per100 * serving.grams) / 100
  return (
    <li>
      <button type="button" onClick={onPick} className="pressable flex min-h-tap w-full flex-col items-start border-b border-hairline py-2 text-left">
        <span className="line-clamp-2 text-body">{food.name}</span>
        <span className="text-footnote text-ink-2">
          {kcal == null ? 'no energy data' : <span className="num">{fmt(kcal, 0)} kcal</span>} · <Num>{serving.label}</Num> ·{' '}
          {SOURCE_LABEL[food.source]}
        </span>
      </button>
    </li>
  )
}

type Tab = 'all' | 'recent'

function SearchStep({ meal, onPick }: { meal: Meal; onPick: (f: Food) => void }) {
  const foods = useFoodDb()
  const recent = useRecent(foods.db)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  // Focus search as the sheet opens. Diary also focuses a stand-in input inside the
  // tap itself, because iOS only raises the keyboard for focus within a user gesture.
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), [])
  const [tab, setTab] = useState<Tab | null>(null)
  const active: Tab = tab ?? (recent?.length ? 'recent' : 'all')

  const results = useMemo(() => {
    if (!foods.db) return []
    if (active === 'recent') {
      const q = query.trim().toLowerCase()
      return (recent ?? []).filter((f) => f.name.toLowerCase().includes(q))
    }
    return searchFoods(foods.db, query)
  }, [foods.db, active, recent, query])

  return (
    <>
      <div className="space-y-3 px-gutter pb-3">
        <h2 className="text-headline font-semibold">Add to {MEAL_LABEL[meal]}</h2>
        <label className="flex min-h-tap items-center gap-2 rounded-md bg-paper-2 px-3">
          <Search size={18} strokeWidth={1.75} className="shrink-0 text-ink-2" aria-hidden />
          <span className="sr-only">Search foods</span>
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            placeholder="Search foods"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              if (tab === null && e.target.value) setTab('all')
            }}
            className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-2"
          />
        </label>
        <Segmented
          label="Food list"
          options={[
            { value: 'all', label: 'All' },
            { value: 'recent', label: 'Recent' },
          ]}
          value={active}
          onChange={setTab}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-gutter pb-[max(16px,env(safe-area-inset-bottom))]">
        {foods.error ? (
          <p className="py-3 text-subhead text-ink-2">
            Couldn’t load the food database.{' '}
            <button type="button" onClick={foods.retry} className="min-h-tap text-accent">
              Try again
            </button>
          </p>
        ) : !foods.db ? (
          <p className="py-3 text-subhead text-ink-2">Loading foods…</p>
        ) : results.length ? (
          <ul>
            {results.map((f) => (
              <FoodRow key={f.id} food={f} onPick={() => onPick(f)} />
            ))}
          </ul>
        ) : (
          <p className="py-3 text-subhead text-ink-2">
            {active === 'recent'
              ? query
                ? 'No recent food matches.'
                : 'Foods you log appear here.'
              : query
                ? `No foods match “${query.trim()}”. Try fewer or shorter words, e.g. “chicken rice”.`
                : <Num>{`Search ${foods.db.byId.size.toLocaleString('en-SG')} foods from USDA and SG FoodID.`}</Num>}
          </p>
        )}
      </div>
    </>
  )
}

export type SheetState =
  | { mode: 'add'; date: string; meal: Meal }
  | { mode: 'edit'; entry: DiaryEntry }
  | null

/** Add-food (search → amount) and edit-entry sheet. */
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
  const [picked, setPicked] = useState<Food | null>(null)
  const [editFood, setEditFood] = useState<Food | null>(null)
  const open = state !== null

  // Reset the steps whenever the sheet opens for something new.
  useEffect(() => {
    setPicked(null)
    setEditFood(null)
    if (state?.mode === 'edit') {
      const e = state.entry
      // If the food left the database, rebuild per-100 g values from the entry's own snapshot.
      const fromSnapshot = (): Food => ({
        id: e.foodId,
        name: e.name,
        source: (e.foodId.split(':')[0] as Food['source']) ?? 'custom',
        per100g: scaleNutrients(e.nutrients, 10000 / e.grams),
        servings: e.serving ? [e.serving] : [],
      })
      loadFoods().then(
        (f) => setEditFood(f.byId.get(e.foodId) ?? fromSnapshot()),
        () => setEditFood(fromSnapshot()),
      )
    }
  }, [state])

  const save = async (food: Food, v: AmountValue) => {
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

  const title = state?.mode === 'edit' ? 'Edit entry' : 'Add food'

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={title}>
      {state?.mode === 'add' && !picked && <SearchStep meal={state.meal} onPick={setPicked} />}

      {state?.mode === 'add' && picked && (
        <>
          <div className="px-gutter">
            <button type="button" onClick={() => setPicked(null)} className="pressable -ml-2 inline-flex min-h-tap items-center text-body text-accent">
              <ChevronLeft size={24} strokeWidth={2} aria-hidden />
              Search
            </button>
          </div>
          <AmountForm food={picked} initial={{ meal: state.meal }} submitLabel={(m) => `Add to ${MEAL_LABEL[m]}`} onSubmit={(v) => save(picked, v)} />
        </>
      )}

      {state?.mode === 'edit' && (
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
              onSubmit={(v) => save(editFood, v)}
            />
          ) : (
            <p className="px-gutter py-3 text-subhead text-ink-2">Loading…</p>
          )}
        </>
      )}
    </Sheet>
  )
}
