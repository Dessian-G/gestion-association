import { lazy, Suspense, type ComponentType } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Login } from './pages/Login'
import { ProtectedRoute } from './components/layout/ProtectedRoute'
import type { Role } from './types'

// Pages chargées à la demande : le premier affichage (connexion) reste léger sur mobile.
function page<K extends string>(loader: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(() => loader().then((m) => ({ default: m[name] })))
}

const Dashboard = page(() => import('./pages/Dashboard'), 'Dashboard')
const Membres = page(() => import('./pages/Membres'), 'Membres')
const Cotisations = page(() => import('./pages/Cotisations'), 'Cotisations')
const Evenements = page(() => import('./pages/Evenements'), 'Evenements')
const Annonces = page(() => import('./pages/Annonces'), 'Annonces')
const Galerie = page(() => import('./pages/Galerie'), 'Galerie')
const WhatsApp = page(() => import('./pages/WhatsApp'), 'WhatsApp')
const Parametres = page(() => import('./pages/Parametres'), 'Parametres')

const routes: Array<{ path: string; Component: ComponentType; role?: Role }> = [
  { path: '/', Component: Dashboard },
  { path: '/membres', Component: Membres },
  { path: '/cotisations', Component: Cotisations },
  { path: '/evenements', Component: Evenements },
  { path: '/annonces', Component: Annonces },
  { path: '/galerie', Component: Galerie },
  { path: '/whatsapp', Component: WhatsApp },
  { path: '/parametres', Component: Parametres, role: 'superadmin' },
]

const fallback = <p className="text-sm text-gray-500">Chargement…</p>

function App() {
  return (
    <Routes>
      <Route path="/connexion" element={<Login />} />
      {routes.map(({ path, Component, role }) => (
        <Route
          key={path}
          path={path}
          element={
            <ProtectedRoute requiredRole={role}>
              <Suspense fallback={fallback}>
                <Component />
              </Suspense>
            </ProtectedRoute>
          }
        />
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
