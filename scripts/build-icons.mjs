// Renders scripts/icon.svg to the PNG icons in public/ (run: npm run icons).
// Needs Playwright with Chromium (npx playwright install chromium). The PNGs are committed,
// so this only runs when the icon changes.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')

const svg = readFileSync(new URL('./icon.svg', import.meta.url), 'utf8')
const out = (f) => new URL(`../public/${f}`, import.meta.url)

const browser = await chromium.launch()
const page = await browser.newPage()
async function render(size, file, scale = 1) {
  await page.setViewportSize({ width: size, height: size })
  // Maskable icons shrink the artwork into the 80% safe zone on a paper ground.
  const inner = Math.round(size * scale)
  await page.setContent(
    `<body style="margin:0;background:#FAFAF7;display:grid;place-items:center;height:100vh">
     <div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body>`,
  )
  writeFileSync(out(file), await page.screenshot({ type: 'png' }))
}
await render(180, 'apple-touch-icon.png')
await render(192, 'pwa-192.png')
await render(512, 'pwa-512.png')
await render(512, 'pwa-512-maskable.png', 0.8)
await browser.close()
copyFileSync(new URL('./icon.svg', import.meta.url), out('favicon.svg'))
console.log('icons written to public/')
