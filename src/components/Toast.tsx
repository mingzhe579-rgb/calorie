import { AnimatePresence, motion } from 'motion/react'

export type ToastState = { id: number; message: string; undo?: () => void } | null

/**
 * Brief confirmation above the tab bar, with an optional Undo. Inverse ink on paper so it
 * reads as transient system feedback, not report content. Also the screen-reader announcement.
 */
export function Toast({ toast, onDone }: { toast: ToastState; onDone: () => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-20 flex justify-center px-gutter bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+8px)]"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
            className="pointer-events-auto flex min-h-tap w-full max-w-xl items-center justify-between gap-3 rounded-md bg-ink pl-4 text-subhead text-paper"
          >
            <span className="min-w-0 truncate py-2">{toast.message}</span>
            {toast.undo && (
              <button
                type="button"
                onClick={() => {
                  toast.undo!()
                  onDone()
                }}
                className="pressable min-h-tap shrink-0 px-4 font-semibold"
              >
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
