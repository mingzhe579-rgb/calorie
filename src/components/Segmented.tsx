import type { ReactNode } from 'react'

// iOS segmented control (DESIGN.md: Segmented Control).
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { value: T; label: ReactNode }[]
  value: T | undefined // undefined: nothing selected yet
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md bg-paper-2 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-tap min-w-0 flex-1 truncate rounded-sm px-1 text-subhead font-medium transition-colors ${
            value === o.value ? 'bg-paper-raised text-ink shadow-raised' : 'text-ink-2'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
