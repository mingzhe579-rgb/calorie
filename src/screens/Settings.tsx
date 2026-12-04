import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { db, saveSettings, type Settings as SettingsRow } from '../db'
import { Screen, Section } from '../components/Screen'
import { Segmented } from '../components/Segmented'
import { DataSection } from '../components/DataSection'
import { PhotoStorage } from '../components/PhotoStorage'
import { FoodRecognition } from '../components/FoodRecognition'
import { SWITCH_CLASS } from '../components/Switch'
import { FieldRow, NumberField } from '../components/Field'
import { fmt } from '../components/AmountForm'
import { getTheme, setTheme, type Theme } from '../theme'
import { ACTIVITY_LEVELS, bmr, energyTarget } from '../targets'
import { usesMeasured, useDayBody } from '../body'
import { MaintenanceCompare } from '../components/Maintenance'
import { today } from '../date'

const themes: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

function LinkRow({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="pressable flex min-h-tap items-center justify-between border-b border-hairline text-body text-accent">
      {children}
      <ChevronRight size={20} strokeWidth={1.5} className="text-ink-2" aria-hidden />
    </a>
  )
}

function ProfileFields({ s }: { s: SettingsRow }) {
  const goal = s.goal ?? { kind: 'maintain' as const, kcalPerDay: 300 }
  // Weight comes from the Body tab's log (the trend weight today).
  const body = useDayBody(today())
  const p = { ...s, weightKg: body?.weightKg }
  const measured = body && usesMeasured(s, body.maintenance) ? body.maintenance : null
  // Before the day's exercise; in measured mode, the baseline with average exercise taken out (M16).
  const energy = energyTarget(p, new Date(), 0, measured ? body!.spread!.baseline : undefined)
  const base = bmr(p)
  const formula = base !== null && s.activityLevel ? Math.round(base * s.activityLevel) : null
  return (
    <>
      <FieldRow label="Name">
        <input
          key={s.name ?? ''}
          defaultValue={s.name ?? ''}
          placeholder="Not set"
          autoComplete="name"
          enterKeyHint="done"
          onBlur={(e) => saveSettings({ name: e.target.value.trim() })}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:text-ink-2"
        />
      </FieldRow>
      <div className="flex min-h-tap items-center gap-3 border-b border-hairline py-1.5">
        <span className="shrink-0 text-body">Sex</span>
        <div className="flex-1">
          <Segmented
            label="Sex"
            options={[
              { value: 'female', label: 'Female' },
              { value: 'male', label: 'Male' },
            ]}
            value={s.sex}
            onChange={(sex) => saveSettings({ sex })}
          />
        </div>
      </div>
      <NumberField label="Birth year" value={s.birthYear} step="1" onSave={(birthYear) => saveSettings({ birthYear })} />
      <NumberField label="Height" unit="cm" value={s.heightCm} onSave={(heightCm) => saveSettings({ heightCm })} />
      <FieldRow label="Activity">
        <select
          value={s.activityLevel ?? ''}
          onChange={(e) => saveSettings({ activityLevel: Number(e.target.value) || undefined })}
          disabled={measured !== null}
          className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body text-accent outline-none disabled:text-ink-2"
        >
          <option value="">Not set</option>
          {ACTIVITY_LEVELS.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}, {a.note}
            </option>
          ))}
        </select>
      </FieldRow>
      <p className="border-b border-hairline py-2 text-footnote text-ink-2">
        {measured ? 'Not used while measured maintenance is on: your intake and weight trend already show what you burn.' : 'Don’t count workouts here. Log them on the Body screen.'}
      </p>
      <div className="space-y-2 border-b border-hairline py-2">
        <span className="text-body">Goal</span>
        <Segmented
          label="Goal"
          options={[
            { value: 'lose', label: 'Lose' },
            { value: 'maintain', label: 'Maintain' },
            { value: 'gain', label: 'Gain' },
          ]}
          value={goal.kind}
          onChange={(kind) => saveSettings({ goal: { ...goal, kind } })}
        />
      </div>
      {goal.kind !== 'maintain' && (
        <FieldRow label={goal.kind === 'lose' ? 'Deficit' : 'Surplus'}>
          <select
            value={goal.kcalPerDay}
            onChange={(e) => saveSettings({ goal: { ...goal, kcalPerDay: Number(e.target.value) } })}
            className="num min-h-tap min-w-0 flex-1 bg-transparent text-right text-body text-accent outline-none"
          >
            {[250, 300, 500].map((k) => (
              <option key={k} value={k}>
                {k} kcal a day
              </option>
            ))}
          </select>
        </FieldRow>
      )}
      <label className="flex min-h-tap items-center justify-between gap-3 border-b border-hairline">
        <span className="text-body">Use measured maintenance</span>
        <input
          type="checkbox"
          role="switch"
          checked={Boolean(s.useMeasuredMaintenance)}
          onChange={(e) => saveSettings({ useMeasuredMaintenance: e.target.checked })}
          className={SWITCH_CLASS}
        />
      </label>
      {body && <MaintenanceCompare formula={formula} maintenance={body.maintenance} measuredInUse={measured !== null} />}
      <p className="py-2 text-footnote text-ink-2">
        {energy === null ? (
          <>Add sex, birth year, height and activity here, and log your weight on the <a href="#/body" className="text-accent">Body</a> tab, to get an energy target.</>
        ) : (
          <>
            Energy target <span className="num text-ink">{fmt(energy, 0)} kcal</span> ·{' '}
            {measured ? (
              <>
                measured maintenance less your average logged exercise{goal.kind !== 'maintain' && <> {goal.kind === 'lose' ? '−' : '+'} goal</>}, before exercise logged on the Body tab
              </>
            ) : (
              <>
                BMR <span className="num">{fmt(base!, 0)} kcal</span> (Mifflin–St Jeor) × activity
                {goal.kind !== 'maintain' && <> {goal.kind === 'lose' ? '−' : '+'} goal</>}, before exercise logged on the Body tab
                {s.useMeasuredMaintenance && <>. Measured maintenance takes over once there's enough data</>}
              </>
            )}
          </>
        )}
      </p>
    </>
  )
}

export function Settings() {
  const [theme, setLocal] = useState(getTheme)
  const settings = useLiveQuery(async () => (await db.settings.get('me')) ?? { id: 'me' as const })
  const choose = (t: Theme) => {
    setTheme(t)
    setLocal(t)
  }

  return (
    <Screen title="Settings">
      <Section label="Profile">{settings && <ProfileFields s={settings} />}</Section>

      <Section label="Targets">
        <LinkRow href="#/targets">Daily targets</LinkRow>
        <p className="py-2 text-footnote text-ink-2">US Dietary Reference Intakes for your sex and age. Any target can be changed.</p>
      </Section>

      <DataSection />
      <PhotoStorage />
      <FoodRecognition />

      <Section label="Appearance">
        <div className="mt-3">
          <Segmented label="Appearance" options={themes} value={theme} onChange={choose} />
        </div>
      </Section>

      <Section label="App">
        <LinkRow href="#/about">About and data sources</LinkRow>
        <LinkRow href="#/styleguide">Styleguide</LinkRow>
      </Section>
      <p className="num py-4 text-footnote text-ink-2">nutri v{__APP_VERSION__}</p>
    </Screen>
  )
}

