import { useState } from 'react'
import { Check, ChevronRight } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, saveSettings } from '../db'
import { NUTRIENTS, type Nutrient } from '../nutrients'
import { PROTEIN_PER_KG_MAX, PROTEIN_PER_KG_MIN, PROTEIN_PRESETS, targetsFor, type Range } from '../targets'
import { useDayBody } from '../body'
import { today } from '../date'
import { fmt } from '../components/AmountForm'
import { Screen, Section } from '../components/Screen'
import { Sheet } from '../components/Sheet'
import { Num } from '../components/Num'
import { rangeText } from '../components/RangeBar'

const GROUPS = [
  { group: 'macro', label: 'Macronutrients' },
  { group: 'lipid', label: 'Lipids' },
  { group: 'mineral', label: 'Minerals' },
  { group: 'vitamin', label: 'Vitamins' },
  { group: 'other', label: 'Other' },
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

const PRESET_NOTE: Record<number, string> = { 0.8: 'RDA' }

/** Protein in g per kg body weight (M16): presets or a custom value, with the grams it gives. */
function ProteinPerKg({ perKg, weightKg, overridden }: { perKg: number; weightKg?: number; overridden: boolean }) {
  const isPreset = (PROTEIN_PRESETS as readonly number[]).includes(perKg)
  const [custom, setCustom] = useState(isPreset ? '' : String(perKg))
  const typed = Number(custom.replace(',', '.'))
  const okCustom = custom.trim() !== '' && Number.isFinite(typed) && typed >= PROTEIN_PER_KG_MIN && typed <= PROTEIN_PER_KG_MAX
  const grams = (g: number) => (weightKg ? `${fmt(Math.round(g * weightKg), 0)} g` : '')
  const choose = (proteinPerKg: number) => saveSettings({ proteinPerKg: Math.round(proteinPerKg * 10) / 10 })
  return (
    <Section label="Protein">
      <div role="radiogroup" aria-label="Protein, g per kg body weight">
        {PROTEIN_PRESETS.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={perKg === v}
            onClick={() => choose(v)}
            className="pressable flex min-h-tap w-full items-center gap-3 border-b border-hairline text-left"
          >
            <span className="w-5 shrink-0 text-accent">{perKg === v && <Check size={18} strokeWidth={2} aria-hidden />}</span>
            <span className="min-w-0 flex-1 text-body">
              <Num>{`${fmt(v, 1)} g/kg`}</Num>
              {PRESET_NOTE[v] && <span className="text-footnote text-ink-2"> · {PRESET_NOTE[v]}</span>}
            </span>
            <span className="num text-footnote text-ink-2">{grams(v)}</span>
          </button>
        ))}
        <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
          <span className="w-5 shrink-0 text-accent">{!isPreset && <Check size={18} strokeWidth={2} aria-hidden />}</span>
          <span className="text-body">Custom</span>
          <input
            inputMode="decimal"
            value={custom}
            placeholder={`${PROTEIN_PER_KG_MIN}–${PROTEIN_PER_KG_MAX}`}
            onChange={(e) => setCustom(e.target.value)}
            onBlur={() => okCustom && choose(typed)}
            aria-invalid={custom.trim() !== '' && !okCustom}
            className="num min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:text-ink-2"
          />
          <span className="num w-10 text-footnote text-ink-2">g/kg</span>
          <span className="num w-12 text-right text-footnote text-ink-2">{okCustom ? grams(Math.round(typed * 10) / 10) : ''}</span>
        </label>
      </div>
      <p className="py-2 text-footnote text-ink-2">
        <Num>
          {`${custom.trim() !== '' && !okCustom ? `Custom must be ${PROTEIN_PER_KG_MIN} to ${PROTEIN_PER_KG_MAX} g/kg. ` : ''}${
            weightKg ? `Target = g/kg × ${fmt(weightKg, 1)} kg (your trend weight). ` : 'Log your weight on the Body tab to turn this into grams. '
          }0.8 g/kg is the RDA, a minimum for adults who don’t train; around 1.2–1.6 is usually advised for endurance training.${overridden ? ' The protein target you set below overrides this.' : ''}`}
        </Num>
      </p>
    </Section>
  )
}

export function TargetsScreen() {
  const settings = useLiveQuery(async () => (await db.settings.get('me')) ?? { id: 'me' as const })
  const body = useDayBody(today())
  const [editing, setEditing] = useState<Nutrient | null>(null)
  if (!settings) return null
  // Today's trend weight, as the Diary uses, so protein in grams matches.
  const profile = { ...settings, weightKg: body?.weightKg ?? settings.weightKg }
  const { ranges, complete } = targetsFor(profile)
  const defaults = targetsFor({ ...profile, targetOverrides: {} }).ranges
  const overrides = settings.targetOverrides ?? {}

  return (
    <Screen title="Targets" back={{ href: '#/settings', label: 'Settings' }}>
      {!complete && <p className="py-2 text-subhead text-ink-2">Set sex and birth year in Settings to fill in the DRI defaults.</p>}
      <ProteinPerKg perKg={settings.proteinPerKg ?? 0.8} weightKg={profile.weightKg} overridden={Boolean(overrides[1003])} />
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
          Defaults are US Dietary Reference Intakes (RDA or AI as the target, UL as the upper limit). Upper limits for vitamin A, folate, magnesium, niacin and vitamin E apply only to supplements, so they are not set here. Limits for sodium (under 2,000 mg), saturated fat and sugars (each under 10% of energy) and cholesterol (under 300 mg) follow Singapore's Health Promotion Board; the sugars limit is applied to total sugars. Fat (20–35% of energy) follows your energy target. EPA + DHA (at least 250 mg) and caffeine (under 400 mg) follow common guidance rather than a DRI; trans fat has no safe level, so 2 g or more is flagged. Monounsaturated and polyunsaturated fat, alcohol and water have no target.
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
