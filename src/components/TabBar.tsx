import { ChartLine, NotebookText, PersonStanding, Settings, type LucideIcon } from 'lucide-react'
import type { Tab } from '../route'

const items: { tab: Tab; label: string; Icon: LucideIcon }[] = [
  { tab: 'diary', label: 'Diary', Icon: NotebookText },
  { tab: 'trends', label: 'Trends', Icon: ChartLine },
  { tab: 'body', label: 'Body', Icon: PersonStanding },
  { tab: 'settings', label: 'Settings', Icon: Settings },
]

export function TabBar({ active }: { active: Tab }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-hairline bg-paper pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      <ul className="mx-auto flex h-(--tabbar-h) max-w-xl">
        {items.map(({ tab, label, Icon }) => {
          const current = tab === active
          return (
            <li key={tab} className="flex-1">
              <a
                href={`#/${tab}`}
                aria-current={current ? 'page' : undefined}
                className={`pressable flex h-full min-h-tap flex-col items-center justify-center gap-0.5 text-caption font-medium ${
                  current ? 'text-accent' : 'text-ink-2'
                }`}
              >
                <Icon size={24} strokeWidth={current ? 2 : 1.5} aria-hidden />
                {label}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
