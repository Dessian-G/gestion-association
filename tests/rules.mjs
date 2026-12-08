import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { readFileSync } from 'node:fs'
// Tests des règles Firestore sur l'émulateur local (jamais la vraie base).
// Lancer : npm run test:rules (démarre l'émulateur Firestore, Java requis).
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, writeBatch } from 'firebase/firestore'

const env = await initializeTestEnvironment({
  projectId: 'demo-adeg',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8089 },
})

await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore()
  await setDoc(doc(db, 'users/prez'), { nom: 'Prez', email: 'p@x.com', role: 'superadmin', actif: true })
  await setDoc(doc(db, 'users/treso'), { nom: 'Treso', email: 't@x.com', role: 'bureau', actif: true })
  await setDoc(doc(db, 'users/awa'), { nom: 'Awa', email: '225.v1@tel.invalid', role: 'membre', actif: true, memberId: 'm-awa' })
  await setDoc(doc(db, 'users/old'), { nom: 'Old', email: 'x', role: 'membre', actif: false, memberId: 'm-kofi', remplacePar: 'kofi' })
  await setDoc(doc(db, 'members/m-awa'), { prenom: 'Awa', nom: 'G', telephone: '+225070', statut: 'actif' })
  await setDoc(doc(db, 'members/m-kofi'), { prenom: 'Kofi', nom: 'G', telephone: '+33612', statut: 'actif' })
  await setDoc(doc(db, 'cotisations/c1'), { memberId: 'm-awa', montant: 5000, montantPaye: 5000, statut: 'paye' })
  await setDoc(doc(db, 'cotisations/c2'), { memberId: 'm-kofi', montant: 5000, montantPaye: 0, statut: 'impaye' })
  await setDoc(doc(db, 'logins/2250707'), { email: '2250707.v1@tel.invalid', uid: 'awa', version: 1 })
  await setDoc(doc(db, 'logins/2250101'), { email: 'p.v1@tel.invalid', uid: 'prez', version: 1 })
  await setDoc(doc(db, 'stats/caisse'), { totalEncaisse: 5000 })
  await setDoc(doc(db, 'settings/config'), { associationName: 'ADEG' })
  await setDoc(doc(db, 'annonces/a1'), { titre: 'x' })
})

const anon = env.unauthenticatedContext().firestore()
const prez = env.authenticatedContext('prez').firestore()
const treso = env.authenticatedContext('treso').firestore()
const awa = env.authenticatedContext('awa').firestore()
const old = env.authenticatedContext('old').firestore()
const stranger = env.authenticatedContext('nobody').firestore()

let pass = 0, fail = 0
async function t(name, expectOk, fn) {
  try {
    await (expectOk ? assertSucceeds(fn()) : assertFails(fn()))
    pass++; console.log('  ok  ', name)
  } catch (e) {
    fail++; console.log('  ÉCHEC', name, '→', e.message.split('\n')[0])
  }
}

console.log('— Non connecté')
await t('lit logins/{numéro} (connexion par téléphone)', true, () => getDoc(doc(anon, 'logins/2250707')))
await t('ne peut PAS lister tous les numéros', false, () => getDocs(collection(anon, 'logins')))
await t('ne lit pas les membres', false, () => getDocs(collection(anon, 'members')))
await t('ne lit pas les réglages', false, () => getDoc(doc(anon, 'settings/config')))
await t('ne modifie pas logins', false, () => setDoc(doc(anon, 'logins/2250707'), { email: 'pirate', uid: 'x', version: 9 }))

console.log('— Membre (Awa)')
await t('lit ses propres cotisations (requête filtrée)', true, () => getDocs(query(collection(awa, 'cotisations'), where('memberId', '==', 'm-awa'))))
await t('ne lit PAS les cotisations de Kofi', false, () => getDoc(doc(awa, 'cotisations/c2')))
await t('ne lit PAS toutes les cotisations', false, () => getDocs(collection(awa, 'cotisations')))
await t('lit la liste des membres', true, () => getDocs(collection(awa, 'members')))
await t('lit le total de la caisse', true, () => getDoc(doc(awa, 'stats/caisse')))
await t('lit annonces / réglages', true, () => getDocs(collection(awa, 'annonces')))
await t('lit sa propre fiche users', true, () => getDoc(doc(awa, 'users/awa')))
await t('ne lit PAS la fiche users du président', false, () => getDoc(doc(awa, 'users/prez')))
await t('ne modifie pas une cotisation', false, () => updateDoc(doc(awa, 'cotisations/c1'), { statut: 'paye' }))
await t('ne modifie pas sa fiche membre', false, () => updateDoc(doc(awa, 'members/m-awa'), { nom: 'X' }))
await t('ne peut pas se promouvoir', false, () => updateDoc(doc(awa, 'users/awa'), { role: 'superadmin' }))
await t('ne modifie pas la caisse', false, () => setDoc(doc(awa, 'stats/caisse'), { totalEncaisse: 1 }))
await t('ne publie pas d’annonce', false, () => setDoc(doc(awa, 'annonces/a2'), { titre: 'spam' }))

