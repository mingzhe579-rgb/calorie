import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'

// A screen with an iOS large title that collapses into a top bar on scroll.
// `back` renders a 44pt nav row above the title, where iOS puts the back button.
export function Screen({
  title,
  collapsedTitle,
  back,
  children,
}: {
  title: string
  collapsedTitle?: ReactNode // shown in the top bar once the large title scrolls away
  back?: { href: string; label: string }
  children: ReactNode
}) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [collapsed, setCollapsed] = useState(false)

  // A new screen starts at the top, and screen readers land on its title.
  useEffect(() => {
    window.scrollTo(0, 0)
    titleRef.current?.focus({ preventScroll: true })
  }, [title])

  useEffect(() => {
    const el = titleRef.current
    if (!el) return
    // Collapse once the large title has scrolled under the top bar.
    const io = new IntersectionObserver(([e]) => setCollapsed(!e.isIntersecting), { rootMargin: '-44px 0px 0px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <>
      <div
        aria-hidden={!collapsed}
        className={`fixed inset-x-0 top-0 z-10 border-b bg-paper pt-[env(safe-area-inset-top)] transition-[opacity,border-color] duration-150 ${
          collapsed ? 'border-hairline opacity-100' : 'pointer-events-none border-transparent opacity-0'
        }`}
      >
        <p className="flex h-11 items-center justify-center px-16 text-headline font-semibold">
          <span className="truncate">{collapsedTitle ?? title}</span>
        </p>
      </div>
      <div className="mx-auto max-w-xl px-gutter pl-[max(var(--gutter),env(safe-area-inset-left))] pr-[max(var(--gutter),env(safe-area-inset-right))]">
        {back && (
          <a href={back.href} className="pressable -ml-2 inline-flex min-h-tap items-center text-body text-accent">
            <ChevronLeft size={24} strokeWidth={2} aria-hidden />
            {back.label}
          </a>
        )}
        <h1 ref={titleRef} tabIndex={-1} className={`outline-none ${back ? 'pt-0' : 'pt-3'} pb-2 text-large-title font-bold tracking-[-0.01em]`}>
          {title}
        </h1>
        {children}
      </div>
    </>
  )
}

// A report section: small-caps header over a hairline rule, with optional trailing content.
export function Section({ label, trailing, children }: { label: string; trailing?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="flex items-baseline justify-between gap-3 border-b border-hairline pb-1.5">
        <span className="smallcaps">{label}</span>
        {trailing}
      </h2>
      {children}
    </section>
  )
}
