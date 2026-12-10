import { createRequire } from 'node:module'
const { chromium } = createRequire('C:/Users/maxde/OneDrive/Bureau/gestion-associations/package.json')('playwright-core')
const BASE = 'http://localhost:5199'
const IMG = new URL('./img/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--lang=fr-FR'] })
async function ctxPage(mobile) {
  const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 780 } : { width: 1280, height: 820 }, deviceScaleFactor: 2, locale: 'fr-FR' })
  await ctx.route(/^https:\/\/[^/]*(googleapis\.com|firebaseio\.com)\//, (r) => { console.log('BLOQUÉ', r.request().url().slice(0, 80)); return r.abort() })
  const page = await ctx.newPage()
  page.on('dialog', (d) => d.accept())
  return { ctx, page }
}
const card = (page, text) => page.locator('div.rounded-xl', { has: page.locator(`h2:has-text("${text}")`) }).first()
const shot = async (loc, name) => { await loc.screenshot({ path: IMG + name + '.png' }); console.log('📷', name) }
async function login(page, id, pw) {
  await page.goto(BASE + '/connexion'); await page.waitForTimeout(800)
  await page.fill('#identifier', id); await page.fill('#password', pw)
  await page.click('button[type=submit]'); await page.waitForTimeout(2500)
}

// ---------- Page de connexion (téléphone) ----------
let { ctx, page } = await ctxPage(true)
await page.goto(BASE + '/connexion'); await page.waitForTimeout(1500)
await page.fill('#identifier', '01 02 03 04 05')
await shot(page, '01-connexion')
await ctx.close()

// ---------- Président (ordinateur) ----------
;({ ctx, page } = await ctxPage(false))
await login(page, 'president@adeg.test', 'Prez-123456')
await page.screenshot({ path: IMG + '02-tableau-de-bord.png', clip: { x: 0, y: 0, width: 1280, height: 330 } }); console.log('📷 02')

await page.goto(BASE + '/membres'); await page.waitForTimeout(1500)
await shot(page.locator('main'), '03-membres')
await page.click('text=+ Ajouter un membre'); await page.waitForTimeout(500)
await shot(page.locator('main form').first().locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]'), '04-ajout-membre')
await page.goto(BASE + '/membres'); await page.waitForTimeout(1500)
await page.locator('tr', { hasText: 'Ibrahim Guiro' }).locator('button:has-text("Ouvrir un accès")').click(); await page.waitForTimeout(500)
const membrePw = await page.inputValue('#acc-pass')
await shot(page.locator('#acc-pass').locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]'), '05-ouvrir-acces')
await page.click('form button[type=submit]'); await page.waitForTimeout(3000)
await shot(page.locator('a:has-text("Envoyer par WhatsApp")').locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]'), '06-acces-ouvert')

await page.goto(BASE + '/cotisations'); await page.waitForTimeout(1800)
await shot(card(page, 'Enregistrer une cotisation'), '07-saisie-cotisation')
await page.selectOption('#a-type', 'mensuelle')
await page.fill('#a-periode', '2027-01'); await page.fill('#a-montant', '5000')
await shot(card(page, 'Appel de cotisations'), '08-appel')
await page.fill('#f-periode', '2026-12'); await page.waitForTimeout(800)
await shot(card(page, 'Point des cotisations'), '09-point')
await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(500)
await shot(page.locator('main'), '10-bilan-imprime')
await page.emulateMedia({ media: 'screen' })

await page.goto(BASE + '/whatsapp'); await page.waitForTimeout(1500)
await page.click('text=Utiliser le modèle de relance')
await page.click('text=En retard de cotisation'); await page.waitForTimeout(300)
await page.setViewportSize({ width: 1280, height: 900 })
await shot(page.locator('main'), '11-whatsapp')

await page.goto(BASE + '/parametres'); await page.waitForTimeout(1800)
await shot(card(page, 'Identité'), '12-parametres').catch(async () => shot(page.locator('main form').first().locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]'), '12-parametres'))
await shot(page.locator('#a-nom').locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]'), '13-compte-bureau')
await ctx.close()

// ---------- Membre Fatou (téléphone) ----------
;({ ctx, page } = await ctxPage(true))
await login(page, '01 02 03 04 05', membrePw)
await page.waitForTimeout(1000)
await page.screenshot({ path: IMG + '14-espace-membre.png', fullPage: true }); console.log('📷 14-espace-membre')
await page.goto(BASE + '/compte'); await page.waitForTimeout(1500)
await page.screenshot({ path: IMG + '15-mon-compte.png', fullPage: true }); console.log('📷 15-mon-compte')
await ctx.close()
await browser.close()