console.log('— Accès remplacé / inconnu')
await t('ancien accès (remplacé) ne lit plus les membres', false, () => getDocs(collection(old, 'members')))
await t('ancien accès ne lit plus ses cotisations', false, () => getDocs(query(collection(old, 'cotisations'), where('memberId', '==', 'm-kofi'))))
await t('compte sans fiche users ne lit rien', false, () => getDocs(collection(stranger, 'annonces')))

console.log('— Bureau (trésorière)')
await t('lit toutes les cotisations', true, () => getDocs(collection(treso, 'cotisations')))
await t('ajoute / modifie une cotisation', true, () => setDoc(doc(treso, 'cotisations/c3'), { memberId: 'm-kofi', montant: 1 }))
await t('appel de cotisations : écriture groupée', true, async () => {
  const batch = writeBatch(treso)
  batch.set(doc(treso, 'cotisations/b1'), { memberId: 'm-awa', montant: 5000, montantPaye: 0, statut: 'impaye' })
  batch.set(doc(treso, 'cotisations/b2'), { memberId: 'm-kofi', montant: 5000, montantPaye: 0, statut: 'impaye' })
  await batch.commit()
})
await t('un membre ne lance PAS d’appel de cotisations', false, async () => {
  const batch = writeBatch(awa)
  batch.set(doc(awa, 'cotisations/b3'), { memberId: 'm-awa', montant: 1, statut: 'paye' })
  await batch.commit()
})
await t('supprime une cotisation', true, () => deleteDoc(doc(treso, 'cotisations/c3')))
await t('crée un compte MEMBRE', true, () => setDoc(doc(treso, 'users/kofi'), { nom: 'Kofi', email: 'k', role: 'membre', actif: true, memberId: 'm-kofi' }))
await t('relie le numéro du membre (logins)', true, () => setDoc(doc(treso, 'logins/33612'), { email: 'k', uid: 'kofi', version: 1 }))
await t('désactive l’ancien accès membre', true, () => updateDoc(doc(treso, 'users/old'), { actif: false }))
await t('ne crée PAS de compte bureau', false, () => setDoc(doc(treso, 'users/x2'), { nom: 'X', email: 'x', role: 'bureau', actif: true }))
await t('ne promeut PAS un membre en bureau', false, () => updateDoc(doc(treso, 'users/awa'), { role: 'bureau' }))
await t('ne touche PAS au compte du président', false, () => updateDoc(doc(treso, 'users/prez'), { actif: false }))
await t('ne détourne PAS le numéro du président', false, () => setDoc(doc(treso, 'logins/2250101'), { email: 'k', uid: 'kofi', version: 2 }))
await t('ne modifie PAS les réglages', false, () => setDoc(doc(treso, 'settings/config'), { associationName: 'X' }))
await t('met à jour la caisse', true, () => setDoc(doc(treso, 'stats/caisse'), { totalEncaisse: 5000 }))

console.log('— Président')
await t('crée un compte bureau', true, () => setDoc(doc(prez, 'users/sec'), { nom: 'Sec', email: 's', role: 'bureau', actif: true }))
await t('modifie les réglages', true, () => setDoc(doc(prez, 'settings/config'), { associationName: 'ADEG' }))
await t('désactive un compte bureau', true, () => updateDoc(doc(prez, 'users/treso'), { actif: false }))
await t('la trésorière désactivée ne lit plus rien', false, () => getDocs(collection(treso, 'cotisations')))

console.log(`\n${pass} ok, ${fail} échec(s)`)
await env.cleanup()
process.exit(fail ? 1 : 0)
