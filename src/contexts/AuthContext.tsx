import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'
import type { UserDoc } from '../types'

interface AuthContextValue {
  user: User | null
  profile: UserDoc | null
  loading: boolean
  /** Compte connecté autorisé à utiliser l'app (actif, rôle superadmin ou bureau). */
  allowed: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  allowed: false,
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
    !!profile && profile.actif && (profile.role === 'superadmin' || profile.role === 'bureau')

  async function login(email: string, password: string) {
    await signInWithEmailAndPassword(auth, email.trim(), password)
  }

  async function logout() {
    await signOut(auth)
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, allowed, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
