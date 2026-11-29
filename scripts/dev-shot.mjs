// Smoke screenshot of the local dev server.
// Usage: PW_EXECUTABLE_PATH=<headless-shell> node scripts/dev-shot.mjs [url] [out]
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://127.0.0.1:5173/'
const out = process.argv[3] ?? '/tmp/pu-landing.png'
const exe =
  process.env.PW_EXECUTABLE_PATH ??
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`

const browser = await chromium.launch({ executablePath: exe })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(String(e)))
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
await page.screenshot({ path: out, fullPage: true })
console.log('console errors:', JSON.stringify(errors))
console.log('saved:', out)
await browser.close()
