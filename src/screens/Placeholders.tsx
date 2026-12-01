import { Screen, Section } from '../components/Screen'

function Pending({ label, note }: { label: string; note: string }) {
  return (
    <Section label={label}>
      <p className="py-3 text-subhead text-ink-2">{note}</p>
    </Section>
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
