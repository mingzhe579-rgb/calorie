import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, saveSettings } from '../db'
import { NUTRIENTS, type Nutrient } from '../nutrients'
import { targetsFor, type Range } from '../targets'
import { Screen, Section } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { Num } from '../components/Num'
import { rangeText } from '../components/RangeBar'

const GROUPS = [
  { group: 'macro', label: 'Macronutrients' },
  { group: 'mineral', label: 'Minerals' },
  { group: 'vitamin', label: 'Vitamins' },
] as const

function EditTarget({
  nutrient,
  current,
  dri,
  overridden,
  onDone,
}: {
  nutrient: Nutrient
  current?: Range
  dri?: Range
  overridden: boolean
  onDone: () => void
}) {
  const [min, setMin] = useState(current?.min?.toString() ?? '')
  const [max, setMax] = useState(current?.max?.toString() ?? '')
  const parse = (t: string) => (t.trim() === '' ? undefined : Number(t))
  const lo = parse(min)
  const hi = parse(max)
  const valid = [lo, hi].every((n) => n === undefined || (Number.isFinite(n) && n >= 0)) && (lo === undefined || hi === undefined || lo <= hi)

  const setOverride = async (r: Range | null) => {
    const s = await db.settings.get('me')
    const o = { ...(s?.targetOverrides ?? {}) }
    if (r) o[nutrient.id] = r
    else delete o[nutrient.id]
    await saveSettings({ targetOverrides: o })
    onDone()
  }

  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
      <span className="text-body">{label}</span>
      <input
        inputMode="decimal"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder="None"
        className="num min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:font-[family-name:var(--font-text)] placeholder:text-ink-2"
      />
      <span className="num w-7 text-footnote text-ink-2">{nutrient.unit}</span>
    </label>
  )

  return (
    <form
      className="flex flex-1 flex-col px-gutter"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) setOverride({ min: lo, max: hi })
      }}
    >
      <div className="flex justify-start">
        <button type="button" onClick={onDone} className="pressable -ml-1 min-h-tap px-1 text-body text-accent">
          Cancel
        </button>
      </div>
      <h2 className="text-title font-semibold">{nutrient.name}</h2>
      <p className="text-footnote text-ink-2">
        DRI default: <Num>{rangeText(dri, nutrient.unit, nutrient.decimals)}</Num>
      </p>
      <Section label="Your target">
        {field('Minimum', min, setMin)}
        {field('Upper limit', max, setMax)}
        <p className="py-2 text-footnote text-ink-2">
          {valid ? 'Leave a field empty for no minimum or no limit.' : 'Minimum must be a number no larger than the upper limit.'}
        </p>
      </Section>
      <div className="mt-auto space-y-2 pt-4 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button type="submit" disabled={!valid} className="pressable min-h-tap w-full rounded-md bg-accent text-headline font-semibold text-paper disabled:opacity-40">
          Save
        </button>
        {overridden && (
          <button type="button" onClick={() => setOverride(null)} className="pressable min-h-tap w-full text-body text-accent">
            Use the DRI default
          </button>
        )}
      </div>
    </form>
  )
}

export function TargetsScreen() {
  const settings = useLiveQuery(async () => (await db.settings.get('me')) ?? { id: 'me' as const })
  const [editing, setEditing] = useState<Nutrient | null>(null)
  if (!settings) return null
  const { ranges, complete } = targetsFor(settings)
  const defaults = targetsFor({ ...settings, targetOverrides: {} }).ranges
  const overrides = settings.targetOverrides ?? {}

  return (
    <Screen title="Targets" back={{ href: '#/settings', label: 'Settings' }}>
      {!complete && <p className="py-2 text-subhead text-ink-2">Set sex and birth year in Settings to fill in the DRI defaults.</p>}
      {GROUPS.map(({ group, label }) => (
        <Section key={group} label={label}>
          {NUTRIENTS.filter((n) => n.group === group).map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setEditing(n)}
              className="pressable flex min-h-tap w-full items-center justify-between gap-3 border-b border-hairline text-left"
            >
              <span className="text-body">{n.name}</span>
              <span className="flex items-center gap-1 text-right text-footnote text-ink-2">
                <span>
                  <Num>{rangeText(ranges[n.id], n.unit, n.decimals)}</Num>
                  {overrides[n.id] && <span className="block">Your target</span>}
                </span>
                <ChevronRight size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
              </span>
            </button>
          ))}
        </Section>
      ))}
      <p className="py-4 text-footnote text-ink-2">
        <Num>
          Defaults are US Dietary Reference Intakes (RDA or AI as the target, UL as the upper limit). Upper limits for vitamin A, folate, magnesium, niacin and vitamin E apply only to supplements, so they are not set here. Limits for sodium (under 2,000 mg), saturated fat and sugars (each under 10% of energy) and cholesterol (under 300 mg) follow Singapore's Health Promotion Board; the sugars limit is applied to total sugars. Fat (20–35% of energy) follows your energy target.
        </Num>
      </p>
      <Sheet open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title="Edit target">
        {editing && (
          <EditTarget
            key={editing.id}
            nutrient={editing}
            current={ranges[editing.id]}
            dri={defaults[editing.id]}
            overridden={Boolean(overrides[editing.id])}
            onDone={() => setEditing(null)}
          />
        )}
      </Sheet>
    </Screen>
  )
}
