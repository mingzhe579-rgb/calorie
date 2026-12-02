import { useEffect, useRef, useState } from 'react'
import { Screen, Section } from '../components/Screen'
import { AnalyteRow } from '../components/LabReport'
import { RangeBar } from '../components/RangeBar'
import { Num } from '../components/Num'

const colours = [
  ['paper', 'Page ground'],
  ['paper-2', 'Pressed rows, control track'],
  ['paper-raised', 'Selected segment, raised controls'],
  ['ink', 'Text, values, intake tick'],
  ['ink-2', 'Secondary text, units, section labels'],
  ['hairline', '1px rules, range-bar track'],
  ['band', 'Reference band, target → upper limit'],
  ['accent', 'Anything tappable'],
  ['flag-low', 'L flag: under target'],
  ['flag-high', 'H flag: over the upper limit'],
] as const

const typeScale = [
  ['large-title', 'text-large-title font-bold tracking-[-0.01em]', 'Diary'],
  ['title', 'text-title font-semibold', 'Daily intake report'],
  ['headline', 'text-headline font-semibold', 'Chicken rice, roasted'],
  ['body', 'text-body', 'Specimen: daily intake'],
  ['subhead', 'text-subhead', 'Logged at lunch, 1 plate'],
  ['footnote', 'text-footnote text-ink-2', '3 of 5 foods had data for vitamin D'],
  ['caption', 'text-caption font-medium text-ink-2', 'Diary'],
] as const

const spaces = [1, 2, 3, 4, 6, 8, 12] as const
const radii = ['xs', 'sm', 'md', 'lg'] as const

function cssVar(name: string, el: Element = document.documentElement) {
  return getComputedStyle(el).getPropertyValue(`--${name}`).trim()
}

// The CSS minifier shortens #ffffff to #fff; show every swatch as six digits.
function longHex(hex: string) {
  return /^#[0-9a-f]{3}$/i.test(hex) ? '#' + [...hex.slice(1)].map((c) => c + c).join('') : hex
}

// Reads each colour token's light and dark value from probe elements scoped by data-theme.
function useThemeValues() {
  const light = useRef<HTMLSpanElement>(null)
  const dark = useRef<HTMLSpanElement>(null)
  const [values, setValues] = useState<Record<string, [string, string]>>({})
  useEffect(() => {
    const next: Record<string, [string, string]> = {}
    for (const [name] of colours) next[name] = [longHex(cssVar(name, light.current!)), longHex(cssVar(name, dark.current!))]
    setValues(next)
  }, [])
  const probes = (
    <>
      <span ref={light} data-theme="light" hidden />
      <span ref={dark} data-theme="dark" hidden />
    </>
  )
  return { values, probes }
}

function Swatch({ theme, name, hex }: { theme: 'light' | 'dark'; name: string; hex?: string }) {
  return (
    <span data-theme={theme} className="flex w-[4.5rem] flex-col items-center gap-1 bg-paper py-1.5">
      <span className="size-7 rounded-sm border border-hairline" style={{ background: `var(--${name})` }} aria-hidden />
      <span className="num text-caption text-ink-2 uppercase">{hex}</span>
    </span>
  )
}

export function Styleguide() {
  const { values, probes } = useThemeValues()
  return (
    <Screen title="Styleguide" back={{ href: '#/settings', label: 'Settings' }}>

      <Section label="Sample result">
        <AnalyteRow id={1087} total={{ value: 642, withData: 4, entries: 4, estimated: false }} range={{ min: 1000, max: 2500 }} />
        <AnalyteRow id={1089} total={{ value: 12.4, withData: 4, entries: 4, estimated: false }} range={{ min: 8, max: 45 }} />
        <AnalyteRow id={1004} total={{ value: 61.2, withData: 4, entries: 4, estimated: false }} range={{ min: 50, max: 88 }} parent />
        <AnalyteRow id={1258} total={{ value: 18.3, withData: 3, entries: 4, estimated: false }} range={{ max: 25 }} child />
        <AnalyteRow id={1162} total={{ value: 42, withData: 4, entries: 4, estimated: true }} range={{ min: 75, max: 2000 }} />
        <p className="pt-2 text-footnote text-ink-2">
          <Num>Synthetic values. Lab-report rows: calcium out of range (asterisk, bold underlined result), iron in range, a parent with an indented sub-item showing ND, and an estimated value (~). Range bars (Trends):</Num>
        </p>
        <div className="w-32 py-2">
          <RangeBar value={642} range={{ min: 1000, max: 2500 }} flag="L" />
        </div>
      </Section>

      <Section label="Colour · light / dark">
        {probes}
        <ul>
          {colours.map(([name, role]) => (
            <li key={name} className="flex items-center gap-2 border-b border-hairline py-1.5">
              <span className="min-w-0 flex-1">
                <span className="num block text-subhead">--{name}</span>
                <span className="block text-footnote text-ink-2">{role}</span>
              </span>
              <Swatch theme="light" name={name} hex={values[name]?.[0]} />
              <Swatch theme="dark" name={name} hex={values[name]?.[1]} />
            </li>
          ))}
        </ul>
      </Section>

      <Section label="Type scale">
        <ul>
          {typeScale.map(([name, cls, sample]) => (
            <li key={name} className="border-b border-hairline py-2.5">
              <span className="num block text-caption text-ink-2">
                {name} · {cssVar(`text-${name}`)}/{cssVar(`text-${name}--lh`)}
              </span>
              <span className={`block ${cls}`}>{sample}</span>
            </li>
          ))}
          <li className="border-b border-hairline py-2.5">
            <span className="num block text-caption text-ink-2">smallcaps · section header (true small caps on iOS, tracked capitals elsewhere)</span>
            <span className="smallcaps block">Macronutrients · Vitamins · Minerals</span>
          </li>
          <li className="border-b border-hairline py-2.5">
            <span className="num block text-caption text-ink-2">num · ui-monospace, tabular-nums</span>
            <span className="num block text-body">
              1,111.1 kcal
              <br />
              2,840.0 mg
              <br />
              &nbsp;&nbsp;&nbsp;64.2 g
            </span>
          </li>
        </ul>
      </Section>

      <Section label="Space · 4px unit">
        <ul className="py-2">
          {spaces.map((n) => (
            <li key={n} className="flex items-center gap-3 py-1">
              <span className="num w-12 text-footnote text-ink-2">{n * 4}px</span>
              <span className="h-2 bg-ink" style={{ width: n * 4 }} aria-hidden />
            </li>
          ))}
          <li className="num pt-2 text-footnote text-ink-2">gutter 16px · tap 44px · tab bar 49px + inset</li>
        </ul>
      </Section>

      <Section label="Radius">
        <ul className="flex gap-4 py-3">
          {radii.map((r) => (
            <li key={r} className="flex flex-col items-center gap-1.5">
              <span className="size-12 border border-ink-2" style={{ borderRadius: `var(--radius-${r})` }} aria-hidden />
              <span className="num text-caption text-ink-2">
                {r} {cssVar(`radius-${r}`)}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </Screen>
  )
}
