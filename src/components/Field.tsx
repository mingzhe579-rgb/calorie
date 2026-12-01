import type { ReactNode } from 'react'

// Inline row field (DESIGN.md Inputs): 44pt hairline row, label left, value right.

export function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-h-tap items-center gap-3 border-b border-hairline">
      <span className="shrink-0 text-body">{label}</span>
      {children}
    </label>
  )
}

/** A number saved on blur; empty clears it. */
export function NumberField({
  label,
  value,
  unit,
  step = 'any',
  onSave,
}: {
  label: string
  value: number | undefined
  unit?: string
  step?: string
  onSave: (v: number | undefined) => void
}) {
  return (
    <FieldRow label={label}>
      <input
        key={value ?? ''}
        defaultValue={value ?? ''}
        type="number"
        inputMode="decimal"
        step={step}
        min={0}
        placeholder="Not set"
        enterKeyHint="done"
        onBlur={(e) => {
          const n = e.target.value === '' ? undefined : Number(e.target.value)
          if (n === undefined || (Number.isFinite(n) && n > 0)) onSave(n)
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="num min-h-tap min-w-0 flex-1 bg-transparent text-right text-body outline-none placeholder:font-[family-name:var(--font-text)] placeholder:text-ink-2"
      />
      {unit && <span className="num w-7 text-footnote text-ink-2">{unit}</span>}
    </FieldRow>
  )
}
