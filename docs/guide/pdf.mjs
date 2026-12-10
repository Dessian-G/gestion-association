import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const { chromium } = createRequire('C:/Users/maxde/OneDrive/Bureau/gestion-associations/package.json')('playwright-core')
const [, , html, out] = process.argv
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const page = await browser.newPage()
await page.goto(pathToFileURL(html).href, { waitUntil: 'load' })
await page.pdf({
  path: out, format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: '<div style="width:100%;font-size:8px;color:#6b7280;padding:0 16mm;display:flex;justify-content:space-between;font-family:Segoe UI,Arial"><span>Guide de l’application ADEG — décembre 2026</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
})
await browser.close()
console.log('PDF :', out)
