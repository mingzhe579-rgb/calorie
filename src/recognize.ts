// Food recognition from a photo (SPEC.md M14). The model names the dish and guesses grams; the
// nutrients come from the bundled foods it is matched to, unless the user asks Claude to
// estimate the dish (estimate.ts).
import type { Food } from './nutrients'
import type { RecognitionModel } from './db'

export type Guess = { dishName: string; components: string[]; estimatedGrams: number; confidence: number }
export type Suggestion = { guess: Guess; foods: Food[] }

export const MAX_GUESSES = 3
const FOODS_PER_GUESS = 3
const MAX_GRAMS = 3000

/** The JSON the model must return (structured outputs enforce it; `parseGuesses` checks it anyway). */
export const GUESS_SCHEMA = {
  type: 'object',
  properties: {
    guesses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dishName: { type: 'string' },
          components: { type: 'array', items: { type: 'string' } },
          estimatedGrams: { type: 'number' },
          confidence: { type: 'number' },
        },
        required: ['dishName', 'components', 'estimatedGrams', 'confidence'],
        additionalProperties: false,
      },
    },
  },
  required: ['guesses'],
  additionalProperties: false,
} as const

export const PROMPT = `This photo is of food someone in Singapore is about to eat. Name the dish.
Give up to ${MAX_GUESSES} guesses, most likely first. For each:
- dishName: the common Singapore name, as a hawker centre or food court would write it (e.g. "Char kway teow", "Steamed chicken rice", "Fishball noodles (soup)", "Kaya and butter toast"). For non-local food, a plain English name.
- components: the main visible parts (e.g. ["rice", "steamed chicken", "cucumber"]).
- estimatedGrams: the total weight of the portion in the photo, in grams.
- confidence: 0 to 1.
If there is no food in the photo, return an empty list.`

/** Read the model's JSON. Drops malformed guesses rather than failing; throws only if nothing is usable. */
export function parseGuesses(text: string): Guess[] {
  let data: unknown
  try {
    // Tolerate a stray code fence, in case the reply isn't bare JSON.
    data = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''))
  } catch {
    throw new Error('The reply wasn’t JSON.')
  }
  const list = (data as { guesses?: unknown })?.guesses
  if (!Array.isArray(list)) throw new Error('The reply had no guesses.')
  const out: Guess[] = []
  for (const g of list as Record<string, unknown>[]) {
    if (!g || typeof g.dishName !== 'string' || !g.dishName.trim()) continue
    const grams = Number(g.estimatedGrams)
    const confidence = Number(g.confidence)
    out.push({
      dishName: g.dishName.trim(),
      components: Array.isArray(g.components) ? g.components.filter((c): c is string => typeof c === 'string' && c.trim() !== '').map((c) => c.trim()) : [],
      estimatedGrams: Number.isFinite(grams) && grams > 0 ? Math.min(MAX_GRAMS, Math.round(grams)) : 0,
      confidence: Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0,
    })
    if (out.length === MAX_GUESSES) break
  }
  return out
}

/** A food whose usual serving is under a tenth of the estimated portion is an ingredient, not the dish (laksa leaf for laksa). */
const servesPortion = (food: Food, grams: number) => !grams || !food.servings.length || food.servings.some((s) => s.grams * 10 >= grams)

/**
 * Real foods for a guess: search the dish name (then its components if that finds nothing).
 * Among the top hits, foods that fit the portion come first, and within those SG FoodID first,
 * so hawker dishes lead.
 */
export function matchGuess(guess: Guess, search: (query: string) => Food[]): Food[] {
  let hits = search(guess.dishName)
  if (!hits.length && guess.components.length) hits = search(guess.components.join(' '))
  const rank = (f: Food) => (servesPortion(f, guess.estimatedGrams) ? 0 : 2) + (f.source === 'sg' ? 0 : 1)
  return hits
    .slice(0, 10)
    .map((f, i) => ({ f, i }))
    .sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i)
    .slice(0, FOODS_PER_GUESS)
    .map(({ f }) => f)
}

/**
 * Guesses with their matched foods; a food appears under the first guess that matched it only.
 * A guess with no foods stays: Claude can still estimate it.
 */
export function suggest(guesses: Guess[], search: (query: string) => Food[]): Suggestion[] {
  const seen = new Set<string>()
  return guesses.map((guess) => ({ guess, foods: matchGuess(guess, search).filter((f) => !seen.has(f.id) && seen.add(f.id)) }))
}

export const confidenceLabel = (c: number) => (c >= 0.75 ? 'likely' : c >= 0.4 ? 'possible' : 'unsure')

async function base64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

export type RecognizeError = 'offline' | 'key' | 'busy' | 'refused' | 'failed'

export class RecognitionError extends Error {
  constructor(readonly kind: RecognizeError) {
    super(kind)
  }
}

/**
 * Send the resized photo and a prompt to the Messages API straight from the browser, with the
 * reply constrained to `schema`; `parse` reads the JSON text. Errors become RecognitionError.
 */
export async function askAboutPhoto<T>(
  photo: Blob,
  apiKey: string,
  model: RecognitionModel,
  { prompt, schema, effort, parse }: { prompt: string; schema: Record<string, unknown>; effort: 'low' | 'medium'; parse: (text: string) => T },
): Promise<T> {
  if (!navigator.onLine) throw new RecognitionError('offline')
  const { default: Anthropic } = await import('@anthropic-ai/sdk') // only loaded when used
  // dangerouslyAllowBrowser sends anthropic-dangerous-direct-browser-access: true.
  // Acceptable here: the key is the user's own and stays on their phone.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 90_000 })
  const opus = model === 'claude-opus-5-5'
  try {
    const response = await client.beta.messages.create({
      model,
      max_tokens: 8000,
      output_config: { effort, format: { type: 'json_schema', schema } },
      // On Opus, a declined request is re-run on a fallback model in the same call.
      ...(opus ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: await base64(photo) } },
            { type: 'text', text: prompt },
          ],
        },
      ],
    })
    if (response.stop_reason === 'refusal') throw new RecognitionError('refused')
    const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
    return parse(text)
  } catch (e) {
    if (e instanceof RecognitionError) throw e
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new RecognitionError('key')
    if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError) throw new RecognitionError('busy')
    if (e instanceof Anthropic.APIConnectionError) throw new RecognitionError(navigator.onLine ? 'failed' : 'offline')
    throw new RecognitionError('failed')
  }
}

/** Name the dish in the photo. Naming a dish is a simple visual task; low effort keeps it quick. */
export const recognize = (photo: Blob, apiKey: string, model: RecognitionModel): Promise<Guess[]> =>
  askAboutPhoto(photo, apiKey, model, { prompt: PROMPT, schema: GUESS_SCHEMA, effort: 'low', parse: parseGuesses })

export const ERROR_TEXT: Record<RecognizeError, string> = {
  offline: 'You’re offline, so the photo couldn’t be identified.',
  key: 'The API key was refused. Check it in Settings → Food recognition.',
  busy: 'The recognition service is busy right now.',
  refused: 'The photo couldn’t be identified.',
  failed: 'The photo couldn’t be identified.',
}
