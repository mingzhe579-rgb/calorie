import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { getTheme, syncThemeColor } from './theme'
import './index.css'

// Ask the browser not to evict this app's data (home-screen apps are exempt on iOS anyway).
void navigator.storage?.persist?.().catch(() => {})
syncThemeColor(getTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
