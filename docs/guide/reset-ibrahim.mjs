import { readFileSync } from 'node:fs'
const env = readFileSync('C:/Users/maxde/OneDrive/Bureau/gestion-associations/.env', 'utf8')
const PROJECT = /^VITE_FIREBASE_PROJECT_ID=(.+)$/m.exec(env)[1].trim()
const ROOT = 'http://127.0.0.1:8089/v1'
const FS = `${ROOT}/projects/${PROJECT}/databases/(default)/documents`
const H = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }
await fetch(`${FS}/logins/2250102030405`, { method: 'DELETE', headers: H })
const users = (await (await fetch(`${FS}/users?pageSize=300`, { headers: H })).json()).documents ?? []
for (const u of users) if (u.fields.memberId?.stringValue === 'ibrahim') await fetch(`${ROOT}/${u.name}`, { method: 'DELETE', headers: H })
await fetch(`${FS}/members/ibrahim?updateMask.fieldPaths=uid`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: {} }) })
console.log('accès d’Ibrahim remis à zéro')
