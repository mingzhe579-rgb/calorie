import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Screen, Section } from '../components/Screen'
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
      <Section label="Appearance">
        <div role="radiogroup" aria-label="Appearance" className="mt-3 flex rounded-md bg-paper-2 p-0.5">
          {options.map(({ value, label }) => (
            <button
              key={value}
              role="radio"
              aria-checked={theme === value}
              onClick={() => choose(value)}
              className={`min-h-tap flex-1 rounded-sm text-subhead font-medium transition-colors ${
                theme === value ? 'bg-paper-raised text-ink shadow-[0_1px_2px_rgb(0_0_0/0.12)]' : 'text-ink-2'
              }`}
            >
              {label}
            </button>
          ))}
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
