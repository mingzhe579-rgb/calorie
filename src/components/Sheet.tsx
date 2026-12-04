import type { ReactNode } from 'react'
import { Drawer } from 'vaul'

// Vaul bottom sheet (DESIGN.md: Bottom Sheets): paper ground, 14px top corners,
// drag-to-dismiss, and the app scales back behind it as on iOS.
export function Sheet({
  open,
  onOpenChange,
  title,
  fit,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  fit?: boolean // as tall as its content (up to 94%), for short sheets
  children: ReactNode
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground repositionInputs={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-30 bg-scrim" />
        <Drawer.Content
          aria-describedby={undefined}
          className={`fixed inset-x-0 bottom-0 z-40 mx-auto flex ${fit ? 'max-h-[94dvh]' : 'h-[94dvh]'} max-w-xl flex-col rounded-t-lg bg-paper outline-none`}
        >
          <Drawer.Handle className="!mt-2 !mb-1 !h-1.5 !w-9 !bg-hairline" />
          <Drawer.Title className="sr-only">{title}</Drawer.Title>
          {children}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
