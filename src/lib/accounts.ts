import { initializeApp, deleteApp } from 'firebase/app'
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth'
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore'
import { AUTH_EMULATOR_URL, USE_EMULATORS, firebaseConfig, db, auth } from './firebase'
import type { LoginDoc, Role, UserDoc } from '../types'

// Connexion par numéro de téléphone sans SMS (plan Spark gratuit) : Firebase Auth exige un
// email, on fabrique donc un identifiant technique « <chiffres>@tel.invalid ». Le domaine
// .invalid est réservé (RFC 2606) : personne ne peut le posséder ni recevoir ses emails.
export const PHONE_LOGIN_DOMAIN = 'tel.invalid'

export function phoneDigits(e164: string): string {
  return e164.replace(/\D/g, '')
}

export function isPhoneLoginEmail(email: string): boolean {
  return email.endsWith(`@${PHONE_LOGIN_DOMAIN}`)
}

function phoneLoginEmail(digits: string, version: number): string {
  return `${digits}.v${version}@${PHONE_LOGIN_DOMAIN}`
}

/** Email Firebase à utiliser pour se connecter avec ce numéro (null si aucun accès). */
export async function resolvePhoneLogin(e164: string): Promise<string | null> {
  const snap = await getDoc(doc(db, 'logins', phoneDigits(e164)))
  return snap.exists() ? (snap.data() as LoginDoc).email : null
}

// createUserWithEmailAndPassword connecte automatiquement le nouvel utilisateur, ce qui
// déconnecterait la personne qui crée le compte. On passe par une instance Firebase
// secondaire, jetée juste après, pour ne jamais toucher la session principale.
async function createAuthUser(email: string, password: string): Promise<string> {
  const secondary = initializeApp(firebaseConfig, `Secondary-${Date.now()}`)
  try {
    const secondaryAuth = getAuth(secondary)
    // L'instance secondaire doit viser le même Auth que l'app (émulateur en test local).
    if (USE_EMULATORS) connectAuthEmulator(secondaryAuth, AUTH_EMULATOR_URL, { disableWarnings: true })
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password)
    await signOut(secondaryAuth)
    return cred.user.uid
  } finally {
    await deleteApp(secondary)
  }
}

interface AccessProfile {
  nom: string
  role: Role
  memberId?: string
}

/** Compte classique identifié par un vrai email (bureau, président). */
export async function createEmailAccount(email: string, password: string, profile: AccessProfile) {
  const uid = await createAuthUser(email, password)
  await setDoc(doc(db, 'users', uid), {
    nom: profile.nom,
    email,
    role: profile.role,
    actif: true,
    ...(profile.memberId ? { memberId: profile.memberId } : {}),
  })
  return uid
}

/**
 * Ouvre (ou rouvre) un accès identifié par un numéro de téléphone.
 *
 * Sans serveur, personne ne peut changer le mot de passe d'un autre compte Firebase. Pour
 * « redonner un mot de passe », on crée donc un NOUVEAU compte (version suivante) avec le
 * nouveau mot de passe, on fait pointer le numéro dessus (logins/{numéro}) et on désactive
 * l'ancien. Pour la personne, rien ne change : même numéro, nouveau mot de passe.
 */
export async function issuePhoneAccess(
  e164: string,
  password: string,
  profile: AccessProfile,
  previous?: { uid: string },
): Promise<string> {
  const digits = phoneDigits(e164)
  if (digits.length < 8) throw new Error('Numéro de téléphone invalide.')

  const loginRef = doc(db, 'logins', digits)
  const existing = await getDoc(loginRef)
  let version = existing.exists() ? ((existing.data() as LoginDoc).version ?? 1) + 1 : 1

  let uid = ''
  let email = ''
  // Un compte orphelin (création interrompue) peut déjà occuper une version : on passe à la suivante.
  for (let attempt = 0; attempt < 5 && !uid; attempt++, version++) {
    email = phoneLoginEmail(digits, version)
    try {
      uid = await createAuthUser(email, password)
    } catch (err) {
      if ((err as { code?: string }).code !== 'auth/email-already-in-use') throw err
    }
  }
  if (!uid) throw new Error('Impossible de créer cet accès. Réessaie plus tard.')

  await setDoc(doc(db, 'users', uid), {
    nom: profile.nom,
    email,
    telephone: `+${digits}`,
    role: profile.role,
    actif: true,
    ...(profile.memberId ? { memberId: profile.memberId } : {}),
  } satisfies Omit<UserDoc, 'uid'>)
  await setDoc(loginRef, { email, uid, version: version - 1 } satisfies LoginDoc)

  const previousUid = previous?.uid ?? (existing.exists() ? (existing.data() as LoginDoc).uid : undefined)
  if (previousUid && previousUid !== uid) {
    await updateDoc(doc(db, 'users', previousUid), { actif: false, remplacePar: uid }).catch(() => {})
  }
  if (profile.memberId) {
    await updateDoc(doc(db, 'members', profile.memberId), { uid })
  }
  return uid
}

export async function resetPasswordByEmail(email: string) {
  await sendPasswordResetEmail(auth, email)
}

/** Mot de passe temporaire facile à dicter au téléphone (ex. « ADEG-482713 »). */
export function generateTempPassword(prefix: string): string {
  const clean = prefix.replace(/[^A-Za-z]/g, '').slice(0, 6).toUpperCase() || 'MEMBRE'
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 900000
  return `${clean}-${100000 + n}`
}
