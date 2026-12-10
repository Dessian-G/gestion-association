// Parcours complet dans un vrai navigateur (Edge), branché sur les ÉMULATEURS Firebase.
// Lancer : npm run test:e2e  (voir README, « Tests locaux »). Aucune requête vers la vraie base :
// tout appel à *.googleapis.com / *.firebaseio.com est bloqué et signalé.
import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync } from 'node:fs'

const BASE = process.env.E2E_BASE ?? 'http://localhost:5199'
const OUT = process.argv[2] ?? 'test-results'
mkdirSync(OUT, { recursive: true })

// L'app de dev utilise l'identifiant de projet du .env : l'émulateur doit tourner sous le même.
const env = readFileSync(new URL('../.env', import.meta.url), 'utf8')
const PROJECT = /^VITE_FIREBASE_PROJECT_ID=(.+)$/m.exec(env)?.[1]?.trim()
if (!PROJECT) throw new Error('VITE_FIREBASE_PROJECT_ID absent du .env')
const AUTH_EMU = 'http://127.0.0.1:9099'
const FS_EMU = 'http://127.0.0.1:8089'

// ---------- Remise à zéro + président de test (émulateurs uniquement) ----------
async function emu(url, init) {
  const r = await fetch(url, init)
  if (!r.ok) throw new Error(`${init?.method ?? 'GET'} ${url} → ${r.status} ${await r.text()}`)
  return r.json().catch(() => ({}))
}
await emu(`${AUTH_EMU}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' })
await emu(`${FS_EMU}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' })
const { localId: prezUid } = await emu(`${AUTH_EMU}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'president@adeg.test', password: 'Prez-123456', returnSecureToken: true }),
})
await emu(`${FS_EMU}/v1/projects/${PROJECT}/databases/(default)/documents/users/${prezUid}`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
  body: JSON.stringify({
    fields: {
      uid: { stringValue: prezUid },
      nom: { stringValue: 'Président Test' },
      email: { stringValue: 'president@adeg.test' },
      role: { stringValue: 'superadmin' },
      actif: { booleanValue: true },
    },
  }),
})
console.log('émulateurs remis à zéro, président de test créé')

const browser = await chromium.launch({ channel: 'msedge', headless: true })
let pass = 0, fail = 0
const check = (name, ok, extra = '') => { if (ok) pass++; else fail++; console.log(ok ? '  ok  ' : '  ÉCHEC', name, ok ? '' : extra) }

async function newPage(mobile) {
  const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 } })
  // Garde-fou : aucune requête vers le vrai Firebase pendant le test.
  await ctx.route(/^https:\/\/[^/]*(googleapis\.com|firebaseio\.com)\//, (route) => {
    console.log('   [BLOQUÉ vers la prod]', route.request().url().slice(0, 90))
    return route.abort()
  })
  const page = await ctx.newPage()
  page.on('dialog', (d) => d.accept())
  page.on('pageerror', (e) => console.log('   [pageerror]', e.message))
  return { ctx, page }
}
async function login(page, id, pw) {
  await page.goto(BASE + '/connexion')
  await page.fill('#identifier', id)
  await page.fill('#password', pw)
  await page.click('button[type=submit]')
  await page.waitForTimeout(2500)
}
const body = async (page) => (await page.innerText('body')).replace(/[  ]/g, ' ')

// ---------- Président ----------
console.log('— Président')
let { ctx, page } = await newPage(false)
await login(page, 'president@adeg.test', 'Prez-123456')
check('connexion par email → tableau de bord', (await body(page)).includes('Tableau de bord'))

// Nom de l'association modifié dans Paramètres : il doit rester le même à chaque rafraîchissement
// (bug du 2026-12-09 : le nom alternait entre la valeur enregistrée et celle par défaut).
const nomVisible = async () => (await page.locator('aside span.font-semibold').first().innerText()).trim()
await page.goto(BASE + '/parametres'); await page.waitForTimeout(1500)
await page.fill('#p-nom', 'Association Test Renommée')
await page.locator('form').first().locator('button[type=submit]').click(); await page.waitForTimeout(2000)
const vus = []
for (let i = 0; i < 4; i++) { await page.reload(); await page.waitForTimeout(2500); vus.push(await nomVisible()) }
check('nom enregistré stable après 4 rafraîchissements', vus.every((n) => n === 'Association Test Renommée'), vus.join(' | '))
await ctx.close()
;({ ctx, page } = await newPage(false))
await login(page, 'president@adeg.test', 'Prez-123456')
check('après reconnexion : nom enregistré affiché', (await nomVisible()) === 'Association Test Renommée')
await page.goto(BASE + '/parametres'); await page.waitForTimeout(1500)
await page.fill('#p-nom', 'ADEG : Association Des Enfants Guiro')
await page.locator('form').first().locator('button[type=submit]').click(); await page.waitForTimeout(2000)
check('nom remis à ADEG', (await nomVisible()) === 'ADEG : Association Des Enfants Guiro')
// Logo retiré puis remis d'origine en un clic.
const logoMenu = () => page.locator('aside img').first()
await page.click('button:has-text("Retirer")')
await page.locator('form').first().locator('button[type=submit]').click(); await page.waitForTimeout(2000)
check('logo retiré', (await page.locator('aside img').count()) === 0)
await page.click("button:has-text(\"Remettre le logo d'origine\")")
await page.locator('form').first().locator('button[type=submit]').click(); await page.waitForTimeout(2000)
check("logo d'origine remis", (await page.locator('aside img').count()) === 1 && (await logoMenu().getAttribute('src')) === '/logo.jpg')

// Bug du 2026-12-09 : une mise à jour arrivant du serveur pendant la saisie écrasait le formulaire
// (sur téléphone lent), et « Enregistrer » renvoyait les anciennes valeurs (Zelle, anciennes couleurs).
{
  const settingsUrl = `${FS_EMU}/v1/projects/${PROJECT}/databases/(default)/documents/settings/config`
  const ancien = (whatsapp) => ({
    fields: {
      associationName: { stringValue: 'ADEG :Association Des Enfants Guiro' },
      logoUrl: { stringValue: '/logo.jpg' },
      colors: { mapValue: { fields: { primary: { stringValue: '#0F766E' }, secondary: { stringValue: '#F59E0B' } } } },
      currency: { stringValue: 'XOF' },
      locale: { stringValue: 'fr' },
      paymentMethods: { arrayValue: { values: [{ stringValue: 'Espèces' }, { stringValue: 'Zelle' }] } },
      defaultCountryCode: { stringValue: '225' },
      contact: { mapValue: { fields: { email: { stringValue: '' }, whatsapp: { stringValue: whatsapp } } } },
    },
  })
  const ecrire = (whatsapp) => emu(settingsUrl, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify(ancien(whatsapp)) })
  await ecrire('')
  await page.goto(BASE + '/parametres'); await page.waitForTimeout(1500)
  await page.fill('#p-pay', 'Espèces, Wave, Orange Money')
  await ecrire('0102030405') // réponse tardive du serveur pendant la saisie
  await page.waitForTimeout(1500)
  check('saisie en cours non écrasée par le serveur', (await page.inputValue('#p-pay')) === 'Espèces, Wave, Orange Money', await page.inputValue('#p-pay'))
  await page.click("button:has-text(\"Remettre les réglages d'origine\")")
  await page.locator('form').first().locator('button[type=submit]').click(); await page.waitForTimeout(2000)
  const f = (await emu(settingsUrl, { headers: { Authorization: 'Bearer owner' } })).fields
  const pay = f.paymentMethods.arrayValue.values.map((v) => v.stringValue).join(', ')
  check('réglages d’origine enregistrés (Wave, Orange Money, vert ADEG)',
    pay === 'Espèces, Wave, Orange Money' && f.colors.mapValue.fields.primary.stringValue === '#175818' &&
    f.associationName.stringValue === 'ADEG : Association Des Enfants Guiro', `${pay} | ${f.colors.mapValue.fields.primary.stringValue} | ${f.associationName.stringValue}`)
  await page.reload(); await page.waitForTimeout(2000)
  check('après rafraîchissement : Wave et Orange Money affichés', (await page.inputValue('#p-pay')) === 'Espèces, Wave, Orange Money')
}

async function addMember(prenom, nom, code, tel) {
  await page.goto(BASE + '/membres'); await page.waitForTimeout(1200)
  await page.click('text=+ Ajouter un membre')
  const inputs = page.locator('form input')
  await inputs.nth(0).fill(prenom); await inputs.nth(1).fill(nom)
  await page.selectOption('select[aria-label="Pays"]', code)
  await page.fill('#m-tel', tel)
  await page.click('form button[type=submit]'); await page.waitForTimeout(1500)
}
async function openAccess(fullName, label) {
  await page.goto(BASE + '/membres'); await page.waitForTimeout(1500)
  await page.locator('tr', { hasText: fullName }).locator(`button:has-text("${label}")`).click()
  await page.waitForTimeout(300)
  const pw = await page.inputValue('#acc-pass')
  await page.click('form button[type=submit]'); await page.waitForTimeout(3000)
  return pw
}
await addMember('Awa', 'Guiro', '225', '07 07 12 34 56')
await addMember('Kofi', 'Guiro', '33', '06 12 34 56 78')
const t = await body(page)
check('membres ajoutés (CI + France)', t.includes('Awa Guiro') && t.includes('+33 6 12 34 56 78') && t.includes('+225 07 07 12 34 56'))

const awaPw1 = await openAccess('Awa Guiro', 'Ouvrir un accès')
{ const b = await body(page); check('accès ouvert pour Awa', b.includes('Accès ouvert'), b.slice(0, 500)) }
check('bouton WhatsApp pour envoyer les identifiants', await page.locator('a:has-text("Envoyer par WhatsApp")').count() === 1)
const kofiPw = await openAccess('Kofi Guiro', 'Ouvrir un accès')
check('accès ouvert pour Kofi (France)', (await body(page)).includes('Accès ouvert'))
await page.goto(BASE + '/membres'); await page.waitForTimeout(1500)
check('colonne Accès : Actif pour Awa', await page.locator('tr', { hasText: 'Awa Guiro' }).locator('text=Nouveau mot de passe').count() === 1)
await page.screenshot({ path: OUT + '/e2e-membres.png' })

async function addCotisation(name, montant, statut) {
  await page.goto(BASE + '/cotisations'); await page.waitForTimeout(1500)
  await page.selectOption('#c-membre', { label: name })
  await page.fill('#c-montant', String(montant))
  await page.selectOption('#c-statut', statut)
  await page.click('form button[type=submit]'); await page.waitForTimeout(1500)
}
await addCotisation('Awa Guiro', 5000, 'paye')
await addCotisation('Kofi Guiro', 3000, 'impaye')
check('cotisations enregistrées', (await body(page)).includes('5 000 CFA'))
check('colonne « Enregistré par » = président', (await page.locator('tr', { hasText: 'Awa Guiro' }).first().innerText()).includes('Président Test'))

// Compte bureau par téléphone
await page.goto(BASE + '/parametres'); await page.waitForTimeout(1500)
await page.fill('#a-nom', 'Trésorière Test')
await page.fill('#a-email', '05 05 11 22 33')
await page.fill('#a-pass', 'Treso-123456')
await page.click('text=Créer le compte'); await page.waitForTimeout(3000)
check('compte bureau créé par numéro', (await body(page)).includes('Compte créé pour +225 05 05 11 22 33'))
await ctx.close()

// ---------- Membre Awa (mobile) ----------
console.log('— Membre Awa (téléphone)')
;({ ctx, page } = await newPage(true))
await login(page, '07 07 12 34 56', awaPw1)
await page.waitForTimeout(1500)
let mb = await body(page)
check('connexion par numéro → espace membre', mb.includes('Bonjour Awa'), mb.slice(0, 200))
check('voit sa cotisation (5 000 CFA payée)', mb.includes('Mes cotisations') && mb.includes('5 000 CFA'))
check('statut À jour', mb.includes('À jour'))
check('voit la caisse', mb.includes("Caisse de l'association"))
check('ne voit PAS la cotisation de Kofi (3 000)', !mb.includes('3 000'))
const nav = await page.locator('nav').first().innerText()
check('menu sans Cotisations/WhatsApp/Paramètres', !/Cotisations|WhatsApp|Paramètres/.test(nav), nav)
await page.screenshot({ path: OUT + '/e2e-membre-accueil.png', fullPage: true })
await page.goto(BASE + '/cotisations'); await page.waitForTimeout(1500)
check('/cotisations interdit → renvoi à l’accueil', page.url() === BASE + '/' && (await body(page)).includes('Bonjour Awa'))
await page.goto(BASE + '/annuaire'); await page.waitForTimeout(1500)
check('liste des membres visible', (await body(page)).includes('Kofi Guiro'))
await page.goto(BASE + '/annonces'); await page.waitForTimeout(1200)
check('annonces sans bouton Publier', !(await body(page)).includes('Nouvelle annonce'))
await page.goto(BASE + '/compte'); await page.waitForTimeout(1200)
await page.fill('#pw-current', awaPw1); await page.fill('#pw-next', 'AwaPerso-2026'); await page.fill('#pw-confirm', 'AwaPerso-2026')
await page.click('text=Changer mon mot de passe'); await page.waitForTimeout(2500)
check('change son mot de passe', (await body(page)).includes('Mot de passe changé'))
await ctx.close()
;({ ctx, page } = await newPage(true))
await login(page, '0707123456', 'AwaPerso-2026')
check('reconnexion avec le nouveau mot de passe', (await body(page)).includes('Bonjour Awa'))
await ctx.close()

console.log('— Membre Kofi (France)')
;({ ctx, page } = await newPage(true))
await login(page, '+33 6 12 34 56 78', kofiPw)
mb = await body(page)
check('connexion avec +33', mb.includes('Bonjour Kofi'))
check('voit son impayé, reste à payer 3 000', mb.includes('3 000 CFA') && mb.includes('Pas à jour'))
await ctx.close()

console.log('— Trésorière (téléphone)')
;({ ctx, page } = await newPage(false))
await login(page, '05 05 11 22 33', 'Treso-123456')
const tnav = await page.locator('aside nav').innerText()
check('trésorière : Cotisations oui, Paramètres non', tnav.includes('Cotisations') && !tnav.includes('Paramètres'), tnav)
// la trésorière redonne un mot de passe à Awa
const awaPw2 = await (async () => { const p = page; return await (async () => {
  await p.goto(BASE + '/membres'); await p.waitForTimeout(1500)
  await p.locator('tr', { hasText: 'Awa Guiro' }).locator('button:has-text("Nouveau mot de passe")').click()
  await p.waitForTimeout(300)
  const pw = await p.inputValue('#acc-pass')
  await p.click('form button[type=submit]'); await p.waitForTimeout(3000)
  return pw })() })()
check('trésorière redonne un mot de passe à Awa', (await body(page)).includes('Nouveau mot de passe enregistré'))

// Appel de cotisations : une cotisation impayée pour chaque membre actif, sans doublon.
await page.goto(BASE + '/cotisations'); await page.waitForTimeout(1500)
await page.selectOption('#a-type', 'evenement')
await page.fill('#a-periode', 'AG-TEST')
await page.fill('#a-montant', '2000')
check('appel : 2 membres concernés', (await body(page)).includes("Lancer l'appel (2)"))
await page.click("button:has-text(\"Lancer l'appel\")"); await page.waitForTimeout(2500)
check('appel : 2 cotisations créées', (await body(page)).includes('2 cotisation(s) événementielle AG-TEST créée(s)'))
check('appel relancé : plus personne à appeler', (await body(page)).includes("Lancer l'appel (0)") && (await page.locator("button:has-text(\"Lancer l'appel\")").isDisabled()))
const rowsAppel = page.locator('tbody tr', { hasText: 'AG-TEST' })
check('appel : 2 lignes impayées, enregistrées par la trésorière', (await rowsAppel.count()) === 2 && (await rowsAppel.first().innerText()).includes('Impayé') && (await rowsAppel.first().innerText()).includes('Trésorière Test'))

// Bilan imprimable : menu et formulaires masqués, en-tête du bilan visible.
await page.emulateMedia({ media: 'print' })
check('impression : menu et formulaires masqués', !(await page.locator('aside').isVisible()) && !(await page.locator('#a-montant').isVisible()))
check('impression : en-tête du bilan', await page.locator('text=Bilan des cotisations').isVisible())
await page.pdf?.({ path: OUT + '/e2e-bilan.pdf' }).catch(() => {})
await page.screenshot({ path: OUT + '/e2e-bilan.png', fullPage: true })
await page.emulateMedia({ media: 'screen' })

// Relance WhatsApp avec le montant dû : Kofi doit 3 000 (impayé) + 2 000 (appel) = 5 000.
await page.goto(BASE + '/whatsapp'); await page.waitForTimeout(1500)
await page.click('text=Utiliser le modèle de relance')
await page.locator('label', { hasText: 'Kofi Guiro' }).locator('input').check()
await page.click('text=Préparer les messages'); await page.waitForTimeout(500)
const lien = await page.locator('li', { hasText: 'Kofi Guiro' }).locator('a').getAttribute('href')
const texte = decodeURIComponent(lien.split('?text=')[1]).replace(/[  ]/g, ' ')
check('relance : prénom et reste dû dans le message', texte.startsWith('Bonjour Kofi') && texte.includes('il te reste 5 000 CFA'), texte)
check('relance : numéro France dans le lien', lien.startsWith('https://wa.me/33612345678?'))
await ctx.close()

console.log('— Awa après nouveau mot de passe')
;({ ctx, page } = await newPage(true))
await login(page, '07 07 12 34 56', 'AwaPerso-2026')
check('ancien mot de passe refusé', (await body(page)).includes('Identifiant ou mot de passe incorrect'))
await login(page, '07 07 12 34 56', awaPw2)
check('nouveau mot de passe accepté', (await body(page)).includes('Bonjour Awa'))
await ctx.close()
;({ ctx, page } = await newPage(true))
await login(page, '01 02 03 04 05', 'whatever')
check('numéro inconnu → message clair', (await body(page)).includes('Aucun accès pour le numéro'))
await ctx.close()

console.log(`\n${pass} ok, ${fail} échec(s)`)
await browser.close()
process.exit(fail ? 1 : 0)
