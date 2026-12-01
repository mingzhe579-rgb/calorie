import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { ChevronRight } from 'lucide-react'
import { Screen, Section } from '../components/Screen'
import { Segmented } from '../components/Segmented'
import { getTheme, setTheme, type Theme } from '../theme'

const options: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

export function Settings() {
  const [theme, setLocal] = useState(getTheme)
  const choose = (t: Theme) => {
    setTheme(t)
    setLocal(t)
  }

  return (
    <Screen title="Settings">
      <Section label="Profile">
        <NameField />
      </Section>

      <Section label="Appearance">
        <div className="mt-3">
          <Segmented label="Appearance" options={options} value={theme} onChange={choose} />
        </div>
      </Section>

      <Section label="Developer">
        <a
          href="#/styleguide"
          className="pressable flex min-h-tap items-center justify-between border-b border-hairline text-body text-accent"
        >
          Styleguide
          <ChevronRight size={20} strokeWidth={1.5} className="text-ink-2" aria-hidden />
        </a>
      </Section>
    </Screen>
  )
}

function NameField() {
  const settings = useLiveQuery(() => db.settings.get('me'))
  return (
    <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
      <span className="text-body">Name</span>
      <input
        key={settings?.name ?? ''}
        defaultValue={settings?.name ?? ''}
        placeholder="Not set"
        autoComplete="name"
        enterKeyHint="done"
        onBlur={(e) => db.settings.put({ ...(settings ?? { id: 'me' }), name: e.target.value.trim() })}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:text-ink-2"
      />
    </label>
  )
}
