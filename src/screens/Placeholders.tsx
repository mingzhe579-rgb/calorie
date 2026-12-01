import { Screen, Section } from '../components/Screen'

function Pending({ label, note }: { label: string; note: string }) {
  return (
    <Section label={label}>
      <p className="py-3 text-subhead text-ink-2">{note}</p>
    </Section>
  )
}

export function Diary() {
  const today = new Date().toLocaleDateString('en-SG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <Screen title="Diary">
      <p className="num text-footnote text-ink-2">{today}</p>
      <Pending label="Daily intake" note="No entries yet. Food logging is built in M2." />
    </Screen>
  )
}

export function Trends() {
  return (
    <Screen title="Trends">
      <Pending label="7 · 30 · 90 days" note="Nutrient, weight and energy charts are built in M7." />
    </Screen>
  )
}

export function Body() {
  return (
    <Screen title="Body">
      <Pending label="Weight & exercise" note="Daily weight and exercise logging is built in M6." />
    </Screen>
  )
}
