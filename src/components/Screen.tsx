import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'

// A screen with an iOS large title. The collapsing behaviour arrives in M2.
// `back` renders a 44pt nav row above the title, where iOS puts the back button.
export function Screen({ title, back, children }: { title: string; back?: { href: string; label: string }; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-gutter pl-[max(var(--gutter),env(safe-area-inset-left))] pr-[max(var(--gutter),env(safe-area-inset-right))]">
      {back && (
        <a href={back.href} className="pressable -ml-2 inline-flex min-h-tap items-center text-body text-accent">
          <ChevronLeft size={24} strokeWidth={2} aria-hidden />
          {back.label}
        </a>
      )}
      <h1 className={`${back ? 'pt-0' : 'pt-3'} pb-2 text-large-title font-bold tracking-[-0.01em]`}>{title}</h1>
      {children}
    </div>
  )
}

// A report section: small-caps header over a hairline rule.
export function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="smallcaps border-b border-hairline pb-1.5">{label}</h2>
      {children}
    </section>
  )
}
