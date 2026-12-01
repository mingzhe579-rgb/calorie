// Appearance override. 'system' follows prefers-color-scheme; tokens.css does the rest.
export type Theme = 'system' | 'light' | 'dark'
const KEY = 'nutri:theme'

export function getTheme(): Theme {
  try {
    const t = localStorage.getItem(KEY)
    return t === 'light' || t === 'dark' ? t : 'system'
  } catch {
    return 'system'
  }
}

// The two media-scoped theme-color metas in index.html follow the system; an override
// points both at the active paper colour so the status bar matches the page.
const themeColors = { light: '#FAFAF7', dark: '#0E0F11' }

export function syncThemeColor(theme: Theme) {
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const scheme = meta.media.includes('dark') ? 'dark' : 'light'
    meta.content = themeColors[theme === 'system' ? scheme : theme]
  })
}

export function setTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'system') delete root.dataset.theme
  else root.dataset.theme = theme
  syncThemeColor(theme)
  try {
    if (theme === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, theme)
  } catch {
    // Storage blocked: the override still applies for this session.
  }
}
