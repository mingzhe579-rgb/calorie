import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Plus, ScanBarcode, Search, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Food } from '../nutrients'
import { db } from '../db'
import { SOURCE_LABEL } from '../foods'
import type { useFoods } from '../useFoods'
import { Segmented } from './Segmented'
import { fmt } from './AmountForm'
import { Num } from './Num'
import { useBlobUrl, type PhotoDraft } from '../photos'
import { isSupplement, perUnit } from '../supplements'
import { NUTRIENTS } from '../nutrients'

export type Tab = 'all' | 'recent' | 'custom' | 'recipes' | 'supplements'
const TAB_LABEL: Record<Tab, string> = { all: 'All', recent: 'Recent', custom: 'Custom', recipes: 'Recipes', supplements: 'Supplements' }

type Foods = ReturnType<typeof useFoods>

/** A supplement lists what one unit holds: 'Vitamin D 25 µg · 1 softgel'. */
function SupplementRow({ food, onPick, onEdit }: { food: Food; onPick: () => void; onEdit?: () => void }) {
  const amounts = perUnit(food)
  const listed = NUTRIENTS.filter((n) => amounts[n.id] > 0)
  const summary = listed.slice(0, 2).map((n) => `${n.name} ${fmt(amounts[n.id], n.decimals)} ${n.unit}`)
  if (listed.length > 2) summary.push(`${listed.length - 2} more`)
  return (
    <li className="flex items-stretch border-b border-hairline">
      <button type="button" onClick={onPick} className="pressable flex min-h-tap min-w-0 flex-1 flex-col items-start py-2 text-left">
        <span className="line-clamp-2 text-body">{food.name}</span>
        <span className="text-footnote text-ink-2">
          <Num>{[...summary, food.servings[0]?.label ?? '1 tablet'].join(' · ')}</Num>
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

export function FoodRow({ food, grams, onPick, onEdit }: { food: Food; grams?: number; onPick: () => void; onEdit?: () => void }) {
  // Energy for the default serving, which is how hawker food is thought of ('643 kcal · 1 plate'),
  // or for an estimated weight from a photo.
  if (isSupplement(food)) return <SupplementRow food={food} onPick={onPick} onEdit={onEdit} />
  const per100 = food.per100g[1008]
  const serving = grams ? { label: `~${grams} g`, grams } : (food.servings[0] ?? { label: '100 g', grams: 100 })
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
  onPhoto,
  attached,
}: {
  title: string
  foods: Foods
  tabs: Tab[]
  onPick: (f: Food) => void
  onNew?: (kind: 'custom' | 'recipe' | 'supplement', name: string) => void
  onEdit?: (f: Food) => void
  onScan?: () => void
  /** Food recognition is on: a camera button that identifies a photo (M14). */
  onPhoto?: (file: File) => void
  /** Photos that will go with whatever food is picked, and why we're here (M14). */
  attached?: { photos: PhotoDraft[]; note?: string; onRemove: () => void }
}) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  // Focus search as the sheet opens. Diary also focuses a stand-in input inside the
  // tap itself, because iOS only raises the keyboard for focus within a user gesture.
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), [])
  const withRecipes = tabs.includes('recipes')
  // Logging supplements lists only supplements; logging food never shows them (M15).
  const supplements = tabs.includes('supplements')

  /** Distinct recently logged foods, newest first. */
  const recent = useLiveQuery(async () => {
    if (!foods.ready) return undefined
    const seen = new Set<string>()
    const out: Food[] = []
    await db.diary.orderBy('loggedAt').reverse().until(() => out.length >= 40).each((e) => {
      const f = foods.lookup(e.foodId)
      if (f && !seen.has(f.id) && (withRecipes || f.source !== 'recipe') && isSupplement(f) === supplements) seen.add(f.id) && out.push(f)
    })
    return out
  }, [foods.ready, foods.lookup, supplements])

  const [tab, setTab] = useState<Tab | null>(null)
  const active: Tab = supplements ? 'supplements' : (tab ?? (recent?.length ? 'recent' : 'all'))

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filter = (list: Food[]) => list.filter((f) => f.name.toLowerCase().includes(q))
    if (active === 'recent') return filter(recent ?? [])
    if (active === 'custom') return filter(foods.custom)
    if (active === 'recipes') return filter(foods.recipes)
    if (active === 'supplements') return filter(foods.supplements)
    return foods.search(query, { recipes: withRecipes })
  }, [foods, active, recent, query, withRecipes])

  const empty =
    active === 'supplements'
      ? query
        ? 'No supplement matches.'
        : 'Add each supplement once, with what one tablet or capsule contains.'
      : active === 'recent'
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
          <span className="sr-only">{supplements ? 'Search supplements' : 'Search foods'}</span>
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            placeholder={supplements ? 'Search supplements' : 'Search foods'}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              if (tab === null && e.target.value) setTab('all')
            }}
            className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-2"
          />
        </label>
        {onPhoto && (
          <label aria-label="Identify food from a photo" className="pressable grid size-11 shrink-0 cursor-pointer place-items-center rounded-md bg-paper-2 text-accent">
            <Camera size={22} strokeWidth={1.75} aria-hidden />
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) onPhoto(f)
              }}
            />
          </label>
        )}
        {onScan && (
          <button type="button" onClick={onScan} aria-label="Scan a barcode" className="pressable grid size-11 shrink-0 place-items-center rounded-md bg-paper-2 text-accent">
            <ScanBarcode size={22} strokeWidth={1.75} aria-hidden />
          </button>
        )}
        </div>
        {attached && attached.photos.length > 0 && <Attached {...attached} />}
        {tabs.length > 1 && <Segmented label="Food list" options={tabs.map((t) => ({ value: t, label: TAB_LABEL[t] }))} value={active} onChange={setTab} />}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-gutter pb-[max(16px,env(safe-area-inset-bottom))]">
        {onNew && (active === 'custom' || active === 'recipes' || active === 'supplements') && (
          <button
            type="button"
            onClick={() => onNew(active === 'custom' ? 'custom' : active === 'recipes' ? 'recipe' : 'supplement', query.trim())}
            className="pressable flex min-h-tap w-full items-center gap-1.5 border-b border-hairline text-body text-accent"
          >
            <Plus size={20} strokeWidth={2} aria-hidden />
            {active === 'custom' ? 'New custom food' : active === 'recipes' ? 'New recipe' : 'New supplement'}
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
              <FoodRow key={f.id} food={f} onPick={() => onPick(f)} onEdit={onEdit && (f.source === 'custom' || f.source === 'off' || f.source === 'recipe' || f.source === 'supplement') ? () => onEdit(f) : undefined} />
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

function Attached({ photos, note, onRemove }: { photos: PhotoDraft[]; note?: string; onRemove: () => void }) {
  const url = useBlobUrl(photos[0].thumb)
  return (
    <div className="flex items-center gap-3 border-y border-hairline py-2">
      {url && <img src={url} alt="" className="size-11 shrink-0 rounded-sm object-cover" />}
      <p className="min-w-0 flex-1 text-footnote">
        {note && <span className="block text-ink">{note}</span>}
        <span className="text-ink-2">
          <Num>{photos.length === 1 ? 'The photo is kept with the food you pick.' : `${photos.length} photos are kept with the food you pick.`}</Num>
        </span>
      </p>
      <button type="button" onClick={onRemove} aria-label="Remove the photo" className="pressable grid size-tap shrink-0 place-items-center text-ink-2">
        <X size={20} strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  )
}
