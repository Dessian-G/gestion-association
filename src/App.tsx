import { Route, Routes } from 'react-router-dom'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { Membres } from './pages/Membres'
import { Cotisations } from './pages/Cotisations'
import { Evenements } from './pages/Evenements'
import { Annonces } from './pages/Annonces'
import { Galerie } from './pages/Galerie'
import { WhatsApp } from './pages/WhatsApp'
import { Parametres } from './pages/Parametres'
import { ProtectedRoute } from './components/layout/ProtectedRoute'

function App() {
  return (
    <Routes>
      <Route path="/connexion" element={<Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/membres"
        element={
          <ProtectedRoute>
            <Membres />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cotisations"
        element={
          <ProtectedRoute>
            <Cotisations />
          </ProtectedRoute>
        }
      />
      <Route
        path="/evenements"
        element={
          <ProtectedRoute>
            <Evenements />
          </ProtectedRoute>
        }
      />
      <Route
        path="/annonces"
        element={
          <ProtectedRoute>
            <Annonces />
          </ProtectedRoute>
        }
      />
      <Route
        path="/galerie"
        element={
          <ProtectedRoute>
            <Galerie />
          </ProtectedRoute>
        }
      />
      <Route
        path="/whatsapp"
        element={
          <ProtectedRoute>
            <WhatsApp />
          </ProtectedRoute>
        }
      />
      <Route
        path="/parametres"
        element={
          <ProtectedRoute requiredRole="superadmin">
            <Parametres />
          </ProtectedRoute>
        }
      />
    </Routes>
  )
}

export default App
