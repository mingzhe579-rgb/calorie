import { lazy, Suspense, useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import { useRoute, weekParam } from './route'
import { loadFoods } from './foods'
import { backfillEstimates, backfillM17 } from './backfill'
import { TabBar } from './components/TabBar'
import { Diary } from './screens/Diary'
import { Body } from './screens/Body'
import { Settings } from './screens/Settings'
import { Styleguide } from './screens/Styleguide'
import { TargetsScreen } from './screens/Targets'
import { About } from './screens/About'
import { UpdatePrompt } from './components/UpdatePrompt'

// Charts are heavy, so Trends loads when first opened.
const Trends = lazy(() => import('./screens/Trends').then((m) => ({ default: m.Trends })))
// The weekly report (and its PNG renderer) also loads on demand.
const Week = lazy(() => import('./screens/Week').then((m) => ({ default: m.Week })))
const WelcomeBack = lazy(() => import('./components/HolidayMode').then((m) => ({ default: m.WelcomeBack })))
const WeeklyPrompt = lazy(() => import('./components/WeeklyPrompt').then((m) => ({ default: m.WeeklyPrompt })))

export default function App() {
  const route = useRoute()
  // Start loading the food database early so search is ready when a sheet opens.
  useEffect(() => void loadFoods().catch(() => {}), [])
  // Once: estimates for entries logged before gap-filling. Retries on the next open if it fails.
  // In order: the M17 step reads the estimates the first one adds.
  useEffect(() => void backfillEstimates().then(backfillM17).catch(() => {}), [])

  return (
    // MotionConfig: springs and layout animations honour prefers-reduced-motion.
    // vaul-drawer-wrapper: the element Vaul scales back behind an open sheet.
    <MotionConfig reducedMotion="user">
      <div vaul-drawer-wrapper="" className="min-h-dvh bg-paper">
        <main className="pt-[env(safe-area-inset-top)] pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)]">
          {route === 'diary' && <Diary />}
          {route === 'trends' && (
            <Suspense fallback={null}>
              <Trends />
            </Suspense>
          )}
          {route === 'body' && <Body />}
          {route === 'settings' && <Settings />}
          {route === 'styleguide' && <Styleguide />}
          {route === 'targets' && <TargetsScreen />}
          {route === 'about' && <About />}
          {route === 'week' && (
            <Suspense fallback={null}>
              <Week key={weekParam()} start={weekParam()} />
            </Suspense>
          )}
        </main>
        <TabBar active={route === 'styleguide' || route === 'targets' || route === 'about' ? 'settings' : route === 'week' ? 'trends' : route} />
        <UpdatePrompt />
        <Suspense fallback={null}>
          <WeeklyPrompt />
          <WelcomeBack />
        </Suspense>
      </div>
    </MotionConfig>
  )
}
