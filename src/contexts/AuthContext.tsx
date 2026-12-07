import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import type { UserDoc } from '../types'

interface AuthContextValue {
  user: User | null
  profile: UserDoc | null
  loading: boolean
  /** Compte connecté autorisé à utiliser l'app (fiche users/ présente et active). */
  allowed: boolean
  /** Président ou bureau : peut ajouter / modifier les données de l'association. */
  isStaff: boolean
  isAdmin: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  allowed: false,
  isStaff: false,
  isAdmin: false,
  login: async () => {},
  logout: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  // Profil + uid auquel il correspond : tant qu'ils ne coïncident pas avec l'utilisateur
  // courant, le profil est « en cours de chargement » (évite une redirection prématurée).
  const [profileState, setProfileState] = useState<{ uid: string; profile: UserDoc | null } | null>(
    null,
  )

  useEffect(
    () =>
      onAuthStateChanged(auth, (firebaseUser) => {
        setUser(firebaseUser)
        setAuthReady(true)
      }),
    [],
  )

  useEffect(() => {
    if (!user) return
    const uid = user.uid
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) =>
        setProfileState({
          uid,
          profile: snap.exists() ? ({ ...snap.data(), uid } as UserDoc) : null,
        }),
      () => setProfileState({ uid, profile: null }),
    )
  }, [user])

  const profile = user && profileState?.uid === user.uid ? profileState.profile : null
  const loading = !authReady || (user !== null && profileState?.uid !== user.uid)
  const allowed =
    !!profile &&
    profile.actif === true &&
    (profile.role === 'superadmin' || profile.role === 'bureau' || (profile.role === 'membre' && !!profile.memberId))
  const isStaff = allowed && (profile?.role === 'superadmin' || profile?.role === 'bureau')
  const isAdmin = allowed && profile?.role === 'superadmin'

  async function login(email: string, password: string) {
    await signInWithEmailAndPassword(auth, email.trim(), password)
  }
  // (Le numéro de téléphone est converti en email de connexion par la page Login.)

  async function logout() {
    await signOut(auth)
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, allowed, isStaff, isAdmin, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
