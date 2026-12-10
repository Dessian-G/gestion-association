// Données d'exemple pour les captures du guide — ÉMULATEUR UNIQUEMENT (127.0.0.1).
import { readFileSync } from 'node:fs'
const env = readFileSync('C:/Users/maxde/OneDrive/Bureau/gestion-associations/.env', 'utf8')
const PROJECT = /^VITE_FIREBASE_PROJECT_ID=(.+)$/m.exec(env)[1].trim()
const FS = `http://127.0.0.1:8089/v1/projects/${PROJECT}/databases/(default)/documents`
const H = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }
const val = (v) => typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v }
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]))
const put = async (path, o) => { const r = await fetch(`${FS}/${path}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: fields(o) }) }); if (!r.ok) throw new Error(path + ' ' + r.status) }
const patch = async (path, o) => { const q = Object.keys(o).map((k) => `updateMask.fieldPaths=${k}`).join('&'); const r = await fetch(`${FS}/${path}?${q}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: fields(o) }) }); if (!r.ok) throw new Error(path + ' ' + r.status) }
const list = async (c) => (await (await fetch(`${FS}/${c}?pageSize=300`, { headers: H })).json()).documents ?? []

for (const u of await list('users')) {
  const id = u.name.split('/').pop(); const role = u.fields.role.stringValue
  if (role === 'superadmin') await patch(`users/${id}`, { nom: 'Le Président' })
  if (role === 'bureau') await patch(`users/${id}`, { nom: 'La Trésorière' })
}
// Supprime les cotisations « AG-TEST » du test automatique
for (const c of await list('cotisations')) if (c.fields.periode?.stringValue === 'AG-TEST') await fetch(`http://127.0.0.1:8089/v1/${c.name}`, { method: 'DELETE', headers: H })
for (const a of await list('annonces')) await fetch(`http://127.0.0.1:8089/v1/${a.name}`, { method: 'DELETE', headers: H })

const membres = [
  ['fatou', 'Fatou', 'Guiro', '+2250506070809', '2024-03-12'],
  ['ibrahim', 'Ibrahim', 'Guiro', '+2250102030405', '2023-09-01'],
  ['marie', 'Marie', 'Guiro', '+33698765432', '2025-01-20'],
  ['yao', 'Yao', 'Guiro', '+2250708091011', '2022-06-15'],
]
for (const [id, prenom, nom, telephone, dateAdhesion] of membres)
  await put(`members/${id}`, { prenom, nom, telephone, email: '', dateAdhesion, statut: 'actif' })

const prez = (await list('users')).find((u) => u.fields.role.stringValue === 'superadmin').name.split('/').pop()
const treso = (await list('users')).find((u) => u.fields.role.stringValue === 'bureau').name.split('/').pop()
const cot = (id, memberId, statut, montantPaye, methode, date, by, note = '') =>
  put(`cotisations/${id}`, { memberId, type: 'mensuelle', periode: '2026-12', montant: 5000, devise: 'XOF', methode, statut, montantPaye, datePaiement: date, note, enregistrePar: by })
await cot('c-fatou', 'fatou', 'paye', 5000, 'Wave', '2026-12-03', treso, 'Réf. Wave 8F2K1')
await cot('c-ibrahim', 'ibrahim', 'partiel', 2000, 'Orange Money', '2026-12-05', treso)
await cot('c-marie', 'marie', 'impaye', 0, '', '', prez)
await cot('c-yao', 'yao', 'paye', 5000, 'Espèces', '2026-12-06', prez)

await put('events/ag2026', { titre: 'Assemblée générale de fin d’année', description: 'Bilan de l’année, cotisations et projets 2027. Présence de tous souhaitée.', date: '2026-12-27', lieu: 'Maison familiale, Abidjan', createdAt: new Date().toISOString() })
await put('annonces/a1', { titre: 'Assemblée générale le 27 décembre', contenu: 'Rendez-vous à 15 h à la maison familiale. Pensez à régler votre cotisation de décembre avant cette date.', date: '2026-12-08', auteurUid: prez, epingle: true })
await put('annonces/a2', { titre: 'Bienvenue sur l’application de l’ADEG', contenu: 'Retrouvez ici les annonces, les événements, les photos et vos cotisations.', date: '2026-12-01', auteurUid: prez, epingle: false })
console.log('données d’exemple prêtes')
