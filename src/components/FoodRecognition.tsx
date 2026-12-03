import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, saveSettings, type RecognitionModel } from '../db'
import { Section } from './Screen'
import { Segmented } from './Segmented'
import { SWITCH_CLASS } from './Switch'

const MODELS: { value: RecognitionModel; label: string }[] = [
  { value: 'claude-opus-5-5', label: 'Opus 5.5' },
  { value: 'claude-haiku-5-5', label: 'Haiku 5.5' },
]

/** Recognition settings and key, live. `ready` once it's on and a key is saved. */
export function useRecognition() {
  const settings = useLiveQuery(() => db.settings.get('me'))
  const key = useLiveQuery(async () => (await db.secrets.get('anthropicKey'))?.value ?? null)
  const enabled = Boolean(settings?.recognition?.enabled)
  const model = settings?.recognition?.model ?? 'claude-opus-5-5'
  return { enabled, model, key: key ?? null, ready: enabled && Boolean(key) }
}

const masked = (key: string) => `${key.slice(0, 7)}…${key.slice(-4)}`

/** Settings → Food recognition (SPEC.md M14): off by default; your own key, kept on this phone only. */
export function FoodRecognition() {
  const { enabled, model, key } = useRecognition()
  const [draft, setDraft] = useState('')
  const save = async () => {
    const v = draft.trim()
    if (!v) return
    await db.secrets.put({ id: 'anthropicKey', value: v })
    setDraft('')
  }

  return (
    <Section label="Food recognition">
      <label className="flex min-h-tap items-center justify-between gap-3 border-b border-hairline">
        <span className="text-body">Identify food from photos</span>
        <input type="checkbox" role="switch" checked={enabled} onChange={(e) => saveSettings({ recognition: { enabled: e.target.checked, model } })} className={SWITCH_CLASS} />
      </label>
      {enabled && (
        <>
          {key ? (
            <div className="flex min-h-tap items-center justify-between gap-3 border-b border-hairline">
              <span className="text-body">API key</span>
              <span className="flex min-w-0 items-center gap-3">
                <span className="num truncate text-subhead text-ink-2">{masked(key)}</span>
                <button type="button" onClick={() => db.secrets.delete('anthropicKey')} className="pressable min-h-tap shrink-0 text-body text-danger">
                  Remove
                </button>
              </span>
            </div>
          ) : (
            <form
              className="flex items-center gap-2 border-b border-hairline py-2"
              onSubmit={(e) => {
                e.preventDefault()
                save()
              }}
            >
              <label className="min-w-0 flex-1">
                <span className="sr-only">Anthropic API key</span>
                <input
                  type="password"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Paste your Anthropic API key"
                  className="min-h-tap w-full rounded-md bg-paper-2 px-3 text-subhead outline-none placeholder:text-ink-2 focus-visible:outline-2"
                />
              </label>
              <button type="submit" disabled={!draft.trim()} className="pressable min-h-tap shrink-0 px-1 text-body font-semibold text-accent disabled:text-ink-2">
                Save
              </button>
            </form>
          )}
          <div className="border-b border-hairline py-2">
            <Segmented label="Model" options={MODELS} value={model} onChange={(m) => saveSettings({ recognition: { enabled, model: m } })} />
          </div>
        </>
      )}
      <p className="py-2 text-footnote text-ink-2">
        {enabled ? (
          <>
            Each photo you identify is sent to Anthropic and costs a small API fee on your own account, billed separately from any Claude subscription:
            about <span className="num">1–2</span> US cents with Opus 5.5, under <span className="num">0.1</span> cent with Haiku 5.5 (less accurate). The key stays on
            this phone and isn’t in backups. Nothing is logged until you confirm it.
          </>
        ) : (
          'Suggests foods from a meal photo using Claude. Needs your own Anthropic API key; each photo costs a small fee.'
        )}
      </p>
    </Section>
  )
}
