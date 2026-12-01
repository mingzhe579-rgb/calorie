import { useRoute } from './route'
import { TabBar } from './components/TabBar'
import { Diary, Trends, Body } from './screens/Placeholders'
import { Settings } from './screens/Settings'
import { Styleguide } from './screens/Styleguide'

export default function App() {
  const route = useRoute()
  return (
    <>
      <main className="pt-[env(safe-area-inset-top)] pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)]">
        {route === 'diary' && <Diary />}
        {route === 'trends' && <Trends />}
        {route === 'body' && <Body />}
        {route === 'settings' && <Settings />}
        {route === 'styleguide' && <Styleguide />}
      </main>
      <TabBar active={route === 'styleguide' ? 'settings' : route} />
    </>
  )
}
