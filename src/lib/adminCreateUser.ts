import { initializeApp, deleteApp } from 'firebase/app'
import {
  getAuth,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth'
import { doc, setDoc } from 'firebase/firestore'
import { firebaseConfig, db, auth } from './firebase'
import type { Role } from '../types'

// createUserWithEmailAndPassword connecte automatiquement le nouvel utilisateur,
// ce qui déconnecterait le super-admin. On passe par une instance Firebase
// secondaire, jetée juste après, pour ne jamais toucher la session principale.
export async function createUserAsAdmin(
  email: string,
  password: string,
  profile: { nom: string; role: Role; memberId?: string },
) {
  const secondary = initializeApp(firebaseConfig, `Secondary-${Date.now()}`)
  const secondaryAuth = getAuth(secondary)
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password)
    await signOut(secondaryAuth)

    await setDoc(doc(db, 'users', cred.user.uid), {
      nom: profile.nom,
      email,
      role: profile.role,
      actif: true,
      ...(profile.memberId ? { memberId: profile.memberId } : {}),
    })

    return cred.user.uid
  } finally {
    await deleteApp(secondary)
  }
}

export async function resetPasswordByEmail(email: string) {
  await sendPasswordResetEmail(auth, email)
}
