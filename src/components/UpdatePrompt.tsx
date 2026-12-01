import { useRegisterSW } from 'virtual:pwa-register/react'

/**
 * "New version — tap to reload" (SPEC iPhone gotchas): the service worker waits
 * for a tap, so a deploy never reloads the app in the middle of logging.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true })
  if (!needRefresh) return null
  return (
    <div role="status" className="fixed inset-x-0 z-20 flex justify-center px-gutter top-[calc(env(safe-area-inset-top)+8px)]">
      <div className="flex min-h-tap w-full max-w-xl items-center justify-between gap-2 rounded-md bg-ink pl-4 text-subhead text-paper">
        <span className="py-2">A new version of nutri is ready.</span>
        <span className="flex shrink-0">
          <button type="button" onClick={() => setNeedRefresh(false)} className="pressable min-h-tap px-3">
            Later
          </button>
          <button type="button" onClick={() => updateServiceWorker(true)} className="pressable min-h-tap px-4 font-semibold">
            Reload
          </button>
        </span>
      </div>
    </div>
  )
}
