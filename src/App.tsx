import { lazy, Suspense, type ComponentType } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Login } from './pages/Login'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import { navItems } from './config/navigation'
import { useAuth } from './contexts/AuthContext'

// Pages chargées à la demande : le premier affichage (connexion) reste léger sur mobile.
function page<K extends string>(loader: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(() => loader().then((m) => ({ default: m[name] })))
}

const Dashboard = page(() => import('./pages/Dashboard'), 'Dashboard')
const MemberHome = page(() => import('./pages/MemberHome'), 'MemberHome')

// Accueil selon le rôle : tableau de bord pour le bureau, espace perso pour un membre.
function Home() {
  const { isStaff } = useAuth()
  return isStaff ? <Dashboard /> : <MemberHome />
}

const pages: Record<string, ComponentType> = {
  '/': Home,
  '/membres': page(() => import('./pages/Membres'), 'Membres'),
  '/annuaire': page(() => import('./pages/Annuaire'), 'Annuaire'),
  '/cotisations': page(() => import('./pages/Cotisations'), 'Cotisations'),
  '/evenements': page(() => import('./pages/Evenements'), 'Evenements'),
  '/annonces': page(() => import('./pages/Annonces'), 'Annonces'),
  '/galerie': page(() => import('./pages/Galerie'), 'Galerie'),
  '/whatsapp': page(() => import('./pages/WhatsApp'), 'WhatsApp'),
  '/parametres': page(() => import('./pages/Parametres'), 'Parametres'),
  '/compte': page(() => import('./pages/MonCompte'), 'MonCompte'),
}

const fallback = <p className="text-sm text-gray-500">Chargement…</p>

function App() {
  return (
    <Routes>
      <Route path="/connexion" element={<Login />} />
      {navItems.map(({ to, roles }) => {
        const Component = pages[to]
        return (
          <Route
            key={to}
            path={to}
            element={
              <ProtectedRoute roles={roles}>
                <Suspense fallback={fallback}>
                  <Component />
                </Suspense>
              </ProtectedRoute>
            }
          />
        )
      })}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
