import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, ScanBarcode, Search } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Food } from '../nutrients'
import { db } from '../db'
import { SOURCE_LABEL } from '../foods'
import type { useFoods } from '../useFoods'
import { Segmented } from './Segmented'
import { fmt } from './AmountForm'
import { Num } from './Num'

export type Tab = 'all' | 'recent' | 'custom' | 'recipes'
const TAB_LABEL: Record<Tab, string> = { all: 'All', recent: 'Recent', custom: 'Custom', recipes: 'Recipes' }

type Foods = ReturnType<typeof useFoods>

function FoodRow({ food, onPick, onEdit }: { food: Food; onPick: () => void; onEdit?: () => void }) {
  // Energy for the default serving, which is how hawker food is thought of ('643 kcal · 1 plate').
  const per100 = food.per100g[1008]
  const serving = food.servings[0] ?? { label: '100 g', grams: 100 }
  const kcal = per100 == null ? null : (per100 * serving.grams) / 100
  return (
    <li className="flex items-stretch border-b border-hairline">
      <button type="button" onClick={onPick} className="pressable flex min-h-tap min-w-0 flex-1 flex-col items-start py-2 text-left">
        <span className="line-clamp-2 text-body">{food.name}</span>
        <span className="text-footnote text-ink-2">
          {kcal == null ? 'no energy data' : <span className="num">{fmt(kcal, 0)} kcal</span>} · <Num>{serving.label}</Num> · {SOURCE_LABEL[food.source]}
        </span>
      </button>
      {onEdit && (
        <button type="button" onClick={onEdit} className="pressable min-h-tap shrink-0 pl-3 text-body text-accent" aria-label={`Edit ${food.name}`}>
          Edit
        </button>
      )}
    </li>
  )
}

/** Search with tabs. Logging uses all four; picking a recipe ingredient leaves out Recipes. */
export function SearchStep({
  title,
  foods,
  tabs,
  onPick,
  onNew,
  onEdit,
  onScan,
}: {
  title: string
  foods: Foods
  tabs: Tab[]
  onPick: (f: Food) => void
  onNew?: (kind: 'custom' | 'recipe', name: string) => void
  onEdit?: (f: Food) => void
  onScan?: () => void
}) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  // Focus search as the sheet opens. Diary also focuses a stand-in input inside the
  // tap itself, because iOS only raises the keyboard for focus within a user gesture.
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), [])
  const withRecipes = tabs.includes('recipes')

  /** Distinct recently logged foods, newest first. */
  const recent = useLiveQuery(async () => {
    if (!foods.ready) return undefined
    const seen = new Set<string>()
    const out: Food[] = []
    await db.diary.orderBy('loggedAt').reverse().until(() => out.length >= 40).each((e) => {
      const f = foods.lookup(e.foodId)
      if (f && !seen.has(f.id) && (withRecipes || f.source !== 'recipe')) seen.add(f.id) && out.push(f)
    })
    return out
  }, [foods.ready, foods.lookup])

  const [tab, setTab] = useState<Tab | null>(null)
  const active: Tab = tab ?? (recent?.length ? 'recent' : 'all')

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filter = (list: Food[]) => list.filter((f) => f.name.toLowerCase().includes(q))
    if (active === 'recent') return filter(recent ?? [])
    if (active === 'custom') return filter(foods.custom)
    if (active === 'recipes') return filter(foods.recipes)
    return foods.search(query, { recipes: withRecipes })
  }, [foods, active, recent, query, withRecipes])

  const empty =
    active === 'recent'
      ? query
        ? 'No recent food matches.'
        : 'Foods you log appear here.'
      : active === 'custom'
        ? query
          ? 'No custom food matches.'
          : 'Foods you add yourself appear here, e.g. a packet with a nutrition label.'
        : active === 'recipes'
          ? query
            ? 'No recipe matches.'
            : 'Recipes sum their ingredients; log them by serving.'
          : query
            ? `No foods match “${query.trim()}”. Try fewer or shorter words, e.g. “chicken rice”.`
            : `Search ${foods.count.toLocaleString('en-SG')} foods from USDA, SG FoodID and your own.`

  return (
    <>
      <div className="space-y-3 px-gutter pb-3">
        <h2 className="text-headline font-semibold">{title}</h2>
        <div className="flex items-center gap-2">
        <label className="flex min-h-tap min-w-0 flex-1 items-center gap-2 rounded-md bg-paper-2 px-3">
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
        {onScan && (
          <button type="button" onClick={onScan} aria-label="Scan a barcode" className="pressable grid size-11 shrink-0 place-items-center rounded-md bg-paper-2 text-accent">
            <ScanBarcode size={22} strokeWidth={1.75} aria-hidden />
          </button>
        )}
        </div>
        <Segmented label="Food list" options={tabs.map((t) => ({ value: t, label: TAB_LABEL[t] }))} value={active} onChange={setTab} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-gutter pb-[max(16px,env(safe-area-inset-bottom))]">
        {onNew && (active === 'custom' || active === 'recipes') && (
          <button
            type="button"
            onClick={() => onNew(active === 'custom' ? 'custom' : 'recipe', query.trim())}
            className="pressable flex min-h-tap w-full items-center gap-1.5 border-b border-hairline text-body text-accent"
          >
            <Plus size={20} strokeWidth={2} aria-hidden />
            {active === 'custom' ? 'New custom food' : 'New recipe'}
          </button>
        )}
        {foods.error ? (
          <p className="py-3 text-subhead text-ink-2">
            Couldn’t load the food database.{' '}
            <button type="button" onClick={foods.retry} className="min-h-tap text-accent">
              Try again
            </button>
          </p>
        ) : !foods.ready ? (
          <p className="py-3 text-subhead text-ink-2">Loading foods…</p>
        ) : results.length ? (
          <ul>
            {results.map((f) => (
              <FoodRow key={f.id} food={f} onPick={() => onPick(f)} onEdit={onEdit && (f.source === 'custom' || f.source === 'off' || f.source === 'recipe') ? () => onEdit(f) : undefined} />
            ))}
          </ul>
        ) : (
          <p className="py-3 text-subhead text-ink-2">
            <Num>{empty}</Num>
          </p>
        )}
      </div>
    </>
  )
}
