import { Screen, Section } from '../components/Screen'
import { Num } from '../components/Num'

function Credit({ name, href, children }: { name: string; href: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-hairline py-3">
      <a href={href} target="_blank" rel="noreferrer" className="pressable inline-flex min-h-tap items-center text-body text-accent">
        {name}
      </a>
      <p className="text-footnote text-ink-2">{children}</p>
    </div>
  )
}

export function About() {
  return (
    <Screen title="About" back={{ href: '#/settings', label: 'Settings' }}>
      <p className="text-subhead text-ink-2">
        nutri <span className="num">v{__APP_VERSION__}</span> · a personal nutrient tracker. Your data stays on this phone unless you export a backup.
      </p>

      <Section label="Food data">
        <Credit name="SG FoodID, Health Promotion Board" href="https://www.hpb.gov.sg/healthy-living/food-and-beverage/sgfoodid/">
          Singapore foods and local dishes. Source: SG FoodID, Health Promotion Board, Singapore. Used under the{' '}
          <a href="https://file.go.gov.sg/termsofuse-hpbsgfoodid.pdf" target="_blank" rel="noreferrer" className="text-accent">
            SG FoodID terms of use
          </a>
          .
        </Credit>
        <Credit name="USDA FoodData Central" href="https://fdc.nal.usda.gov/">
          <Num>Whole foods from SR Legacy (2018) and Foundation Foods (2026). U.S. Department of Agriculture, Agricultural Research Service; public domain (CC0).</Num>
        </Credit>
        <Credit name="Open Food Facts" href="https://world.openfoodfacts.org">
          Packaged foods found by barcode. Data from Open Food Facts contributors, available under the{' '}
          <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer" className="text-accent">
            Open Database License
          </a>
          .
        </Credit>
      </Section>

      <Section label="Targets and formulas">
        <p className="py-3 text-footnote text-ink-2">
          <Num>
            Daily targets: US Dietary Reference Intakes (National Academies), with RDA or AI as the target and the UL as the upper limit where it applies to food. Limits for sodium, saturated fat, sugars and cholesterol: Health Promotion Board, Singapore. Energy: Mifflin–St Jeor (1990) × activity factor. Exercise: MET values from the Compendium of Physical Activities. nutri is not medical advice.
          </Num>
        </p>
      </Section>
    </Screen>
  )
}
