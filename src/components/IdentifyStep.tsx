import { useEffect, useState } from 'react'
import type { Food } from '../nutrients'
import { useBlobUrl, type PhotoDraft } from '../photos'
import { confidenceLabel, ERROR_TEXT, RecognitionError, recognize, suggest, type Guess, type Suggestion } from '../recognize'
import type { RecognitionModel } from '../db'
import { FoodRow } from './SearchStep'
import { Num } from './Num'

// One request per photo, even if the step is left and opened again.
const asked = new WeakMap<Blob, Promise<Guess[]>>()
const ask = (photo: Blob, key: string, model: RecognitionModel) => {
  let p = asked.get(photo)
  if (!p) {
    p = recognize(photo, key, model)
    p.catch(() => asked.delete(photo)) // a failure can be retried
    asked.set(photo, p)
  }
  return p
}

/** Photo → up to 3 guesses → real foods to pick from (SPEC.md M14). Nothing is logged here. */
export function IdentifyStep({
  photo,
  apiKey,
  model,
  ready,
  search,
  onPick,
  onEstimate,
  onSearch,
}: {
  photo: PhotoDraft
  apiKey: string
  model: RecognitionModel
  /** The food database has loaded. */
  ready: boolean
  search: (query: string) => Food[]
  onPick: (food: Food, grams?: number) => void
  /** Ask Claude to estimate this dish's ingredients and nutrients. */
  onEstimate: (guess: Guess) => void
  /** Give up on suggestions and search by hand, keeping the photo; `note` says why. */
  onSearch: (note?: string) => void
}) {
  const url = useBlobUrl(photo.thumb)
  const [guesses, setGuesses] = useState<Guess[] | null>(null)

  useEffect(() => {
    let live = true
    ask(photo.blob, apiKey, model).then(
      (g) => live && setGuesses(g),
      (e) => live && onSearch(`${ERROR_TEXT[e instanceof RecognitionError ? e.kind : 'failed']} Search for it instead.`),
    )
    return () => {
      live = false
    }
  }, [photo.blob, apiKey, model, onSearch])

  const suggestions: Suggestion[] | null = guesses && ready ? suggest(guesses, search) : null
  const matched = suggestions?.some((s) => s.foods.length > 0)

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-gutter pb-[max(16px,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-3 pt-1 pb-3">
        {url && <img src={url} alt="The meal photo" className="size-20 shrink-0 rounded-sm object-cover" />}
        <div className="min-w-0">
          <h2 className="text-title font-semibold">{suggestions ? (suggestions.length ? 'Looks like' : 'No match') : 'Identifying…'}</h2>
          <p className="text-footnote text-ink-2" aria-live="polite">
            {!suggestions
              ? 'Asking Claude what’s in the photo.'
              : matched
                ? 'Pick the closest food, or let Claude estimate the dish.'
                : suggestions.length
                  ? 'No food in the database matches. Claude can estimate it.'
                  : 'No food was recognised in this photo.'}
          </p>
        </div>
      </div>

      {suggestions?.map(({ guess, foods }) => (
        <section key={guess.dishName} className="mt-3">
          <h3 className="flex items-baseline justify-between gap-3 border-b border-hairline pb-1.5">
            <span className="min-w-0 truncate text-subhead font-semibold">{guess.dishName}</span>
            <span className="shrink-0 text-footnote text-ink-2">
              <Num>{`${guess.estimatedGrams ? `~${guess.estimatedGrams} g · ` : ''}${confidenceLabel(guess.confidence)}`}</Num>
            </span>
          </h3>
          <ul>
            {foods.map((f) => (
              <FoodRow key={f.id} food={f} grams={guess.estimatedGrams || undefined} onPick={() => onPick(f, guess.estimatedGrams || undefined)} />
            ))}
          </ul>
          <button type="button" onClick={() => onEstimate(guess)} className="pressable flex min-h-tap w-full items-center border-b border-hairline text-body text-accent">
            Let Claude estimate
          </button>
        </section>
      ))}

      <button type="button" onClick={() => onSearch()} className="pressable mt-3 flex min-h-tap w-full items-center text-body text-accent">
        {matched ? 'None of these: search instead' : 'Search instead'}
      </button>
      {suggestions && suggestions.length > 0 && (
        <p className="pt-1 text-footnote text-ink-2">
          Dish names and weights are Claude’s guesses from the photo. A food you pick brings its own nutrients; with Let Claude estimate, the ingredients, energy, protein, carbs, fat and fibre come from Claude.
        </p>
      )}
    </div>
  )
}
